const http=require('http'),fs=require('fs'),cp=require('child_process'),path=require('path')
async function run(createPainter){
 const frame=()=>new Promise(r=>requestAnimationFrame(r))
 const source=new Image();source.src='/pic';await source.decode()
 const surface=document.createElement('canvas');surface.width=1306;surface.height=871
 const ctx=surface.getContext('2d')
 const generate=quality=>Array.from({length:38},(_,i)=>{
  ctx.drawImage(source,-i*2,0,1385,871)
  return surface.toDataURL('image/jpeg',quality).split(',')[1]
 })
 const original=generate(.68),balanced=generate(.60)
 const results=[]
 for(const modern of [false,true,true,false]){
  const frames=modern?balanced:original
  const canvas=document.createElement('canvas');document.body.append(canvas)
  const times=[]
  let resolve,draws=0
  const painter=createPainter({visible:()=>true,commit:()=>{draws++;resolve()}})
  for(let i=0;i<38;i++){
   await frame()
   const start=performance.now()
   await new Promise(done=>{
    resolve=done
    painter.push(canvas,frames[i])
   })
   if(i>=4)times.push(performance.now()-start)
  }
  ctx.drawImage(canvas,0,0)
  const pixel=ctx.getImageData(600,510,1,1).data
  if(!pixel[0]&&!pixel[1]&&!pixel[2])throw Error('blank')
  {
   if(draws!==38||!painter.stats())throw Error('count or stats')
   painter.push(canvas,frames.at(-1))
   if(painter.busy())throw Error('duplicate')
   painter.push(canvas,frames[0]);painter.suspend()
   await frame();await frame()
   if(draws!==38||painter.stats()||painter.busy())throw Error('stale')
   await new Promise(done=>{resolve=done;painter.push(canvas,frames.at(-1))})
   if(draws!==39)throw Error('resume')
   painter.reset()
  }
  results.push([modern?'Q60':'Q68',times.length,+(times.reduce((a,b)=>a+b)/times.length).toFixed(2),times.sort((a,b)=>a-b)[16],Array.from(pixel)])
  canvas.remove()
 }
 // Feed a synthetic 24 FPS stream independently of Wallpaper Engine.
 const canvas=document.createElement('canvas')
 document.body.append(canvas)
 let draws=0
 const live=createPainter({visible:()=>true,commit:()=>draws++})
 const start=performance.now()
 for(let i=0;i<240;i++){
  await new Promise(done=>setTimeout(done,Math.max(0,start+i*1000/24-performance.now())))
  live.push(canvas,original[i%original.length])
 }
 await new Promise(done=>setTimeout(done,Math.max(0,start+10000-performance.now())))
 const seconds=(performance.now()-start)/1000
 results.push(['24fps',draws,+(draws/seconds).toFixed(2),live.stats()])
 live.reset();canvas.remove()
 return results
}
const page='<body><img hidden src="/wait"><script>('+run.toString()+')('+fs.readFileSync('desktop-test/theme-painter.js','utf8')+').then(x=>fetch("/done",{method:"POST",body:JSON.stringify(x)})).catch(e=>fetch("/done",{method:"POST",body:String(e)}))</script>'
let wait,chrome
const server=http.createServer((req,res)=>{
 if(req.url==='/pic'){res.setHeader('Content-Type','image/png');return res.end(fs.readFileSync('assets/night.png'))}
 if(req.url==='/wait'){wait=res;return}
 if(req.url==='/done'&&req.method==='POST'){
  let s='';req.on('data',b=>s+=b);req.on('end',()=>{console.log(s.slice(0,900));if(!s.startsWith("[["))process.exitCode=1;res.end();wait?.end();server.close()});return
 }
 if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end(page)}
 res.writeHead(404);res.end()
})
server.listen(0,'127.0.0.1',()=>{
 chrome=cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--no-first-run','--disable-extensions','--disable-background-networking','--user-data-dir='+path.resolve('dist/painter-profile'),'--dump-dom','http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true,stdio:'ignore'})
 const timer=setTimeout(()=>{wait?.end();server.close();chrome.kill();process.exitCode=1},45000)
 chrome.on('exit',()=>{clearTimeout(timer);server.close()})
})