(function createUsage(load,{historyRows=()=>[],readQuota,showNative,readIntervals,markChat,visibleRemaining,chatDelta,isDisposed}){
 const host=document.createElement('div'),root=host.attachShadow({mode:'closed'})
 document.body.append(host)
 function el(p,tag,cls='',text=''){
   const n=document.createElement(tag);n.className=cls;n.textContent=text;p.append(n);return n
 }
 const css=el(root,'style')
 css.textContent=`
 :host{all:initial}
 *{box-sizing:border-box}
 dialog{color-scheme:dark;--fg:#f5f4ff;--dim:#b1afc7;--line:#ffffff19;--bg:#171822;--card:#ffffff05;--ac:#c4acff;--sky:#74d6ed;--peach:#f8b998;--fill:#bb9bff22;--track:#ffffff10;margin:auto;border:1px solid var(--line);border-radius:22px;width:min(690px,95vw);max-width:none;max-height:92vh;padding:22px 24px;background:radial-gradient(ellipse at top left,var(--fill),transparent 48%),var(--bg);color:var(--fg);font:14px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;box-shadow:0 24px 100px #05061766;scrollbar-width:thin;overscroll-behavior:contain}
 dialog.day{color-scheme:light;--fg:#272339;--dim:#615d75;--line:#27233921;--bg:#fafaff;--card:#ffffffb0;--ac:#7253c2;--sky:#1889a2;--peach:#b26028;--fill:#8561d517;--track:#30284c10}
 dialog::backdrop{background:#06061673}
 header,nav,.row,.line,.pair,.legend,footer{display:flex;align-items:center;gap:8px}
 header,nav,.line,footer{justify-content:space-between}
 header{margin-bottom:18px}h2,h3{margin:0;font-weight:600}h2{font-size:19px}h3{font-size:14px}
 small,footer,.dim{color:var(--dim);font-size:12px}
 button{color:var(--dim);background:none;font:inherit;cursor:pointer;padding:5px 10px;border:0;border-radius:10px;white-space:nowrap}
 button:hover,button[aria-pressed=true]{background:var(--fill);color:var(--ac)}
 button:focus-visible{outline:2px solid var(--ac)}
 .x{font-size:21px;line-height:1.1}.pair{gap:1px}.row{flex-wrap:wrap}
 .limits,.cards{display:grid;gap:9px;grid-template-columns:repeat(2,minmax(0,1fr))}
 .limits{margin-bottom:15px}.cards{grid-template-columns:repeat(3,minmax(0,1fr));margin:14px 0 18px}
 article{min-width:0;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 13px}
 .value{display:block;font-size:20px;line-height:28px;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 .model{font-size:15px}b{font-weight:600}.track{height:6px;background:var(--track);border-radius:9px;overflow:hidden;margin:9px 0 5px;display:flex}
 .track i{display:block;height:100%}.split{height:10px;margin:12px 0}
 .legend{justify-content:space-between;gap:6px;flex-wrap:wrap;font-size:12px}
 .legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px}
 .block{margin-top:15px;border-top:1px solid var(--line);padding-top:14px}
 .map{display:grid;grid-auto-flow:column;gap:4px;margin:10px 0 7px}
 .tile{padding:0;min-height:10px;aspect-ratio:1.12;border-radius:3px;background:var(--track);max-height:20px}
 .tile:hover,.tile:focus-visible{outline:1px solid var(--ac)}
 footer{margin-top:16px;gap:12px;flex-wrap:wrap}
 .recent{display:grid;grid-template-columns:1.3fr repeat(4,1fr);gap:8px;padding:10px 0;text-align:right;font-size:13px}
 .recent span:first-child{text-align:left}.recent+.recent{border-top:1px solid var(--line)}
 .recent.dim{font-size:12px;padding-bottom:6px}
 .warn{color:var(--peach)}.a{color:var(--ac)}.s{color:var(--sky)}
 .graph svg{width:100%;display:block;margin:9px 0;cursor:crosshair}.graph text{fill:var(--dim);font-size:11px}.pair button:disabled{opacity:.4;cursor:default}
 .audit{margin:8px 0;max-height:210px;overflow:auto;scrollbar-width:thin}
 .event{display:grid;grid-template-columns:130px 67px minmax(0,1fr);gap:7px;align-items:center;font-size:12px;padding:8px 1px;border-top:1px solid var(--line)}
 .note{display:block;margin:10px 0;line-height:1.65}
 .modelrow{padding:5px 0;font-size:13px}.modelcard{margin:9px 0}.modelcard summary{font-size:12px;cursor:pointer;color:var(--dim)}
 .modelcard details[open] summary{color:var(--ac)}
 .modelcard b,.event span{overflow-wrap:anywhere}.graph svg{touch-action:pan-y}
 nav{flex-wrap:wrap}.pair{flex-wrap:wrap}.row button{font-size:12px;padding:5px 7px}
 .spot{border:1px solid var(--ac);border-radius:16px;padding:15px;margin:12px 0;background:linear-gradient(120deg,var(--fill),transparent)}
 .spot .primary{background:var(--ac);color:var(--bg);font-weight:650}
 .spot .line{flex-wrap:wrap}.roundname{font-size:16px;overflow-wrap:anywhere;margin:10px 0}.taskdetail summary{overflow-wrap:anywhere}
 .taskdetail summary span{font-weight:600}.taskdetail summary small{display:inline-block}nav{flex-wrap:wrap}
 .taskdetail{border-top:1px solid var(--line);padding:10px 0}
 .taskdetail summary{cursor:pointer;font-size:13px;line-height:1.8}.taskdetail summary b{margin:0 12px}.taskdetail summary small{display:inline;color:var(--dim)}
 .taskdetail[open] summary{color:var(--ac)}.taskdetail .note{margin:6px 0}
 @media(max-width:600px){dialog{padding:15px}nav{flex-wrap:wrap}.cards{grid-template-columns:repeat(2,minmax(0,1fr))}.recent{font-size:11px;gap:3px}button{padding:5px 7px}.map{gap:2px}}
 `
 const d=el(root,'dialog');d.setAttribute('aria-label','额度与用量')
 function btn(p,label,fn,cls=''){const b=el(p,'button',cls,label);b.type='button';b.onclick=fn;return b}
 const head=el(d,'header'),title=el(head,'div')
 el(title,'h2','','额度与用量')
 const stamp=el(title,'small'),actions=el(head,'div','row')
 if(showNative)btn(actions,'查看原生额度',()=>{d.close();showNative()})
 const reload=btn(actions,'刷新',()=>refresh())
 const close=btn(actions,'×',()=>d.close(),'x');close.setAttribute('aria-label','关闭用量面板')
 const main=el(d,'div')
 let period=0,data,tab=0,range=0,busy=false,historicalOpen=false,liveBlock=null,liveFirst='',quotaGrid=null,quotaKey=''
 const num=n=>n.toLocaleString('en-US'),fmt=n=>n>=1e6?(n/1e6).toFixed(2)+'M':n>=1e4?(n/1e3).toFixed(1)+'K':num(n)
 const pct=(n,z)=>z?(100*n/z).toFixed(1)+'%':'—'
 const date=t=>new Date(t).toLocaleDateString('sv-SE'),time=t=>new Date(t).toTimeString().slice(0,5)
 const relative=(days)=>{const a=new Date();a.setDate(a.getDate()-days);return date(a)}
 function bar(parent,parts,cls=''){
   const track=el(parent,'div','track '+cls)
   for(const [value,color] of parts){const seg=el(track,'i');seg.style.width=Math.min(100,Math.max(0,value))+'%';seg.style.background='var(--'+color+')'}
 }
 function breakdown(p,a){
   const [input,cache,out,reason]=a,total=input+out
   const parts=[['缓存输入',cache,'ac'],['非缓存输入',input-cache,'sky'],['输出',out,'peach']]
   bar(p,parts.map(([,v,c])=>[100*v/(total||1),c]),'split')
   const l=el(p,'div','legend')
   for(const [k,v,c] of parts){
     const label=el(l,'span');el(label,'i').style.background='var(--'+c+')';label.append(k+' '+fmt(v)+' · '+pct(v,total));label.title=num(v)+' Token'
   }
   el(p,'small','', '输入合计 '+num(input)+'　·　输出中含推理 '+num(reason))
 }
 let taskKind='main',metric='token',chosen='',showUnknown=false
 const clock=t=>new Date(t).toTimeString().slice(0,8)
 const unknown='未知来源'
 const pp=x=>Number(x.toFixed(3))+' 个百分点'
 const taskName=id=>id?'任务 #'+id:'未标记任务'
 const rate=(v,total)=>v>0&&v/total<.0005?'<0.1%':pct(v,total)
 function costSummary(parent,rows){
   const b=el(parent,'div','block')
   const totals=new Map()
   let all=0
   for(const r of rows){
     const k=r.model||unknown
     totals.set(k,(totals.get(k)||0)+r.delta);all+=r.delta
   }
   const h=el(b,'div','line')
   el(h,'h3','','额度归因 · 插件估算');el(h,'small','','5 小时额度累计增加 '+pp(all))
   if(!all){el(b,'small','','没有可用于估算的额度增量。');return}
   if(!totals.has(unknown))totals.set(unknown,0)
   const sorted=[...totals].sort((a,b)=>b[1]-a[1])
   const colors=['ac','sky','peach','dim']
   bar(b,sorted.map(([name,n],i)=>[100*n/all,name===unknown?'dim':colors[i%3]]),'split')
   for(const [key,v] of sorted){
     const r=el(b,'div','line modelrow')
     el(r,'span',key===unknown?'dim':'',key+(key===unknown?'':' · 估算'))
     el(r,'b',key===unknown?'dim':'a',pp(v)+'　'+rate(v,all))
   }
   el(b,'small','note','分母是所选时间内五小时额度的累计正向变化，含未知来源。没有匹配到的模型不代表零消耗。')
 }
 function attribution(parent,w){
   costSummary(parent,w.changes)
   const b=el(parent,'div','block')
   const title=el(b,'div','line');el(title,'h3','','快照变化与任务')
   if(w.correction)el(b,'small','warn','本期出现回调，只统计创新高的增量，回调后的新增部分记为未知。')
   const group=el(title,'div','pair')
   for(const [v,label] of [[false,'全部'],[true,'只看未知']])btn(group,label,()=>{showUnknown=v;render()}).setAttribute('aria-pressed',v===showUnknown)
   const rows=w.changes.filter(r=>!showUnknown||!r.model).slice().reverse()
   const table=el(b,'div','audit')
   for(const r of rows){
     const line=el(table,'div','event')
     el(line,'span','dim',r.reason==='首个快照前'?'截至 '+clock(r.to):clock(r.from)+' – '+clock(r.to))
     el(line,'b','s','+'+Number(r.delta.toFixed(3))+' pp')
     el(line,'span','',r.model?r.model+' · '+taskName(r.task)+(data.labels?.[r.task]?.round?' · '+roundTitle(data.labels[r.task]):'')+'（估算）':unknown+' · '+r.reason)
   }
   if(!rows.length)el(table,'small','','没有符合条件的变化。')
   el(b,'small','note','pp 为百分点。相邻快照不超过 2 分钟、仅有一个明确的模型和任务，且快照前 3 秒内有调用记录时才估算。并行、审核、缺失和首个快照之前的变化均记为未知。时间吻合不能证明因果。任务编号仅供本次汇总对照「最近用量」。')
 }
 function historyPlot(parent,first){
   const block=el(parent,'div','block')
   const h=el(block,'div','line')
   el(h,'h3','','模型历史')
   const control=el(h,'div','pair')
   for(const [key,label] of [['token','本地 Token'],['quota','估算额度']])btn(control,label,()=>{metric=key;chosen='';render()}).setAttribute('aria-pressed',metric===key)
   const tokens=metric==='token',hourly=range===1
   const source=(tokens?data.hours:data.cost).filter(r=>r.day>=first)
   const scores=new Map()
   for(const o of source){const name=o.model||unknown;scores.set(name,(scores.get(name)||0)+(tokens?o.total:o.delta))}
   if(!scores.size){el(block,'p','dim','选定时间内没有对应记录。');return}
   if(!scores.has(chosen))chosen=[...scores.keys()].sort((a,b)=>scores.get(b)-scores.get(a))[0]
   const chips=el(block,'div','row')
   for(const name of scores.keys())btn(chips,name,()=>{chosen=name;render()}).setAttribute('aria-pressed',chosen===name)
   const start=first||source.reduce((a,x)=>x.day<a?x.day:a,date(Date.now()))
   const dates=[]
   if(hourly){for(let i=0;i<=new Date().getHours();i++)dates.push(i)}
   else for(let t=new Date(start+'T12:00:00');date(t)<=date(Date.now());t.setDate(t.getDate()+1))dates.push(date(t))
   const values=new Map()
   for(const r of source)if((r.model||unknown)===chosen){
     const key=hourly?r.h:r.day
     values.set(key,(values.get(key)||0)+(tokens?r.total:r.delta))
   }
   const vals=dates.map(d=>values.get(d)||0),peak=Math.max(1,...vals)
   const unit=n=>tokens?fmt(n):Number(n.toFixed(3))+' pp'
   const wrap=el(block,'div','graph')
   function svg(tag,attrs,parent=wrap){
     const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
     for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v)
     parent.append(n);return n
   }
   const chart=svg('svg',{viewBox:'0 0 610 164',role:'img','aria-label':chosen+' '+(tokens?'本地 Token':'估算额度增量')})
   const x=i=>dates.length===1?320:68+514*i/(dates.length-1),y=n=>131-112*n/peak
   for(const v of [0,peak/2,peak]){
     svg('line',{x1:68,x2:582,y1:y(v),y2:y(v),stroke:'var(--line)','stroke-dasharray':'3 4'},chart)
     svg('text',{x:62,y:y(v)+4,'text-anchor':'end'},chart).textContent=unit(v)
   }
   const label=i=>hourly?dates[i]+':00':dates[i].slice(5)
   const stride=Math.max(1,Math.ceil((dates.length-1)/6))
   dates.forEach((d,i)=>{
     if(i%stride===0&&dates.length-i-1>=stride*.6||i===dates.length-1)svg('text',{x:x(i),y:154,'text-anchor':'middle'},chart).textContent=label(i)
   })
   const path=vals.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ')
   svg('path',{d:path+'V131H'+x(0)+'Z',fill:'var(--fill)'},chart)
   svg('path',{d:path,stroke:tokens?'var(--ac)':'var(--sky)',fill:'none','stroke-width':2.5},chart)
   const dot=svg('circle',{r:4.5,fill:'var(--sky)',stroke:'var(--bg)','stroke-width':2},chart)
   const info=el(block,'div','line'),val=el(info,'b','s')
   el(info,'small','',tokens?'本地日志 · '+num(scores.get(chosen))+' Token':'插件估算 · '+pp(scores.get(chosen)))
   let pos=0
   function pick(i){
     pos=i;dot.setAttribute('cx',x(i));dot.setAttribute('cy',y(vals[i]))
     val.textContent=(hourly?label(i):dates[i])+'　'+(!values.has(dates[i])?'无记录':tokens?num(vals[i])+' Token':pp(vals[i]))
   }
   pick(vals.indexOf(Math.max(...vals)))
   chart.onpointermove=e=>{
     const r=chart.getBoundingClientRect()
     pick(Math.min(vals.length-1,Math.max(0,Math.round(((e.clientX-r.left)*610/r.width-68)/514*(vals.length-1)))))
   }
   chart.tabIndex=0
   chart.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pick(Math.max(0,Math.min(vals.length-1,pos+(e.key==='ArrowLeft'?-1:1))))}}
   el(block,'small','note',(hourly?'按小时':'按天')+'汇总。基线表示没有记录到用量，不保证实际消耗为零。')
 }
 function modelView(parent,sorted,total,first,list){
   const h=el(parent,'div','line block')
   el(h,'h3','','Token 使用占比 · 本机日志')
   el(h,'small','',num(total)+' Token')
   for(const [model,m] of sorted.sort((a,b)=>(b[1].a[0]+b[1].a[2])-(a[1].a[0]+a[1].a[2]))){
     const card=el(parent,'article','modelcard'),top=el(card,'div','line')
     el(top,'b','',model);el(top,'b','a',rate(m.a[0]+m.a[2],total))
     const review=list.filter(x=>x.model===model&&x.review).reduce((n,x)=>n+x.n,0)
     el(card,'small','',m.n+' 条用量记录 · '+num(m.a[0]+m.a[2])+' Token'+(review?'　自动审核 '+review+' 次':''))
     bar(card,[[100*(m.a[0]+m.a[2])/(total||1),'ac']])
     const details=el(card,'details');el(details,'summary','','查看输入、缓存和输出')
     breakdown(details,m.a)
   }
   const reviews=list.filter(x=>x.review)
   if(reviews.length)el(parent,'small','note','独立分类 · 自动审核 '+reviews.reduce((n,x)=>n+x.n,0)+' 次，共 '+num(reviews.reduce((n,x)=>n+x.a[0]+x.a[2],0))+' Token，已计入上方总量。依据 guardian_review 标记识别，无法推断具体审核对象或扣费。')
   costSummary(parent,data.cost.filter(r=>r.day>=first))
   historyPlot(parent,first)
 }

 function buildTrendPeriods(){
   const now=Date.now(),base=(data.windows||[]).map(w=>({...w,points:w.points.slice(),changes:(w.changes||[]).slice()}))
   const liveArr=typeof readQuota==='function'?readQuota():[]
   const liveHour=liveArr&&liveArr[0]?liveArr[0]:null
   const obs=historyRows().filter(r=>r[0]>=now-18000000&&r[0]<=now&&r[1]!=null).map(r=>[r[0],+(100-r[1]).toFixed(2)])
   if(liveHour&&liveHour.left!=null){
     const curUsed=+(100-liveHour.left).toFixed(2)
     if(!obs.length||obs.at(-1)[1]!==curUsed)obs.push([now,curUsed])
   }
   if(!obs.length)return base
   if(base.length&&base[0].reset>now){
     const lastT=base[0].points.length?base[0].points.at(-1)[0]:0
     const extra=obs.filter(pt=>pt[0]>lastT)
     if(extra.length){
       base[0].points=base[0].points.concat(extra)
       base[0].mergedLive=true
     }
     return base
   }
   const hasReset=!!(liveHour&&liveHour.reset&&liveHour.reset>now)
   const changes=[]
   for(let j=1;j<obs.length;j++){
     const [from,prevUsed]=obs[j-1],[to,curUsed]=obs[j]
     if(to<=from||to-from>900000||curUsed<=prevUsed||date(from)!==date(to))continue
     const delta=+(curUsed-prevUsed).toFixed(2)
     const matched=matchCodexTurns(from,to)
     changes.push({from,to,delta,reason:matched.count?'同期有 Codex 日志（捕获 '+fmt(matched.tokens)+' Token）':'无 Codex 日志（可能为 Chat 或其他端消耗）'})
   }
   base.unshift({
     reset:hasReset?liveHour.reset:now,
     hasReset,
     live:true,
     points:obs,
     changes,
     correction:false
   })
   return base
 }
 function trend(p){
   const periods=buildTrendPeriods()
   if(!periods.length){el(p,'p','dim','暂无五小时额度快照');return}
   period=Math.min(period,periods.length-1)
   const cur=periods[period]
   const {reset,points}=cur,first=reset-18000000
   const end=points[points.length-1],start=points[0]
   const h=el(p,'div','line block')
   el(h,'h3','','5 小时额度 · 已用比例'+(cur.live?'（本期 · 进行中）':cur.mergedLive?'（含前端观测）':''))
   const nav=el(h,'div','pair')
   btn(nav,'上一期',()=>{period++;render()}).disabled=period===periods.length-1
   btn(nav,'下一期',()=>{period--;render()}).disabled=period===0
   const inf=el(p,'div','line')
   const spanText=cur.live&&!cur.hasReset
     ?'最近 5 小时 · 进行中（悬停原生额度可同步重置时刻）'
     :date(first).slice(5)+' '+time(first)+' – '+date(reset).slice(5)+' '+time(reset)+' 重置'
   el(inf,'small','',spanText)
   el(inf,'b','a','已记录 '+start[1]+'% → '+end[1]+'%')
   const box=el(p,'div','graph')
   const svg=(tag,props,parent=box)=>{
     const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
     for(const [k,v] of Object.entries(props))n.setAttribute(k,v)
     parent.append(n);return n
   }
   const chart=svg('svg',{viewBox:'0 0 610 164',role:'img','aria-label':'五小时额度变化，按时间从左到右'})
   const x=t=>42+550*Math.max(0,Math.min(1,(t-first)/18000000)),y=v=>134-1.2*v
   for(const v of [0,25,50,75,100]){
     svg('line',{x1:42,x2:592,y1:y(v),y2:y(v),stroke:'var(--line)','stroke-dasharray':'3 4'},chart)
     svg('text',{x:34,y:y(v)+4,'text-anchor':'end'},chart).textContent=v+'%'
   }
   for(let i=0;i<=5;i++){
     const t=first+3600000*i
     svg('text',{x:x(t),y:156,'text-anchor':'middle'},chart).textContent=time(t)
   }
   if(points.length>1){
     const path=points.map(([t,v],i)=>i?'H'+x(t)+'V'+y(v):'M'+x(t)+' '+y(v)).join(' ')
     svg('path',{d:path+'V134H'+x(start[0])+'Z',fill:'var(--fill)'},chart)
     svg('path',{d:path,fill:'none',stroke:'var(--ac)','stroke-width':2.5,'stroke-linejoin':'round'},chart)
   }
   const marker=svg('circle',{r:4.5,fill:'var(--sky)',stroke:'var(--bg)','stroke-width':2},chart)
   const info=el(p,'div','line'),readout=el(info,'b','s')
   el(info,'small','',points.length+(cur.live?' 个前端观测点':' 个快照')+' · 空白区无数据')
   let selected=points.length-1
   function pick(i){
     selected=i
     const [t,v]=points[i]
     marker.setAttribute('cx',x(t));marker.setAttribute('cy',y(v))
     readout.textContent=time(t)+'　已用 '+v+'%　剩余 '+Number((100-v).toFixed(2))+'%'
   }
   pick(selected)
   chart.onpointermove=e=>{
     const r=chart.getBoundingClientRect(),pos=610*(e.clientX-r.left)/r.width
     let best=0
     points.forEach(([t],i)=>{if(Math.abs(x(t)-pos)<Math.abs(x(points[best][0])-pos))best=i})
     pick(best)
   }
   chart.tabIndex=0
   chart.onkeydown=e=>{
     if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();pick(Math.min(points.length-1,Math.max(0,selected+(e.key==='ArrowLeft'?-1:1))))}
   }
   el(p,'small','note',cur.live?'本期尚未写入 Codex 日志快照，当前曲线来自侧栏实时读数与前端观测历史（涵盖 Chat 与 Codex）。点击「上一期」可查看历史 Codex 窗口。':'服务端额度快照 · 仅显示本机记录到的观测值。其他设备也可能影响账户额度。')
   attribution(p,cur)
 }
 function chatPage(p,first){
   const v=readIntervals(),a=v.active
   const box=el(p,'article','spot')
   el(box,'h3','',a?'Chat 单轮记录 #'+a.id+' · '+clock(a.start)+' 开始':'Chat 单轮记录（对话 / 生图）')
   el(box,'small','note','发送前开始记录，完成后等侧栏额度更新，再点结束。只比较客户端显示的账户剩余百分比，不读取对话或图片。')
   const actions=el(box,'div','pair')
   function change(mode){
     if(markChat(mode))render()
     else el(box,'small','warn','无法保存，请检查本机存储。')
   }
   if(typeof visibleRemaining!=='function')el(box,'small','','本地预览 · 请在客户端记录')
   else {
     const now=visibleRemaining()
     el(box,'small','note','当前剩余　5 小时 '+(now[0]===null?'未知':now[0]+'%')+'　每周 '+(now[1]===null?'未知':now[1]+'%'))
     if(a){
       el(box,'small','note','开始时剩余　5 小时 '+(a.before[0]===null?'未知':a.before[0]+'%')+'　每周 '+(a.before[1]===null?'未知':a.before[1]+'%'))
       btn(actions,'结束并比较',()=>change('end'),'primary')
       btn(actions,'取消记录',()=>change('cancel'))
     }else btn(actions,'开始记录',()=>change('start'),'primary')
     btn(actions,'刷新读数',render)
   }
   el(p,'small','note','来源说明 · 同期其他任务、跨期重置、取整和更新延迟都可能影响结果。记录独立保存，不伪造 Token 数，未并入 Codex 汇总。')
   for(const r of v.rows.filter(r=>date(r.end)>=first)){
     const card=el(p,'article','block')
     el(card,'h3','','Chat 记录 #'+r.id+'　'+date(r.start).slice(5)+' '+clock(r.start)+' – '+clock(r.end))
     for(const [i,name] of ['5 小时','每周'].entries())el(card,'div','modelrow',name+'　'+chatDelta(r,i))
     if(data.recent.some(x=>!x.review&&x.start&&x.start<=r.end&&x.t>=r.start))el(card,'small','warn','检测到同期 Codex 任务，不能拆分扣额。')
   }
 }
 function roundTitle(r){return (r.thread||'本机会话')+' · '+(r.round?'第 '+r.round+' 轮':taskName(r.task))}
 function costLabel(r){
   if(r.review)return '审核记录 · 单独统计'
   const c=r.cost
   if(!c)return '缺少任务起点'
   if(c.estimated)return '本轮估算 +'+pp(c.estimated)
   if(!c.n)return c.boundary?'仅有跨轮快照':'本轮可比快照不足'
   if(!c.observed)return '快照未见新增扣减'
   const why=Object.entries(c.reasons||{}).sort((a,b)=>b[1]-a[1])[0]?.[0]
   return '账户 +'+pp(c.observed)+' · '+(why||'其他任务')
 }
 function lastTurn(p,first){
   const r=data.recent.find(x=>!x.review&&date(x.t)>=first)
   if(!r)return
   const b=el(p,'article','spot'),h=el(b,'div','line')
   el(h,'b','a',r.cancelled?'最近中断':r.done?'最近完成':'最近记录 · 暂计')
   btn(h,'查看单轮明细 ↗',()=>{tab=2;taskKind='main';render()},'primary')
   el(b,'h3','roundname',roundTitle(r))
   const line=el(b,'div','line')
   el(line,'b','value',num(r.a[0]+r.a[2])+' Token')
   el(line,'b','a',costLabel(r))
   el(b,'small','note',taskName(r.task)+' · '+r.model+' · '+date(r.t).slice(5)+' '+(r.start?clock(r.start)+' – ':'')+clock(r.t))
 }

 function matchCodexTurns(from,to){
   const list=(data?.recent||[]).filter(r=>!r.review&&r.t>=from-60000&&(r.start?r.start<=to+60000:r.t<=to+60000))
   const tokens=list.reduce((s,r)=>s+(r.a?.[0]||0)+(r.a?.[2]||0),0)
   return {count:list.length,tokens}
 }
 function usageOverview(parent,first){
   const history=historyRows().filter(r=>!first||date(r[0])>=first)
   const h=el(parent,'div','line')
   el(h,'h3','',tab===3?'5 小时额度变化（含 Chat 与 Codex）':'本机观测到的额度变化（含 Chat 与 Codex）')
   if(!history.length){el(parent,'small','note','暂无前端观测记录。保持侧栏展开时会自动采集账户剩余百分比，可反映非 Codex（如 Chat）造成的消耗。');return}
   const selected=tab===3?history.filter(r=>r[0]>=Date.now()-18000000):history
   if(!selected.length){el(parent,'small','note','最近 5 小时没有前端观测读数。');return}
   const latest=selected.at(-1)[0]
   el(h,'small','',date(latest).slice(5)+' '+time(latest)+' 更新')
   const drops=[]
   for(const i of (tab===3?[1]:[1,2])){
     const points=selected.filter(r=>r[i]!=null)
     if(!points.length)continue
     let delta=0,comparisons=0
     for(let j=1;j<points.length;j++){
       const prev=points[j-1],cur=points[j]
       if(cur[0]-prev[0]>900000||cur[i]>prev[i]||date(prev[0])!==date(cur[0]))continue
       const drop=+(prev[i]-cur[i]).toFixed(2)
       if(drop>0){
         delta+=drop;comparisons++
         if(i===1)drops.push({from:prev[0],to:cur[0],before:prev[i],after:cur[i],drop})
       }
     }
     const row=el(parent,'div','line')
     el(row,'b',i===1?'a':'s',(i===1?'5 小时':'每周')+' · 当前剩余 '+points.at(-1)[i]+'%')
     el(row,'span','',comparisons?'累计观察到下降 '+Number(delta.toFixed(2))+' 个百分点':'等待第二次连续读数')
     bar(parent,[[points.at(-1)[i],i===1?'ac':'sky']])
   }
   if(drops.length){
     const box=el(parent,'div','audit')
     for(const ev of drops.slice(-8).reverse()){
       const matched=matchCodexTurns(ev.from,ev.to)
       const line=el(box,'div','event')
       el(line,'span','dim',clock(ev.from)+' – '+clock(ev.to))
       el(line,'b','warn','-'+ev.drop+' pp')
       if(!matched.count){
         el(line,'span','','无 Codex 日志（可能为 Chat 或其他端消耗）')
       }else{
         const ratio=ev.drop>0&&matched.tokens>0?' · 折合每 1% 约 '+fmt(matched.tokens/ev.drop)+' Token':''
         el(line,'span','','同期有 Codex 任务 · '+ev.before+'%→'+ev.after+'% · 捕获 '+fmt(matched.tokens)+' Token'+ratio)
       }
     }
   }
   el(parent,'small','note','双轨对照说明：上方降幅来自侧栏观测的账户真实百分比变化（涵盖 Chat、Codex 与其他设备）；“捕获 Token”仅来自本机 Codex 日志。跨日、超过 15 分钟空档或额度回升时不计降幅，比例波动不代表官方计费公式。')
 }
 function syncQuota(){
   if(!d.open||!quotaGrid||!data)return
   const now=Date.now()
   const live=typeof readQuota==='function'?readQuota():[]
   const rows=live&&live.length&&live.some(q=>q.left!=null)?live:[300,10080].map((duration,i)=>{
     const q=data.limits.find(x=>x.minutes===duration)
     const expired=q?.reset&&q.reset*1000<=now
     return {
       name:i?'每周':'5 小时',
       left:!q||expired?null:+(100-q.used).toFixed(2),
       reset:!q||expired||!q.reset?null:q.reset*1000,
       source:!q?'暂无本机快照':expired?'已过重置时间，等待新记录':'本机快照',
       localTime:!(!q||expired||!q.reset),
       estimated:false,
       popup:false
     }
   })
   const key=JSON.stringify(rows)+'|'+(historyRows().at(-1)?.[0]||0)+'|'+Math.floor(now/60000)
   if(key===quotaKey)return
   quotaKey=key
   if(liveBlock){liveBlock.replaceChildren();usageOverview(liveBlock,liveFirst)}
   quotaGrid.replaceChildren()
   for(const [i,q] of rows.entries()){
     const color=i?'sky':'ac',item=el(quotaGrid,'article'),r=el(item,'div','line')
     el(r,'b','',q.name+'额度')
     el(r,'b',i?'s':'a',q.left==null?'—':'剩余 '+q.left+'%')
     bar(item,[[q.left??0,color]])
     el(item,'small','',q.left==null?q.source:q.source+' · 已用 '+Number((100-q.left).toFixed(2))+'%')
     if(q.reset){
       const tag=q.popup?'（原生）':q.estimated?'（约）':q.localTime?'（快照）':''
       el(item,'small','note','下次重置　'+date(q.reset).slice(5)+' '+time(q.reset)+tag)
     }
   }
 }
 function render(){
   liveBlock=null;main.replaceChildren()
   const hasLive=typeof readQuota==='function'
   stamp.textContent=(hasLive?'剩余额度与侧栏同步':'服务端额度快照')+'　·　'+(data.failed?'本机日志不可用':'本机统计于 '+time(data.at))
   quotaGrid=el(main,'div','limits');quotaKey='';syncQuota()
   const nav=el(main,'nav'),tabs=el(nav,'div','pair'),ranges=el(nav,'div','pair')
   for(const [i,label] of ['概览','模型','单轮消耗','5 小时趋势',readIntervals().active?'Chat 记录中':'Chat 生图'].entries())btn(tabs,label,()=>{tab=i;render()}).setAttribute('aria-pressed',tab===i)
   if(tab!==3)for(const [n,label] of [[0,'全部'],[30,'30 天'],[7,'7 天'],[1,'今天']])btn(ranges,label,()=>{range=n;render()}).setAttribute('aria-pressed',range===n)
   const first=range?relative(range-1):''
   const list=data.rows.filter(g=>g.day>=first)
   const sum=[0,0,0,0],days=new Map(),models=new Map()
   for(const g of list){
     if(!g.n)continue
     if(!models.has(g.model))models.set(g.model,{a:[0,0,0,0],n:0})
     const m=models.get(g.model);m.n+=g.n
     g.a.forEach((v,i)=>{sum[i]+=v;m.a[i]+=v})
     days.set(g.day,(days.get(g.day)||0)+g.a[0]+g.a[2])
   }
   const sorted=[...models].sort((a,b)=>b[1].n-a[1].n)
   const total=sum[0]+sum[2]
   if(tab===0||tab===3){
     liveBlock=el(main,'article','spot')
     liveFirst=tab===3?'':first
     usageOverview(liveBlock,liveFirst)
   }
   if(tab===3)trend(main)
   else if(tab===4)chatPage(main,first)
   else if(data.failed)el(main,'small','warn','本机 Codex 日志不可用（请确认 127.0.0.1:48766 服务已启动或完全退出后重启白龙），当前仅展示前端实时额度与观测变化。')
   else if(!list.length)el(main,'p','dim','这段时间没有本机 Codex 日志记录（非 Codex / Chat 消耗请看上方观测记录或「Chat 生图」页签）。')
   else if(!tab){
     lastTurn(main,first)
     const cards=el(main,'div','cards')
     for(const [name,value] of [['会话数',new Set(list.filter(g=>!g.review).map(g=>g.sid)).size],['对话轮次',list.reduce((a,g)=>a+g.messages,0)],['本机 Token 合计',fmt(total)],['活跃天数',days.size],['缓存命中率',pct(sum[1],sum[0])],['常用模型',sorted[0]?.[0]||'—']]){
       const c=el(cards,'article');el(c,'small','',name);el(c,'b','value'+(name==='常用模型'?' model':''),String(value))
       c.title=name==='本机 Token 合计'?num(total):name==='缓存命中率'?'缓存输入 ÷ 全部输入':String(value)
     }
     const line=el(main,'div','line');el(line,'h3','','Token 构成');el(line,'small','',num(total)+' Token')
     breakdown(main,sum)
     const block=el(main,'div','block'),h=el(block,'div','line')
     const count=range||182
     el(h,'h3','',range===1?'今日用量':'每日用量 · 近 '+count+' 天')
     const detail=el(h,'small')
     const map=el(block,'div','map')
     const cols=count===182?26:count
     map.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))'
     map.style.gridTemplateRows='repeat('+count/cols+',auto)'
     const peak=Math.max(1,...days.values())
     for(let i=count-1;i>=0;i--){
       const day=relative(i),v=days.get(day)||0,desc=day+'　'+num(v)+' Token'
       const select=()=>detail.textContent=desc
       const c=btn(map,'',select,'tile');c.title=desc;c.setAttribute('aria-label',desc);c.onmouseenter=c.onfocus=select
       if(v)c.style.background='color-mix(in srgb,var(--ac) '+Math.round(22+78*Math.sqrt(v/peak))+'%,var(--track))'
       if(!i)select()
     }
   }else if(tab===1){
     modelView(main,sorted,total,first,list)
   }else{

     const b=el(main,'div','block')
     const candidates=data.recent.filter(x=>date(x.t)>=first)
     el(b,'small','note','每类最近 60 轮 · 轮次按本机会话内的任务开始记录排序，含中断。点击展开明细。')
     const switches=el(b,'div','pair')
     for(const [k,label] of [['main','主任务'],['review','自动审核'],['all','所有记录']])btn(switches,label,()=>{taskKind=k;render()}).setAttribute('aria-pressed',taskKind===k)
     const tasks=candidates.filter(x=>taskKind==='all'||!!x.review===(taskKind==='review'))
     if(!tasks.length)el(b,'small','note','当前筛选范围没有相应记录。')
     for(const [i,r] of tasks.entries()){
       const card=el(b,'details','taskdetail'),summary=el(card,'summary')
       card.open=i===0
       const total=r.a[0]+r.a[2],c=r.cost
       const title=r.review?'自动审核'+(r.parent?' · '+roundTitle(r):''):roundTitle(r)
       el(summary,'span','',title);el(summary,'div','dim',(r.review?'':taskName(r.task)+' · ')+date(r.t).slice(5)+' '+clock(r.t))
       el(summary,'b','a',fmt(total)+' Token')
       el(summary,'small','',costLabel(r))
       el(card,'small','note',r.model+' · '+r.n+' 条用量记录 · '+(r.start?clock(r.start)+' – ':'')+clock(r.t)+(r.cancelled?' · 中断':r.done?' · 已完成':r.review?'':' · 截至最近记录'))
       breakdown(card,r.a)
       if(!r.review)el(card,'small','note',r.audit?'关联审核 '+r.audit.count+' 轮 · '+r.audit.calls+' 条用量记录 · '+num(r.audit.tokens)+' Token，另计':'未找到可关联的审核记录')
       if(c){
         const line=(label,value)=>{const head=el(card,'div','line modelrow');el(head,'span','',label);el(head,'b','',value)}
         line('期间账户增量 · 服务端快照',c.n?pp(c.observed):'可比快照不足')
         if(c.n&&c.observed>0&&total>0)line('双轨对照 · 捕获 Token ÷ 账户增量','约 '+fmt(total/c.observed)+' Token / 1%（仅供参考）')
         line('本轮估算 · 插件',c.estimated?pp(c.estimated):'无法确认')
         if(c.unknown)line('未分配至任务',pp(c.unknown))
         for(const [why,value] of Object.entries(c.reasons||{}))line('　'+why,pp(value))
         if(c.observed-c.estimated-c.unknown>0.00001)line('其他任务估算',pp(c.observed-c.estimated-c.unknown))
         if(c.boundary)el(card,'small','note','另有 '+pp(c.boundary)+' 涉及首个快照或跨越任务起点，已排除。')
         el(card,'small','note','仅比较本轮内同一窗口的快照，计入创新高的增量。跨越结束时间的变化不计。并行任务可能重叠，请勿累加各轮账户增量。')
       }else el(card,'small','note','缺少独立扣费依据，仅展示本地 Token。')
     }

   }
   const ft=el(main,'footer')
   if(tab===4){
     el(ft,'span','','Chat 单轮记录仅保存在客户端本地存储中，独立于本机 Codex 日志统计。')
   }else{
     if(tab===0&&sum[2])el(ft,'span','','趣味换算 · 按每页 500 Token，输出约有 '+num(Math.round(sum[2]/500))+' 页。')
     el(ft,'span','','含本机归档与自动审核。服务端未提供逐模型扣减明细，Token 占比与估算额度分别统计。')
     if(data.quality)el(ft,'span','', '全库统计 · 逐次明细 '+data.quality.detail+' 条，快照补充 '+data.quality.snapshot+' 条，存疑 '+data.quality.uncertain+' 条。缓存和推理已包含在输入与输出中。')
     if(data.errors)el(ft,'span','warn','部分 Codex 日志无法读取（'+data.errors+' 处）')
   }
 }
 async function refresh(){
   if(isDisposed())return
   if(busy)return
   if(!quotaGrid){quotaGrid=el(main,'div','limits');data={at:Date.now(),recent:[],limits:[],rows:[]}}syncQuota()
   busy=reload.disabled=true;stamp.textContent='正在汇总本机记录…'
   try{const v=await load();if(isDisposed())return;if(!v||v.failed){data={at:Date.now(),recent:[],limits:[],rows:[],failed:true}}else data=v;render()}
   catch{data={at:Date.now(),recent:[],limits:[],rows:[],failed:true};render()}
   finally{busy=reload.disabled=false}
 }
 d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}
 return {syncQuota,visible:()=>d.open,open(day=false,focusTab){if(focusTab==='chat'){tab=4;range=0}if(focusTab==='recent'){tab=2;taskKind='main';range=0}d.classList.toggle('day',day);if(!d.open)d.showModal();refresh()},remove(){d.close();host.remove()}}
})
