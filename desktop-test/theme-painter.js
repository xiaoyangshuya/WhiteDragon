(function createScenePainter({visible,commit,now=()=>performance.now()}){
 let active=null,previous=null,renderer=null,lastMirror=-Infinity
 let preferBitmap=typeof createImageBitmap==='function'&&typeof Uint8Array.fromBase64==='function'
 let samples=0,elapsed=0,payload=0,summary=''
 const legacy=new Image()
 legacy.decoding='async'
 function suspend(){
  active=null;previous=null;lastMirror=-Infinity
  samples=elapsed=payload=0;summary=""
  legacy.onload=legacy.onerror=null;legacy.removeAttribute('src')
 }
 function reset(){suspend();renderer=null}
 function present(job,image,bitmap){
  try{
   if(active!==job||!visible())return
   const {canvas,data}=job
   const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height
   if(!w||!h)return
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   if(renderer?.canvas!==canvas){
    const swap=bitmap&&canvas.getContext('bitmaprenderer',{alpha:false})
    renderer={canvas,swap,ctx:swap?null:canvas.getContext('2d',{alpha:false})}
   }
   if(renderer.swap)renderer.swap.transferFromImageBitmap(image)
   else renderer.ctx.drawImage(image,0,0)
   const t=now(),mirror=t-lastMirror>=(document.hasFocus()?95:200)
   if(mirror)lastMirror=t
   commit(canvas,mirror)
   if(active!==job)return
   elapsed+=now()-job.start;payload+=data.length
   if(++samples===30){
    summary='解码至提交 '+(elapsed/samples).toFixed(1)+' ms · Base64 '+(payload/samples/1024).toFixed(1)+' KiB/帧'
    samples=elapsed=payload=0
   }
   previous=data
  }finally{
   if(bitmap)image.close()
   if(active===job)active=null
  }
 }
 function decodeLegacy(job){
  legacy.onload=()=>{if(active===job)present(job,legacy,false)}
  legacy.onerror=()=>{if(active===job)active=null}
  legacy.src='data:image/jpeg;base64,'+job.data
 }
 async function decode(job){
  let bitmap
  try{
   const bytes=Uint8Array.fromBase64(job.data)
   bitmap=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}))
  }catch{
   if(active!==job)return
   if(renderer?.swap){active=null;return}
   preferBitmap=false;decodeLegacy(job);return
  }
  present(job,bitmap,true)
 }
 function push(canvas,data){
  if(active)return 'scene:busy'
  if(previous===data&&renderer?.canvas===canvas&&canvas.isConnected)return 'scene:playing'
  const job=active={canvas,data,start:now()}
  if(preferBitmap)decode(job).catch(()=>{if(active===job)active=null})
  else decodeLegacy(job)
  return 'scene:playing'
 }
 return {push,reset,suspend,stats:()=>summary,busy:()=>active!==null}
})