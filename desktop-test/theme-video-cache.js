(function createVideoCache({current,limit=600*1024*1024,capacity=3}){
 // Cache encoded assets only. Object URLs and live decoder state belong to the player.
 const entries=new Map()
 let bytes=0,timer=null,idle=false,trimmed=false
 function remove(key){
  const item=entries.get(key)
  if(!item)return
  entries.delete(key);bytes-=item.size
 }
 function trim(){
  timer=null;trimmed=true
  const keep=current()
  for(const key of entries.keys())if(key!==keep)remove(key)
 }
 function remember(key,blob){
  remove(key)
  if(blob.size>limit)return
  entries.set(key,blob);bytes+=blob.size
  while(bytes>limit||entries.size>capacity)remove(entries.keys().next().value)
  if(trimmed)trim()
 }
 function background(next){
  if(next===idle){
   if(trimmed)trim()
   return
  }
  idle=next;trimmed=false
  clearTimeout(timer);timer=idle?setTimeout(trim,60000):null
 }
 function clear(){
  clearTimeout(timer);timer=null;idle=trimmed=false
  entries.clear();bytes=0
 }
 return {remember,background,clear,delete:remove,has:key=>entries.has(key),get:key=>entries.get(key)}
})
