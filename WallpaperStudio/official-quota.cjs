'use strict'
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process')
function installed(){
 const root='C:\\Program Files\\WindowsApps'
 let pkg=''
 try{
   pkg=cp.execFileSync('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',['-NoProfile','-NonInteractive','-Command','(Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1).PackageFullName'],{encoding:'utf8',timeout:2200,windowsHide:true,stdio:['ignore','pipe','ignore']}).trim()
 }catch{}
 if(!/^OpenAI\.Codex_[\d.]+_x64__2p2nqsd0c76g0$/i.test(pkg))return null
 const exe=path.join(root,pkg,'app','resources','codex.exe')
 return fs.existsSync(exe)?exe:null
}
function normalize(result,now){
 const obj=result?.rateLimitsByLimitId?.codex??result?.rateLimits
 if(!obj||obj.limitId&&obj.limitId!=='codex')return []
 const rows=[]
 for(const x of [obj.primary,obj.secondary]){
   const minutes=x?.windowDurationMins,used=x?.usedPercent,reset=x?.resetsAt
   if(![300,10080].includes(minutes)||!Number.isFinite(used)||used<0||used>100||!Number.isSafeInteger(reset)||reset*1000<=now||reset*1000>now+minutes*60000+60000)continue
   rows.push({minutes,used,reset,t:now})
 }
 return rows
}
function query(){
 return new Promise(resolve=>{
   const exe=installed()
   if(!exe)return resolve({status:'missing',rows:[]})
   const child=cp.spawn(exe,['app-server','--stdio'],{cwd:path.dirname(exe),windowsHide:true,stdio:['pipe','pipe','pipe']})
   let done=false,reason='startup',initialized=false
   const timer=setTimeout(()=>finish('timeout'),7800)
   function finish(status,rows=[]){
     if(done)return
     done=true;clearTimeout(timer)
     child.stdin.end()
     if(child.pid&&child.exitCode===null)setTimeout(()=>{if(child.exitCode===null)child.kill()},600).unref()
     resolve({status,rows})
   }
   child.stderr.on('data',b=>{if(/failed to initialize sqlite|unable to open database|access is denied|os error 5\)/i.test(b.toString()))reason='access'})
   child.once('error',()=>finish('startup'))
   child.once('close',()=>finish(initialized?'closed':reason))
   child.stdin.on('error',()=>{})
   function send(obj){child.stdin.write(JSON.stringify({jsonrpc:'2.0',...obj})+'\n')}
   require('readline').createInterface({input:child.stdout}).on('line',s=>{
     if(done)return
     let msg;try{msg=JSON.parse(s)}catch{return}
     if(msg.method)return
     if(msg.id===1&&!initialized){
       if(!msg.result)return finish('init')
       initialized=true
       send({method:'initialized',params:{}})
       send({method:'account/rateLimits/read',id:2,params:{}})
     }else if(msg.id===2&&initialized){
       if(msg.error)return finish(/login|sign in|not authenticated|authenticat|chatgpt account|unauthorized|401/i.test(msg.error.message)?'login':'unavailable')
       const rows=normalize(msg.result,Date.now())
       finish(rows.length?'ok':'empty',rows)
     }
   })
   send({method:'initialize',id:1,params:{clientInfo:{name:'whitedragon_quota',title:'WhiteDragon',version:'0.9.1'}}})
 })
}
let cached,until=0,inflight
async function read(){
 if(inflight)return inflight
 if(Date.now()<until)return cached
 inflight=query().catch(()=>({status:'unavailable',rows:[]})).then(v=>{
   cached=v;until=Math.min(Date.now()+(v.status==='ok'?300000:120000),...v.rows.map(r=>r.reset*1000))
   return v
 }).finally(()=>{inflight=null})
 return inflight
}
module.exports={read,normalize}
