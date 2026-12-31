const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const t=fs.readFileSync('desktop-test/theme.js','utf8')
let enter,check,tips=[],now=new Date(2026,11,31,19,0).getTime()
const doc={addEventListener(k,f){enter=f},removeEventListener(){},querySelectorAll:()=>tips}
const hover=vm.runInNewContext(t.slice(t.indexOf('function hoverTimes()'),t.indexOf('function installReader()'))+';hoverTimes()',{disposed:false,document:doc,Date:{now:()=>now},setInterval(f){check=f},clearInterval(){}})
function point(textContent){enter({target:{textContent,isConnected:true,matches:()=>true,contains:()=>false,getAttribute:()=>'',getBoundingClientRect:()=>({}),closest:()=>null}})}
function tip(innerText){tips=[{innerText,getClientRects:()=>[1],closest:()=>null}];check()}
const read=()=>hover.merge([{left:84},{left:71}],now)
point('5 小时用量上限 剩余 84%');tip('4 小时 37 分钟后重置')
assert.equal(read()[0].reset,now+277*60000);assert(!read()[1].reset)
point('每周限额 剩余 71%');check();assert(!read()[1].reset)
tip('3 天 4 小时 37 分钟后重置');assert.equal(read()[1].reset,now+(3*1440+277)*60000)
tips=[];now+=60000;assert.equal(read()[0].reset,now+276*60000)
now+=276*60000;assert(!read()[0].reset);assert(read()[1].reset)
console.log('PASS 84% 4h37m, 71% weekly, cross-hover, retained after close, expiry')
