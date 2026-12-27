(function createSceneLayer({createPainter,options,state,commit}){
 let image=null,shown=0,fit='cover',zoom=100
 function layout(){
  if(!image)return
  const transform=zoom===100?'none':'scale('+(zoom/100)+')'
  image.style.cssText='position:absolute!important;inset:0!important;display:block!important;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-position:center!important;object-fit:'+fit+'!important;transform:'+transform+'!important;pointer-events:none!important;background:#10121d'
 }
 const painter=createPainter({
  visible:()=>!state().paused&&!!state().layer,
  commit(canvas,mirror){
   const {layer}=state()
   if(canvas.parentNode!==layer){layer.style.overflow='hidden';layer.append(canvas)}
   commit(++shown,mirror)
  }
 })
 function view(mode,scale,measure=false){
  if(fit!==mode||zoom!==scale){fit=mode;zoom=scale;layout()}
  const {layer,paused}=state()
  if(measure&&paused)return 'paused'
  if(measure&&painter.busy())return 'busy'
  if(measure&&layer&&image&&shown){
   const w=layer.clientWidth,h=layer.clientHeight
   if(w&&h){
    const ratio=image.width*h/(image.height*w)
    const size=Math.round(w*devicePixelRatio)+'×'+Math.round(h*devicePixelRatio)
    const desc='视图 '+size+' · 等比铺满需 '+(Math.max(ratio,1/ratio)*100).toFixed(1)+'%'
    return [shown,desc,document.hasFocus()?'front':'idle',options.profile,options.capture,painter.stats()].join('|')
   }
  }
  return shown
 }
 function frame(data){
  const {paused,ready,layer}=state()
  if(paused)return 'scene:paused'
  if(!ready||!layer)return 'scene:starting'
  if(painter.busy())return 'scene:busy'
  if(!image){
   image=document.createElement('canvas')
   image.setAttribute('aria-hidden','true');layout()
  }
  return painter.push(image,data)
 }
 function detach(){
  const old=image
  painter.reset();shown=0;image=null
  return old
 }
 return {view,frame,suspend:painter.suspend,detach,clear:()=>detach()?.remove(),get image(){return image},get shown(){return shown}}
})
