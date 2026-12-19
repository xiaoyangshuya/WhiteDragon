const $=q=>document.querySelector(q),key=location.hash.slice(1)||sessionStorage.studio
sessionStorage.studio=key;history.replaceState(null,'','/')
let items=[],selected,tab='全部',state={},fav=new Set(JSON.parse(localStorage.favorites||'[]'))
const kinds={video:'视频',scene:'场景',image:'图片',web:'网页',other:'其他'}
const label=x=>x.nativeId?'场景 · 原生实验':x.fileUrl?kinds[x.kind]:kinds[x.kind]+(x.coverUrl?' · 仅封面':' · 无预览')
async function api(url){
 const r=await fetch('/'+url,{method:'POST',headers:{'X-Studio':key}})
 if(!r.ok)throw Error(r.status)
 return r.json()
}
function node(parent,tag,txt,cls){
 const el=document.createElement(tag);if(cls)el.className=cls
 if(txt)el.textContent=txt;parent.append(el);return el
}
function status(s){
 state=s
 $('#link').textContent=s.live?'桌面端已连接':'桌面端未连接'
 $('#current').textContent=items.find(x=>x.id===s.active)?.title||'内置龙娘'
 $('#hint').textContent=!s.live?'设置会保留。退出托盘中的 ChatGPT 后，用 01-Start.cmd 启动。':s.report.startsWith('scene:')?({'scene:playing':'原生场景播放中　'+(s.fps||'测量帧率中'),'scene:paused':'场景取帧已暂停','scene:starting':'等待引擎窗口…','scene:engine':'请启动 Wallpaper Engine 后再点原生播放','scene:capture':'未取得有效画面，已保留封面','scene:window':'未找到引擎窗口，已保留封面'}[s.report]||'场景不可用，已保留封面'):s.report.startsWith('frozen:')?'解码重试失败，已保留视频画面。可重新应用。':s.report.startsWith('retry:')?'正在重试视频解码…':s.report.startsWith('progress:')?'正在传入壁纸 '+s.report.slice(9)+'%':s.report.startsWith('failed')?'已回退 · '+(s.report==='failed:read'?'读取失败，请重新扫描并应用':s.report.startsWith('failed:video')?'视频解码或播放失败 '+s.report.slice(7):'媒体加载失败 '+s.report.slice(7)):s.report==='playing'?'视频播放中':s.report==='loaded'?'图片已显示':s.report==='paused'?'壁纸已暂停':s.active?'等待桌面端加载…':'已启用内置主题'
}
function preview(x){
 $('#framing').hidden=$('#native').hidden=!x?.nativeId;selected=x;const stage=$('#stage');stage.replaceChildren()
 const video=x?.fileUrl&&x.kind==='video'
 if(x?.fileUrl||x?.coverUrl){
  const el=node(stage,video?'video':'img')
  if(video){el.muted=true;el.loop=true;el.controls=true;el.autoplay=true;if(x.coverUrl)el.poster=x.coverUrl}
  el.onerror=()=>{if(el.isConnected){$('#info').textContent='预览失败，请检查文件或编码。';$('#use').disabled=true}}
  el.src=x.fileUrl||x.coverUrl
 }
 $('h2').textContent=x?.title||'没有匹配的壁纸'
 $('#mode').textContent=x?label(x):''
 $('#info').textContent=!x?'试试其他分类或搜索词。':x.fileUrl?(x.size/1048576).toFixed(1)+' MB'+(video?' · 桌面端静音循环':''):'使用工坊预览图，不运行场景或网页脚本。'
 $('#use').disabled=!(x?.fileUrl||x?.coverUrl)
 $('#use').textContent=x&&!x.fileUrl?'应用封面':'应用到主界面'
 $('#star').disabled=!x;$('#star').textContent=fav.has(x?.id)?'★':'☆'
 for(const c of $('#grid').children)c.classList.toggle('chosen',c.dataset.id===x?.id)
}
function render(force=false){
 const q=$('#search').value.trim().toLowerCase()
 const list=items.filter(x=>(tab==='全部'||(tab==='收藏'?fav.has(x.id):tab===kinds[x.kind]))&&(x.title+' '+x.source).toLowerCase().includes(q))
 $('#stats').textContent='显示 '+list.length+' / '+items.length+' 项　·　'+items.filter(x=>x.fileUrl).length+' 项可用原文件'
 $('#grid').replaceChildren()
 for(const x of list){
  const c=node($('#grid'),'button','','card');c.dataset.id=x.id;c.title=x.title
  const img=node(c,'img');img.loading='lazy';img.alt=x.coverUrl?'':'本地媒体';if(x.coverUrl)img.src=x.coverUrl
  node(c,'span',x.title);node(c,'small',label(x))
  const badge=[fav.has(x.id)?'★':'',state.active===x.id?'已选':''].filter(Boolean).join(' ')
  if(badge)node(c,'em',badge)
  c.onclick=()=>preview(x)
 }
 const next=list.find(x=>x.id===selected?.id)||list[0]
 if(force||!next||next!==selected)preview(next)
 else for(const c of $('#grid').children)c.classList.toggle('chosen',c.dataset.id===next.id)
}
async function load(url){
 const s=await api(url);items=s.items;status(s)
 const [mode,z]=(s.view||'cover 100').split(' ');$('#fit').value=mode;$('#zoom').value=z;$('#amount').textContent=z+'%';explainFit();const list=$('#side');list.replaceChildren(new Option('内置昼夜侧栏',''),new Option('跟随主壁纸','follow'))
 for(const name of s.sides||[])list.add(new Option(name,name))
 list.value=s.side||''
 selected=items.find(x=>x.id===(selected?.id||s.active));render(true)
}
for(const name of ['全部','收藏',...Object.values(kinds)]){
 const b=node($('nav'),'button',name,name===tab?'on':'')
 b.onclick=()=>{$('nav .on').classList.remove('on');b.className='on';tab=name;render()}
}
$('#search').oninput=()=>render()
$('#scan').onclick=()=>load('scan')
$('#folder').onclick=()=>api('folder')
$('#star').onclick=()=>{
 const id=selected.id;fav.has(id)?fav.delete(id):fav.add(id);localStorage.favorites=JSON.stringify([...fav])
 $('#star').textContent=fav.has(id)?'★':'☆';render()
}
async function apply(id){
 status(await api('apply/'+id));$('#stage video')?.pause();render()
}
$('#native').onclick=async()=>{status(await api('native/'+selected.id));render()}
$('#side').onchange=async e=>{status(await api('side/'+encodeURIComponent(e.target.value)));$('#sideNote').textContent='已保存，连接后自动应用'}
$('#use').onclick=()=>apply(selected.id)
$('#reset').onclick=()=>apply('')
window.onunhandledrejection=()=>{$('#link').textContent='操作失败，请重新打开管理器'}
let refreshing=false
async function syncStatus(){
 if(document.hidden||refreshing||!state)return
 refreshing=true
 try{const s=await api('status');const changed=s.active!==state.active;status(s);if(changed)render()}
 finally{refreshing=false}
}
load('list').then(()=>setInterval(syncStatus,5000))
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncStatus()})
document.onvisibilitychange=()=>{if(document.hidden)$('#stage video')?.pause()}


$('#zoom').oninput=()=>$('#amount').textContent=$('#zoom').value+'%'
function explainFit(){
 $('#fitHelp').textContent={cover:'随窗口等比铺满，居中裁去少量边缘。',contain:'保留完整画面，比例不同时会留边。',fill:'按窗口拉伸，人物比例可能变化。'}[$('#fit').value]
}
async function saveView(){
 explainFit()
 $('#amount').textContent=$('#zoom').value+'%'
 status(await api('view/'+$('#fit').value+'/'+$('#zoom').value))
}
$('#zoom').onchange=saveView
$('#fit').onchange=()=>{$('#zoom').value=100;return saveView()}
$('#fitReset').onclick=()=>{$('#fit').value='cover';return $('#fit').onchange()}
