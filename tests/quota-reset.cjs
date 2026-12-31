const fs=require('fs'),assert=require('assert/strict'),q=eval(fs.readFileSync('desktop-test/theme-quota.js','utf8'))
let now=new Date(2026,11,31,19).getTime(),end=now+90*60000
for(const s of ['5 小时\n剩余 5%\n20:30 重置\n每周 70% 01-04 15:00','5 小时限额 5% 1 小时 30 分钟后重置','5-hour limit 5% left · Resets at 8:30 PM','5 小时 5% 20:30'])assert.equal(q.nativeHour(s,now)?.reset,end,s)
for(const s of ['每周 70% 20:30 重置','5 小时 5% 每周 80% 20:30 重置','5 小时 5% 18:20 重置'])assert.equal(q.nativeHour(s,now),null)
let text='5 小时 剩余 5% 20:30 重置',left=5,callback,expire
const doc={body:{},querySelectorAll:()=>text?[{innerText:text,getClientRects:()=>[1],closest:()=>false}]:[],addEventListener(){},removeEventListener(){}}
const t=fs.readFileSync('desktop-test/theme.js','utf8')
const reader=require('vm').runInNewContext(t.slice(t.indexOf('function hoverTimes()'),t.indexOf('const nativeReset=installReader()'))+';installReader()',{
setInterval(){},clearInterval(){},document:doc,Date:{now:()=>now},disposed:false,quotaTools:q,limits:()=>[['5 小时',left]],quotaStrings:()=>['5 小时 剩余 '+left+'%'],snapshots:[],usageBox:null,MutationObserver:class{constructor(cb){callback=cb}observe(){}disconnect(){}},requestAnimationFrame:cb=>{cb();return 0},cancelAnimationFrame(){},setTimeout:cb=>{expire=cb},clearTimeout(){}})
function open(){callback([{target:{nodeType:1,closest:()=>true}}])}
open();text='';assert.equal(reader.read()[0].reset,end);left=3;assert.equal(reader.read()[0].popup,true)
left=100;assert.equal(reader.read()[0].reset,null)
left=5;text='5 小时 剩余 5% 20:30 重置';open();now=end;expire();assert.equal(reader.read()[0].reset,null);reader.close()
console.log('PASS popup capture, retain after close, usage decline, reset, expiry, mixed weekly and 5h')
