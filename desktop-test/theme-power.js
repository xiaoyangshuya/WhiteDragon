(function createPowerPolicy({enabled,onChange,delay=1500}){
 // Only top-level window focus matters. Switching between controls must not pause playback.
 let timer=null,frozen=false,closed=false
 function transition(next){
  if(frozen===next)return
  frozen=next
  onChange()
 }
 function sync(){
  if(closed)return
  if(!enabled()||document.hasFocus()){
   clearTimeout(timer);timer=null
   transition(false)
  }else if(!frozen&&timer===null){
   timer=setTimeout(()=>{
    timer=null
    if(!closed&&enabled()&&!document.hasFocus())transition(true)
   },delay)
  }
 }
 function stopVideo(v){
  return frozen&&v?.tagName==='VIDEO'&&(v.muted||v.volume===0)
 }
 function dispose(){
  closed=true
  clearTimeout(timer);timer=null
  window.removeEventListener('blur',sync)
  window.removeEventListener('focus',sync)
  document.removeEventListener('visibilitychange',sync)
 }
 window.addEventListener('blur',sync)
 window.addEventListener('focus',sync)
 document.addEventListener('visibilitychange',sync)
 sync()
 return {sync,dispose,stopVideo,get frozen(){return frozen}}
})
