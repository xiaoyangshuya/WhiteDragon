(function quotaModule(){
 const names=['5 小时','每周']
 function parse(raw){
  const s=String(raw).normalize('NFKC').toLowerCase()
  if(s.length>360||!/left\b|remaining\b|available\b|剩余|剩下|还剩|可用|余量/.test(s)||/\bused\b|consumed|已用|已消耗|[<>≤≥]/.test(s))return []
  const w=[...s.matchAll(/(?<![\d.])5[\s-]*(?:hours?\b|hrs?\b|h\b|小时)|weekly\b|per week\b|每周|本周|周用量|周额度|一周|每星期|周限额/g)]
  const p=[...s.matchAll(/(?<![\d.+\-])(\d{1,3}(?:\.\d+)?)\s*%/g)]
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
 function snapshots(items,now){
  const rows=[]
  for(const [i,m] of [300,10080].entries()){
   const q=items.find(x=>x.minutes===m)
   if(q&&Number.isFinite(q.used)&&q.used>=0&&q.used<=100&&Number.isFinite(q.t)&&q.t<=now&&now-q.t<900000&&Number.isFinite(q.reset)&&q.reset*1000>now)
    rows.push([names[i],+(100-q.used).toFixed(2),q.t])
  }
  return rows
 }
 return {parse,collect,snapshots}
})()
