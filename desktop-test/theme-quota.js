(function quotaModule(){
 const names=['5 小时','每周']
 function parse(raw){
  const s=String(raw).normalize('NFKC').toLowerCase()
  if(s.length>360||!/left\b|remaining\b|available\b|剩余|剩下|还剩|可用|余量/.test(s)||/\bused\b|consumed|已用|已消耗|[>≥]/.test(s))return []
  const w=[...s.matchAll(/(?<![\d.])5[\s-]*(?:hours?\b|hrs?\b|h\b|小时)|weekly\b|per week\b|每周|本周|周用量|周额度|一周|每星期|周限额/g)]
  const p=[...s.matchAll(/(?:[<≤]\s*|不到\s*)?(?<![\d.+\-])(\d{1,3}(?:\.\d+)?)\s*%/g)]
  if(!w.length||w.length>2||w.length!==p.length||p.some(m=>+m[1]>100))return []
  if(w.length===2&&!(w[0].index<p[0].index&&p[0].index<w[1].index&&w[1].index<p[1].index||p[0].index<w[0].index&&w[0].index<p[1].index&&p[1].index<w[1].index))return []
  const rows=w.map((m,i)=>[names[m[0][0]==='5'?0:1],+p[i][1]])
  return new Set(rows.map(r=>r[0])).size===rows.length?rows:[]
 }
 function collect(strings){
  const values=new Map()
  for(const s of strings)for(const [k,v] of parse(s))values.set(k,values.has(k)&&values.get(k)!==v?null:v)
  return names.filter(k=>Number.isFinite(values.get(k))).map(k=>[k,values.get(k)])
 }
 function resolveTier(strings){
  const buckets=new Map()
  for(const s of strings)for(const [k,v] of parse(s)){
   if(!buckets.has(k))buckets.set(k,[])
   buckets.get(k).push(v)
  }
  const out=new Map()
  for(const [k,vals] of buckets){
   const min=Math.min(...vals),max=Math.max(...vals)
   if(max-min<=1)out.set(k,min)
  }
  return out
 }
 function collectPrioritized(primaryStrings,secondaryStrings){
  const first=resolveTier(primaryStrings||[])
  const second=resolveTier(secondaryStrings||[])
  return names.filter(k=>first.has(k)||second.has(k)).map(k=>[k,first.has(k)?first.get(k):second.get(k)])
 }
 function snapshots(items,now){
  const rows=[]
  for(const [i,m] of [300,10080].entries()){
   const q=items.find(x=>x.minutes===m)
   if(q&&Number.isFinite(q.used)&&q.used>=0&&q.used<=100&&Number.isFinite(q.t)&&q.t<=now&&now-q.t<900000&&Number.isFinite(q.reset)&&q.reset*1000>now)
    rows.push([names[i],+(100-q.used).toFixed(2),q.t])
  }
  return rows
 }
 function relativeReset(part,now,minutes){
  const after=part.match(/(?:(\d+)\s*(?:天|日)\s*)?(?:(\d+)\s*(?:小时|钟头)\s*)?(?:(\d+)\s*分(?:钟)?\s*)?后(?:自动)?(?:重置|恢复)/)
  const before=part.match(/(?:resets?\s+in|距离重置还有|重置倒计时)\s*(?:(\d+)\s*(?:days?|d\b|天)\s*)?(?:(\d+)\s*(?:hours?|hrs?|h\b|小时)\s*)?(?:(\d+)\s*(?:minutes?|mins?|m\b|分钟))?/)
  const m=after||before
  if(!m)return null
  const delay=Number(m[1]||0)*1440+Number(m[2]||0)*60+Number(m[3]||0)
  if(delay>0&&delay<=minutes)return Math.floor(now/60000)*60000+delay*60000
  return null
 }
 function details(strings,items,now){
  const live=Array.isArray(strings)&&strings.length&&Array.isArray(strings[0])&&typeof strings[0][0]==='string'
   ?collectPrioritized(strings[0],strings[1]||[])
   :collect(strings||[])
  const flat=Array.isArray(strings)&&strings.length&&Array.isArray(strings[0])?[...strings[0],...(strings[1]||[])]:(strings||[])
  const local=snapshots(items||[],now)
  const rows=live.length?live:local
  return names.map((name,i)=>{
   const left=rows.find(r=>r[0]===name)?.[1]??null,minutes=i?10080:300
   const snap=(items||[]).find(x=>x.minutes===minutes)
   const fresh=local.some(r=>r[0]===name&&Math.abs(r[1]-left)<=1)
   const times=new Set(),approx=new Set()
   if(live.length&&left!=null)for(const raw of flat){
    const s=String(raw).normalize('NFKC').toLowerCase()
    const labels=parse(s)
    if(!labels.some(r=>r[0]===name&&Math.abs(r[1]-left)<=1))continue
    const starts=[...s.matchAll(/(?<![\d.])5[\s-]*(?:hours?\b|hrs?\b|h\b|小时)|weekly\b|per week\b|每周|本周|周用量|周额度|一周|每星期|周限额/g)]
    const n=labels.findIndex(r=>r[0]===name)
    if(labels.length>1&&starts[0].index>s.indexOf('%'))continue
    const part=labels.length===1?s:s.slice(starts[n].index,starts[n+1]?.index)
    const rel=relativeReset(part.replace(/^(?:5\s*(?:小时|hours?|h))\s*/,'').trim(),now,minutes)
    if(rel){approx.add(rel);continue}
    if(/更新于|最后更新|updated|snapshot|快照|倒计时|resets? in|时区/.test(part))continue
    const clocks=[...part.matchAll(/(?:^|[^\d:])([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?\s*(am|pm)?/g)]
    if(clocks.length!==1||/\b(?:utc|gmt|pst|pdt|est|edt)\b|后天|昨天|yesterday/.test(part))continue
    const [,h,m,sec,ap]=clocks[0]
    const half=ap||(/下午|晚上/.test(part)?'pm':/上午|凌晨/.test(part)?'am':'')
    const dt=new Date(now),day=part.match(/(?:(20\d\d)[年./-])?(\d{1,2})[月./-](\d{1,2})日?/)
    dt.setHours(half?(+h%12)+(half==='pm'?12:0):+h,+m,+(sec||0),0)
    if(day){
     const [,y,month,d]=day
     dt.setFullYear(y?+y:dt.getFullYear(),+month-1,+d)
     if(!y&&dt<now&&+month===1&&new Date(now).getMonth()===11)dt.setFullYear(dt.getFullYear()+1)
     if(dt.getMonth()!==+month-1||dt.getDate()!==+d)continue
    }else if(/明天|明日|tomorrow/.test(part))dt.setDate(dt.getDate()+1)
    else if(!/今天|今日|today/.test(part)){
     if(i)continue
     if(dt<=now)dt.setDate(dt.getDate()+1)
    }
    if(+dt>now&&+dt-now<=minutes*60000)times.add(+dt)
   }
   const estimated=!times.size&&approx.size===1
   const reset=estimated?[...approx][0]:times.size===1?[...times][0]:fresh&&snap&&snap.reset*1000-now<=minutes*60000?snap.reset*1000:null
   return {name,left,reset,estimated,source:left==null?'暂无有效读数':live.length?'客户端':'本机快照',localTime:!!reset&&!times.size&&!estimated}
  })
 }
 function nativeHour(raw,now){
  let s=String(raw).normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim()
  if(s.length>650||/上次重置|last reset|历史记录/.test(s))return null
  const match=/(?<![\d.])5[\s-]*(?:小时|hours?\b|hrs?\b|h\b)/.exec(s)
  if(!match)return null
  s=s.slice(match.index+match[0].length).split(/每周|周额度|本周|周限额|每星期|weekly|7\s*天|per week/)[0]
  if(s.length>160||!/(重置|恢复|刷新|重设|resets?\b|renews?\b|%)/.test(s))return null
  if(/更新于|重置次数|updated|快照|倒计时\s*\d+:\d+/.test(s))return null
  const pct=[...s.matchAll(/(\d+(?:\.\d+)?)\s*%/g)]
  if(pct.length>1||+pct[0]?.[1]>100)return null
  const left=pct.length&&/剩余|还剩|remaining|left/.test(s)?+pct[0][1]:null
  s=s.replace(/\d+(?:\.\d+)?\s*%/g,' ').replace(/(\d+)\s*时\s*(\d{1,2})\s*分(?!钟?后)/g,'$1:$2').replace(/renews?/,'resets')
  const q=details(['5 小时 剩余 50% '+s],[],now)[0]
  return q.reset?{reset:q.reset,estimated:q.estimated,left}:null
 }
 return {parse,collect,collectPrioritized,snapshots,details,nativeHour}
})()
