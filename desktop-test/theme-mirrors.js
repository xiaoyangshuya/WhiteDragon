(function createMirrors(state){
 // Each mirror uses the existing decoded image, scene or video, never a second player.
 const mirrors=new Map()
 const drawn=new WeakMap()
 let mirrorTask=0,mirrorVideo=null,lastMirror=-Infinity,lastMedia=-1,mirrorEpoch=0
 function cancelMirror(){
   mirrorEpoch++
   if(mirrorVideo)mirrorVideo.cancelVideoFrameCallback?.(mirrorTask)
   else clearTimeout(mirrorTask)
   mirrorVideo=null;mirrorTask=0;lastMedia=-1;lastMirror=-Infinity
 }
 function followVideo(v){
   const {quiet,disposed,frozen}=state()
   if(frozen||mirrorTask||v.paused||!mirrors.size||document.hidden||quiet||disposed)return
   const epoch=mirrorEpoch
   const next=(now,meta)=>{
     if(epoch!==mirrorEpoch)return
     mirrorTask=0;mirrorVideo=null
     const {libraryMedia,quiet,disposed,frozen}=state()
     if(frozen||v!==libraryMedia||disposed)return
     if(quiet||document.hidden||v.paused||!mirrors.size)return
     const time=meta?.mediaTime??v.currentTime,period=document.hasFocus()?65:165
     if(now-lastMirror>=period && time!==lastMedia){
       lastMirror=now;lastMedia=time;drawMirrors(true)
     }else followVideo(v)
   }
   if(v.requestVideoFrameCallback && v.cancelVideoFrameCallback){
     mirrorVideo=v;mirrorTask=v.requestVideoFrameCallback(next)
   }else mirrorTask=setTimeout(()=>next(performance.now()),document.hasFocus()?67:167)
 }
 function removeMirror(host,c){
   c.remove();host.removeAttribute('data-wd-mirror');mirrors.delete(host)
 }
 function clearMirrors(){
   cancelMirror()
   for(const [host,c] of mirrors)removeMirror(host,c)
 }
 function drawMirrors(newVideoFrame=false){
   const {quiet,disposed,frozen,hold,shownFrames,sceneImage,libraryMedia}=state()
   if(!mirrors.size||quiet||document.hidden||disposed)return
   const source=hold||(shownFrames&&sceneImage)||libraryMedia
   if(!source)return
   if(frozen&&source.tagName==='VIDEO'&&newVideoFrame===true)return
   const w=source.videoWidth||source.naturalWidth||source.width
   const h=source.videoHeight||source.naturalHeight||source.height
   if(w&&h&&!(source.tagName==='VIDEO'&&source.readyState<2)){
     for(const [host,c] of mirrors){
       if(!host.isConnected){removeMirror(host,c);continue}
       const sw=Math.min(w,h*c.width/c.height),sh=Math.min(h,w*c.height/c.width)
       const stamp=source.tagName==='VIDEO'?source.currentTime:source===sceneImage?shownFrames:source.tagName==='IMG'?source.currentSrc:null
       const prev=drawn.get(c)
       const sameSource=prev?.source===source&&prev.w===c.width&&prev.h===c.height
       if(sameSource&&((frozen&&source.tagName==='VIDEO')||(newVideoFrame!==true&&stamp!=null&&prev.stamp===stamp)))continue
       try{c.getContext('2d').drawImage(source,(w-sw)/2,(h-sh)/2,sw,sh,0,0,c.width,c.height);if(stamp!==null)drawn.set(c,{source,stamp,w:c.width,h:c.height});else drawn.delete(c)}catch{}
     }
   }
   if(!frozen&&source.tagName==='VIDEO')followVideo(source)

 }
 function syncMirrors(){
   const {sideKey,libraryMedia,quiet,night,sceneImage,shownFrames,profile}=state()
   if(sideKey!=='follow'||!libraryMedia||quiet){clearMirrors();return}
   for(const [host,c] of mirrors)if(!host.matches('[data-wd-side]')||!host.isConnected)removeMirror(host,c)
   for(const host of document.querySelectorAll('[data-wd-side]')){
     if(!host.clientWidth||!host.clientHeight)continue
     let c=mirrors.get(host)
     if(!c){
       c=document.createElement('canvas');c.setAttribute('data-wd-layer','');c.setAttribute('aria-hidden','true')
       host.setAttribute('data-wd-mirror',getComputedStyle(host).position==='static'?'relative':'positioned')
       c.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none'
       mirrors.set(host,c)
     }
     const cap=profile==="saver"?540:profile==="balanced"?720:1080
     const h=Math.min(shownFrames&&sceneImage?.height?Math.min(cap,sceneImage.height):1080,Math.round(host.clientHeight*devicePixelRatio)),w=Math.max(1,Math.round(h*host.clientWidth/host.clientHeight))
     if(c.width!==w||c.height!==h){c.width=w;c.height=h}
     const opacity=night?'0.43':'0.36'
     if(c.style.opacity!==opacity)c.style.opacity=opacity
     if(c.parentNode!==host)host.prepend(c)
   }
   drawMirrors()
 }
 return {drawMirrors,cancelMirror,clearMirrors,syncMirrors}
})
