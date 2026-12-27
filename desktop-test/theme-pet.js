const petEnable=node('input',node('label',companion,'显示龙娘桌宠'),'','pet-enable')
 petEnable.type='checkbox'
 petEnable.onchange=()=>{prefs.pet=petEnable.checked;commit(false)}
 range('size','桌宠大小',petLayout.min,petLayout.max)
 const pass=option(companion,'鼠标穿透','pass')
 const autoEye=option(companion,'自动眨眼','petBlink')
 const trials=node('div',companion,'','face-actions')
 const blinkOnce=node('button',trials,'试眨眼','try-blink')
 const smileOnce=node('button',trials,'试微笑','try-smile')
 const reducedPet=matchMedia('(prefers-reduced-motion: reduce)')
 let poses=null,eyeTimer,returnTimer
 function paintFace(name){
   if(!poses||disposed)return
   const ctx=sprite.getContext('2d')
   ctx.clearRect(0,0,sprite.width,sprite.height)
   ctx.drawImage(poses[name]||poses.idle,0,0,sprite.width,sprite.height)
   pet.dataset.pose=name
 }
 const sprites=createSprites(imgs,()=>disposed)
 async function loadPoses(){
   const loaded=await sprites.loadPoses(sprite)
   if(!loaded)return
   poses=loaded
   if(disposed)return
   for(const [k,b] of faceButtons)b.disabled=!poses[k]
   paintFace('idle');watchPet()
 }
 function stopFaces(){
   clearTimeout(eyeTimer);clearTimeout(returnTimer);clearTimeout(bubbleTimer)
   eyeTimer=returnTimer=null;bubble.hidden=true
   if(pet.dataset.pose!=='idle')paintFace('idle')
 }
 function idleBlink(){
   if(working||sleeping||!poses||disposed||pet.hidden||document.hidden||!prefs.petBlink||reducedPet.matches||eyeTimer||returnTimer)return
   eyeTimer=setTimeout(()=>{eyeTimer=null;if(drag)idleBlink();else express('sleep',260)},3800+Math.random()*3400)
 }
 function express(name,duration){if(sleeping)activity();
   if(!poses||disposed||pet.hidden||document.hidden)return
   clearTimeout(eyeTimer);eyeTimer=null;clearTimeout(returnTimer)
   paintFace(name)
   returnTimer=setTimeout(()=>{returnTimer=null;paintFace(working?workFace:'idle');idleBlink()},duration)
 }
 function watchPet(){updateScenes();
   for(const [k,b] of faceButtons)b.disabled=pet.hidden||!poses?.[k];autoEye.checked=prefs.petBlink
   autoEye.disabled=!prefs.pet||reducedPet.matches
   blinkOnce.disabled=smileOnce.disabled=pet.hidden||!poses
   if(pet.hidden||document.hidden){stopFaces();return}
   if(!prefs.petBlink||reducedPet.matches){clearTimeout(eyeTimer);eyeTimer=null}
   else idleBlink()
 }
 blinkOnce.onclick=()=>express('sleep',720)
 smileOnce.onclick=()=>express('happy',1700)
 document.addEventListener('visibilitychange',watchPet)
 reducedPet.addEventListener('change',watchPet)
 function disposePet(){
   updateScenes();stopFaces();poses=null
   document.removeEventListener('visibilitychange',watchPet)
   reducedPet.removeEventListener('change',watchPet)
 }

 const faceTray=node('div',companion),faceButtons=new Map()
 faceTray.style.cssText='display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:10px 0'
 for(const [k,text] of Object.entries({"think":"思考","work":"工作","celebrate":"庆祝","sad":"委屈","puzzle":"疑惑","shy":"害羞","angry":"生气","nap":"睡眠"})){
   const b=node('button',faceTray,text);b.disabled=true;faceButtons.set(k,b)
   b.style.cssText='font-size:12px;padding:7px 2px'
   b.onclick=()=>express(k,3600)
 }
 const restorePet=node('button',companion,'位置复位','homePet')
 restorePet.onclick=()=>homePet()

 const petHint=node('small',companion,'拖动换位置，单击互动，双击回到右下角')
 const pet=node('button',shadow,'','pet')
 pet.hidden=true
 pet.setAttribute('aria-label','龙娘桌宠，点击互动，方向键移动，Home 复位')
 const sprite=node('canvas',pet),bubble=node('span',pet)
 bubble.hidden=true
 const napOption=option(companion,'闲置后打瞌睡','nap')
 const thinkOption=option(companion,'工作时先思考再读书','think')
 const tryThink=node('button',trials,'试思考','try-think')
 tryThink.onclick=()=>express('think',3200)
 const replyOption=option(companion,'回复后庆祝，中断时委屈','reply')
 const napTrial=node('button',trials,'试打盹','try-nap')
 const sceneHint=node('small',companion,'可点选上方八种姿态试演。移动鼠标、打字或滚动可唤醒。')
 const reduceScene=matchMedia('(prefers-reduced-motion: reduce)')
 const napMark=node('i',pet,'Z ᶻ','napMark')
 napMark.hidden=true
 let sleeping=false,napTimer=0,probeTimer=0,trialTimer=0,lastActivity=0
 let sceneOn=false,tracked=null,route='',started=0,ended=0,cancelled=false
 let idlePeriod=[60000,120000,300000,600000].includes(prefs.napTime)?prefs.napTime:120000
 const napLabel=node('label',companion,'打盹等待时间')
 const napSelect=node('select',napLabel)
 napSelect.style.cssText='color:inherit;background:transparent;border:1px solid #9188b877;border-radius:8px;padding:3px 8px'
 for(const minutes of [1,2,5,10]){
   const o=node('option',napSelect,minutes+' 分钟')
   o.value=minutes*60000;o.style.cssText='color:#202030;background:#eeeaf8'
 }
 napSelect.value=String(idlePeriod)
 napSelect.onchange=()=>{
   prefs.napTime=idlePeriod=Number(napSelect.value)
   clearTimeout(napTimer);napTimer=0;activity();commit(false)
 }
 const stopSelector='button[aria-label],[role=button][aria-label],[data-testid="stop-button"]'
 function isStop(button){
   return button&&button.matches(stopSelector)&&(button.dataset.testid==='stop-button'||/^(?:停止(?:生成图片|生成图像|生成|回复|回答|输出|响应|任务)?|中断(?:任务)?|stop(?: generating| response| streaming| task)?|interrupt)$/i.test((button.getAttribute('aria-label')||'').trim()))
 }
 let working=false,workTimer=0,workFace='think'
 function workPose(value){
   const on=!!(value&&sceneOn&&prefs.think&&poses?.think&&!cancelled&&!reduceScene.matches)
   if(on===working)return
   working=on;clearTimeout(workTimer);workFace='think'
   if(on){
     activity();clearTimeout(napTimer);napTimer=0;stopFaces();paintFace('think');workTimer=setTimeout(()=>{if(working&&poses?.work){workFace='work';if(!returnTimer)paintFace(workFace)}},4200)
   }else{
     stopFaces();lastActivity=performance.now()
     if(sceneOn){idleBlink();planNap()}
   }
 }
 function pauseReply(){
   workPose(false)
   clearTimeout(probeTimer);probeTimer=0;tracked=null;route='';started=ended=0;cancelled=false
 }
 let replySample=null
 function readReply(){
   const t=performance.now()
   if(replySample && replySample.url===location.href && t-replySample.t<250 && replySample.area?.isConnected)return replySample
   const area=[...document.querySelectorAll('[data-wd-main] [data-composer-body],[data-wd-main] [data-codex-composer-root]')].find(n=>!n.closest('[hidden],[aria-hidden=true],[data-app-shell-active-page=false],[role=dialog]')&&n.getClientRects().length)
   const buttons=area?[...area.querySelectorAll(stopSelector)].filter(b=>!b.closest('[aria-hidden=true],[hidden]')&&b.getClientRects().length):[]
   return replySample={t,url:location.href,area,buttons,stop:buttons.some(isStop)}
 }
 function checkReply(){
   probeTimer=0
   if(!sceneOn||(!prefs.reply&&!prefs.think)||document.hidden)return
   const {area,buttons,stop}=readReply()

   if(area!==tracked||route!==location.href||area?.closest('[hidden],[aria-hidden=true],[data-app-shell-active-page=false]')){
     pauseReply();tracked=area;route=location.href
   }
   if(area&&!area.closest('[hidden],[aria-hidden=true],[data-app-shell-active-page=false]')){
     const now=performance.now()

     if(stop){
       if(!started)started=now||1
       workPose(true)
       ended=0
     }else if(started){
       if(!ended)ended=now
       if(now-ended>=600){
         const stopped=cancelled;const show=!cancelled&&ended-started>=550&&buttons.length>0&&!drag
         started=ended=0;cancelled=false
         workPose(false)
         if((show||stopped)&&prefs.reply){activity();express(stopped?'sad':'celebrate',3600)}
       }
     }
   }
   probeTimer=setTimeout(checkReply,started||document.hasFocus()?650:1250)
 }
 function onStop(e){
   if(!started)return
   if(e.type==='keydown'){if(e.key==='Escape'){cancelled=true;workPose(false)};return}
   const btn=e.target?.closest?.(stopSelector)
   if(btn&&tracked?.contains(btn)&&isStop(btn)){cancelled=true;workPose(false)}
 }
 function planNap(){if(reduceScene.matches)return;
   if(working||!sceneOn||!prefs.nap||napTimer||sleeping)return
   napTimer=setTimeout(()=>{
     napTimer=0
     if(performance.now()-lastActivity<idlePeriod||drag||returnTimer){if(drag||returnTimer)lastActivity=performance.now();planNap();return}
     doze(false)
   },Math.max(1,idlePeriod-(performance.now()-lastActivity)))
 }
 function doze(trial){
   if(working||!sceneOn||!poses||pet.hidden||document.hidden)return
   clearTimeout(napTimer);napTimer=0;clearTimeout(trialTimer)
   stopFaces();sleeping=true;paintFace(poses.nap?'nap':'sleep');napMark.hidden=false
   if(trial)trialTimer=setTimeout(activity,3500)
 }
 function activity(){
   lastActivity=performance.now()
   if(sleeping){
     clearTimeout(trialTimer);sleeping=false;napMark.hidden=true
     paintFace('idle');idleBlink()
   }
   planNap()
 }
 function updateScenes(){
   idlePeriod=prefs.napTime||120000;napSelect.value=String(idlePeriod);napSelect.disabled=!prefs.pet||!prefs.nap;napOption.checked=prefs.nap;replyOption.checked=prefs.reply
   napOption.disabled=replyOption.disabled=!prefs.pet||reduceScene.matches
   thinkOption.checked=prefs.think
   thinkOption.disabled=!prefs.pet||!poses?.think||reduceScene.matches
   tryThink.disabled=!poses?.think||pet.hidden
   napTrial.disabled=!poses||pet.hidden
   const on=!!poses&&!disposed&&!pet.hidden&&!document.hidden
   if(on!==sceneOn){
     sceneOn=on
     const method=on?'addEventListener':'removeEventListener'
     for(const type of ['pointermove','pointerdown','wheel','keydown','touchstart'])document[method](type,activity,{capture:true,passive:true})
     for(const type of ['pointerdown','click','keydown'])document[method](type,onStop,true)
     lastActivity=performance.now()
   }
   if(!on||!prefs.nap||reduceScene.matches){
     clearTimeout(napTimer);napTimer=0;clearTimeout(trialTimer)
     if(sleeping){sleeping=false;napMark.hidden=true;if(on)paintFace('idle')}
   }else planNap()
   if(!on||(!prefs.reply&&!prefs.think)||reduceScene.matches)pauseReply()
   else if(!probeTimer)checkReply()
   else workPose(started&&!cancelled)
 }
 napTrial.onclick=()=>doze(true)

 companion.append(trials,restorePet,sceneHint,petHint)
 let loading=false,drag=null,bubbleTimer,ignoreClick=false,phrase=0
 const words=['别一直看着我呀。','嗯？叫我吗？','星光已送达 ✦','再戳就要喷火啦！']
 function petBounds(){
   return petLayout.bounds(innerWidth,innerHeight,pet.offsetWidth,pet.offsetHeight,box.hidden?0:box.offsetWidth)
 }
 function positionPet(){
   const {x:w,y:h}=petBounds()
   const x=12+w*prefs.petX,y=12+h*prefs.petY
   pet.style.left=x+'px';pet.style.top=y+'px'
   bubble.style.top=y<60?'100%':'auto';bubble.style.bottom=y<60?'auto':'100%'
   bubble.style.left=x<innerWidth/2?'0':'auto';bubble.style.right=x<innerWidth/2?'auto':'0'
 }
 function syncPet(){
   petEnable.checked=prefs.pet
   pet.hidden=!prefs.pet||quiet;watchPet()
   pet.style.width=petLayout.width(prefs.size,innerWidth,innerHeight)+'px'
   pet.style.pointerEvents=prefs.pass?'none':'auto'
   pet.inert=prefs.pass
   pass.checked=prefs.pass
   pass.disabled=restorePet.disabled=fields.size.input.disabled=!prefs.pet
   petHint.textContent=prefs.pass?'穿透时可直接点击桌宠下方的内容，关闭后可拖动。':'拖动换位置，单击轮换表情，双击回到右下角。'
   if(pet.hidden)return
   if(!loading){
     loading=true
     sprites.drawPet(sprite).then(()=>{if(disposed)return;pet.dataset.ready='yes';positionPet();loadPoses().catch(()=>{pet.dataset.pose='unavailable';petHint.textContent='暂时无法加载表情'})}).catch(()=>{pet.hidden=true;loading=false;petHint.textContent='桌宠素材加载失败'})
   }
   positionPet()
 }
 const clampPet=v=>Math.max(0,Math.min(1,v))
 pet.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary)return
   pet.setPointerCapture(e.pointerId);ignoreClick=false
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:prefs.petX,b:prefs.petY}
 }
 pet.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(!ignoreClick&&Math.hypot(dx,dy)<4)return
   ignoreClick=true
   const span=petBounds()
   prefs.petX=clampPet(drag.a+dx/span.x)
   prefs.petY=clampPet(drag.b+dy/span.y)
   positionPet()
 }
 pet.onlostpointercapture=pet.onpointercancel=pet.onpointerup=()=>{if(drag){drag=null;if(ignoreClick)commit(false)}}
 function homePet(){prefs.petX=defaults.petX;prefs.petY=defaults.petY;commit(false)}
 pet.ondblclick=homePet
 pet.onkeydown=e=>{
   if(!['Home','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
   e.preventDefault();e.stopPropagation()
   if(e.key==='Home')return homePet()
   prefs.petX=clampPet(prefs.petX+({ArrowLeft:-.03,ArrowRight:.03}[e.key]||0))
   prefs.petY=clampPet(prefs.petY+({ArrowUp:-.03,ArrowDown:.03}[e.key]||0))
   commit(false)
 }
 pet.onclick=e=>{
   if(ignoreClick&&e.detail){ignoreClick=false;return}
   express(['shy','puzzle','happy','angry'][phrase%4],2100);bubble.hidden=false;bubble.textContent=words[phrase++%words.length]
   clearTimeout(bubbleTimer);bubbleTimer=setTimeout(()=>bubble.hidden=true,2300)
   if(!matchMedia('(prefers-reduced-motion:reduce)').matches)sprite.animate([{translate:'0 0'},{translate:'0 -9px',offset:.38},{translate:'0 0'}],{duration:370,easing:'ease-out'})
 }
