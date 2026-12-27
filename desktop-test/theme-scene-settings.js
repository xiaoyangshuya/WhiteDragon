(function sceneSettings(node,effects,onChange){
 const rateChoice=node('select',node('label',effects,'Scene 帧率上限'),'','wd-cadence')
 const fastCapture=node('input',node('label',effects,'前台使用 Windows 图形捕获'),'','wd-wgc')
 fastCapture.type='checkbox'
 fastCapture.checked=true
 try{fastCapture.checked=localStorage.getItem('wd.wgc.v1')!=='off'}catch{}
 fastCapture.onchange=()=>{try{localStorage.setItem('wd.wgc.v1',fastCapture.checked?'auto':'off')}catch{}}
 node('small',effects,'均衡和流畅档生效，可能增加显存和内存。取不到画面时自动回退，关闭可始终使用兼容取帧。')
 const freeze=node('input',node('label',effects,'失焦后暂停动态壁纸'),'','wd-freeze')
 freeze.type='checkbox'
 freeze.checked=true
 try{freeze.checked=localStorage.getItem('wd.freeze.v1')!=='off'}catch{}
 freeze.onchange=()=>{
   try{localStorage.setItem('wd.freeze.v1',freeze.checked?'on':'off')}catch{}
   syncCadence();onChange()
 }
 node('small',effects,'失焦 1.5 秒后保留原生场景或静音视频的最后一帧。切回窗口自动继续，有声视频不受此选项影响。')
 const rateHint=node('small',effects)
 const profiles={balanced:[18,6],smooth:[24,8],saver:[10,4]}
 for(const [value,label] of [['balanced','均衡 · 18 fps'],['smooth','流畅 · 24 fps'],['saver','节能 · 10 fps']]){
   node('option',rateChoice,label).value=value
 }
 let cadence='balanced'
 try{
   const v=localStorage.getItem('wd-scene-cadence-v1')
   if(Object.hasOwn(profiles,v))cadence=v
 }catch{}
 function syncCadence(){
   rateChoice.value=cadence
   rateHint.textContent='前台 '+profiles[cadence][0]+' fps'+(freeze.checked?'，失焦后暂停原生场景':'，失焦 '+profiles[cadence][1]+' fps')+'。这是取帧上限，实际帧率也受 Wallpaper Engine 的 FPS 设置限制。流畅档保留较高 JPEG 画质，隐藏后暂停。'
 }
 rateChoice.onchange=()=>{
   if(!Object.hasOwn(profiles,rateChoice.value))return
   cadence=rateChoice.value;syncCadence();onChange()
   try{localStorage.setItem('wd-scene-cadence-v1',cadence)}catch{rateHint.textContent+=' 仅本次有效。'}
 }
 syncCadence()
 return {get freeze(){return freeze.checked},get profile(){return cadence},get capture(){return fastCapture.checked?'auto':'compat'}}
})
