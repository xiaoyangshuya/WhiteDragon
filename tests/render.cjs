'use strict'
async function tests(){
 const assert=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path')
 const root=p.resolve(__dirname,'..')
 const read=f=>fs.readFileSync(p.join(root,f),'utf8')
{
 const make=require('node:vm').runInNewContext(read('desktop-test/theme-mirrors.js'),{
   document:{hidden:false,querySelectorAll:()=>[host],createElement:()=>canvas},
   clearTimeout,devicePixelRatio:2,getComputedStyle:()=>({position:'static'})
 })
 let draws=0
 const canvas={setAttribute(){},style:{},getContext:()=>({drawImage(){draws++}}),remove(){}}
 const host={clientWidth:330,clientHeight:800,isConnected:true,matches:()=>true,setAttribute(){},removeAttribute(){},prepend(){}}
 const sceneImage={width:1306,height:871}
 const state={sceneImage,libraryMedia:{},shownFrames:1,sideKey:'follow'}
 const mirror=make(()=>state)
 mirror.syncMirrors();mirror.drawMirrors()
 assert.equal(canvas.height,871);assert.equal(draws,1)
 state.shownFrames++;mirror.drawMirrors();assert.equal(draws,2)
 state.profile='balanced';mirror.syncMirrors();assert.equal(canvas.height,720)
 state.profile='saver';mirror.syncMirrors();assert.equal(canvas.height,540)
 state.quiet=true;mirror.syncMirrors();state.quiet=false;mirror.drawMirrors();assert.equal(draws,4)
 console.log('PASS mirror sizing, duplicate suppression and cleanup')
}
{
 const fields={},prefs=new Map([['wd.wgc.v1','off'],['wd-scene-cadence-v1','smooth']])
 const make=require('node:vm').runInNewContext(read('desktop-test/theme-scene-settings.js'),{
   localStorage:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)}
 })
 let changes=0
 const settings=make((tag,parent,text,id)=>fields[id]={},{},()=>changes++)
 assert.equal(settings.capture,'compat');assert.equal(settings.profile,'smooth')
 const rate=fields['wd-cadence']
 rate.value='bad';rate.onchange();assert.equal(changes,0)
 rate.value='balanced';rate.onchange();assert.equal(changes,1)
 assert.equal(prefs.get('wd-scene-cadence-v1'),'balanced')
 fields['wd-wgc'].checked=true;fields['wd-wgc'].onchange();assert.equal(settings.capture,'auto')
 console.log('PASS capture settings and profile persistence')
}
{
 const layout=require('node:vm').runInNewContext(read('desktop-test/theme-pet-layout.js'))
 assert.equal(layout.width(160,1200,816),264)
 assert.equal(layout.width(240,1440,960),396)
 for(const [w,h] of [[360,640],[640,360],[1200,816],[1440,960]]){
  for(const scale of [60,100,160,240]){
   const side=Math.ceil(layout.width(scale,w,h))
   const span=layout.bounds(w,h,side,side,328)
   assert(span.x+side+24<=w&&span.y+side+24<=h)
  }
 }
 console.log('PASS pet scale, panel clearance and viewport bounds')
}
{
 let focused=true,enabled=true,n=0
 const listeners=new Map(),timers=new Map(),events=[]
 const target={addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:(k,f)=>{assert.equal(listeners.get(k),f);listeners.delete(k)}}
 const make=require('node:vm').runInNewContext(read('desktop-test/theme-power.js'),{
  document:{...target,hasFocus:()=>focused},window:target,
  setTimeout:(cb,ms)=>{assert.equal(ms,1500);timers.set(++n,cb);return n},
  clearTimeout:id=>timers.delete(id)
 })
 const policy=make({enabled:()=>enabled,onChange:()=>events.push(policy.frozen)})
 focused=false;listeners.get('blur')();policy.sync()
 assert.equal(timers.size,1);assert(!policy.frozen)
 focused=true;listeners.get('focus')();assert.equal(timers.size,0)
 focused=false;listeners.get('blur')()
 const expire=()=>{const cb=timers.get(n);timers.delete(n);cb()}
 expire();assert(policy.frozen)
 for(const [muted,volume,expected] of [[true,1,true],[false,0,true],[false,.1,false]]){
  assert.equal(policy.stopVideo({tagName:'VIDEO',muted,volume}),expected)
 }
 enabled=false;policy.sync();assert(!policy.frozen)
 enabled=true;policy.sync();expire()
 focused=true;listeners.get('focus')();assert.deepEqual(events,[true,false,true,false])
 focused=false;policy.sync();policy.dispose()
 assert.equal(timers.size,0);assert.equal(listeners.size,0)
 console.log('PASS focus debounce, audio, opt-out and teardown')
}
{
 let expire=null,key='b'
 const make=require('node:vm').runInNewContext(read('desktop-test/theme-video-cache.js'),{
  setTimeout:(cb,ms)=>{assert.equal(ms,60000);expire=cb;return 1},clearTimeout:()=>{expire=null}
 })
 const cache=make({current:()=>key,limit:100,capacity:2})
 cache.remember('a',{size:60});cache.remember('b',{size:60})
 assert(!cache.has('a'));cache.remember('c',{size:20})
 cache.background(true);cache.background(false);assert(!expire&&cache.has('c'))
 cache.background(true);expire()
 assert(cache.has('b')&&!cache.has('c'))
 key='new';cache.background(true);assert(!cache.has('b'))
 cache.clear();assert(!expire)
 console.log('PASS bounded cache, interrupted and prolonged idle')
}
async function checkPanel(data){
 const elements=[]
 class Element{
  constructor(tag){this.tag=tag;this.style={};this.classList={toggle(){}};elements.push(this)}
  attachShadow(){return new Element('root')}
  append(){} setAttribute(){} replaceChildren(){} remove(){}
  showModal(){this.open=true}
  close(){this.open=false}
 }
 const document={body:new Element('body'),createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)}
 const panel=Function('document','return '+read('desktop-test/theme-usage.js'))(document)(async()=>data,{readIntervals:()=>({rows:[]}),isDisposed:()=>false})
 panel.open()
 await new Promise(resolve=>setImmediate(resolve))
 if(elements.some(n=>n.textContent==='未能读取用量，请稍后刷新'))throw Error('render failed')
 for(const name of ['模型','单轮消耗','5 小时趋势','Chat 生图','概览']){
  const btn=elements.findLast(n=>n.tag==='button'&&n.textContent===name)
  if(!btn)throw Error('missing '+name)
  btn.onclick()
 }
 panel.remove()
 console.log('PASS panel with five tabs')
}
 const quota=read('desktop-test/theme-quota.js')
 const q=Function('return '+quota)()
 const pets=['sleep','happy','think','work','celebrate','sad','puzzle','shy','angry','nap','base']
 const urls=['night','day','side-night','side-day',...pets.map(k=>'pet-'+k)].map(k=>'data:image/png;base64,'+fs.readFileSync(p.join(root,'assets',k+'.png')).toString('base64'))
 assert.match(read('LICENSE'),/MIT License[\s\S]*WhiteDragon contributors/)
 for(const file of ['LICENSE','SOURCES.md','THIRD_PARTY_NOTICES.md','tests\\release-assets.json']){
  assert(read('ReleaseFiles.ps1').includes("'"+file+"'"),'release missing '+file)
 }
 const media=require('./release-assets.json')
 assert.equal(Object.keys(media).length,17)
 for(const [file,digest] of Object.entries(media))assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(p.join(root,file))).digest('hex'),digest,file)
 console.log('PASS RC5 media baseline (17 PNGs)')
 // Node 22.0 lacks zlib.crc32. Keep checking every PNG chunk there too.
 const crc32=require('node:zlib').crc32??(bytes=>{
  let crc=-1
  for(const byte of bytes){
   crc^=byte
   for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  return (~crc)>>>0
 })
 assert.equal(crc32(Buffer.from('123456789')),0xcbf43926)
 const hashes=require('./pets.json')
 for(const k of pets){
  const b=fs.readFileSync(p.join(root,'assets','pet-'+k+'.png'))
  assert.equal(require('crypto').createHash('sha256').update(b).digest('hex'),hashes[k],k)
  const blocks=[]
  for(let i=8;i<b.length;){
   const size=b.readUInt32BE(i),end=i+8+size
   assert.equal(crc32(b.subarray(i+4,end)),b.readUInt32BE(end),k)
   if(b.toString('ascii',i+4,i+8)==='IDAT')blocks.push(b.subarray(i+8,end))
   i=end+4
  }
  assert(require('zlib').inflateSync(Buffer.concat(blocks)).length>0)
 }
 console.log('PASS 11 baseline SHA-256, PNG CRC and inflate')
 const js=read('desktop-test/theme.js').replace(/___(STYLES|PET|MEDIA)_MODULE___;/g,(_,k)=>read('desktop-test/theme-'+k.toLowerCase()+'.js')).replace('___VIDEO_CACHE_MODULE___',()=>read('desktop-test/theme-video-cache.js')).replace('___SCENE_LAYER_MODULE___',()=>read('desktop-test/theme-scene.js')).replace('___POWER_MODULE___',()=>read('desktop-test/theme-power.js')).replace('___PET_LAYOUT_MODULE___',()=>read('desktop-test/theme-pet-layout.js')).replace('___SCENE_SETTINGS_MODULE___',()=>read('desktop-test/theme-scene-settings.js')).replace('___MIRRORS_MODULE___',()=>read('desktop-test/theme-mirrors.js')).replace('___PAINTER_MODULE___',()=>read('desktop-test/theme-painter.js')).replace('___SPRITES_MODULE___',()=>read('desktop-test/theme-sprites.js')).replace('___USAGE_MODULE___',()=>read('desktop-test/theme-usage.js')).replace('___QUOTA_MODULE___',quota).replace('___ASSETS___',JSON.stringify(urls))
 assert(!/___[A-Z]+_MODULE___/.test(js)&&!js.includes('___USAGE_MODULE___')&&!js.includes('___QUOTA_MODULE___')&&!js.includes('___ASSETS___'))
 new Function(js)
 if(process.argv.includes('--preview')){
  const dir=p.join(root,'dist','preview')
  fs.mkdirSync(dir,{recursive:true})
  const offline=js.replace("location.protocol!=='app:'||location.hostname!=='-'", "location.protocol!=='file:'")
  fs.writeFileSync(p.join(dir,'theme.js'),offline)
  const template=read('tests/preview.html')
  fs.writeFileSync(p.join(dir,'test.html'),template)
  // No user data in the release or the generated smoke test.
  const now=Date.now(),fixture={at:now,limits:[],rows:[{day:new Date().toISOString().slice(0,10),sid:1,model:'sample',a:[200,100,30,4],n:1,messages:1}],recent:[],hours:[],cost:[],windows:[],labels:{}}
  for(let i=0;i<5;i++)fixture.recent.push({task:5-i,round:5-i,t:now,n:1,a:[200,100,30,4],cost:{n:3,estimated:[8,4,2,0,0][i],observed:[14,5,2,0,1][i],unknown:[6,1,0,0,1][i],boundary:0,reasons:i===0?{'含自动审核':3,'缺少紧邻快照的调用':3}:[1,4].includes(i)?{'缺少紧邻快照的调用':1}:{}}})
  const setup='<script>const original=Element.prototype.attachShadow;Element.prototype.attachShadow=function(o){const r=original.call(this,o);if(o.mode==="closed")window.panelRoot=r;return r};const fixture='+JSON.stringify(fixture)+'</script>'
  fs.writeFileSync(p.join(dir,'integration.html'),template.split('<script src="theme.js">')[0]+setup+'<script src="theme.js"></script><script src="integration.js"></script></body></html>')
  fs.writeFileSync(p.join(dir,'integration.js'),read('tests/integration.js'))
 }
 assert.deepEqual(q.collect(['每周剩余 ３０％，5 小时剩余 81.5%']),[['5 小时',81.5],['每周',30]])
 assert.deepEqual(q.collect(['5-hour 0% left','Weekly 100% remaining']),[['5 小时',0],['每周',100]])
 for(const v of ['weekly 45% used','每周剩余 101%','每周剩余 -1%','5h 10% used, weekly 80% left','weekly remaining 50% 12%'])assert.deepEqual(q.parse(v),[])
 assert.deepEqual(q.collect(['weekly 10% left','weekly 20% left']),[])
 const now=2000000,row={minutes:300,t:now-1000,reset:2100,used:34.1}
 assert.equal(q.snapshots([row],now)[0][1],65.9)
 for(const x of [{t:now-900000},{reset:2000},{t:now+1}])assert.deepEqual(q.snapshots([{...row,...x}],now),[])
 const {vector,reconcile}=require('../WallpaperStudio/tokens.cjs')
 const usage={input_tokens:80,cached_input_tokens:60,output_tokens:12,reasoning_output_tokens:5}
 const a=vector(usage)
 assert.deepEqual(a,[80,60,12,5])
 for(const x of [{input_tokens:-1},{output_tokens:undefined},{cached_input_tokens:81},{output_tokens:NaN}])assert.equal(vector({...usage,...x}),null)
 function check(events,expected){
  const log=events.map((e,i)=>({f:{id:'test'},e:{t:i,...e}}))
  reconcile(log)
  assert.deepEqual(log.filter(r=>r.tokens).map(r=>r.tokens),expected)
 }
 check([{sum:a},{sum:a},{sum:[100,62,19,6]}],[[20,2,7,1]])
 check([{sum:a,last:a},{sum:a,last:a},{sum:[4,0,1,0],last:[4,0,1,0]}],[a,[4,0,1,0]])
 check([{sum:a},{sum:[3,0,1,0]}],[])
 check([{detail:true,response:'x',last:a},{detail:true,response:'x',last:a}],[a])
 const dir=fs.mkdtempSync(p.join(__dirname,'fixture-')),sessions=p.join(dir,'sessions'),file=p.join(sessions,'mock.jsonl')
 fs.mkdirSync(sessions)
 try{
  let n=0
  const add=(type,payload)=>fs.appendFileSync(file,JSON.stringify({timestamp:new Date(now+1000*n++).toISOString(),type,payload})+'\n')
  const msg=(type,turn_id,body)=>add('event_msg',{type,turn_id,...body})
  const {collect}=require('../WallpaperStudio/usage.cjs')
  add('session_meta',{id:'session'})
  msg('task_started','a')
  msg('token_count','a',{info:{last_token_usage:usage}})
  msg('task_complete','a')
  assert.equal(collect(dir).quality.snapshot,1)
  msg('task_started','b')
  for(let i=0;i<2;i++)add('token_usage_record',{response_id:'r',turn_id:'b',usage})
  msg('token_count','b',{info:{last_token_usage:usage},rate_limits:{primary:{window_minutes:300,used_percent:20,resets_at:3000}}})
  msg('task_complete','b')
  for(let i=0;i<2;i++){
   const data=collect(dir)
   assert.equal(data.rows.reduce((s,g)=>s+g.a[0]+g.a[2],0),184)
   assert.equal(data.limits[0].used,20)
   assert.equal(data.recent.length,2)
   assert.equal(data.quality.detail,1)
   assert.equal(data.quality.snapshot,1)
  }
  const snapshot=used=>msg('token_count','c',{rate_limits:{primary:{window_minutes:300,used_percent:used,resets_at:3000}}})
  msg('task_started','c')
  snapshot(20);snapshot(20);snapshot(20)
  add('token_usage_record',{response_id:'third',turn_id:'c',model:'test',usage})
  snapshot(21);snapshot(22)
  msg('task_complete','c')
  const measured=collect(dir)
  const cost=measured.recent.find(x=>x.round===3).cost
  assert.equal(cost.n,4)
  assert.equal(cost.observed,2)
  assert.equal(cost.estimated,1)
  assert.equal(cost.reasons['没有匹配调用'],1)
  await checkPanel(measured)
  const review=p.join(sessions,'review.jsonl')
  try{
   const lines=[['session_meta',{id:'review',thread_source:'guardian_review'}],['event_msg',{type:'token_count',info:{last_token_usage:usage}}],['event_msg',{type:'task_started',turn_id:'review-turn'}],['response_item',{text:'x'.repeat(3000000)}],['compacted',{text:'x'.repeat(3000000)}]]
   fs.writeFileSync(review,lines.map(([type,payload],ordinal)=>JSON.stringify({timestamp:new Date(now+ordinal).toISOString(),ordinal,type,payload})).join('\n')+'\n')
   const result=collect(dir)
   assert.equal(result.errors,0)
   assert.equal(result.quality.snapshot,1)
   assert.equal(result.quality.uncertain,1)
   assert.equal(result.rows.reduce((s,g)=>s+g.a[0]+g.a[2],0),276)
   fs.appendFileSync(review,JSON.stringify({type:'token_usage_record',payload:{data:'x'.repeat(3000000)}})+'\n')
   assert.equal(collect(dir).errors,1)
  }finally{fs.unlinkSync(review)}
 }finally{fs.unlinkSync(file);fs.rmdirSync(sessions);fs.rmdirSync(dir)}
 console.log('PASS: assembled theme, quota, stale data, counters, incremental JSONL and mixed turns')
}
tests().catch(e=>{console.error(e);process.exitCode=1})
