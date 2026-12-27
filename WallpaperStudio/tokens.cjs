'use strict'
function vector(v){
 if(!v)return null
 const a=[v.input_tokens,v.cached_input_tokens??0,v.output_tokens,v.reasoning_output_tokens??0]
 return a.every(x=>Number.isSafeInteger(x)&&x>=0)&&a[1]<=a[0]&&a[3]<=a[2]?a:null
}
function reconcile(log){
 const detailed=new Set(),mixed=new Set(),prev=new Map(),seen=new Set()
 const quality={detail:0,snapshot:0,uncertain:0}
 for(const {f,e} of log)if(e.detail){
  mixed.add(f.id)
  if(e.turn)detailed.add(e.turn)
 }
 for(const row of log){
  const {f,e}=row
  if(!e.last&&!e.sum)continue
  const key=e.response?'r:'+e.response:JSON.stringify([f.id,e.t,e.turn,e.detail,e.sum,e.last])
  if(seen.has(key))continue
  seen.add(key)
  if(e.detail){
   row.tokens=e.last
   quality.detail++
   continue
  }
  const old=prev.get(f.id)
  if(e.sum)prev.set(f.id,e)
  else prev.delete(f.id)
  if(old&&e.sum&&e.sum.every((n,i)=>n===old.sum[i]))continue
  // Review sessions can open with a copy of the parent task's last counters.
  if(f.review&&e.initial&&!e.turn){quality.uncertain++;continue}
  if(e.turn&&detailed.has(e.turn))continue
  if(mixed.has(f.id)&&!e.turn){quality.uncertain++;continue}
  let a=e.last
  if(old&&e.sum&&!mixed.has(f.id)&&old.turn===e.turn&&e.sum.every((n,i)=>n>=old.sum[i])){
   const d=e.sum.map((n,i)=>n-old.sum[i])
   if(d[1]<=d[0]&&d[3]<=d[2]&&(!a||d.every((n,i)=>n===a[i])))a=d
   else quality.uncertain++
  }
  if(!a){quality.uncertain++;continue}
  if(!a[0]&&!a[2])continue
  row.tokens=a
  quality.snapshot++
 }
 return quality
}
module.exports={vector,reconcile}
