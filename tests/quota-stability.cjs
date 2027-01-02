'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),p=require('node:path'),vm=require('node:vm')
const root=p.resolve(__dirname,'..')
const read=f=>fs.readFileSync(p.join(root,f),'utf8')

// 1. theme-quota.js: <1%, prioritized 1% transition tolerance, strict large conflict, reset parsing
{
 const q=Function('return '+read('desktop-test/theme-quota.js'))()
 assert.deepEqual(q.collect(['5 小时剩余 <1%']),[['5 小时',1]])
 assert.deepEqual(q.collect(['5 小时剩余 ≤0.5%']),[['5 小时',0.5]])
 assert.deepEqual(q.collect(['5h >50% remaining']),[])
 // Backward-compatible strict collect()
 assert.deepEqual(q.collect(['weekly 10% left','weekly 20% left']),[])
 // Tiered collectPrioritized: 1% transition jitter takes conservative lower value
 assert.deepEqual(q.collectPrioritized(['5 小时剩余 80%','5 小时剩余 79%'],[]),[['5 小时',79]])
 // Tiered collectPrioritized: large conflict (>1%) still dropped
 assert.deepEqual(q.collectPrioritized(['weekly 10% left','weekly 20% left'],[]),[])
 // Primary wins over secondary
 assert.deepEqual(q.collectPrioritized(['5 小时剩余 60%'],['5 小时剩余 45%','每周剩余 70%']),[['5 小时',60],['每周',70]])
 // Reset parsing
 const now=new Date(2026,11,31,19,0,0).getTime(),end=now+90*60000
 for(const s of ['5 小时\n剩余 5%\n20:30 重置\n每周 70% 01-04 15:00','5 小时限额 5% 1 小时 30 分钟后重置','5-hour limit 5% left · Resets at 8:30 PM','5 小时 5% 20:30']){
  assert.equal(q.nativeHour(s,now)?.reset,end,s)
 }
 assert.equal(q.nativeHour('每周 70% 20:30 重置',now),null)
 console.log('PASS quota parsing (<1%, jitter tolerance, conflict drop, reset parsing)')
}

// 2. makeUsageHistory(): account isolation, migration, dedup, pruning
{
 const theme=read('desktop-test/theme.js')
 const start=theme.indexOf('function makeUsageHistory()')
 const end=theme.indexOf('const usageHistory=makeUsageHistory()')
 assert(start>0&&end>start)
 let store=''
 const make=()=>vm.runInNewContext('('+theme.slice(start,end)+')()', {
  localStorage:{getItem:()=>store,setItem:(_,v)=>{store=v}}
 })
 const h=make()
 const base=new Date(2026,11,10,12,0,0).getTime()
 h.record([['5 小时',90],['每周',80]],base)
 h.record([['5 小时',90],['每周',80]],base+60000) // dedup within 5 min
 h.record([['5 小时',88],['每周',80]],base+120000) // changed value recorded immediately
 assert.equal(h.read(base+120000).length,2)
 h.setAccount('aaaaaaaaaaaa') // migrates default bucket into account A
 assert.equal(h.read(base+120000).length,2)
 h.setAccount('bbbbbbbbbbbb') // separate empty bucket for account B
 assert.equal(h.read(base+120000).length,0)
 h.record([['5 小时',50],['每周',40]],base+180000)
 assert.equal(h.read(base+180000).length,1)
 h.setAccount('aaaaaaaaaaaa')
 assert.equal(h.read(base+180000).length,2)
 console.log('PASS account-scoped usage history (migration, isolation, dedup)')
}

// 3. theme-usage.js: pure Chat visibility, dual-track evidence, 500K/10% anomaly, Chat page button
async function testUsagePanel(){
 function mount(opts,payload){
  const nodes=[]
  class El{
   constructor(tag){this.tag=tag;this.style={};this.children=[];this.textContent='';this.attrs={};this.classList={toggle(){}}}
   attachShadow(){return new El('root')}
   append(...items){for(const x of items){if(x&&typeof x==='object')this.children.push(x);else if(x!=null)this.textContent+=String(x)}}
   setAttribute(k,v){this.attrs[k]=String(v)}
   replaceChildren(){this.children=[];this.textContent=''}
   remove(){}
   showModal(){this.open=true}
   close(){this.open=false}
  }
  const document={body:new El('body'),createElement:t=>{const e=new El(t);nodes.push(e);return e},createElementNS:(_,t)=>{const e=new El(t);nodes.push(e);return e}}
  const panel=Function('document','return '+read('desktop-test/theme-usage.js'))(document)(async()=>payload,opts)
  return {panel,nodes,text:()=>nodes.map(n=>n.textContent).join('\n'),click(label){
   const btn=nodes.findLast(n=>n.tag==='button'&&n.textContent===label)
   assert(btn,'missing button: '+label)
   btn.onclick()
  }}
 }

 const now=Date.now()
 const pureChatHistory=[[now-120000,100,90],[now-60000,92,89]]
 const chatOnly=mount({
  historyRows:()=>pureChatHistory,
  readQuota:()=>[{name:'5 小时',left:92,reset:now+3600000,source:'客户端'},{name:'每周',left:89,reset:null,source:'客户端'}],
  readIntervals:()=>({rows:[]}),
  markChat:()=>true,
  visibleRemaining:()=>[92,89],
  chatDelta:()=>'',
  isDisposed:()=>false
 },{at:now,limits:[],rows:[],recent:[],hours:[],cost:[],windows:[],labels:{}})
 chatOnly.panel.open()
 await new Promise(r=>setImmediate(r))
 let txt=chatOnly.text()
 assert(txt.includes('无 Codex 日志（可能为 Chat 或其他端消耗）'),txt)
 assert(txt.includes('累计观察到下降 8 个百分点'),txt)
 chatOnly.click('5 小时趋势')
 txt=chatOnly.text()
 assert(txt.includes('5 小时额度变化（含 Chat 与 Codex）'),txt)
 assert(txt.includes('无 Codex 日志（可能为 Chat 或其他端消耗）'),txt)
 chatOnly.click('Chat 生图')
 txt=chatOnly.text()
 assert(!txt.includes('本地预览'),txt)
 assert(chatOnly.nodes.some(n=>n.tag==='button'&&n.textContent==='开始记录'),'missing start button on Chat tab')
 chatOnly.panel.remove()

 // Dual-track Codex anomaly: 500K token vs +10 pp
 const codexData={
  at:now,limits:[],hours:[],cost:[],windows:[],labels:{},
  rows:[{day:new Date(now).toLocaleDateString('sv-SE'),sid:1,model:'sample',a:[400000,0,100000,0],n:1,messages:1}],
  recent:[{task:1,round:1,start:now-120000,t:now-60000,n:1,a:[400000,0,100000,0],cost:{n:2,observed:10,estimated:10,unknown:0,boundary:0,reasons:{}}}]
 }
 const dual=mount({
  historyRows:()=>[[now-120000,90,80],[now-60000,80,79]],
  readQuota:()=>[{name:'5 小时',left:80,reset:null,source:'客户端'},{name:'每周',left:79,reset:null,source:'客户端'}],
  readIntervals:()=>({rows:[]}),
  isDisposed:()=>false
 },codexData)
 dual.panel.open()
 await new Promise(r=>setImmediate(r))
 assert(dual.text().includes('同期有 Codex 任务'),dual.text())
 assert(dual.text().includes('折合每 1% 约 50.0K Token'),dual.text())
 dual.click('单轮消耗')
 assert(dual.text().includes('约 50.0K Token / 1%'),dual.text())
 dual.panel.remove()
 console.log('PASS theme-usage dual-track (pure Chat, Codex ratio, 500K/10% anomaly, Chat tab button)')
}

// 4. usage.cjs returns 12-hex accountHash without exposing raw creator_account_id
function testAccountHash(){
 const dir=fs.mkdtempSync(p.join(os.tmpdir(),'wd-acc-'))
 const sessions=p.join(dir,'sessions')
 fs.mkdirSync(sessions)
 const rawAccount='acct-secret-id-98765'
 try{
  fs.writeFileSync(p.join(sessions,'s.jsonl'),JSON.stringify({timestamp:new Date().toISOString(),type:'session_meta',payload:{id:'s1',creator_account_id:rawAccount}})+'\n')
  const {collect}=require('../WallpaperStudio/usage.cjs')
  const res=collect(dir)
  assert(/^[a-f0-9]{12}$/.test(res.accountHash),'invalid accountHash: '+res.accountHash)
  assert(!JSON.stringify(res).includes(rawAccount),'raw account id leaked')
  console.log('PASS usage.cjs accountHash redaction')
 }finally{
  fs.rmSync(dir,{recursive:true,force:true})
 }
}

// 5. server.cjs --test /status & /shutdown auth check
async function testServerShutdown(){
 const cp=require('node:child_process')
 const dir=fs.mkdtempSync(p.join(os.tmpdir(),'wd-srv-'))
 fs.mkdirSync(p.join(dir,'WallpaperStudio'))
 const child=cp.spawn(process.execPath,[p.join(root,'WallpaperStudio','server.cjs'),'--test',dir],{stdio:'ignore'})
 const origin='http://127.0.0.1:48734'
 try{
  const sessionPath=p.join(dir,'WallpaperStudio','session')
  let token=''
  for(let i=0;i<30;i++){
   if(fs.existsSync(sessionPath)){token=fs.readFileSync(sessionPath,'utf8').trim();if(/^[a-f0-9]{48}$/.test(token))break}
   await new Promise(r=>setTimeout(r,100))
  }
  assert(/^[a-f0-9]{48}$/.test(token),'server session not created')
  const unauth=await fetch(origin+'/shutdown',{method:'POST',headers:{origin,'x-studio':'bad'}})
  assert.equal(unauth.status,403)
  const ok=await fetch(origin+'/status',{method:'POST',headers:{origin,'x-studio':token}})
  assert.equal(ok.status,200)
  const down=await fetch(origin+'/shutdown',{method:'POST',headers:{origin,'x-studio':token}})
  assert.equal(down.status,200)
  const code=await new Promise((resolve,reject)=>{
   const t=setTimeout(()=>reject(new Error('server did not exit after /shutdown')),3000)
   child.once('exit',c=>{clearTimeout(t);resolve(c)})
  })
  assert.equal(code,0)
  console.log('PASS server.cjs /status and authenticated /shutdown')
 }finally{
  if(child.exitCode===null)child.kill()
  fs.rmSync(dir,{recursive:true,force:true})
 }
}

// 6. usage.cjs ignores oversize event_msg:item_completed but flags oversize event_msg:token_count
function testOversizeEventMsg(){
 const dir=fs.mkdtempSync(p.join(os.tmpdir(),'wd-big-'))
 const sessions=p.join(dir,'sessions')
 fs.mkdirSync(sessions)
 const file=p.join(sessions,'big.jsonl')
 const pad='x'.repeat(2300000)
 try{
  const {collect}=require('../WallpaperStudio/usage.cjs')
  fs.writeFileSync(file,[
   JSON.stringify({timestamp:new Date().toISOString(),type:'session_meta',payload:{id:'s-big'}}),
   JSON.stringify({timestamp:new Date().toISOString(),type:'event_msg',payload:{type:'item_completed',item:{data:pad}}})
  ].join('\n')+'\n')
  assert.equal(collect(dir).errors,0,'oversize item_completed should not increment errors')
  fs.appendFileSync(file,JSON.stringify({timestamp:new Date().toISOString(),type:'event_msg',payload:{type:'token_count',pad}})+'\n')
  assert.equal(collect(dir).errors,1,'oversize token_count must still increment errors')
  console.log('PASS usage.cjs oversize item_completed ignored, oversize token_count flagged')
 }finally{
  fs.rmSync(dir,{recursive:true,force:true})
 }
}

// 7. theme-usage.js renders active live 5h window directly even when Codex windows are expired
async function testLive5hWindow(){
 const nodes=[]
 class El{
  constructor(tag){this.tag=tag;this.style={};this.children=[];this.textContent='';this.attrs={};this.classList={toggle(){}}}
  attachShadow(){return new El('root')}
  append(...items){for(const x of items){if(x&&typeof x==='object')this.children.push(x);else if(x!=null)this.textContent+=String(x)}}
  setAttribute(k,v){this.attrs[k]=String(v)}
  replaceChildren(){this.children=[];this.textContent=''}
  remove(){}
  showModal(){this.open=true}
  close(){this.open=false}
 }
 const document={body:new El('body'),createElement:t=>{const e=new El(t);nodes.push(e);return e},createElementNS:(_,t)=>{const e=new El(t);nodes.push(e);return e}}
 const now=Date.now()
 const oldReset=now-8*3600*1000
 const panel=Function('document','return '+read('desktop-test/theme-usage.js'))(document)(async()=>({
  at:now,limits:[],rows:[],recent:[],hours:[],cost:[],labels:{},errors:0,
  windows:[{reset:oldReset,points:[[oldReset-3600000,10],[oldReset-600000,78]],changes:[],correction:false}]
 }),{
  historyRows:()=>[],
  readQuota:()=>[{name:'5 小时',left:91,reset:null,source:'客户端'},{name:'每周',left:81,reset:null,source:'客户端'}],
  readIntervals:()=>({rows:[]}),
  isDisposed:()=>false
 })
 panel.open()
 await new Promise(r=>setImmediate(r))
 const trendBtn=nodes.findLast(n=>n.tag==='button'&&n.textContent==='5 小时趋势')
 trendBtn.onclick()
 const txt=nodes.map(n=>n.textContent).join('\n')
 assert(txt.includes('本期 · 进行中'),txt)
 assert(txt.includes('已用 9%　剩余 91%'),txt)
 assert(nodes.some(n=>n.tag==='svg'),'missing active 5h trend svg')
 panel.remove()
 console.log('PASS theme-usage active live 5h trend window (single point, uncollapsed)')
}

// 8. theme-usage.js isolates Chat tab footer from Codex log statistics and read errors
async function testChatFooterIsolation(){
 const nodes=[]
 let root=null
 class El{
  constructor(tag){this.tag=tag;this.style={};this.children=[];this.textContent='';this.attrs={};this.classList={toggle(){}}}
  attachShadow(){root=new El('root');return root}
  append(...items){for(const x of items){if(x&&typeof x==='object')this.children.push(x);else if(x!=null)this.textContent+=String(x)}}
  setAttribute(k,v){this.attrs[k]=String(v)}
  replaceChildren(){this.children=[];this.textContent=''}
  remove(){}
  showModal(){this.open=true}
  close(){this.open=false}
 }
 const collectText=n=>[n.textContent,...n.children.map(collectText)].join('\n')
 const activeText=()=>root?collectText(root):''
 const document={body:new El('body'),createElement:t=>{const e=new El(t);nodes.push(e);return e},createElementNS:(_,t)=>{const e=new El(t);nodes.push(e);return e}}
 const now=Date.now()
 const panel=Function('document','return '+read('desktop-test/theme-usage.js'))(document)(async()=>({
  at:now,limits:[],rows:[],recent:[],hours:[],cost:[],windows:[],labels:{},
  quality:{detail:12,snapshot:0,uncertain:1},errors:3
 }),{
  historyRows:()=>[],
  readQuota:()=>[{name:'5 小时',left:91,reset:null,source:'客户端'},{name:'每周',left:81,reset:null,source:'客户端'}],
  readIntervals:()=>({rows:[]}),
  markChat:()=>true,
  visibleRemaining:()=>[91,81],
  chatDelta:()=>'',
  isDisposed:()=>false
 })
 panel.open()
 await new Promise(r=>setImmediate(r))
 let txt=activeText()
 assert(txt.includes('部分 Codex 日志无法读取（3 处）'),txt)
 assert(txt.includes('全库统计'),txt)
 const chatBtn=nodes.findLast(n=>n.tag==='button'&&n.textContent==='Chat 生图')
 assert(chatBtn,'missing Chat 生图 button')
 chatBtn.onclick()
 txt=activeText()
 assert(!txt.includes('部分 Codex 日志无法读取'),txt)
 assert(!txt.includes('部分记录无法读取'),txt)
 assert(!txt.includes('全库统计'),txt)
 assert(txt.includes('Chat 单轮记录仅保存在客户端本地存储中'),txt)
 panel.remove()
 console.log('PASS theme-usage Chat tab footer isolated from Codex errors')
}

(async()=>{
 await testUsagePanel()
 testAccountHash()
 await testServerShutdown()
 testOversizeEventMsg()
 await testLive5hWindow()
 await testChatFooterIsolation()
})().catch(e=>{console.error(e);process.exitCode=1})
