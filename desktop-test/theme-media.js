 function wantFragments(){return fastSetting.checked&&typeof MediaSource==='function'&&typeof MediaSource.isTypeSupported==='function'}
 function requestBytes(){return (fragmentRequest?'frag:':'pull:')+received}
 function segmentStatus(){
   if(!flow)return libraryState
   if(flow.done)return libraryState
   if(document.hidden||quiet)return 'paused'
   if(received===total)return 'buffering'
   if(flow.queue.length>=6)return 'buffering'
   return requestBytes()
 }
 function closeSegments(){
   if(!flow)return
   const old=flow;flow=null
   old.video.onended=null;old.queue=[];old.chunks=[]
   if(old.sb)old.sb.onupdateend=old.sb.onerror=null
   old.source.onsourceopen=null
   clearTimeout(old.watch)
 }
 function fullFallback(){
   if(flow?.started)keepFrame()
   stopLibrary();fragmentRequest=false;fetching=true;libraryState='pull:0'
   playbackNote.textContent='分段播放不可用，正在加载原始视频…'
   return libraryState
 }
 function openSegments(codecs,size){
   const mime='video/mp4; codecs="'+codecs+'"'
   if(!MediaSource.isTypeSupported(mime))return false
   stopLibrary();fetching=false;total=size;fragmentRequest=true
   const source=new MediaSource(),v=libraryMedia=document.createElement('video')
   const f=flow={source,video:v,queue:[],chunks:[],started:false,done:false,trimmed:false}
   const fail=()=>{if(flow===f)fullFallback()}
   v.style.cssText='display:block;width:100%;height:100%;object-fit:cover;pointer-events:none'
   v.setAttribute('aria-hidden','true');setSound(v);v.playsInline=true;v.preload='auto'
   v.onerror=fail;libraryState='loading'
   v.onplaying=()=>{
     if(flow!==f)return
     f.started=true;clearTimeout(loadTimer);releaseHold();libraryState='playing'
     startShots(v)
     if(f.file)rememberVideo(libraryKey,f.file)
   }
   v.onended=()=>{
     if(flow!==f)return
     if(!f.file)return fail()
     if(f.trimmed||!v.buffered.length||v.buffered.start(0)>.15){keepFrame();installMedia('video/mp4',f.file)}
     else {v.currentTime=0;pauseLibrary()}
   }
   f.pump=()=>{
     if(flow!==f||!f.sb||f.sb.updating||f.done)return
     clearTimeout(f.watch)
     try{
       if(f.queue.length){
         try{f.sb.appendBuffer(f.queue[0]);f.queue.shift()}
         catch(e){
           if(e.name!=='QuotaExceededError'||!f.sb.buffered.length)throw e
           const cut=v.currentTime-3
           if(cut>f.sb.buffered.start(0)+1){f.trimmed=true;f.sb.remove(0,cut)}
           else if(v.readyState>=2||document.hidden||quiet)f.watch=setTimeout(f.pump,250)
           else throw e
         }
       }else if(received===total){
         source.endOfStream();f.done=true
         f.file=new Blob(f.chunks,{type:'video/mp4'});f.chunks=[]
         if(f.started)rememberVideo(libraryKey,f.file)
         playbackNote.textContent='分段已收齐 · '+(size/1048576).toFixed(1)+' MB'
       }
     }catch{fail()}
   }
   source.onsourceopen=()=>{
     if(flow!==f||f.sb)return
     try{f.sb=source.addSourceBuffer(mime);f.sb.onupdateend=f.pump;f.sb.onerror=fail;f.pump()}catch{fail()}
   }
   v.src=mediaUrl=URL.createObjectURL(source)
   refresh();pauseLibrary()
   return true
 }
 function segment(key,offset,size,mime,data,codecs){
   if(key!==libraryKey||!fragmentRequest||offset!==received)return 'loading'
   try{
     if(!offset&&!openSegments(codecs,size))return fullFallback()
     if(!flow||size!==total||!data)return fullFallback()
     const bytes=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),x=>x.charCodeAt(0))
     received+=bytes.length
     if(received>total)return fullFallback()
     flow.chunks.push(new Blob([bytes]));flow.queue.push(bytes)
     playbackNote.textContent=(flow.started?'边传边播':'正在缓冲')+' · '+Math.floor(100*received/total)+'% · '+(total/1048576).toFixed(1)+' MB'
     flow.pump()
     return segmentStatus()
   }catch{return fullFallback()}
 }

 let streaming=true
 function streamFallback(v){
   if(v!==libraryMedia||fetching)return
   streaming=false
   clearTimeout(loadTimer);v.onerror=v.onplaying=null
   v.pause();v.removeAttribute('src');v.load()
   fetching=true;fragmentRequest=wantFragments();parts=[];received=total=0;libraryState=requestBytes()
   playbackNote.textContent='按需播放不可用，正在兼容加载…'
 }

