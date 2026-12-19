from pathlib import Path
import base64, json
import tempfile
p=Path(__file__).resolve().parents[1]
tmp=tempfile.TemporaryDirectory(prefix="wd-smoke-",ignore_cleanup_errors=True)
work=Path(tmp.name)
s=(p/'desktop-test/theme.js').read_text('utf8')
im=['data:image/png;base64,'+base64.b64encode((p/f'assets/{k}.png').read_bytes()).decode() for k in ('night','day','side-night','side-day')]
s=s.replace("location.protocol!=='app:'||location.hostname!=='-'||","").replace('___ASSETS___',json.dumps(im)).replace("return 'style-error'","throw e").replace("refresh();document.addEventListener('visibilitychange',later);","globalThis.t={readReply,drawMirrors,cancelMirror,get mirror(){return mirrorTask},mirrors,setVideo(v){libraryMedia=v},get quiet(){return quiet}};refresh();document.addEventListener('visibilitychange',later);")
(work/'theme-test.js').write_text('window.result='+s,'utf8')
(work/'mock.html').write_text("""<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'self' 'unsafe-inline';img-src data: blob:;style-src 'unsafe-inline';media-src data: blob:"><body><div data-app-shell-frame style="width:1080px;height:690px"><aside id="app-shell-sidebar" style="width:240px;height:650px"></aside><main data-app-shell-main-surface style="width:800px;height:650px"><div data-composer-body><button data-testid="stop-button">mock</button></div></main></div><pre id="out" style="position:fixed;top:12px;left:15px;background:white;color:black;z-index:2147483647;font:22px monospace;padding:12px">WAIT</pre><script>window.onerror=(m,s,l)=>document.querySelector('#out').textContent='ERROR '+l+' '+m;window.onunhandledrejection=e=>document.querySelector('#out').textContent='REJECT '+e.reason</script><script src="theme-test.js"></script><script>
const log=document.querySelector('#out'), checks=[]
const ok=(v,n)=>{if(!v)throw Error(n);checks.push(n)}
const root=[...document.body.children].find(e=>e.shadowRoot).shadowRoot
const quiet=[...root.querySelectorAll('button')].find(b=>b.textContent==='专注')
ok(result.startsWith('applied main=1'),result)
ok(getComputedStyle(document.querySelector('main')).backgroundImage.includes('data:image/png'),'default')
ok(t.readReply().stop,'reply')
const rate=root.querySelector('#wd-cadence')
ok(rate.value==='balanced','default profile')
for(const name of ['smooth','saver','balanced']){
 rate.value=name;rate.dispatchEvent(new Event('change'))
 ok(localStorage.getItem('wd-scene-cadence-v1')===name,'profile '+name)
}
ok(!root.querySelector('#wd-summary').checked,'usage opt-in')
ok(!document.querySelector('[data-wd-motion]'),'static')
for(let i=0;i<20;i++){quiet.click();ok(t.quiet,'hide');quiet.click();ok(!t.quiet,'show')}
const pet=root.querySelector('#pet-enable');ok(pet,'pet');if(!pet.checked)pet.click()
const video=document.createElement('video')
let cb,seq=0,cancel=0,draws=0
Object.defineProperties(video,{videoWidth:{value:640},videoHeight:{value:360},paused:{value:false},readyState:{value:4}})
video.requestVideoFrameCallback=f=>{cb=f;return ++seq}
video.cancelVideoFrameCallback=id=>cancel++
t.setVideo(video)
t.mirrors.set(document.querySelector('aside'),{width:60,height:60,getContext:()=>({drawImage(){draws++}}),remove(){}})
t.drawMirrors();t.drawMirrors();ok(draws===1,'same-frame layout');cb(1000,{mediaTime:1});cb(1200,{mediaTime:1});cb(1500,{mediaTime:2})
ok(draws===3,'new frames only')
Object.defineProperty(document,'hidden',{configurable:true,value:true})
document.dispatchEvent(new Event('visibilitychange'))
ok(cancel===1&&!t.mirror,'suspend')
cb(2000,{mediaTime:3});ok(draws===3&&!t.mirror,'late callback')
t.setVideo(null);t.mirrors.clear()
Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))
setTimeout(()=>{
 if(log.textContent!=='WAIT')return
 ok(__wdStatus().startsWith('applied'),'resume')
 ok(pet.checked,'pet retained')
 const key='image '+'a'.repeat(48)
 const data=document.createElement('canvas').toDataURL('image/jpeg').split(',')[1]
 ok(__wdLibrary(key,true)==='pull:0','custom')
 ok(__wdChunk(key,0,atob(data).length,'image/jpeg',data,'')==='loading','cover')
 ok(__wdFrame(data)==='scene:playing','scene')
 ok(__wdView('cover',100,true)==='busy','backpressure')
 ok(__wdFrame(data)==='scene:busy','drop')
 quiet.click()
 ok(__wdLibrary(key,true)==='scene:paused','scene suspend')
 ok(__wdFrame(data)==='scene:paused','hidden frame')
 quiet.click()
 ok(__wdLibrary('',false)==='builtin','builtin restored')
 ok(!document.querySelector('[data-wd-layer]'),'layer cleanup')
 document.documentElement.className='dark'
 window.dispatchEvent(new Event('resize'))
 setTimeout(()=>{
 ok(getComputedStyle(document.querySelector('main')).backgroundImage.includes('data:image/png'),'night')
 __wdOff()
 ok(!window.__wdStatus&&!document.querySelector('[data-wd-main]'),'cleanup')
 log.textContent='PASS '+checks.length
},300)
},1700)
</script>""",'utf8')



import base64
# A unique, isolated test key ensures the fixture never touches existing settings.
from uuid import uuid4
script=(work/'theme-test.js').read_text('utf8')
script='const storage=new Map();const testStore={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};'+script.replace('localStorage','testStore')
html=(work/'mock.html').read_text('utf8').replace('localStorage','testStore')
html=html.replace('src="theme-test.js"','src="data:text/javascript;base64,'+base64.b64encode(script.encode()).decode()+'"').replace("script-src 'self'","script-src data:")
dest=p/'dist'/('WhiteDragon-UI-'+uuid4().hex[:6]+'.html')
dest.parent.mkdir(exist_ok=True)
dest.write_text(html,'utf8')
print(dest)
