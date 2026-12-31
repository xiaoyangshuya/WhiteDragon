'use strict'
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{parentPort}=require('node:worker_threads')
const {vector,reconcile}=require('./tokens.cjs')
const files=new Map()
function scanFile(file){
 const st=fs.statSync(file)
 let f=files.get(file)
 if(!f||st.size<f.offset||f.ino!==st.ino||st.size===f.offset&&f.mtime!==st.mtimeMs){
   f={ino:st.ino,offset:0,events:[],model:'未知',review:false}
   files.set(file,f)
 }
 if(f.offset===st.size)return f
 const fd=fs.openSync(file,'r'),buf=Buffer.allocUnsafe(512*1024)
 let pos=f.offset,tail=Buffer.alloc(0),skip=false
 try{
 while(pos<st.size){
  const count=fs.readSync(fd,buf,0,Math.min(buf.length,st.size-pos),pos)
  if(!count)break
  let start=0
  while(start<count){
   const i=buf.subarray(0,count).indexOf(10,start)
   const part=buf.subarray(start,i<0?count:i)
   if(i<0){
    if(!skip&&tail.length+part.length<2048*1024)tail=Buffer.concat([tail,part])
    else skip=true
    break
   }
   // A large tool result or compaction is unrelated to token accounting.
   const kind=skip&&tail.toString('utf8',0,200).match(/"type"\s*:\s*"([^"]+)"/)?.[1]
   const irrelevant=kind==='compacted'||kind==='response_item'
   const line=skip?null:tail.length?Buffer.concat([tail,part]):part
   tail=Buffer.alloc(0);skip=false;start=i+1;f.offset=pos+start
   if(!line){if(!irrelevant)f.bad=(f.bad||0)+1;continue}
   const head=line.toString('utf8',0,200)
   if(!/session_meta|turn_context|token_count|token_usage_record|task_started|task_complete|turn_aborted/.test(head))continue
   try{
    const {timestamp,type,payload:p}=JSON.parse(line.toString())
    if(type==='session_meta'){
      f.id=p.id;f.session=p.session_id||p.id;f.review=p.thread_source==='guardian_review'
      f.account=p.creator_account_id
    }else if(type==='turn_context'){
      f.model=typeof p.model==='string'?p.model.slice(0,80):'未知'
    }else if(type==='token_usage_record'&&p.usage){
      const last=vector(p.usage)
      if(!last||!Number.isFinite(Date.parse(timestamp))){f.bad=(f.bad||0)+1;continue}
      f.events.push({t:Date.parse(timestamp),specific:!!p.model,model:String(p.model||f.model).slice(0,80),response:p.response_id,turn:p.turn_id||f.active,detail:true,last})
    }else if(type==='event_msg'){
      const t=Date.parse(timestamp)
      if(!Number.isFinite(t))continue
      if(p.type==='task_started'){f.started=true;f.active=p.turn_id}
      if((p.type==='task_complete'||p.type==='turn_aborted')&&p.turn_id===f.active)f.active=null
      if((p.type==='task_complete'||p.type==='turn_aborted')&&p.turn_id&&!f.review)f.events.push({t,end:p.type,turn:p.turn_id})
      if(p.type==='task_started'&&p.turn_attribution?.turn_trigger==='guardian_review')f.review=true
      if(p.type==='task_started'&&f.review&&p.turn_id)f.events.push({t,turn:p.turn_id,link:{parent:p.turn_attribution?.parent_turn_id,root:p.turn_attribution?.root_turn_id||p.root_turn_id}})
      if(p.type==='task_started'&&!f.review)f.events.push({t,msg:true,turn:p.turn_id})
      if(p.type==='token_count'){
       const r=p.rate_limits
       const quota=r&&(!r.limit_id||r.limit_id==='codex')?[r.primary,r.secondary].filter(x=>x&&Number.isFinite(x.used_percent)&&x.used_percent>=0&&x.used_percent<=100&&x.window_minutes>0).map(x=>[x.window_minutes,x.used_percent,x.resets_at]):[]
       const sum=vector(p.info?.total_token_usage),last=vector(p.info?.last_token_usage)
       if((p.info?.total_token_usage&&!sum)||(p.info?.last_token_usage&&!last))f.bad=(f.bad||0)+1
       f.events.push({t,turn:p.turn_id||f.active,model:f.model,quota,sum,last,initial:!f.started})
      }
    }
   }catch{f.bad=(f.bad||0)+1}
  }
  pos+=count
 }
 f.mtime=st.mtimeMs
 }finally{fs.closeSync(fd)}
 return f
}
function date(t){const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
// Use original observations, before display downsampling. Never infer pricing from tokens.
function attribute(reset,points,calls,tasks,errors){
 const changes=[]
 let high=0,correction=false
 for(let i=0;i<points.length;i++){
   const [to,used]=points[i],from=i?points[i-1][0]:reset-18000000
   if(used<high){correction=true;continue}
   const delta=+(used-high).toFixed(6)
   high=used
   if(delta<=0)continue
   const row={from,to,delta}
   changes.push(row)
   if(!i){row.reason='首个快照前';continue}
   if(errors||correction){row.reason=errors?'记录不完整':'快照回调';continue}
   if(to<=from||to-from>120000){row.reason='快照间隔异常或超过 2 分钟';continue}
   let lo=0,hi=calls.length
   while(lo<hi){const mid=(lo+hi)>>1;if(calls[mid].t<=from)lo=mid+1;else hi=mid}
   const set=[]
   while(lo<calls.length&&calls[lo].t<=to)set.push(calls[lo++])
   if(!set.length){row.reason='没有匹配调用';continue}
   if(set.some(c=>c.review)){row.reason='含自动审核';continue}
   if(set.some(c=>!c.model||!c.task)){row.reason='缺少模型或任务标记';continue}
   const c=set[0]
   if(set.some(o=>o.task!==c.task||o.model!==c.model)){row.reason='多个模型或任务';continue}
   if(to-set.at(-1).t>3000){row.reason='缺少紧邻快照的调用';continue}
   if(tasks.some(o=>o.task!==c.task&&o.start<=to&&o.end>from)){row.reason='有并行任务';continue}
   row.model=c.model;row.task=c.task
 }
 return {reset,points,changes,correction}
}

function catalog(home){
 const src=path.join(home,'sqlite','codex.db')
 if(!fs.existsSync(src))return null
 function query(file){
   const db=new (require('node:sqlite').DatabaseSync)(file,{readOnly:true})
   try{
     const where=" FROM local_thread_catalog WHERE source_kind='chatgpt' AND missing_candidate=0"
     const meta=db.prepare('SELECT count(DISTINCT host_id) hosts,count(*) n'+where).get()
     if(meta.hosts!==1)return null
     const row=db.prepare('SELECT substr(display_title,1,96) title, max(source_updated_at,coalesce(source_recency_at,0)) t'+where+' ORDER BY t DESC LIMIT 1').get()
     const t=Math.round(row?.t*1000)
     if(!(t>0&&t<=Date.now()+60000))return null
     return {title:row.title||'未命名会话',t,count:meta.n}
   }finally{db.close()}
 }
 try{return query(src)}catch(err){
   if(err.errcode!==14&&err.errcode!==8)return null
 }
 // Sandbox may lack permission to open SQLite shared memory. Use a short-lived read-only snapshot.
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wd-catalog-')),dst=path.join(dir,'catalog.db')
 try{
   const stamp=()=>['','-wal'].map(s=>{const f=fs.statSync(src+s,{throwIfNoEntry:false});return f?f.size+':'+f.mtimeMs:'-'}).join('/')
   const before=stamp()
   for(const s of ['','-wal'])if(fs.existsSync(src+s)){
     if(fs.statSync(src+s).size>32*1024*1024)return null
     fs.copyFileSync(src+s,dst+s,fs.constants.COPYFILE_EXCL)
   }
   if(before===stamp())return query(dst)
 }finally{
   for(const s of ['','-wal','-shm'])fs.rmSync(dst+s,{force:true})
   fs.rmdirSync(dir)
 }
 return null
}
function collect(home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex')){
 const found=new Set(),entries=[]
 let errors=0
 function visit(dir){
  if(!fs.existsSync(dir))return
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
   const name=path.join(dir,e.name)
   if(e.isDirectory())visit(name)
   else if(e.isFile()&&e.name.endsWith('.jsonl')){
    try{const f=scanFile(name);found.add(name);entries.push(f);errors+=f.bad||0}catch{errors++}
   }
  }
 }
 for(const n of ['sessions','archived_sessions'])visit(path.join(home,n))
 for(const k of files.keys())if(!found.has(k))files.delete(k)
 const account=entries.filter(f=>f.account&&!f.review).sort((a,b)=>b.mtime-a.mtime)[0]?.account
 const log=[]
 for(const f of entries)if(f.id&&(!account||!f.account||account===f.account))for(const e of f.events)log.push({f,e})
 log.sort((a,b)=>a.e.t-b.e.t)
 const quality=reconcile(log)
 const titles=new Map(),rounds=new Map(),roundCount=new Map()
 try{
   const index=path.join(home,'session_index.jsonl')
   if(fs.existsSync(index))for(const line of fs.readFileSync(index,'utf8').split('\n')){
     if(!line.trim())continue
     try{const m=JSON.parse(line);if(m.id&&typeof m.thread_name==='string')titles.set(m.id,m.thread_name.trim().slice(0,120))}catch{}
   }
 }catch{}
 for(const {f,e} of log){
   if(f.review||!e.msg||!e.turn||rounds.has(e.turn))continue
   const id=f.session||f.id,n=(roundCount.get(id)||0)+1
   roundCount.set(id,n)
   rounds.set(e.turn,{round:n,thread:titles.get(id)||titles.get(f.id)||''})
 }

 const links=new Map(),calls=[],hours=new Map(),taskIds=new Map(),periods=new Map(),starts=new Map(),ends=new Map(),groups=new Map(),ids=new Map(),seen=new Set(),limits=new Map(),recent=new Map()
 for(const {f,e,tokens} of log){
   if(e.link){links.set(e.turn,e.link);continue}
   if(e.end){ends.set(e.turn,e);continue}
   if(e.msg&&e.turn)starts.set(e.turn,e.t)
   const key=e.response?'response:'+e.response:e.msg&&e.turn?'turn:'+e.turn:JSON.stringify([f.id,e.t,e.turn,e.detail,e.quota,e.sum,e.last,e.msg])
   if(seen.has(key))continue
   seen.add(key)
   for(const [minutes,used,reset] of e.quota||[])if(!f.review){
     limits.set(minutes,{minutes,used,reset,t:e.t})
     if(minutes===300&&used>=0&&used<=100&&reset&&e.t<=reset*1000&&e.t>=reset*1000-18001000){
       // The server sometimes rounds the reset estimate within a few minutes.
       const end=[...periods.keys()].find(k=>Math.abs(reset*1000-k)<180000)||reset*1000
       if(!periods.has(end))periods.set(end,[])
       const pts=periods.get(end),point=[e.t,used]
       pts.push(point)
     }
   }
   if(!e.msg&&!tokens)continue
   if(!ids.has(f.session))ids.set(f.session,ids.size+1)
   const sid=ids.get(f.session),day=date(e.t)
   let a=[0,0,0,0]
   if(!e.msg){
     a=tokens
     if(!a[0]&&!a[2])continue
     if(e.turn&&!taskIds.has(e.turn)&&!f.review)taskIds.set(e.turn,taskIds.size+1)
     const task=taskIds.get(e.turn)
     calls.push({t:e.t,task,model:e.specific&&e.model!=='未知'?e.model:null,review:f.review||e.model==='codex-auto-review'})
     const h=new Date(e.t).getHours(),hourKey=day+'|'+h+'|'+e.model
     if(!hours.has(hourKey))hours.set(hourKey,{day,h,model:e.model,total:0})
     hours.get(hourKey).total+=a[0]+a[2]
     const turn=e.turn||key
     let r=recent.get(turn)||{model:e.model,a:[0,0,0,0],n:0,review:f.review}
     if(!r.review)Object.assign(r,rounds.get(turn)||{},{thread:rounds.get(turn)?.thread||("会话 "+sid)});r.task=task;if(r.model!==e.model)r.model="多模型";r.t=e.t;r.n++;a.forEach((v,i)=>r.a[i]+=v);recent.set(turn,r)
   }
   const model=e.model||'',k=[day,sid,model,f.review].join('|')
   if(!groups.has(k))groups.set(k,{day,sid,model,review:f.review,a:[0,0,0,0],messages:0,n:0})
   const g=groups.get(k)
   if(e.msg)g.messages++
   else {g.n++;a.forEach((v,i)=>g.a[i]+=v)}
 }
 let latest=null
 for(const [turn,r] of recent){
   const end=ends.get(turn)
   r.start=starts.get(turn)||0
   if(!end||r.review)continue
   r.t=end.t
   if(end.end==='task_complete'){
     r.done=end.t
     if(!latest||latest.done<r.done)latest=r
   }else r.cancelled=true
 }
 const tasks=[...starts].map(([id,start])=>({task:taskIds.get(id),start,end:ends.get(id)?.t||recent.get(id)?.t||start}))
 const windows=[...periods].sort((a,b)=>b[0]-a[0]).map(([reset,points])=>attribute(reset,points,calls,tasks,errors))
 const history=windows.flatMap(w=>w.changes)
 // Count original readings. The chart omits repeated readings only for display.
 const rawPoints=new Map(windows.map(w=>[w,w.points]))
 for(const w of windows){
   w.points=w.points.filter((p,i,a)=>!i||i===a.length-1||p[1]!==a[i-1][1]||p[1]!==a[i+1][1])
 }
 const summary=new Map()
 for(const r of history){
   const day=date(r.to),h=new Date(r.to).getHours(),key=day+'|'+h+'|'+(r.model||'')
   if(!summary.has(key))summary.set(key,{day,h,model:r.model||'',delta:0})
   summary.get(key).delta+=r.delta
 }
 // Link only explicit review relationships. Do not send session IDs or message text to the UI.
 for(const [id,link] of links){
   const review=recent.get(id),parent=recent.get(link.parent)||recent.get(link.root)
   if(!parent||!review?.review||parent.review)continue
   const stats=parent.audit||(parent.audit={count:0,calls:0,tokens:0})
   stats.count++;stats.calls+=review.n;stats.tokens+=review.a[0]+review.a[2]
   review.parent=parent.task;review.thread=parent.thread;review.round=parent.round
 }

 const ranked=[...recent.values()].sort((a,b)=>b.t-a.t)
 const visible=new Set([...ranked.filter(x=>!x.review).slice(0,60),...ranked.filter(x=>x.review).slice(0,60)])
 const entriesShown=ranked.filter(r=>visible.has(r))
 for(const r of entriesShown){
   if(!r.task||!r.start||r.review)continue
   const end=r.t
   const span=windows.filter(w=>rawPoints.get(w).some(p=>p[0]>=r.start&&p[0]<=end))
   let n=0,observed=0,estimated=0,unknown=0,boundary=0
   const reasons={}
   for(const w of span){
     const inside=rawPoints.get(w).filter(p=>p[0]>=r.start&&p[0]<=end)
     n+=Math.max(0,inside.length-1)
     for(const c of w.changes){
       if(c.to<r.start||c.to>end)continue
       if(c.from<r.start||c.reason==='首个快照前'){boundary+=c.delta;continue}
       observed+=c.delta
       if(c.task===r.task)estimated+=c.delta
       else if(!c.task){
         unknown+=c.delta
         const why=c.reason||'快照证据不足'
         reasons[why]=(reasons[why]||0)+c.delta
       }
     }
   }
   r.cost={n,observed,estimated,unknown,boundary,reasons}
 }

 windows.splice(30)
 const labels={}
 for(const w of windows)for(const row of w.changes)if(row.task&&!labels[row.task])labels[row.task]=true
 for(const r of recent.values())if(r.task&&labels[r.task])labels[r.task]={thread:r.thread,round:r.round}
 let activity=null;try{activity=catalog(home)}catch{}
 return {activity,quality,labels,cost:[...summary.values()],hours:[...hours.values()],windows,latest,rows:[...groups.values()],limits:[...limits.values()],recent:entriesShown,at:Date.now(),errors}
}
if(parentPort)parentPort.on('message',()=>{try{parentPort.postMessage(collect())}catch{parentPort.postMessage({failed:true})}})
module.exports={collect,attribute}

