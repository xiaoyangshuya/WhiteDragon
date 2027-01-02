const http=require('node:http'),fs=require('node:fs'),p=require('node:path'),cp=require('node:child_process'),{randomBytes}=require('node:crypto'),{scan,type}=require('./library.cjs')
const test=process.argv.includes('--test'),base=test?process.argv[3]:p.dirname(__dirname),dir=p.join(base,'WallpaperStudio'),port=test?48734:48766
const origin='http://127.0.0.1:'+port,token=()=>randomBytes(24).toString('hex'),key=token()
const path=n=>p.join(dir,n)
function read(n){try{return fs.readFileSync(path(n),'utf8').trim()}catch{return ''}}
function write(n,s){fs.writeFileSync(path(n+'.tmp'),s);fs.renameSync(path(n+'.tmp'),path(n))}
function open(k){
 if(!/^[a-f0-9]{48}$/.test(k))return
 const url=origin+'/#'+k
 const edge=p.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe')
 const child=fs.existsSync(edge)?cp.spawn(edge,['--app='+url],{detached:true,stdio:'ignore'}):cp.spawn('explorer.exe',[url],{detached:true,stdio:'ignore'})
 child.unref()
}
let active=read('selected'),lib,media,last=Date.now(),current=''
const source=base,sideDir=p.join(source,'侧边栏')
function sides(){
 if(!fs.existsSync(sideDir))return []
 return fs.readdirSync(sideDir,{withFileTypes:true}).filter(d=>d.isFile()&&type(d.name)?.startsWith('image/')&&fs.statSync(p.join(sideDir,d.name)).size<=16000000).map(d=>d.name)
}
const videoKeys=new Map()
function select(id,native=false){
 const item=lib.items.find(x=>x.id===id)
 if(id&&!(item?.file||item?.cover))return false
 if(native&&(!item?.nativeId||!item.cover))return false
 const f=item?.file||item?.cover
 if(current.startsWith('image ')){const old=current.slice(6);setTimeout(()=>media.delete(old),15000).unref()}
 if(f&&type(f).startsWith('video/')){
  const st=fs.statSync(f),stamp=st.size+'-'+st.mtimeMs,prev=videoKeys.get(f)
  if(!prev||prev.stamp!==stamp){
    if(prev) {const old=prev.key;setTimeout(()=>media.delete(old),15000).unref()}
    videoKeys.set(f,{stamp,key:token()})
  }
  current='video '+videoKeys.get(f).key
 }else current=f?'image '+token():''
 if(f)media.set(current.split(' ')[1],f)
 write('native',native?current.slice(6)+' '+item.nativeId:'');write('selected',id);write('active',current);active=id
 return true
}
function refresh(){
 const next=scan(source),map=new Map()
 for(const x of next.items)for(const field of ['cover','file'])if(x[field]){
  const k=token();map.set(k,x[field]);x[field+'Url']='/m/'+k
 }
 lib=next;media=map
 const nativeId=read('native').split(' ')[1]
 if(!select(active,!!nativeId&&lib.items.some(i=>i.id===active&&i.nativeId===nativeId))&&!select(active))select('')
}
// Only opt in for the bridge's current MP4. Keep the ordinary media endpoint intact.
let virtual=null
function sendSegment(req,res,f){
 if(req.headers['x-dragon-fragments']!=='1'||req.url!=='/m/'+current.slice(6)||type(f)!=='video/mp4')return false
 const m=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range||'')
 if(!m)return false
 const pos=Number(m[1])
 if(!virtual||virtual.key!==current){
   virtual={key:current}
   const size=fs.statSync(f).size
   if(size>=8388608&&size<=629145600){
     try{virtual.plan=require('./fragments.cjs').plan(f)}catch{}
   }
 }
 const plan=virtual.plan
 if(!plan)return false
 const n=Math.min(plan.length-1,Number(m[2]))-pos+1
 const bytes=plan.range(pos,n)
 res.writeHead(206,{'Content-Type':'video/mp4','Content-Range':'bytes '+pos+'-'+(pos+n-1)+'/'+plan.length,'Content-Length':n,'X-Dragon-Codecs':plan.codecs})
 res.end(bytes);return true
}

function stream(req,res,f){
 if(sendSegment(req,res,f))return
 const size=fs.statSync(f).size
 let start=0,end=size-1
 const range=req.headers.range
 if(range){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range)
  if(m){start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));if(m[1]&&m[2])end=Math.min(end,Number(m[2]))}
  if(!m||start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}
  res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
 }
 res.writeHead(range?206:200,{'Content-Type':type(f),'Accept-Ranges':'bytes','Content-Length':end-start+1})
 if(req.method==='HEAD'||!size)return res.end()
 const file=fs.createReadStream(f,{start,end})
 res.on('close',()=>file.destroy());file.on('error',()=>res.destroy());file.pipe(res)
}
function status(){
 const file=path('heartbeat')
 const live=fs.existsSync(file)&&Date.now()-fs.statSync(file).mtimeMs<15000
 return {active,view:read('view')||'cover 100',fps:live&&read('heartbeat')==='scene:playing'&&fs.existsSync(path('frames'))&&Date.now()-fs.statSync(path('frames')).mtimeMs<10000?read('frames'):'',side:read('sidebar'),live,report:live?read('heartbeat'):''}
}
let worker,workerStamp='',running
function usageStamp(){
 try{return ['usage.cjs','tokens.cjs'].map(n=>fs.statSync(p.join(__dirname,n)).mtimeMs).join(':')}catch{return ''}
}
function stats(){
 if(running)return running
 const stamp=usageStamp()
 if(worker&&stamp&&stamp!==workerStamp){
  try{worker.terminate().catch(()=>{})}catch{}
  worker=null
 }
 if(!worker){
  worker=new (require('node:worker_threads').Worker)(p.join(__dirname,'usage.cjs'))
  worker.unref()
  workerStamp=stamp
 }
 const w=worker
 running=new Promise(resolve=>{
   function finish(value){
     clearTimeout(timer);w.off('error',fail);w.off('message',finish)
     running=null;resolve(value)
   }
   function fail(){worker=null;workerStamp='';w.terminate();finish({failed:true})}
   const timer=setTimeout(fail,14000)
   w.once('error',fail);w.once('message',finish);w.postMessage('read')
 })
 return running
}
const server=http.createServer((req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store')
 const fail=(n=403)=>{res.writeHead(n);res.end()}
 let inline=false
 const json=v=>{
  if(inline)v={...status(),sides:sides(),items:lib.items.filter(x=>x.cover||x.file).map(x=>({id:x.id,title:x.title,kind:x.kind,native:!!(x.nativeId&&x.cover),file:!!x.file}))}
 res.setHeader('Content-Type','application/json');res.end(JSON.stringify(v))}
 try{
  if(req.headers.host!==origin.slice(7))return fail()
  let u=req.url
  if(['GET','HEAD'].includes(req.method)){
   if(media.has(u.slice(3))&&u.startsWith('/m/'))return stream(req,res,media.get(u.slice(3)))
   const name=new Map([['/','index.html'],['/app.js','app.js'],['/style.css','style.css']]).get(u)
   if(name){
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    res.setHeader('Content-Type',({'/':'text/html','/app.js':'application/javascript','/style.css':'text/css'})[u]+'; charset=utf-8')
    return res.end(fs.readFileSync(p.join(__dirname,name)))
   }
  }
  if(req.headers['x-studio']!==key||req.method!=='POST'||req.headers.origin!==origin)return fail()
  last=Date.now()
  if(u==='/panel/usage')return stats().then(data=>{if(!res.destroyed)json(data)})
  if(u.startsWith('/panel/')){inline=true;u=u.slice(6);if(u==='/folder')return fail()}
  if(u==='/shutdown'){json({ok:true});setTimeout(()=>process.exit(0),60).unref();return}
  if(u==='/status')return json(status())
  if(u==='/list'||u==='/scan'){
   if(u==='/scan')refresh()
   return json({...status(),roots:lib.roots,sides:sides(),items:lib.items.map(({file,cover,...x})=>x)})
  }
  if(/^\/apply\/([a-f0-9]{24})?$/.test(u)&&select(u.slice(7)))return json(status())
  if(/^\/native\/[a-f0-9]{24}$/.test(u)&&select(u.slice(8),true))return json(status())
  if(/^\/view\/(cover|contain|fill)\/(1[0-4][0-9]|150)$/.test(u)){write('view',u.slice(6).replace('/',' '));return json(status())}
  if(u.startsWith('/side/')){
   const name=decodeURIComponent(u.slice(6))
   if(name&&name!=='follow'&&!sides().includes(name))return fail(404)
   write('sidebar',name);return json(status())
  }
  if(!test&&u==='/folder'){cp.spawn('explorer.exe',[p.join(source,'我的壁纸')],{stdio:'ignore'}).unref();return json({})}
  fail(404)
 }catch{if(res.headersSent)res.destroy();else fail(500)}
})
const silent=test||process.argv[2]!=='--manual'
server.on('error',async e=>{
 if(e.code==='EADDRINUSE'&&!test){
  for(let i=0;i<15;i++){
   const k=read('session')
   try{const r=await fetch(origin+'/status',{method:'POST',headers:{origin,'x-studio':k},signal:AbortSignal.timeout(800)})
    if(r.ok){if(!silent)open(k);return}
   }catch{}
   await new Promise(r=>setTimeout(r,250))
  }
 }
 write('error.log',String(e));process.exitCode=1
})
server.listen(port,'127.0.0.1',()=>{
 refresh();write('session',key);if(!test)write('startup.log',new Date().toISOString()+' '+(silent?'embedded':'manual'))
 if(!silent&&!test)open(key)
 if(!test){
  let lastTick=Date.now(),deadTicks=0
  setInterval(()=>{
   const now=Date.now()
   // Give the host time to rewrite heartbeat after sleep/wake jumps.
   if(now-lastTick>90000){lastTick=now;last=now;deadTicks=0;return}
   lastTick=now
   if(now-last<=120000||status().live){deadTicks=0;return}
   if(++deadTicks>=3)process.exit(0)
  },30000)
 }
})

