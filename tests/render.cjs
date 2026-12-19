// Offline regression tests. Only load the scheduling functions from the source checkout.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const code=fs.readFileSync(path.join(__dirname,'../desktop-test/theme.js'),'utf8')
function part(start,end){
 const a=code.indexOf(start),b=code.indexOf(end,a)
 assert(a>=0&&b>a,start);return code.slice(a,b)
}
let tests=0
function check(got,expected){assert.deepStrictEqual(got,expected);tests++}
let draws=0,cb=null,seq=0,cancels=0,focus=true
const video={tagName:'VIDEO',videoWidth:640,videoHeight:360,readyState:4,currentTime:0,paused:false,
 requestVideoFrameCallback(fn){cb=fn;return ++seq},cancelVideoFrameCallback(){cancels++}}
const c={width:100,height:120,getContext:()=>({drawImage(){draws++}}),remove(){}}
const ctx=vm.createContext({document:{hidden:false,hasFocus:()=>focus},disposed:false,quiet:false,
 libraryMedia:video,hold:null,shownFrames:0,sceneImage:null,clearTimeout,setTimeout,main:{isConnected:true},frameBusy:false,
 fitMode:'cover',sceneZoom:100,devicePixelRatio:1,still:{clientWidth:640,clientHeight:360},node:(tag,parent,txt,id)=>({id}),effects:{},
 localStorage:{getItem:()=>null,setItem(k,v){ctx.chosen=v}}})
vm.runInContext(part('const rateChoice=',"node('small',effects,'默认壁纸")+
 part('const mirrors=new Map()', 'function syncMirrors()')+
 part('globalThis.__wdView=', 'globalThis.__wdFrame=')+
 ';globalThis.test={mirrors,drawMirrors,cancelMirror,rateChoice,clearMirrors}',ctx)
const t=ctx.test
t.mirrors.set({isConnected:true,removeAttribute(){}},c)
t.drawMirrors();t.drawMirrors();check(draws,1)
cb(1000,{mediaTime:1});cb(1200,{mediaTime:1});check(draws,2)
cb(1210,{mediaTime:2});check(draws,3)
cb(1220,{mediaTime:3});check(draws,3)
focus=false;cb(1300,{mediaTime:4});check(draws,3)
cb(1400,{mediaTime:5});check(draws,4)
const stale=cb;t.cancelMirror();check(cancels,1);stale(1600,{mediaTime:6});check(draws,4)
ctx.document.hidden=true;t.drawMirrors();check(draws,4)
ctx.document.hidden=false;c.width++;t.drawMirrors();check(draws,5)
t.clearMirrors();check(t.mirrors.size,0)
ctx.shownFrames=1;ctx.sceneImage={width:640,height:360}
const view=()=>ctx.__wdView('cover',100,true)
check(t.rateChoice.id,'wd-cadence');check(t.rateChoice.value,'balanced')
for(const value of ['smooth','saver','balanced']){
 t.rateChoice.value=value;t.rateChoice.onchange();check(ctx.chosen,value)
 focus=true;check(view().endsWith('|front|'+value),true)
 focus=false;check(view().endsWith('|idle|'+value),true)
}
ctx.frameBusy=true;check(view(),'busy')
ctx.document.hidden=true;check(view(),'paused')
ctx.document.hidden=false;ctx.quiet=true;check(view(),'paused')
ctx.quiet=false;ctx.frameBusy=false;ctx.main.isConnected=false;check(view(),'paused')
check(code.includes('prepareMotion('),false)
check(code.includes('function idleBlink('),true)
console.log('PASS',tests)


