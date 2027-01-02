(()=>{
 if(location.protocol!=='app:'||location.hostname!=='-'||window.top!==window)return 'skip';
 if(globalThis.__wdStatus)return globalThis.__wdStatus();
 let disposed=false
 const petLayout=___PET_LAYOUT_MODULE___
 const createSprites=___SPRITES_MODULE___
 const imgs=___ASSETS___;
 const composer='[data-wd-main] :is([data-composer-body],[data-codex-composer-root]:not(:has([data-composer-body])))'
 const popup=':is([role="menu"],[data-radix-menu-content],[data-radix-popper-content-wrapper] > [role="listbox"],[data-radix-popper-content-wrapper] > [role="dialog"]:not([aria-modal="true"]))'
 ___STYLES_MODULE___;
 const defaults={napTime:120000,light:100,shade:100,glass:9,move:true,depth:100,quota:true,tone:0,pet:false,petBlink:true,nap:true,think:true,reply:true,petX:0.985,petY:0.83,size:100,pass:false,eco:false,blink:true}
 const prefs={...defaults},key='wd.local.appearance.v1'
 let saved=true
 try{
   const old=JSON.parse(localStorage.getItem(key)||'{}');prefs.napTime=old.napTime
   for(const [k,min,max] of [['light',65,135],['shade',40,110],['glass',0,50],['depth',0,160],['size',petLayout.min,petLayout.max]])
     if(Number.isInteger(old[k])&&old[k]>=min&&old[k]<=max)prefs[k]=old[k]
   for(const k of ['pass','eco','blink','petBlink','nap','think','reply'])if(typeof old[k]==='boolean')prefs[k]=old[k]
   if(typeof old.pet==='boolean')prefs.pet=old.pet
   for(const p of ['petX','petY'])if(Number.isFinite(old[p])&&old[p]>=0&&old[p]<=1)prefs[p]=old[p]
   if(Number.isInteger(old.tone))prefs.tone=old.tone; if(typeof old.quota==='boolean')prefs.quota=old.quota; if(typeof old.move==='boolean')prefs.move=old.move
 }catch{saved=false}
 const custom=document.createElement('style'),dock=document.createElement('div')
 dock.id='wd-settings'
 const shadow=dock.attachShadow({mode:'open'})
 const ui=document.createElement('style')
 ui.textContent=`
 :host{all:initial;position:fixed;right:20px;bottom:18px;z-index:990;-webkit-app-region:no-drag;font:13px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;color:#f4f1ff;--bg:#202033;--rim:#ffffff22;--accent:#c5b5ff;--muted:#bcb8cf;--soft:#ffffff0d}
 :host([day]){color:#302842;--bg:#faf9ff;--rim:#44317724;--accent:#6948b5;--muted:#69617d;--soft:#7051c610}
 *{box-sizing:border-box}
 button{font:inherit;color:inherit;cursor:pointer;border:0;background:transparent;border-radius:9px;padding:5px 8px}
 button:hover{background:var(--soft)}
 button:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
#tones{display:flex;gap:5px;margin:0 0 16px}
 #tones button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;padding:6px 2px;background:var(--soft);color:var(--muted)}
 #tones button:before{content:"";width:9px;height:9px;border-radius:50%;background:var(--dot);box-shadow:inset 0 0 0 1px #0001}
 #tones button[aria-pressed=true]{box-shadow:inset 0 0 0 1px var(--dot);background:color-mix(in srgb,var(--dot) 14%,transparent);color:inherit}
 :host([day]) #tones button[aria-pressed=true]{box-shadow:inset 0 0 0 1px var(--deep)}
 #tones button:hover{color:inherit}
#pet{position:fixed;padding:0;background:none;cursor:grab;touch-action:none;user-select:none;width:min(165px,44vw,44vh);visibility:hidden}
 #napMark{position:absolute;right:6%;top:0;color:var(--accent);font:600 14px "Segoe UI";border-radius:16px;padding:2px 7px;background:var(--bg);pointer-events:none}
 #face-actions{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0}#face-actions button{background:var(--soft);padding:6px 10px;color:var(--accent)}
 #pet[data-ready=yes]{visibility:visible}
 #pet:active{cursor:grabbing}
 #pet canvas{width:100%;display:block;pointer-events:none;filter:drop-shadow(0 4px 4px #15122b40)}
 #pet span{position:absolute;white-space:nowrap;background:var(--bg);border:1px solid var(--rim);padding:5px 9px;border-radius:13px;font-size:12px;pointer-events:none}
 #open,section{z-index:3}#open{position:relative}
 #open{display:grid;place-items:center;color:var(--accent);border:1px solid var(--rim);border-radius:50%;width:32px;height:32px;padding:0;background:var(--bg);opacity:.78}
 #open:hover,#open[aria-expanded=true]{opacity:1;box-shadow:0 0 0 3px var(--rim)}
 section{position:absolute;bottom:43px;right:0;width:min(302px,calc(100vw - 40px));max-height:calc(100vh - 80px);overflow:auto;background:var(--bg);border:1px solid var(--rim);border-radius:19px;padding:16px 19px;box-shadow:0 14px 44px #08081840}
 header,footer,label{display:flex;align-items:center;justify-content:space-between;gap:8px}
 strong{font-size:16px}header{margin-bottom:14px}#close{font-size:19px;line-height:1}
 output,button#reset{color:var(--accent);font-variant-numeric:tabular-nums}
 input{accent-color:var(--accent);cursor:pointer;margin:0}
 input[type=range]{width:100%;height:17px;margin:6px 0 13px}
 input[type=checkbox]{width:17px;height:17px}
 label:has(input){padding:12px 0;margin:0 0 4px;border-top:1px solid var(--rim)}
 footer{border-top:1px solid var(--rim);padding-top:10px;color:var(--muted);font-size:12px}
 small{display:block;color:var(--muted);font-size:12px;margin-bottom:12px}
 `
 ui.textContent+="section{width:min(328px,calc(100vw - 40px));overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--rim) transparent;padding:17px 18px 13px}\n header{justify-content:start;gap:6px;margin-bottom:15px}\n strong{margin-right:auto;display:flex;align-items:center;gap:7px}\n strong:before{content:'✦';color:var(--accent);font-size:18px}\n #quiet{color:var(--accent);font-size:12px;background:var(--soft);border:1px solid var(--rim);border-radius:15px;padding:3px 11px}\n #quiet[aria-pressed=true]{background:var(--accent);color:var(--bg)}\n #focusHint{color:var(--accent)}\n #tabs{display:flex;gap:3px;background:var(--soft);padding:3px;border-radius:12px;margin-bottom:16px}\n #tabs button{flex:1;font-weight:500;color:var(--muted)}\n #tabs button[aria-selected=true]{color:var(--accent);background:var(--bg);box-shadow:0 1px 4px #13142221}\n [role=tabpanel]{min-height:min(225px,40vh)}\n [role=tabpanel]>label:first-child{padding-top:2px;border-top:none}\n [role=tabpanel] small{line-height:1.65}\n #homePet{background:var(--soft);margin-bottom:12px;padding:6px 12px}\n button:disabled{opacity:.55;cursor:default}\n #tones button{padding:8px 2px}\n [hidden]{display:none!important}\n @media(forced-colors:none){\n input[type=checkbox]{appearance:none;width:32px;height:18px;border-radius:12px;background:var(--rim);padding:3px;display:flex}\n input[type=checkbox]:checked{background:var(--accent);justify-content:flex-end}\n input[type=checkbox]:after{content:'';width:12px;height:12px;border-radius:50%;background:var(--muted)}\n input[type=checkbox]:checked:after{background:var(--bg)}\n input:disabled{opacity:.5;cursor:default}\n }"
 shadow.append(ui)
 function node(tag,parent,txt,id){
   const n=document.createElement(tag);if(id)n.id=id
   if(txt)n.textContent=txt;parent.append(n);return n
 }
 const opener=node('button',shadow,'','open')
 opener.title='壁纸设置 · Alt + Shift + B'
 opener.setAttribute('aria-label','壁纸设置');opener.setAttribute('aria-expanded','false')
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('width','20');svg.setAttribute('height','20');svg.setAttribute('viewBox','0 0 24 24')
 const path=document.createElementNS(svg.namespaceURI,'path')
 path.setAttribute('fill','currentColor');path.setAttribute('d','M10 2Q11 11 19 12Q11 13 10 22Q9 13 1 12Q9 11 10 2M19 1Q19.5 5 23 6Q19.5 7 19 11Q18.5 7 15 6Q18.5 5 19 1')
 svg.append(path);opener.append(svg)
 const box=node('section',shadow);box.hidden=true;box.setAttribute('aria-label','壁纸设置')
 const header=node('header',box);node('strong',header,'主题设置')
 const close=node('button',header,'×','close');close.setAttribute('aria-label','关闭')
let quiet=false
 const focusButton=node('button',header,'专注','quiet')
 header.insertBefore(focusButton,close)
 focusButton.title='暂时隐藏壁纸和桌宠，再次点击恢复'
 focusButton.onclick=()=>{quiet=!quiet;refresh()}
 const tabs=node('div',box,'','tabs')
 tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','主题设置')
 const sections=[],buttons=[]
 function choose(i,focus=false){
   buttons.forEach((b,j)=>{
     sections[j].hidden=j!==i;b.setAttribute('aria-selected',j===i);b.tabIndex=j===i?0:-1
   })
   box.scrollTop=0;if(i===3)requestOp("list")
   if(focus)buttons[i].focus()
 }
 for(const title of ['外观','性能','桌宠','壁纸']){
   const i=buttons.length
   const b=node('button',tabs,title,'tab'+i),page=node('div',box,'','page'+i)
   b.setAttribute('role','tab');b.setAttribute('aria-controls',page.id)
   page.setAttribute('role','tabpanel');page.setAttribute('aria-labelledby',b.id)
   sections.push(page);buttons.push(b)
   b.onclick=()=>choose(i)
   b.onkeydown=e=>{
     const dest={ArrowRight:(i+1)%4,ArrowLeft:(i+3)%4,Home:0,End:3}[e.key]
     if(typeof dest==='number'){e.preventDefault();e.stopPropagation();choose(dest,true)}
   }
 }
 choose(0)
 const [appearance,effects,companion]=sections
  const library=sections[3]
 ui.textContent+=`
 #page3 select,#page3 input[type=search]{color:inherit;background:var(--soft);border:1px solid var(--rim);border-radius:10px;padding:8px;width:100%;min-width:0;font:inherit}
 #page3 option{background:var(--bg);color:inherit}
 #page3 button{border-radius:9px;padding:7px 9px;background:var(--soft)}
 #page3 button:hover,#page3 button[aria-pressed=true]{color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
 #page3 button:disabled{opacity:.45;cursor:default}
 #page3 .row{display:flex;gap:6px;margin:8px 0;align-items:center}
 #page3 .row>*{flex:1}
 #page3 .results{max-height:min(22vh,178px);overflow:auto;scrollbar-width:thin;display:grid;gap:4px}
 #page3 .results button{text-align:left;display:flex;align-items:center;gap:8px;min-width:0}
 #page3 .results span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1}
 #page3 .results em{font-size:11px;font-style:normal;color:var(--accent)}
 #page3 small{margin:6px 0;overflow-wrap:anywhere}
 #page3 label{border:0;padding:0;margin:8px 0 4px}
 #page3 [hidden]{display:none}
 #page3 #playNow{background:var(--accent);color:var(--bg);font-weight:600}
 `
 const row=()=>{const r=node('div',library);r.className='row';return r}
 const banner=node('small',library,'','studioStatus')
 banner.setAttribute('role','status')
 const query=node('input',library,'','studioSearch')
 query.type='search';query.placeholder='搜索本地壁纸';query.setAttribute('aria-label',query.placeholder)
 const filters=row(),results=node('div',library)
 results.className='results'
 const actions=row(),playNow=node('button',actions,'应用','playNow'),poster=node('button',actions,'仅封面')
 const framing=row(),fit=node('select',framing),zoom=node('input',framing),amount=node('output',framing)
 fit.setAttribute('aria-label','场景构图')
 for(const [name,value] of [['自动铺满','cover'],['完整显示','contain'],['拉伸','fill']])fit.add(new Option(name,value))
 zoom.type='range';zoom.min=100;zoom.max=150;zoom.step=1;zoom.style.cssText='margin:0;min-width:70px';zoom.setAttribute('aria-label','额外放大')
 amount.style.flex='0 0 auto'
 node('label',library,'侧栏壁纸').htmlFor='studioSide'
 const sideSelect=node('select',library,'','studioSide')
  const audioHead=node('label',library,'视频壁纸音量')
 audioHead.htmlFor='wallVolume'
 const levelText=node('output',audioHead)
 const soundRow=row()
 const level=node('input',soundRow,'','wallVolume')
 level.type='range';level.min=0;level.max=100;level.step=1
 level.style.cssText='min-width:0;flex:1;margin:0'
 const silence=node('button',soundRow,'','wallMute')
 silence.style.flex='0 0 auto'
 let gain=20,muted=true
 try{
   const a=JSON.parse(localStorage.getItem('wd.videoSound.v1'))
   if(Number.isInteger(a?.gain)&&a.gain>=0&&a.gain<=100){gain=a.gain;muted=a.muted!==false||!gain}
 }catch{}
 function soundUI(){
   level.value=gain;levelText.textContent=gain+'%'
   silence.textContent=muted?'开启声音':'静音'
   silence.setAttribute('aria-pressed',String(muted))
 }
 soundUI()
 function setSound(v){
   if(v?.tagName==='VIDEO'){v.volume=gain/100;v.muted=muted||gain===0}
 }
 function saveSound(resume=false){
   soundUI();setSound(libraryMedia)
   if(libraryMedia?.tagName==='VIDEO'&&(resume||power.frozen))pauseLibrary()
   try{localStorage.setItem('wd.videoSound.v1',JSON.stringify({gain,muted}))}catch{}
 }
 level.oninput=()=>{gain=Number(level.value);muted=!gain;saveSound(true)}
 silence.onclick=()=>{muted=!muted;if(!muted&&!gain)gain=20;saveSound(true)}
 const engineHead=node('label',library,'Scene · 引擎音量')
 engineHead.htmlFor='engineVolume'
 const engineValue=node('output',engineHead,'—')
 const mixer=row(),slider=node('input',mixer,'','engineVolume')
 slider.type='range';slider.min=0;slider.max=100;slider.step=1
 slider.style.cssText='min-width:0;flex:1;margin:0'
 const toggleMix=node('button',mixer,'静音'),readMix=node('button',mixer,'读取')
 const engineNote=node('small',library,'同时影响 Wallpaper Engine 桌面壁纸，不改系统主音量。')
 engineNote.setAttribute('role','status')
 let mixOp='',mixTimer,mixExpiry,mixState=null,mixRevision=0
 function enableMixer(){
   slider.disabled=toggleMix.disabled=!mixState
   silence.disabled=level.disabled=!libraryKey.startsWith('video ')
 }
 function mixResult(data){
   mixState=data?.count?data:null
   enableMixer()
   if(!mixState){
     engineValue.textContent='—'
     engineNote.textContent=data&&!data.errors?'未找到引擎音频。请播放带声音的场景后点「读取」。':'读取失败，请检查 Windows 音量合成器。'
     return
   }
   slider.value=data.gain
   engineValue.textContent=data.mixed?'多路':data.gain+'%'+(data.muted?' · 已静音':'')
   toggleMix.textContent=data.muted?'开启声音':'静音'
   engineNote.textContent=(data.errors?'未能全部验证。':data.mixed?'多路音量不同。':'已读取 Windows 音量。')+'同时影响桌面壁纸。引擎内部静音请用下方按钮解除。'
 }
 function sendMix(value){
   clearTimeout(mixTimer);clearTimeout(mixExpiry)
   const id=++mixRevision
   mixOp=(1000000+id)+'/mix/'+value
   mixExpiry=setTimeout(()=>globalThis.__wdReply?.(1000000+id,null),4000)
 }
 slider.oninput=()=>{
   mixOp='';++mixRevision;clearTimeout(mixTimer);clearTimeout(mixExpiry)
   engineValue.textContent=slider.value+'% …'
   mixTimer=setTimeout(()=>sendMix(slider.value),120)
 }
 slider.onchange=()=>sendMix(slider.value)
 toggleMix.onclick=()=>sendMix(mixState.muted?(mixState.gain?'unmute':'20'):'mute')
 readMix.onclick=()=>sendMix('read')
 slider.disabled=toggleMix.disabled=true
 const engineRow=row()
 for(const [title,action] of [['引擎内部静音','mute'],['解除内部静音','unmute']]){
   const b=node('button',engineRow,title)
   b.onclick=()=>requestOp('engine/'+action)
 }

 const playbackNote=node('small',library,'','playbackNote')
let flow=null,fragmentRequest=false
 const fastSetting=node('input',node('label',library,'大视频边传边播'),'','wd-fast')
 fastSetting.type='checkbox';fastSetting.checked=true
 try{fastSetting.checked=localStorage.getItem('wd.fast.v1')!=='off'}catch{}
 fastSetting.onchange=()=>{
   try{localStorage.setItem('wd.fast.v1',fastSetting.checked?'on':'off')}catch{}
   playbackNote.textContent='下次加载未缓存的视频时生效'
 }
 ___MEDIA_MODULE___;
 const bottom=row(),rescan=node('button',bottom,'重新扫描'),builtin=node('button',bottom,'内置龙娘')
 node('small',library,'Flow Audio · 按需播放');const perf=node('small',library)
 let catalog=[],picked='',playing='',filter='',pendingOp='',opId=0,expiry
 function renderList(){
   const list=catalog.filter(x=>(!filter||x.kind===filter)&&x.title.toLowerCase().includes(query.value.trim().toLowerCase()))
   const sel=list.find(x=>x.id===picked)||list[0]
   picked=sel?.id||''
   for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.kind===filter))
   results.replaceChildren()
   if(!sel)node('small',results,'没有匹配的壁纸')
   for(const x of list){
     const b=node('button',results);b.title=x.title
     node('em',b,x.native?'场景':x.kind==='video'?'视频':x.file?'图片':'封面')
     node('span',b,x.title)
     if(x.id===playing)node('em',b,'当前')
     b.setAttribute('aria-pressed',String(sel===x))
     b.onclick=()=>{picked=x.id;const y=results.scrollTop;renderList();results.scrollTop=y;results.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}
   }
   playNow.textContent=sel?.native?'原生播放':sel?.file?'应用壁纸':'应用封面'
   playNow.disabled=!sel||!!pendingOp
   poster.hidden=!sel?.native
   framing.hidden=!catalog.some(x=>x.id===playing&&x.native)
 }
 function requestOp(cmd){
   if(pendingOp)return
   pendingOp=(++opId)+'/'+cmd
   banner.textContent=cmd==='list'?'正在读取壁纸库…':'正在应用…'
   for(const el of library.querySelectorAll('button,select,input[type=range]'))el.disabled=true
   expiry=setTimeout(()=>globalThis.__wdReply?.(opId,null),15000)
 }
 globalThis.__wdRequest=()=>{observeTurn();return pendingOp||mixOp||(usagePending?'0/usage':'')||(!box.hidden&&!sections[3].hidden?'menu':'')}
 globalThis.__wdReply=(id,data)=>{
   if(id>=1000000){if(id===1000000+mixRevision&&mixOp){mixOp='';clearTimeout(mixExpiry);mixResult(data)}return}
   if(id===0){if(data?.accountHash)usageHistory.setAccount(data.accountHash);if(usagePending){snapshots=data?.limits||[];queueQuota();usagePending(data)}return}
   if(!pendingOp||id!==opId)return
   if(pendingOp.includes('/engine/'))engineNote.textContent=(data?'已发送指令':'指令失败，请确认引擎已启动')+' · 同时影响桌面壁纸'
   if(pendingOp.endsWith('/list')&&!mixOp)sendMix('read')
   clearTimeout(expiry);pendingOp=''
   for(const el of library.querySelectorAll('button,select,input[type=range]'))el.disabled=false
   enableMixer()
   if(!data){banner.textContent='连接失败，请重新扫描或打开独立管理器';renderList();return}
   catalog=data.items;playing=data.active
   if(!picked)picked=playing
   banner.textContent='当前 · '+(catalog.find(x=>x.id===playing)?.title||'内置龙娘')
   const [mode,z]=data.view.split(' ')
   fit.value=mode;zoom.value=z;amount.textContent=z+'%'
   sideSelect.replaceChildren(new Option('内置昼夜侧栏',''),new Option('跟随主壁纸','follow'))
   for(const s of data.sides)sideSelect.add(new Option(s,s))
   sideSelect.value=data.side
   perf.textContent=data.fps||''
   renderList()
 }
 for(const [k,n] of [['','全部'],['scene','场景'],['video','视频'],['image','图片']]){
   const b=node('button',filters,n);b.dataset.kind=k;b.onclick=()=>{filter=k;renderList()}
 }
 query.oninput=renderList
 playNow.onclick=()=>{if(picked)requestOp((catalog.find(x=>x.id===picked)?.native?'native/':'apply/')+picked)}
 poster.onclick=()=>requestOp('apply/'+picked)
 builtin.onclick=()=>{picked='';requestOp('apply/')}
 rescan.onclick=()=>requestOp('scan')
 sideSelect.onchange=()=>requestOp('side/'+encodeURIComponent(sideSelect.value))
 zoom.oninput=()=>amount.textContent=zoom.value+'%'
 zoom.onchange=()=>requestOp('view/'+fit.value+'/'+zoom.value)
 fit.onchange=()=>{zoom.value=100;zoom.onchange()}
 renderList()

 const focusHint=node('small',box,'专注模式已开启，壁纸和桌宠暂时隐藏。','focusHint')
 box.insertBefore(focusHint,tabs)
 function option(page,title,id){
   const o=node('input',node('label',page,title),'',id)
   o.type='checkbox';o.onchange=()=>{prefs[id]=o.checked;commit(false)}
   return o
 }
 const tones=[
   ['星紫','#bca8ff','#6745ac','#9580df','#e1d4ff'],
   ['冰蓝','#87e0ef','#006561','#36b8b2','#abf6ed'],
   ['蔷薇','#ffb6d4','#963565','#d27aa5','#ffdae8']
 ]
 if(!Number.isInteger(prefs.tone)||!tones[prefs.tone])prefs.tone=0
 const swatches=node('div',appearance,'','tones')
 swatches.setAttribute('role','group');swatches.setAttribute('aria-label','侧栏配色')
 const choices=tones.map(([title,color,deep],i)=>{
   const button=node('button',swatches,title)
   button.style.setProperty('--dot',color);button.style.setProperty('--deep',deep)
   button.onclick=()=>{prefs.tone=i;commit(false)}
   return button
 })
 function navTheme(){
   const [,bright,deep,start,end]=tones[prefs.tone]
   const accent=night?bright:deep
   choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===prefs.tone)))
   dock.style.setProperty('--accent',accent)
   return ':root{--wd-star:'+accent+';--wd-halo:'+bright+';--wd-meter-start:'+start+';--wd-meter-end:'+(night?end:deep)+';--wd-nav-ink:'+(night?'#faf8ff':'#241d39')+';--wd-nav-base:'+(night?'#17172b':'#fcfaff')+';--wd-nav-tint:'+(night?'32%':'17%')+';--wd-nav-line:'+(night?'25%':'18%')+'}'
 }
 const fields={}
 function range(id,title,min,max){
   const page=id==='depth'?effects:id==='size'?companion:appearance
   const label=node('label',page,title);label.htmlFor=id
   const value=node('output',label)
   const input=node('input',page,'',id);input.type='range';input.min=min;input.max=max
   fields[id]={input,value}
   input.oninput=()=>{prefs[id]=Number(input.value);commit(false)}
 }
 range('light','壁纸亮度',65,135);range('shade','背景遮罩浓度',40,110);range('glass','输入框透明度',0,50)
 const hint=node('small',effects)
 const sceneOptions=(___SCENE_SETTINGS_MODULE___)(node,effects,()=>{power.sync();syncMirrors()})
 node('small',effects,'默认壁纸为静态，桌宠独立运行。视频主画面保持原速，侧栏跟随时降低复制频率。')

 ___PET_MODULE___;
 const quotaSwitch=node('input',node('label',appearance,'侧栏显示剩余额度'),'','quota')
 quotaSwitch.type='checkbox'
 quotaSwitch.onchange=()=>{prefs.quota=quotaSwitch.checked;commit(false)}
 // Account-scoped observed percentage history. Never stores prompts, messages or tokens.
function makeUsageHistory(){
 const key='wd.quota.observed.v2',valid=v=>Number.isFinite(v)&&v>=0&&v<=100
 let account='default',memory={},lastCheck=0,signature=''
 function prune(rows,now){
  return (Array.isArray(rows)?rows:[]).filter(r=>Array.isArray(r)&&r.length===3&&Number.isFinite(r[0])&&r[0]<=now&&r[0]>now-182*86400000&&r.slice(1).every(v=>v===null||valid(v))).slice(-12000)
 }
 function loadAll(now){
  try{
   const parsed=JSON.parse(localStorage.getItem(key)||'{}')
   if(parsed&&parsed.buckets&&typeof parsed.buckets==='object'){
    for(const [k,v] of Object.entries(parsed.buckets)){
     const cur=memory[k]||[],next=prune(v,now)
     if(next.length&&((next.at(-1)?.[0]||0)>=(cur.at(-1)?.[0]||0)))memory[k]=next
    }
   }
  }catch{}
  for(const k of Object.keys(memory))memory[k]=prune(memory[k],now)
  return memory
 }
 function saveAll(){
  try{localStorage.setItem(key,JSON.stringify({v:2,buckets:memory}))}catch{}
 }
 function setAccount(hash){
  if(typeof hash!=='string'||!/^[a-f0-9]{12}$/.test(hash)||hash===account)return
  const now=Date.now(),all=loadAll(now)
  if(account==='default'&&Array.isArray(all.default)&&all.default.length){
   const target=all[hash]||[]
   const existing=new Set(target.map(r=>r[0]))
   const merged=[...target,...all.default.filter(r=>!existing.has(r[0]))].sort((a,b)=>a[0]-b[0])
   all[hash]=prune(merged,now)
   delete all.default
   saveAll()
  }
  account=hash;signature='';lastCheck=0
 }
 function read(now=Date.now()){
  const all=loadAll(now)
  return all[account]||[]
 }
 function record(rows,now=Date.now()){
  const pair=['5 小时','每周'].map(n=>rows.find(x=>x[0]===n)?.[1]??null)
  if(!pair.some(valid))return
  const sig=pair.join(',')
  if(sig===signature&&now-lastCheck<60000)return
  signature=sig;lastCheck=now
  const all=loadAll(now)
  const data=all[account]||(all[account]=[])
  const prev=data.at(-1)
  if(prev&&prev[1]===pair[0]&&prev[2]===pair[1]&&now-prev[0]<300000&&new Date(now).toDateString()===new Date(prev[0]).toDateString())return
  data.push([now,...pair])
  all[account]=prune(data,now)
  saveAll()
 }
 return {setAccount,record,read}
}
const usageHistory=makeUsageHistory()
 // Manual markers for Chat. Never read prompts, messages or image contents.
const chatKey='wd.chat.interval.v1'
function readIntervals(){
 try{const v=JSON.parse(localStorage.getItem(chatKey));if(Array.isArray(v?.rows))return v}catch{}
 return {rows:[],serial:0}
}
function storeIntervals(v){
 try{localStorage.setItem(chatKey,JSON.stringify(v));if(typeof syncShortcut==='function')syncShortcut();return true}catch{return false}
}
function visibleRemaining(){
 const rows=effectiveLiveRows()
 return [rows.find(r=>r[0]==='5 小时')?.[1]??null,rows.find(r=>r[0]==='每周')?.[1]??null]
}
function markChat(mode){
 const v=readIntervals()
 if(mode==='start'&&!v.active){
   v.serial=(v.serial||0)+1
   v.active={id:v.serial,start:Date.now(),before:visibleRemaining()}
 }else if(v.active&&mode==='end'){
   v.rows=[{...v.active,end:Date.now(),after:visibleRemaining()},...v.rows].slice(0,60)
   delete v.active
 }else if(mode==='cancel')delete v.active
 return storeIntervals(v)
}
function chatDelta(r,i){
 const a=r.before[i],b=r.after[i]
 if(!Number.isFinite(a)||!Number.isFinite(b))return '缺少读数'
 if(b>a||r.end<r.start||r.end-r.start>=(i?604800000:18000000))return '可能跨期，未知'
 return a+'% → '+b+'% · '+(a===b?'无可见变化':'下降 '+(a-b)+' 个百分点')
}

 const createUsage=___USAGE_MODULE___
 let usagePending=null,usageBox=null
 function loadUsage(){
   return new Promise(resolve=>{
     const timer=setTimeout(()=>{usagePending=null;resolve(null)},22000)
     usagePending=data=>{clearTimeout(timer);usagePending=null;resolve(data)}
   })
 }
 let usageFlight=null
 function requestUsage(){
   if(!usageFlight)usageFlight=loadUsage().finally(()=>{usageFlight=null})
   return usageFlight
 }
 const alertSetting=node('input',node('label',appearance,'回复后显示本轮用量'),'','wd-summary')
 alertSetting.title='启用后从本机 Codex 会话日志汇总用量';alertSetting.type='checkbox';alertSetting.checked=false
 try{alertSetting.checked=localStorage.getItem('wd-turn-toast')==='on'}catch{}
 const toast=node('button',shadow,'','wd-result')
 toast.hidden=true;toast.type='button';toast.setAttribute('aria-live','polite')
 ui.textContent+=`
 #wd-result{position:fixed;bottom:22px;left:18px;z-index:6;width:min(300px,calc(100vw - 36px));padding:12px 16px;border-radius:16px;border:1px solid var(--rim);background:var(--bg);color:inherit;text-align:left;box-shadow:0 10px 36px #090a1c42;line-height:1.6}
 #wd-result b{float:right;color:var(--accent);font-variant-numeric:tabular-nums}
 #wd-result small{display:block;font-size:12px;margin:4px 0 0;color:var(--muted)}
 #wd-result:hover{border-color:var(--accent)}
 #wd-result[hidden]{display:none}`
 let toastTimer=0,readTimer=0,observed=0,lastProbe=0,tag='',generation=0,lastShown=0
 function dismiss(){clearTimeout(toastTimer);toast.hidden=true}
 function stopSummary(){generation++;clearTimeout(readTimer);observed=0;dismiss()}
 alertSetting.onchange=()=>{
   stopSummary()
   try{localStorage.setItem('wd-turn-toast',alertSetting.checked?'on':'off')}catch{}
 }
 toast.onclick=()=>{dismiss();showUsage('recent')}
 function showSummary(r){
   if(r.done<=lastShown)return
   lastShown=r.done
   if(!box.hidden||usageBox?.visible()||quiet)return
   toast.replaceChildren()
   const [input,cached,output]=r.a
   const n=v=>v.toLocaleString('en-US')
   node('small',toast,(r.thread||'本机会话')+(r.round?' · 第 '+r.round+' 轮':''));node('b',toast,n(input+output)+' Token')
   toast.append('本轮用量')
   node('small',toast,'缓存输入 '+n(cached)+' · 非缓存 '+n(input-cached))
   node('small',toast,'输出 '+n(output)+' · '+r.n+' 条用量记录　查看详情 ↗')
   if(r.cost?.estimated)node('small',toast,'本轮估算 +'+Number(r.cost.estimated.toFixed(3))+' 个百分点')
   toast.hidden=false
   clearTimeout(toastTimer);toastTimer=setTimeout(dismiss,13500)
 }
 function observeTurn(){
   const now=Date.now()
   if(document.hidden||!alertSetting.checked||quiet){if(observed||!toast.hidden)stopSummary();return}
   if(now-lastProbe<420)return
   lastProbe=now
   if(tag!==location.href){stopSummary();tag=location.href}
   const live=readReply().stop

   if(live){
     if(!observed){stopSummary();observed=now}
     return
   }
   if(!observed)return
   const began=observed,ended=now,seq=++generation
   observed=0
   async function read(attempt){
     if(seq!==generation||document.hidden||location.href!==tag||!alertSetting.checked)return
     const data=await requestUsage()
     if(seq!==generation||document.hidden||location.href!==tag||quiet)return
     const matches=(data?.recent||[]).filter(r=>!r.review&&r.done>=began-500&&Math.abs(r.done-ended)<4000&&(!r.start||r.start<=began+1000))
     if(matches.length===1)showSummary(matches[0])
     else if(!matches.length&&attempt<2)readTimer=setTimeout(()=>read(attempt+1),1400)
   }
   readTimer=setTimeout(()=>read(0),700)
 }


 function showUsage(focusTab){
   dismiss()
   if(!usageBox)usageBox=createUsage(requestUsage,{historyRows:()=>usageHistory.read(),readQuota:combinedQuota,showNative,readIntervals,markChat,visibleRemaining,chatDelta,isDisposed:()=>disposed})
   if(!box.hidden)toggleBox(false,false)
   usageBox.open(!night,focusTab)
 }
 const usageBtn=node('button',appearance,'查看额度与用量  ↗','wd-usage')
 usageBtn.style.cssText='width:100%;padding:9px 12px;margin-bottom:8px;border-radius:10px;color:var(--accent);background:var(--soft)'
 usageBtn.onclick=showUsage
 const chatBtn=node('button',appearance,'Chat 生图 · 记录单轮额度 ↗')
 chatBtn.onclick=()=>showUsage('chat')
 const quotaNote=node('small',appearance)
 const meter=document.createElement('div')
 meter.id='wd-quota'
 meter.style.cssText='flex:0 0 auto;min-width:0;order:99;pointer-events:auto;cursor:pointer'
 const inner=meter.attachShadow({mode:'open'})
 const sheet=node('style',inner)
 sheet.textContent=`
 :host{--ink:#faf8ff;--track:#b7bde52b;--start:#9980e5;--end:#e0ceff;--sub:#dfdcf1;--rim:#cfbeff31;--card:#191a2ce8;--warn:#ffc393;--wash:#a789ff1a}
 :host([day]){--ink:#2b2245;--track:#58428420;--start:#9974db;--end:#6845b4;--sub:#514467;--rim:#5c449e2e;--card:#faf9fff2;--warn:#a9420d;--wash:#aa8def24}
 section{display:grid;gap:7px;margin:6px 8px 9px;padding:9px 12px;background:linear-gradient(112deg,var(--wash),transparent 64%),var(--card);border-radius:15px;border:1px solid var(--rim);color:var(--sub);font:500 12px/17px "Segoe UI","Microsoft YaHei",sans-serif}
 div{display:grid;grid-template-columns:14px 40px minmax(0,1fr) 36px;align-items:center;column-gap:6px}
 div:not([data-week],[data-low]){--start:var(--wd-meter-start);--end:var(--wd-meter-end)}
 div[data-week]{--start:#669dde;--end:#b2e7ff}
 :host([day]) div[data-week]{--start:#71b1dd;--end:#25669c}
 div[data-low]{--ink:var(--warn)}
 svg{color:var(--end);width:14px;height:14px}
 span{white-space:nowrap}
 b{grid-column:4;grid-row:1;text-align:right;color:var(--ink);font:600 12px/17px "Segoe UI",sans-serif;font-variant-numeric:tabular-nums}
 i{grid-column:3;grid-row:1;display:block;background:var(--track);height:4px;border-radius:5px}
 em{display:block;position:relative;height:100%;background:linear-gradient(90deg,var(--start),var(--end));border-radius:5px}
 em:after{content:"";position:absolute;width:9px;height:10px;top:50%;right:0;transform:translate(50%,-50%);background:var(--end);clip-path:polygon(50% 0,64% 37%,100% 50%,64% 63%,50% 100%,36% 63%,0 50%,36% 37%)}
 div[data-empty] em:after{display:none}
 :host section div[data-low],:host([day]) section div[data-low]{--start:var(--warn);--end:var(--warn)}
 @media(forced-colors:active){i{outline:1px solid CanvasText}em{forced-color-adjust:none;background:Highlight}}
`
 let imageShortcut
 function syncShortcut(){
   if(!imageShortcut)return
   const recording=!!readIntervals().active
   imageShortcut.textContent=recording?'● Chat 记录中':'Chat 记录'
   imageShortcut.style.color=recording?'var(--warn)':'var(--ink)'
 }
 const shortcuts=node('aside',inner)
 shortcuts.style.cssText='display:flex;justify-content:space-between;margin:5px 9px 0;gap:4px'
 for(const [name,k] of [['单轮消耗 ↗','recent'],['Chat 记录','chat']]){
   const b=node('button',shortcuts,name)
   b.style.cssText='flex:1;background:var(--card);color:var(--ink);border:1px solid var(--rim);border-radius:10px;font:600 12px/1.5 "Microsoft YaHei";padding:4px;cursor:pointer'
   b.onclick=()=>showUsage(k);if(k==='chat'){imageShortcut=b;syncShortcut()}
 }
 const nativeBtn=node('button',shortcuts,'原生额度');nativeBtn.style.cssText=shortcuts.firstElementChild.style.cssText;nativeBtn.onclick=showNative
 const originalHint=node('button',inner,'悬停高亮处查看原生额度 · 返回');originalHint.hidden=true;originalHint.style.cssText=nativeBtn.style.cssText;originalHint.onclick=restoreCard
 let hintTimer=0
 function restoreCard(){clearTimeout(hintTimer);originalHint.hidden=true;card.hidden=false;card.style.display=''}
 const card=node('section',inner)
 card.setAttribute('role','button');card.setAttribute('aria-label','查看额度与用量');card.tabIndex=0
 card.title='打开用量面板'
 card.onclick=showUsage
 card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showUsage()}}
 card.setAttribute('aria-label','Codex 剩余额度')
 let lastQuota='',quotaTask,quotaState='waiting',lastLiveRows=[],lastLiveAt=0,missingTargetSince=0,missingTargetTimer=0,autoPrefetchAt=0
 const quotaTools=___QUOTA_MODULE___
 const quotaAttrs=['aria-description','aria-label','title','data-tooltip','aria-valuetext']
 let snapshots=[]
 function nativeNodes(){
   return [...document.querySelectorAll(':is([data-app-navigation-rail],#app-shell-sidebar,[data-sidebar-navigation-root]) :is([aria-description],[aria-label],[title],[data-tooltip],[aria-valuetext],[role=meter],[role=progressbar])')].filter(item=>!item.closest('[hidden],[aria-hidden=true],#wd-quota')&&item.getClientRects().length)
 }
 function nativeValues(item){
   const values=quotaAttrs.map(a=>item.getAttribute(a)).filter(Boolean)
   if(item.matches('[role=meter],[role=progressbar]'))values.push(item.textContent)
   return values
 }
 function tieredQuotaStrings(){
   const primary=[],secondary=[]
   for(const item of nativeNodes()){
     const values=nativeValues(item)
     if(!values.some(v=>/[%％]/.test(v)))continue
     const dest=item.matches('[role=meter],[role=progressbar]')?primary:secondary
     dest.push(...values)
     const labels=values.filter(v=>quotaTools.parse(v).length===1)
     if(!labels.length||quotaTools.collect(labels).length!==1)continue
     const refs=(item.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean).map(k=>document.getElementById(k)?.textContent)
     const hints=[...values,...refs,...[...item.querySelectorAll('time,[role=tooltip]')].map(el=>el.textContent)]
     const parent=item.parentElement
     if(parent&&parent.childElementCount<=5&&parent.querySelectorAll('[role=meter],[role=progressbar]').length<=1){
       for(const sib of parent.children)if(sib!==item&&sib.getClientRects().length)hints.push(sib.textContent)
     }
     for(const v of new Set(hints)){
       if(!v||v.length>90||/[%％]|更新于|最后更新|快照|每周|weekly|5\s*(?:小时|h)\s*(?:额度|limit)/i.test(v))continue
       if(/重置|恢复|resets?\b/i.test(v)||/^\s*(?:今天|明天|今日|明日)?\s*\d{1,2}[:：]\d{2}\s*(?:am|pm)?\s*$/i.test(v))dest.push(labels[0]+' '+v)
     }
   }
   return [primary,secondary]
 }
 function limits(){
   const [primary,secondary]=tieredQuotaStrings()
   return quotaTools.collectPrioritized(primary,secondary)
 }
 function effectiveLiveRows(now=Date.now()){
   const fresh=limits()
   if(fresh.length){lastLiveRows=fresh;lastLiveAt=now;return fresh}
   if(lastLiveRows.length&&now-lastLiveAt<10000)return lastLiveRows
   return []
 }
 function hoverTimes(){
   const cached=[null,null]
   let active=null,watch=0
   const selector='[role=tooltip],[data-radix-popper-content-wrapper],[data-floating-ui-portal],[data-side],[popover],[data-state=open],[class*="tooltip" i],[data-testid*="tooltip" i]'
   function identify(target){
     for(let n=target,j=0;n&&n!==document.body&&j<8;n=n.parentElement,j++){
       if(n.childElementCount>15)break
       const text=(n.textContent||'').normalize('NFKC').trim()
       if(text.length>190)break
       const h=/5\s*(?:小时|hours?\b|h\b)/i.test(text),w=/每周|周限额|weekly/i.test(text)
       if(h&&w)break
       if(!h&&!w)continue
       const m=text.match(/(?:剩余|还剩)\s*(\d{1,3})\s*%|(\d{1,3})\s*%\s*(?:left|remaining)/i)
       if(m&&/用量上限|额度|限额|limit|usage/i.test(text)&&!n.closest('#wd-quota,[data-message-id],[data-message-author-role]'))return {el:n,i:w?1:0,left:+(m[1]||m[2])}
     }
   }
   function parseTip(text,i,now){
     const s=text.normalize('NFKC').replace(/\s+/g,'').trim()
     const m=s.match(/^(?:将在|在)?(?:(\d+)天)?(?:(\d+)小时)?(?:(\d+)分钟?)?后(?:自动)?(?:重置|恢复)[。.]?$/)
     if(!m)return null
     const mins=(+m[1]||0)*1440+(+m[2]||0)*60+(+m[3]||0)
     if(!mins||mins>(i?10080:300))return null
     return Math.floor(now/60000)*60000+mins*60000
   }
   function visibleTips(row){
     const pool=new Set(document.querySelectorAll(selector))
     for(const id of (row.el.getAttribute('aria-describedby')||'').split(/\s+/))if(id)pool.add(document.getElementById(id))
     const box=row.el.getBoundingClientRect()
     if(document.elementsFromPoint)for(const x of [box.right+22,box.left-22])for(const n of document.elementsFromPoint(x,box.top+box.height/2).slice(0,4))if(n!==document.body&&n!==document.documentElement&&n.childElementCount<5)pool.add(n)
     const tips=new Set()
     for(const n of pool){
       if(!n||!n.getClientRects().length||n.closest('[hidden],[data-state=closed],#wd-quota,[data-message-id]'))continue
       const s=(n.innerText||'').trim()
       if(s.length<60&&/后\s*(自动)?(重置|恢复)/.test(s))tips.add(s)
     }
     return tips
   }
   function end(){clearInterval(watch);active=null}
   function check(){
     if(!active)return
     if(disposed||document.hidden||!active.el.isConnected||!active.el.matches(':hover')||Date.now()-active.start>12000){end();return}
     const tips=visibleTips(active)
     for(const s of active.old)if(!tips.has(s))active.old.delete(s)
     const fresh=[...tips].filter(s=>!active.old.has(s))
     if(fresh.length!==1)return
     const {i,left}=active,reset=parseTip(fresh[0],i,Date.now())
     if(!reset)return
     cached[i]={reset,left}
     end()
   }
   function enter(e){
     if(!e.target?.closest||e.target.closest('[data-message-id],[data-message-author-role],#wd-quota'))return
     if(active?.el.contains(e.target))return
     end()
     const row=identify(e.target)
     if(!row)return
     active={...row,start:Date.now(),old:visibleTips(row)}
     watch=setInterval(check,100)
   }
   function merge(rows,now){
     rows.forEach((r,i)=>{
       const v=cached[i]
       if(!v)return
       if(v.reset<=now||(r.left!=null&&r.left>v.left+1)){cached[i]=null;return}
       if(!r.reset||r.localTime||r.estimated)Object.assign(r,{reset:v.reset,estimated:true,popup:true,localTime:false})
     })
     return rows
   }
   document.addEventListener('pointerover',enter,true)
   return {merge,close(){end();document.removeEventListener('pointerover',enter,true)}}
 }
 function installReader(){
   const hoverReader=hoverTimes()
   let saved=null,frame=0,expiryTimer=0
   const floating='[role="tooltip"],[role="menu"],[role="dialog"],[data-radix-popper-content-wrapper],[data-radix-menu-content],[data-floating-ui-portal],[popover],[data-side][data-state="open"]'
   function scan(){
     frame=0
     if(disposed||document.hidden)return
     const now=Date.now(),found=[]
     for(const el of document.querySelectorAll(floating)){
       if(!el.getClientRects().length||el.closest('#wd-quota,[hidden],[aria-hidden=true],main [data-message-id]'))continue
       const text=el.innerText||''
       if(text.length>2400||!/5\s*[- ]?\s*(小时|h)/i.test(text))continue
       const row=quotaTools.nativeHour(text,now)
       if(row)found.push(row)
       else if(text.length>650)for(const child of el.querySelectorAll('[role=menuitem],li,section,[role=group]')){
         const part=quotaTools.nativeHour(child.innerText,now)
         if(part)found.push(part)
       }
     }
     if(!found.length||new Set(found.map(f=>f.reset)).size!==1)return
     const left=effectiveLiveRows(now).find(r=>r[0]==='5 小时')?.[1]
     const row=found[0]
     if(left!=null&&row.left!=null&&Math.abs(left-row.left)>1)return
     if(saved&&row.estimated&&saved.reset>now&&Math.abs(saved.reset-row.reset)<120000)return
     saved={...row,left:left??row.left}
     clearTimeout(expiryTimer)
     expiryTimer=setTimeout(()=>{saved=null;usageBox?.syncQuota()},row.reset-now+50)
   }
   function schedule(){if(!frame&&!disposed&&!document.hidden)frame=requestAnimationFrame(scan)}
   const observer=new MutationObserver(events=>{
     if(frame||document.hidden)return
     for(const e of events){
       if(e.target.nodeType===1&&e.target.closest(floating)){schedule();return}
       for(const n of e.addedNodes)if(n.nodeType===1&&(n.matches(floating)||n.querySelector(floating))){schedule();return}
     }
   })
   observer.observe(document.body,{childList:true,subtree:true})
   document.addEventListener('pointerover',hover,true)
   function hover(e){if(e.target.closest?.(floating+',#app-shell-sidebar,[data-app-navigation-rail],[data-sidebar-navigation-root]'))schedule()}
   function read(){
     const now=Date.now(),tiered=tieredQuotaStrings(),rows=quotaTools.details(tiered,snapshots,now),hour=rows[0]
     if(hour.left==null&&lastLiveRows.length&&now-lastLiveAt<10000){
       for(const [i,name] of ['5 小时','每周'].entries()){
         const hit=lastLiveRows.find(r=>r[0]===name)
         if(hit&&rows[i].left==null){rows[i].left=hit[1];rows[i].source='客户端'}
       }
     }
     if(saved&&(saved.reset<=now||(hour.left!=null&&saved.left!=null&&hour.left>saved.left+1)))saved=null
     if(saved&&(!hour.reset||hour.localTime)){
       hour.reset=saved.reset;hour.localTime=false;hour.estimated=saved.estimated;hour.popup=true
     }
     return hoverReader.merge(rows,now)
   }
   return {read,close(){hoverReader.close();observer.disconnect();document.removeEventListener('pointerover',hover,true);cancelAnimationFrame(frame);clearTimeout(expiryTimer);saved=null}}
 }
 const nativeReset=installReader()
 function combinedQuota(){return nativeReset.read()}
 function showNative(){
   if(disposed)return
   const item=nativeNodes().find(n=>quotaTools.collectPrioritized(nativeValues(n),[]).length)
   const target=item?.closest('button,[role=button]')||item
   if(target){
     target.scrollIntoView({block:'nearest'})
     target.focus?.({preventScroll:true})
     target.animate?.([{outline:'3px solid #8271ff'},{outline:'3px solid transparent'}],{duration:1800,iterations:2})
   }
   if(!target||!prefs.quota){
     window.alert('请展开原生侧栏，将鼠标停在账户的用量图标上查看重置时间。')
     return
   }
   const label=target.getAttribute('aria-label')||''
   if(target.matches('button,[role=button]')&&/查看额度|查看用量|查看使用限额|view (?:usage|limits)/i.test(label)&&!/(升级|购买|upgrade|buy)/i.test(label)){
     target.click()
     return
   }
   originalHint.hidden=false
   card.hidden=true
   card.style.display='none'
   clearTimeout(hintTimer)
   hintTimer=setTimeout(restoreCard,15000)
 }
 function quotaSync(){
   if(document.hidden||disposed)return
   const now=Date.now()
   quotaRead=performance.now()
   quotaSwitch.checked=prefs.quota
   const target=prefs.quota&&[...document.querySelectorAll('[data-sidebar-navigation-root]:not([data-plugin-contextual-navigation]),#app-shell-sidebar:not(:has([data-sidebar-navigation-root]))')].find(e=>e.clientWidth>=200&&e.clientHeight>=340&&getComputedStyle(e).flexDirection==='column')
   const rawLive=prefs.quota?limits():[]
   if(rawLive.length){
     lastLiveRows=rawLive;lastLiveAt=now
     usageHistory.record(rawLive,now)
   }
   const liveRows=rawLive.length?rawLive:(prefs.quota&&lastLiveRows.length&&now-lastLiveAt<10000?lastLiveRows:[])
   const rows=liveRows.length||!prefs.quota?liveRows:quotaTools.snapshots(snapshots,now)
   if(prefs.quota&&!liveRows.length&&!snapshots.length&&now-autoPrefetchAt>60000){
     autoPrefetchAt=now
     requestUsage().catch(()=>{})
   }
   const fallback=rows.length&&!liveRows.length
   usageBox?.syncQuota()
   const source=fallback?'本机快照 · '+new Date(Math.min(...rows.map(r=>r[2]))).toLocaleTimeString():'客户端剩余额度'
   quotaState=!prefs.quota?'off':!rows.length?'no-data':!target?'collapsed':fallback?'snapshot':rows.length===2?'dual':rows[0][0]==='每周'?'weekly':'hourly'
   const status=!prefs.quota?'已关闭':!rows.length?'未识别实时额度，点击查看用量读取本机快照':fallback?source:!target?'展开会话栏后显示':'跟随客户端更新 · 显示剩余百分比'
   if(quotaNote.textContent!==status)quotaNote.textContent=status
   if(!target){
     if(!prefs.quota){missingTargetSince=0;clearTimeout(missingTargetTimer);meter.remove();return}
     if(!missingTargetSince){
       missingTargetSince=now
       clearTimeout(missingTargetTimer)
       missingTargetTimer=setTimeout(queueQuota,350)
       return
     }
     if(now-missingTargetSince<600){
       clearTimeout(missingTargetTimer)
       missingTargetTimer=setTimeout(queueQuota,350)
       return
     }
     missingTargetSince=0
     meter.remove()
     return
   }
   missingTargetSince=0
   clearTimeout(missingTargetTimer)
   card.style.display=originalHint.hidden?'':'none';card.title=rows.length?source:'点击读取本机用量快照'
   const resets=rows.length?combinedQuota():[]
   const countdown=resets.map(q=>{if(!q.reset)return '';const m=Math.ceil((q.reset-now)/60000);if(m<=0)return '';return (q.estimated?'约 ':'')+(m>=1440?Math.floor(m/1440)+' 天 ':'')+Math.floor(m%1440/60)+' 小时 '+m%60+' 分钟后重置'})
   const sig=JSON.stringify([rows,countdown])
   if(sig!==lastQuota){
     lastQuota=sig;card.replaceChildren()
     if(!rows.length||fallback)node('small',card,rows.length?source:'查看本机额度快照 ↗')
     for(const [label,left] of rows){
       const col=node('div',card),week=label==='每周'
       col.toggleAttribute('data-week',week)
       col.toggleAttribute('data-low',left<=15)
       col.toggleAttribute('data-empty',left===0)
       col.setAttribute('role','meter');col.setAttribute('aria-label',label+'剩余额度')
       col.setAttribute('aria-valuemin',0);col.setAttribute('aria-valuemax',100);col.setAttribute('aria-valuenow',left)
       const glyph=document.createElementNS('http://www.w3.org/2000/svg','svg')
       glyph.setAttribute('viewBox','0 0 20 20');glyph.setAttribute('aria-hidden','true')
       const stroke=document.createElementNS(glyph.namespaceURI,'path')
       stroke.setAttribute('fill','none');stroke.setAttribute('stroke','currentColor')
       stroke.setAttribute('stroke-width','1.6');stroke.setAttribute('stroke-linecap','round')
       stroke.setAttribute('d',week?'M5 4H15Q18 4 18 7V15Q18 18 15 18H5Q2 18 2 15V7Q2 4 5 4ZM6 2V6M14 2V6M2 9H18M6 13H7M10 13H11':'M10 2A8 8 0 1 1 9.99 2ZM10 5.5V10L13 12')
       glyph.append(stroke);col.append(glyph)
       node('span',col,label)
       node('b',col,left+'%')
       const bar=node('em',node('i',col))
       bar.style.width=left+'%'
       if(!week&&countdown[0]){const hint=node('small',card,countdown[0]);hint.style.cssText='display:block;text-align:right;font-size:11px;color:var(--sub)'}
     }
   }
   meter.toggleAttribute('day',!night)
   if(meter.parentElement!==target||!meter.isConnected){target.append(meter);watchQuota()}
 }
 let quotaRead=-Infinity
 function queueQuota(){
   if(!disposed&&!document.hidden&&!quotaTask)quotaTask=setTimeout(()=>{
     quotaTask=null;if(!disposed&&!document.hidden)quotaSync()
   },160)
 }
 document.addEventListener('visibilitychange',queueQuota)
 const quotaObserver=new MutationObserver(queueQuota)
 function watchQuota(){
   quotaObserver.disconnect()
   const watched=new Set()
   for(const el of document.querySelectorAll('[data-app-navigation-rail],#app-shell-sidebar,[data-sidebar-navigation-root]')){
     watched.add(el)
     if(el.parentElement)watched.add(el.parentElement)
   }
   for(const el of watched){
     if(el.matches?.('[data-app-navigation-rail],#app-shell-sidebar,[data-sidebar-navigation-root]')){
       quotaObserver.observe(el,{subtree:true,attributes:true,attributeFilter:[...quotaAttrs,'aria-describedby'],childList:true,characterData:true})
     }else{
       quotaObserver.observe(el,{childList:true})
     }
   }
 }

 const footer=node('footer',box),note=node('span',footer),reset=node('button',footer,'恢复默认','reset')
 reset.onclick=()=>{quiet=false;Object.assign(prefs,defaults);commit(true)}
 let main=null,night=true,still=null,prevCSS=''
 let libraryKey='',libraryMedia=null,libraryState='builtin',mediaUrl='',parts=[],received=0,total=0,loadTimer=0
 let fetching=false,retries=0,retryTimer=0,lastFrame=null,shot=0
 function startShots(v){
   stopShots()
   if(quiet||document.hidden||!main?.isConnected||power.stopVideo(v)){pauseLibrary();return}
   if(power.frozen)return
   drawMirrors();snapshot(v)
   const tick=()=>{
     if(disposed||v!==libraryMedia||v.paused||quiet||document.hidden){stopShots();return}
     snapshot(v);shot=setTimeout(tick,document.hasFocus()?4500:12000)
   }
   shot=setTimeout(tick,document.hasFocus()?4500:12000)
 }
 function stopShots(){
   clearTimeout(shot);shot=0
 }
 function snapshot(v){
   if(v!==libraryMedia||v.readyState<2||!v.videoWidth||quiet||document.hidden)return
   try{
     const frame=lastFrame||document.createElement('canvas')
     if(!lastFrame){
       frame.width=Math.min(1440,v.videoWidth);frame.height=Math.max(1,Math.round(frame.width*v.videoHeight/v.videoWidth))
       frame.style.cssText=v.style.cssText
     }
     frame.getContext('2d').drawImage(v,0,0,frame.width,frame.height)
     lastFrame=frame
   }catch{}
 }
 function mediaError(reason){videos.delete(libraryKey);releaseHold();fetching=false
   if(lastFrame&&libraryMedia?.tagName==='VIDEO'){
     const frozen=lastFrame
     stopLibrary();libraryMedia=frozen;libraryState='frozen:'+reason
     refresh();return libraryState
   }
   stopLibrary()
   libraryState='failed:'+reason
   refresh()
   return libraryState
 }
 function pauseLibrary(){
   const v=libraryMedia
   const suspend=quiet||document.hidden||!main?.isConnected||power.stopVideo(v)||(expectScene&&power.frozen&&sceneLayer.shown>0)
   videos.background(suspend||power.frozen)
   if(suspend||power.frozen){cancelMirror();stopShots();if(sceneLayer.image)sceneLayer.suspend()}
   if(v?.tagName!=='VIDEO'||!v.getAttribute('src'))return
   if(suspend){v.pause();if(!fetching&&!retryTimer){libraryState='paused';clearTimeout(loadTimer)}}
   else if(fetching||retryTimer)return

   else if(v.paused){
     clearTimeout(loadTimer)
     loadTimer=setTimeout(()=>{if(v===libraryMedia&&v.readyState<2&&!fetching){if(flow)fullFallback();else if(v.dataset.range)streamFallback(v);else mediaError('timeout')}},v.dataset.range?3500:20000)
     v.play().catch(e=>{
       if(v!==libraryMedia||fetching||e.name==='AbortError')return
       if(!v.muted&&e.name==='NotAllowedError'){muted=true;saveSound();v.play().catch(()=>v.onerror?.());return}
       v.onerror?.()
     })
   }
 }
 function stopLibrary(){
   cancelMirror();closeSegments();fragmentRequest=false
   clearTimeout(loadTimer);clearTimeout(retryTimer);retryTimer=0;stopShots();lastFrame=null;retries=0
   parts=[];received=total=0
   const v=libraryMedia
   libraryMedia=null
   if(v){
     v.onerror=v.onplaying=v.onload=null
     v.remove()
     if(v.tagName==='VIDEO'){v.pause();v.removeAttribute('src');v.load()}
   }
   if(mediaUrl)URL.revokeObjectURL(mediaUrl)
   mediaUrl=''
 }
 let hold=null,holdTimer=0,expectScene=false
 function releaseHold(){
   clearTimeout(holdTimer);hold?.remove();hold=null
 }
 function keepFrame(){
   if(hold||!still||!libraryMedia)return
   if(sceneLayer.image&&sceneLayer.shown){
     hold=sceneLayer.detach()
   }else if(libraryMedia.tagName==='VIDEO'){
     snapshot(libraryMedia)
     hold=lastFrame;lastFrame=null
   }else if(libraryMedia.tagName==='IMG'&&libraryMedia.naturalWidth){
     hold=libraryMedia.cloneNode(false)
   }
   if(hold){
     Object.assign(hold.style,{position:'absolute',inset:'0',zIndex:'1'})
     if(hold.parentNode!==still)still.append(hold)
   }
 }
  const createMirrors=___MIRRORS_MODULE___
 const {drawMirrors,cancelMirror,clearMirrors,syncMirrors}=createMirrors(()=>({quiet,disposed,hold,shownFrames:sceneLayer.shown,sceneImage:sceneLayer.image,libraryMedia,sideKey,night,profile:sceneOptions.profile,frozen:power.frozen}))
 const createVideoCache=___VIDEO_CACHE_MODULE___
 const videos=createVideoCache({current:()=>libraryKey})
 const rememberVideo=videos.remember

 function libraryChange(key,native=false){
   if(key!==libraryKey||expectScene!==native){
     silence.disabled=level.disabled=!key.startsWith('video ')
     if(key===libraryKey)expectScene=native
     if(native&&!box.hidden&&!sections[3].hidden&&!mixOp)sendMix('read')
   }
   power.sync()
   if(key===libraryKey&&native&&sceneLayer.shown&&power.frozen)return 'scene:paused'
   if(key===libraryKey&&(quiet||document.hidden||!main?.isConnected)){
     if(sceneLayer.image||native)return 'scene:paused'
     if(fetching||flow)return 'paused'
   }
   if(key===libraryKey)return flow?segmentStatus():fetching?requestBytes():libraryState
   if(flow){if(key&&!quiet)keepFrame();stopLibrary()}
   expectScene=native
   if(key&&!quiet)keepFrame();else releaseHold()
   clearTimeout(holdTimer)
   clearScene();clearTimeout(retryTimer);retryTimer=0;clearTimeout(loadTimer);libraryKey=key;parts=[];received=total=0;if(!key){stopLibrary();clearStill()}
   playbackNote.textContent=''
   if(streaming&&!videos.has(key)&&/^video [a-f0-9]{48}$/.test(key)){
     fetching=false
     installMedia('video/mp4',null,'http://127.0.0.1:48766/m/'+key.slice(6))
     return 'stream-start'
   }
   const cached=videos.get(key)
   if(cached){
     fetching=false;total=cached.size
     installMedia(cached.type,cached)
     return 'cache-hit'
   }
   fetching=!!key;fragmentRequest=key.startsWith('video ')&&wantFragments();libraryState=key?requestBytes():'builtin'
   refresh()
   return libraryState
 }
 function installMedia(mime,cached=null,direct=""){
   const installingKey=libraryKey
   const video=mime.startsWith('video/')
   const payload=parts,length=total
   stopLibrary();parts=payload;total=length
   const v=libraryMedia=document.createElement(video?'video':'img')
   libraryState='loading'
   v.style.cssText='display:block;width:100%;height:100%;object-fit:cover;pointer-events:none'
   v.setAttribute('aria-hidden','true')
   let retried=false
   v.onerror=()=>{
     if(v!==libraryMedia||fetching||retryTimer)return
     if(direct){streamFallback(v);return}
     if(video&&v.error?.code===3&&retries<2){
       if(retryTimer)return
       stopShots();clearTimeout(loadTimer)
       libraryState='retry:'+ ++retries
       retryTimer=setTimeout(()=>{
         retryTimer=0
         if(v!==libraryMedia)return
         URL.revokeObjectURL(mediaUrl)
         v.src=mediaUrl=URL.createObjectURL(blob)
         v.load();pauseLibrary()
       },700*retries)
       return
     }
     if(video&&v.error?.code!==3&&!retried&&total<=64*1024*1024&&mediaUrl){
       retried=true
       const reader=new FileReader()
       reader.onload=()=>{if(v===libraryMedia&&!fetching){v.src=reader.result;pauseLibrary()}}
       reader.onerror=()=>{if(v===libraryMedia&&!fetching)mediaError('read')}
       reader.readAsDataURL(blob)
       return
     }
     mediaError(video?'video'+(v.error?.code||0):'image')
   }
   let blob=null
   if(video){
     setSound(v);v.loop=true;v.playsInline=true;v.preload=direct?'auto':'metadata';v.dataset.range=direct?'1':''
     v.onplaying=()=>{if(v===libraryMedia&&!fetching){releaseHold();clearTimeout(loadTimer);libraryState='playing';if(blob)rememberVideo(installingKey,blob);playbackNote.textContent=direct?'按需播放中':cached?'已复用缓存':'兼容播放中';startShots(v)}}
     if(direct)v.src=direct
     else{blob=cached||new Blob(parts,{type:mime});v.src=mediaUrl=URL.createObjectURL(blob)}
   }else{
     v.onload=()=>{if(v===libraryMedia&&!fetching){
       libraryState='loaded'
       if(!expectScene){releaseHold();drawMirrors()}
       else if(hold)holdTimer=setTimeout(releaseHold,3500)
     }}
     v.src='data:'+mime+';base64,'+parts.join('')
   }
   parts=[]
   refresh()
 }
 globalThis.__wdChunk=(key,offset,size,mime,data,codecs)=>{
   if(key===libraryKey&&fragmentRequest){
     if(!size||(!codecs&&flow))return fullFallback()
     if(codecs)return segment(key,offset,size,mime,data,codecs)
     fragmentRequest=false
   }
   if(key!==libraryKey||!fetching||received!==offset)return libraryState
   if(!size){releaseHold();fetching=false;parts=[];return libraryState='failed:read'}
   try{
     if(total&&total!==size)return mediaError('size')
     total=size
     const videoPart=key.startsWith('video ')
     const bytes=!videoPart?null:typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),x=>x.charCodeAt(0))
     parts.push(videoPart?new Blob([bytes]):data)
     received+=videoPart?bytes.length:data.length/4*3-(data.endsWith('==')?2:data.endsWith('=')?1:0)
     if(received===size){fetching=false;installMedia(mime)}
     else {libraryState='pull:'+received;if(videoPart)playbackNote.textContent='兼容加载 · '+Math.floor(100*received/size)+'% · '+(size/1048576).toFixed(1)+' MB'}
     return libraryState
   }catch{return mediaError('decode')}
 }
 document.addEventListener('visibilitychange',pauseLibrary);document.addEventListener('visibilitychange',drawMirrors)
 globalThis.__wdLibrary=libraryChange
let sideKey='',sideSource=''
 globalThis.__wdSide=(key,src)=>{
   if(key!==sideKey||src!==sideSource){
     sideSource=src;sideKey=key
     for(const sheet of sheets.values())sheet.remove()
     sheets.clear();current=null
     refresh()
   }
   const el=document.querySelector('[data-wd-side]')
   if(!el)return 'pending'
   if(src&&!quiet&&!getComputedStyle(el).backgroundImage.includes(src.slice(-96)))return 'mismatch'
   return sideKey
 }
 const createPowerPolicy=___POWER_MODULE___
 const power=createPowerPolicy({
  enabled:()=>sceneOptions.freeze,
  onChange(){
   if(disposed)return
   pauseLibrary()
   if(!power.frozen){
    if(libraryMedia?.tagName==='VIDEO'&&!libraryMedia.paused)startShots(libraryMedia)
    syncMirrors()
   }
  }
 })
 const createSceneLayer=___SCENE_LAYER_MODULE___
 const sceneLayer=createSceneLayer({
  createPainter:___PAINTER_MODULE___,
  options:sceneOptions,
  state:()=>({
   layer:still,
   paused:disposed||quiet||document.hidden||!main?.isConnected||(power.frozen&&sceneLayer.shown>0),
   ready:expectScene&&!fetching&&libraryMedia?.tagName==='IMG'
  }),
  commit(count,mirror){
   if(hold)releaseHold()
   if(count===1){
    main?.setAttribute('data-wd-opaque','')
    syncMirrors()
    if(power.frozen)sceneLayer.suspend()
   }else if(mirror)drawMirrors()
  }
 })
 globalThis.__wdView=sceneLayer.view
 globalThis.__wdFrame=sceneLayer.frame
 function clearScene(){main?.removeAttribute('data-wd-opaque');sceneLayer.clear()}
 function disposeExtras(){clearMirrors();videos.clear();releaseHold();
   clearScene()
   delete globalThis.__wdView;delete globalThis.__wdSide;delete globalThis.__wdFrame
 }


 function clearStill(){
   if(still){still.parentElement?.removeAttribute('data-wd-opaque');still.parentElement?.removeAttribute('data-wd-still');still.remove();still=null}
 }
 function tune(){quotaSync();syncPet()
   focusButton.setAttribute('aria-pressed',quiet);focusButton.textContent=quiet?'退出专注':'专注'
   focusHint.hidden=!quiet

   const c=night?'20,21,32':'251,249,255',compact=innerWidth<750
   const alpha=v=>'rgba('+c+','+Math.min(.99,v*prefs.shade/100)+')'
   const film='linear-gradient(90deg,'+alpha(compact?.88:.75)+' 48%,'+alpha(compact?.78:.37)+' 87%)'
   const css=navTheme()+'[data-wd-mirror]{isolation:isolate;background-image:none!important;background-color:var(--wd-nav-base)!important}[data-wd-mirror=relative]{position:relative}[data-wd-still]{isolation:isolate}[data-wd-main][data-wd-opaque]{background-image:none!important}[data-wd-opaque]>[data-wd-layer]{contain:paint}[data-wd-opaque]>[data-wd-layer]>img{visibility:hidden}[data-wd-still=relative]{position:relative} [data-wd-layer]{filter:'+(prefs.light===100?'none':'brightness('+prefs.light+'%)')+'} [data-wd-layer]::after{content:"";position:absolute;inset:0;background:'+film+'!important} @media screen and (forced-colors:none){'+composer+'{background-color:rgba('+c+','+(1-prefs.glass/100)+')!important}} @media print{[data-wd-layer]{display:none!important}}'
   const styleText=css+(quiet?'[data-wd-main],[data-wd-side]{background-image:none!important;background-color:rgb('+c+')!important}[data-wd-layer]{display:none!important}':'')
    if(prevCSS!==styleText){custom.textContent=styleText;prevCSS=styleText}
   if(!quiet&&main&&(libraryMedia||prefs.light!==100||prefs.shade!==100)&&!main.hasAttribute('data-wd-stage')){
     if(!still){
       still=document.createElement('div');still.setAttribute('data-wd-layer','');still.setAttribute('aria-hidden','true')
       still.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:-1;background-size:cover;background-position:right center'
       main.setAttribute('data-wd-still',getComputedStyle(main).position==='static'?'relative':'positioned')
     }
     if(libraryMedia){
       still.style.backgroundImage='none'
       still.removeAttribute('data-wall')
       if(libraryMedia.parentNode!==still)still.replaceChildren(libraryMedia,...(hold?[hold]:[]))
     }else if(still.dataset.wall!==String(night)){still.dataset.wall=night;still.style.backgroundImage='url('+imgs[night?0:1]+')'}
     if(sceneLayer.image&&sceneLayer.shown&&sceneLayer.image.parentNode!==still){still.style.overflow='hidden';still.append(sceneLayer.image)}
     if(still.parentNode!==main)main.append(still)
     main.toggleAttribute('data-wd-opaque',!!sceneLayer.shown)
   }else if(main||!libraryMedia||quiet)clearStill()
   pauseLibrary();syncMirrors()
   for(const [k,{input,value}] of Object.entries(fields)){
     if(value){input.value=prefs[k];value.textContent=prefs[k]+'%'}else input.checked=prefs.move
   }
 hint.textContent=quiet?'专注模式 · 已隐藏装饰':libraryMedia?'自定义壁纸 · 自适应绘制':'默认壁纸 · 静态显示'

   note.textContent=saved?'自动保存到本机':'仅本次有效'
 }
 function commit(reload){
   try{localStorage.setItem(key,JSON.stringify(prefs));saved=true}catch{saved=false}
   if(reload)refresh();else tune()
 }
 function attachPanel(el,dark){
   if(main!==el&&still){
     if(libraryMedia&&!quiet){
       main?.removeAttribute('data-wd-opaque');main?.removeAttribute('data-wd-still')
       if(el){
         el.setAttribute('data-wd-still',getComputedStyle(el).position==='static'?'relative':'positioned')
         if(el.moveBefore&&el.isConnected&&still.isConnected)el.moveBefore(still,null)
         else el.append(still)
       }
     }else clearStill()
   }
   main=el;if(night!==dark)lastQuota='';night=dark;watchQuota();dock.toggleAttribute('day',!dark)
   if(!dock.isConnected)document.body.append(dock)
   if(custom.previousSibling!==current)current.after(custom)
   tune()
 }
 function toggleBox(show,focus=true){
   box.hidden=!show;opener.setAttribute('aria-expanded',String(show))
   if(show){if(!sections[3].hidden)requestOp("list");tune();close.focus()}else{if(!pet.hidden)positionPet();if(focus)opener.focus()}
 }
 opener.onclick=()=>toggleBox(box.hidden);close.onclick=()=>toggleBox(false)
 function outside(e){if(!box.hidden&&!e.composedPath().includes(dock))toggleBox(false,false)}
 function keys(e){
   if((e.altKey&&e.shiftKey&&!e.ctrlKey&&!e.metaKey&&e.code==='KeyB')||(!box.hidden&&e.key==='Escape')){
     e.preventDefault();e.stopPropagation();if(!e.repeat)toggleBox(box.hidden)
   }
 }
 function removePanel(){nativeReset.close();clearTimeout(hintTimer);clearTimeout(missingTargetTimer);clearTimeout(mixTimer);clearTimeout(mixExpiry);stopSummary();usagePending?.(null);usageBox?.remove();clearTimeout(expiry);delete globalThis.__wdRequest;delete globalThis.__wdReply;disposePet();clearTimeout(bubbleTimer);quotaObserver.disconnect();clearTimeout(quotaTask);meter.remove();document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',keys,true);clearStill();dock.remove();custom.remove()}
 document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',keys,true)

 let stamp='',observer,timer,current
 const sized=new Set()
 const sizes=new ResizeObserver(later)
 const sheets=new Map()
 let marked=new Map()
 const shell='[data-sidebar-navigation-root],#app-shell-sidebar,[data-app-navigation-rail],[data-app-shell-main-surface],[data-app-shell-main-pane],[data-app-shell-frame],[data-app-shell-pane-content-viewport],[data-app-shell-active-page]'
 const backgrounds='div.absolute.pointer-events-none,[class*="bg-token-main-surface"],[class*="bg-token-side-bar"],[class*="bg-token-bg-primary"]'
 function sync(next){
   for(const [el,key] of marked)if(next.get(el)!==key)el.removeAttribute(key)
   for(const [el,key] of next)if(!el.hasAttribute(key))el.setAttribute(key,'')
   marked=next
 }
 function color(){
   const html=document.documentElement
   if(html.classList.contains('dark')||html.dataset.theme==='dark')return true
   if(html.classList.contains('light')||html.dataset.theme==='light')return false
   let colors=getComputedStyle(document.body).color.match(/[0-9]+/g)
   return colors?Number(colors[0])>145:matchMedia('(prefers-color-scheme:dark)').matches
 }
 function refresh(){
   if(disposed)return
   let dark=color(),compact=innerWidth<750
   const mode=String(dark)+compact

   const next=new Map(),watch=new Set([document.body])
   function track(el){
     while(el && el!==document.documentElement && !watch.has(el)){
       watch.add(el);el=el.parentElement
     }
   }
   document.querySelectorAll(shell).forEach(track)
   let mainCount=0,sideCount=0
   const sides=document.querySelectorAll('#app-shell-sidebar,[data-app-navigation-rail]')
   const mains=document.querySelectorAll('[data-app-shell-main-surface]')
   const panes=document.querySelectorAll('[data-app-shell-main-pane]')
   const targets=mains.length?mains:panes.length?panes:document.querySelectorAll('[data-app-shell-frame]')
   const skip='[role="dialog"],[role="menu"],[aria-modal="true"],[data-app-shell-active-page="false"],[hidden]'
   function surface(host,side){

    const w=host.clientWidth,h=host.clientHeight
    if(host.closest(skip)||w<100||h<140)return
    next.set(host,side?'data-wd-side':'data-wd-main')
    if(side)sideCount++;else mainCount++
    const candidates=host.querySelectorAll(':scope > div,[data-app-shell-main-pane],[data-app-shell-pane-content-viewport],'+backgrounds)
    for(let k=0;k<Math.min(candidates.length,80);k++){
      const n=candidates[k]
      if(n.clientWidth<w*.76||n.clientHeight<h*.65||n.closest(skip+',pre,form,[contenteditable=true]'))continue
      track(n)
      if(marked.get(n)==='data-wd-clear'||getComputedStyle(n).backgroundColor.startsWith('rgb('))next.set(n,'data-wd-clear')
    }
   }
   const hosts=new Set([...targets,...sides])
   for(const el of sized)if(!hosts.has(el)){sizes.unobserve(el);sized.delete(el)}
   for(const el of hosts)if(!sized.has(el)){sizes.observe(el);sized.add(el)}
   targets.forEach(el=>surface(el,false));sides.forEach(el=>surface(el,true))
   // Keep large data URLs in parsed sheets across repeated theme switches.
   let style=sheets.get(mode)
   if(!style){
    style=document.createElement('style')
    const c=dark?'20,21,32':'251,249,255'
    const palette=dark
      ? '--wd-bar:#171824f5;--wd-sheen:#ae9bff15;--wd-focus:#bdaaffad;--wd-menu:#212130fa;--wd-hover:#b29aff25;--wd-shadow:#03051140;'
      : '--wd-bar:#f7f6fdf5;--wd-sheen:#b19beb22;--wd-focus:#7656bdad;--wd-menu:#fcfbfffa;--wd-hover:#8662cb20;--wd-shadow:#35255820;'
    const image=(i)=>'url("'+imgs[i]+'")'
    style.textContent=':root{'+palette+'--wd-film:rgba('+c+','+(compact?'.88':'.75')+');--wd-thin:rgba('+c+','+(compact?'.78':'.37')+');--wd-panel:rgba('+c+',.91);--wd-border:'+(dark?'#d1c6ff38':'#75659048')+';--wd-bubble:'+(dark?'#413960f2':'#eee7fffa')+';--wd-crop:'+(dark?'79%':'0%')+'}'+css.replaceAll('var(--wd-film)','rgba('+c+','+(compact?'.88':'.75')+')').replaceAll('var(--wd-thin)','rgba('+c+','+(compact?'.78':'.37')+')').replaceAll('var(--wd-panel)','rgba('+c+',.91)').replace('var(--wd-wall)',image(dark?0:1)).replace('var(--wd-land)',sideSource?'none':image(dark?2:3))
    if(sideSource){
      style.textContent=style.textContent.replace('background-position:var(--wd-crop) center!important','background-position:center center!important;background-size:cover!important')
      style.textContent+='@media screen{[data-wd-side]{background-image:linear-gradient('+(dark?'#12162799,#12162780':'#f2f5ffad,#f7f6ffc2')+'),url("'+sideSource+'")!important}}'
    }

    sheets.set(mode,style)
   }
   if(current!==style||!style.isConnected){
     if(current){current.disabled=true;current.removeAttribute('id')}
     style.id='wd-local-style'
     if(!style.isConnected)document.head.append(style)
     style.disabled=false
     current=style
   }
   sync(next)
   attachPanel([...next].find(([el,key])=>key==='data-wd-main')?.[0],dark)
   stamp='applied main='+mainCount+' sidebar='+sideCount+' '+(dark?'dark':'light')
   observer.disconnect()
   observer.observe(document.documentElement,{attributes:true,attributeFilter:['class','data-theme','style']})
   
   for(const el of watch)observer.observe(el,{childList:true,attributes:true,attributeFilter:['hidden','data-app-shell-active-page','data-app-shell-sidebar-open']})
 }
 function later(){if(!disposed&&!document.hidden&&!timer)timer=setTimeout(()=>{timer=null;refresh()},100)}
  globalThis.__wdOff=()=>{disposed=true;power.dispose();document.removeEventListener('visibilitychange',later);document.removeEventListener('visibilitychange',queueQuota);cancelMirror();disposeExtras();delete globalThis.__wdChunk;delete globalThis.__wdLibrary;document.removeEventListener('visibilitychange',pauseLibrary);document.removeEventListener('visibilitychange',drawMirrors);stopLibrary();removePanel();
   sizes.disconnect();observer?.disconnect();clearTimeout(timer);removeEventListener('resize',later)
   sync(new Map());for(const sheet of sheets.values())sheet.remove()
   sheets.clear();delete globalThis.__wdStatus;delete globalThis.__wdOff
 }
 try{
   observer=new MutationObserver(records=>{
     // Reattach the existing canvas before paint on route swaps. Keep ordinary mutations debounced.
     if(libraryMedia&&(!main?.isConnected||!still?.isConnected||records.some(r=>r.attributeName==='data-app-shell-active-page'||r.attributeName==='hidden'||(r.type==='childList'&&[...r.addedNodes].some(n=>n.nodeType===1&&n.matches('[data-app-shell-main-surface],[data-app-shell-main-pane]')))))){
       clearTimeout(timer);timer=null;refresh();return
     }
     for(const r of records){
       if(r.type==='attributes'){later();return}
       for(const nodes of [r.addedNodes,r.removedNodes])for(const n of nodes){
         if(n.nodeType===1&&!n.hasAttribute('data-wd-layer')&&(marked.has(n)||n.matches(shell+','+backgrounds)||n.querySelector(shell)||r.target.matches('[data-wd-main],[data-wd-side]'))){later();return}
       }
     }
   })
  refresh();document.addEventListener('visibilitychange',later);addEventListener('resize',later)
  globalThis.__wdStatus=()=>{
    if(prefs.quota && performance.now()-quotaRead>15000)queueQuota()
    return stamp+' quota='+quotaState
  };return stamp
 }catch(e){globalThis.__wdOff();return 'style-error'}
})()
