// Run after node tests/render.cjs --preview. Isolated browser and synthetic focus events.
const http=require('node:http'),fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path')
async function run(){
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const send=(name,data)=>fetch('/'+name,{method:'POST',body:JSON.stringify(data)})
 const check=(value,message)=>{if(!value)throw Error(message)}
 const image=new Image();image.src='/pic';await image.decode()
 const surface=document.createElement('canvas')
 surface.width=1306;surface.height=871
 const ctx=surface.getContext('2d')
 const frames=Array.from({length:32},(_,i)=>{
  ctx.drawImage(image,-i*2,0,1385,871)
  return surface.toDataURL('image/jpeg',.60).split(',')[1]
 })
 const key='image '+'a'.repeat(48)
 const root=document.querySelector('#wd-settings').shadowRoot
 const freeze=root.querySelector('#wd-freeze')
 check(freeze?.checked,'default setting')
 __wdLibrary(key,true)
 __wdChunk(key,0,atob(frames[0]).length,'image/jpeg',frames[0])
 for(let i=0;i<100&&__wdLibrary(key,true)!=='loaded';i++)await sleep(20)
 check(__wdLibrary(key,true)==='loaded','preview')
 __wdSide('follow','')
 let number=0
 function tick(){
  if(__wdLibrary(key,true)==='scene:paused')return false
  const state=__wdFrame(frames[number%frames.length])
  check(state==='scene:playing'||state==='scene:busy',state)
  if(state==='scene:playing')number++
  return true
 }
 const view=()=>__wdView('cover',100,true)
 const count=()=>Number(String(view()).split('|')[0])
 const focus=value=>{window.isFront=value;window.dispatchEvent(new Event(value?'focus':'blur'))}
 async function pump(ms,period){
  const end=performance.now()+ms
  while(performance.now()<end){tick();await sleep(period)}
 }
 await pump(600,60)
 check(count()>1,'no frame')
 const main=document.querySelector('[data-wd-main]')
 check(main.hasAttribute('data-wd-opaque')&&getComputedStyle(main).backgroundImage==='none','covered background')
 check(getComputedStyle(main.querySelector('[data-wd-layer]>img')).visibility==='hidden','preview not covered')
 check(document.querySelector('[data-wd-mirror] canvas'),'no mirror')
 const results=[]
 for(const enable of [false,true,true,false]){
  focus(true)
  freeze.checked=enable;freeze.dispatchEvent(new Event('change'))
  await pump(550,60)
  const first=count()
  focus(false)
  await pump(2100,180)
  check((view()==='paused')===enable,'focus gate')
  const start=number
  await send('phase',{enable,round:results.length+1})
  await pump(12000,180)
  await send('phase',{})
  const submitted=number-start
  check(enable?submitted===0:submitted>40,'idle frame count '+submitted)
  if(enable)check(__wdFrame(frames[0])==='scene:paused','late frame')
  focus(true)
  const resumed=count()
  await pump(600,60)
  check(count()>resumed&&resumed>=first,'resume')
  results.push({enable,submitted,resumed:count()-resumed})
 }
 __wdLibrary('',false)
 check(!main.hasAttribute('data-wd-opaque'),'stale coverage')
 // Exercise the real video element, without a file, speakers or microphone.
 const mini=document.createElement('canvas')
 mini.width=160;mini.height=90
 const g=mini.getContext('2d'),stream=mini.captureStream(12)
 const recorder=new MediaRecorder(stream,{mimeType:'video/webm'})
 const chunks=[]
 recorder.ondataavailable=e=>chunks.push(e.data)
 const finish=new Promise(resolve=>recorder.onstop=resolve)
 recorder.start()
 for(let i=0;i<12;i++){
  g.fillStyle=i%2?'#5577aa':'#9999cc';g.fillRect(0,0,160,90);await sleep(90)
 }
 recorder.stop();await finish;stream.getTracks().forEach(t=>t.stop())
 const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer())
 const videoKey='video fixture'
 root.querySelector('#wd-fast').checked=false
 freeze.checked=true;freeze.dispatchEvent(new Event('change'))
 __wdLibrary(videoKey,false)
 __wdChunk(videoKey,0,bytes.length,'video/webm',btoa(String.fromCharCode(...bytes)))
 const video=main.querySelector('video')
 for(let i=0;i<80&&(!video.currentTime||video.paused);i++)await sleep(50)
 check(video.muted&&!video.paused&&video.currentTime>0,'muted playback')
 focus(false);await sleep(1800)
 check(video.paused,'muted video did not pause')
 focus(true);await sleep(400)
 check(!video.paused,'video did not resume')
 __wdOff()
 return results
}
const read=f=>fs.readFileSync(f,'utf8')
const profile=fs.mkdtempSync(path.resolve('dist/idle-test-'))
const state=path.resolve('dist/idle-state.json')
const template=read('tests/preview.html').split('<script src="theme.js">')[0]
const page=template+'<img hidden src="/wait"><script>window.isFront=true;document.hasFocus=()=>window.isFront</script><script src="/theme.js"></script><script>('+run.toString()+')().then(data=>fetch("/done",{method:"POST",body:JSON.stringify(data)})).catch(e=>fetch("/done",{method:"POST",body:String(e)}))</script>'
let wait,chrome,done=false
const server=http.createServer((req,res)=>{
 if(req.url==='/wait'){wait=res;return}
 if(req.url==='/pic'){res.setHeader('Content-Type','image/png');return res.end(fs.readFileSync('assets/night.png'))}
 if(req.url==='/theme.js'){
  res.setHeader('Content-Type','text/javascript')
  return res.end(read('dist/preview/theme.js').replace("location.protocol!=='file:'","location.origin!=="+JSON.stringify('http://127.0.0.1:'+server.address().port)))
 }
 if(req.url==='/'&&req.method==='GET'){res.setHeader('Content-Type','text/html');return res.end(page)}
 if(['/phase','/done'].includes(req.url)&&req.method==='POST'){
  let text=''
  req.on('data',b=>{if(text.length<1024)text+=b})
  req.on('end',()=>{
   if(req.url==='/phase'){
    try{fs.writeFileSync(state,JSON.stringify({...JSON.parse(text),pid:chrome.pid}))}catch{res.statusCode=400}
   }else{
    console.log(text.slice(0,1000));done=text.startsWith('[{')
    wait?.end();server.close()
   }
   res.end()
  });return
 }
 res.writeHead(404);res.end()
})
server.listen(0,'127.0.0.1',()=>{
 chrome=cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-background-networking','--disable-extensions','--window-size=1440,960','--user-data-dir='+profile,'--dump-dom','http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>{wait?.end();server.close();chrome.kill();process.exitCode=1},105000)
 chrome.on('exit',()=>{clearTimeout(timer);server.close();if(!done)process.exitCode=1})
})
