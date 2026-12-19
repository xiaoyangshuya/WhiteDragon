'use strict'
// Read-only ISO BMFF adapter. Build an index of header buffers and byte ranges;
// encoded audio/video samples stay in their original file.
const fs=require('node:fs')
function check(ok){if(!ok)throw Error('unsupported MP4 layout')}
function u(...ns){const b=Buffer.alloc(ns.length*4);ns.forEach((n,i)=>b.writeUInt32BE(n>>>0,i*4));return b}
function box(k,...payload){const b=Buffer.concat(payload);return Buffer.concat([u(b.length+8),Buffer.from(k),b])}
function children(buf,offset=8){
 const items=[]
 while(offset<buf.length){
  const n=buf.readUInt32BE(offset)
  check(n>=8&&offset+n<=buf.length&&items.length<4096)
  const b=buf.subarray(offset,offset+n)
  b.kind=b.toString('latin1',4,8);items.push(b);offset+=n
 }
 return items
}
const get=(b,k)=>children(b).find(c=>c.kind===k)
function read(fd,pos,n){
 const b=Buffer.allocUnsafe(n)
 check(fs.readSync(fd,b,0,n,pos)===n)
 return b
}
function track(trak,dataStart,dataEnd){
 const mdia=get(trak,'mdia'),kind=get(mdia,'hdlr').toString('latin1',16,20)
 if(!['vide','soun'].includes(kind))return
 const video=kind==='vide',tkhd=get(trak,'tkhd'),mdhd=get(mdia,'mdhd'),minf=get(mdia,'minf'),stbl=get(minf,'stbl')
 check(!tkhd[8]&&!mdhd[8])
 const id=tkhd.readUInt32BE(20),scale=mdhd.readUInt32BE(20)
 const stsd=get(stbl,'stsd'),sample=children(stsd,16)[0]
 check(scale&&id&&stsd.readUInt32BE(12)===1&&sample.kind===(video?'avc1':'mp4a')&&sample.readUInt16BE(14)===1)
 let codec='mp4a.40.2'
 if(video){
  const avc=children(sample,86).find(b=>b.kind==='avcC')
  check(avc?.length>12);codec='avc1.'+avc.toString('hex',9,12)
 }else check(sample.readUInt16BE(16)===0&&children(sample,36).some(b=>b.kind==='esds'))
 const sz=get(stbl,'stsz'),n=sz.readUInt32BE(16),fixed=sz.readUInt32BE(12)
 check(n>0&&n<=150000)
 const samples=Array.from({length:n},(_,i)=>({size:fixed||sz.readUInt32BE(20+4*i),cto:0,sync:!video}))
 function table(name,width,fn){
  const b=get(stbl,name);if(!b)return false
  const count=b.readUInt32BE(12);check(count>0&&count<=n&&b.length===16+4*width*count)
  for(let i=0;i<count;i++)fn(...Array.from({length:width},(_,j)=>b.readUInt32BE(16+(width*i+j)*4)))
  return true
 }
 let time=0,i=0
 table('stts',2,(count,dur)=>{
  check(count&&dur&&i+count<=n)
  while(count--){const s=samples[i++];s.dts=time;s.dur=dur;time+=dur}
 })
 check(i===n&&time<4294967296&&time/scale<7200)
 i=0
 if(table('ctts',2,(count,v)=>{
  check(count&&count+i<=n)
  while(count--)samples[i++].cto=v|0
 }))check(i===n)
 if(video&&!table('stss',1,index=>{check(index>=1&&index<=n);samples[index-1].sync=true}))samples.forEach(s=>s.sync=true)
 check(samples[0].sync)
 const runs=[]
 table('stsc',3,(first,count,entry)=>{check(entry===1&&count&&first>(runs.at(-1)?.first||0));runs.push({first,count})})
 let chunk=0,run=0; i=0
 check(runs[0]?.first===1)
 table('stco',1,pos=>{
  chunk++;if(runs[run+1]?.first===chunk)run++
  check(pos>=dataStart&&i+runs[run].count<=n)
  for(let k=0;k<runs[run].count;k++){
   const s=samples[i++];s.pos=pos;pos+=s.size;check(s.size&&pos<=dataEnd)
  }
 })
 check(i===n)
 const edits=get(trak,'edts')
 if(edits){const el=get(edits,'elst');check(!el[8]&&el.readUInt32BE(12)===1&&el.readInt32BE(20)>=0&&el.readUInt32BE(24)===65536)}
 const empty=box('stbl',stsd,box('stts',u(0,0)),box('stsc',u(0,0)),box('stsz',u(0,0,0)),box('stco',u(0,0)))
 const mediaInfo=box('minf',get(minf,video?'vmhd':'smhd'),get(minf,'dinf'),empty)
 const init=box('trak',tkhd,edits||Buffer.alloc(0),box('mdia',mdhd,get(mdia,'hdlr'),mediaInfo))
 return {id,video,samples,scale,codec,init,index:0}
}
function plan(file){
 const fd=fs.openSync(file,'r')
 try{
 const st=fs.fstatSync(fd),size=st.size
 check(size>0&&size<4294967296)
 let moov,begin,end
 for(let pos=0,i=0;pos<size;i++){
  const h=read(fd,pos,8),n=h.readUInt32BE(),k=h.toString('latin1',4)
  if(n===1&&k==='mdat'){check(!begin);const big=Number(read(fd,pos+8,8).readBigUInt64BE());check(big>=16&&pos+big<=size);begin=pos+16;end=pos+big;pos=end;continue}
  check(i<256&&n>=8&&pos+n<=size)
  if(k==='moov'){check(!moov&&n<=8388608);moov=read(fd,pos,n)}
  if(k==='mdat'){check(!begin);begin=pos+8;end=pos+n}
  pos+=n
 }
 check(moov&&begin&&!get(moov,'mvex'))
 const traks=children(moov).filter(c=>c.kind==='trak')
 check(traks.length>0&&traks.length<6)
 const tracks=traks.map(t=>track(t,begin,end)).filter(Boolean).sort((a,b)=>Number(b.video)-Number(a.video))
 check(tracks[0]?.video&&tracks.length<=2&&!tracks[1]?.video)
 const mvex=box('mvex',...tracks.map(t=>box('trex',u(0,t.id,1,0,0,0))))
 const spans=[]
 let length=0
 function add(bytes){spans.push({bytes,at:length,n:bytes.length});length+=bytes.length}
 function addSample(s){
  const prev=spans.at(-1)
  if(!prev.bytes&&prev.pos+prev.n===s.pos)prev.n+=s.size
  else spans.push({pos:s.pos,n:s.size,at:length})
  length+=s.size
 }
 add(box('ftyp',Buffer.from('iso6'),u(1),Buffer.from('iso6isommp41')))
 add(box('moov',get(moov,'mvhd'),...tracks.map(t=>t.init),mvex))
 let seq=0,first
 while(tracks.some(t=>t.index<t.samples.length)){
  const packets=[]
  const start=Math.min(...tracks.map(t=>(t.samples[t.index]?.dts??Infinity)/t.scale))
  for(const t of tracks){
   const from=t.index
   while(t.index<t.samples.length&&t.samples[t.index].dts/t.scale<start+0.32)t.index++
   if(from!==t.index)packets.push({t,s:t.samples.slice(from,t.index)})
  }
  const header=box('mfhd',u(0,++seq))
  const make=(offset)=>box('moof',header,...packets.map(({t,s})=>{
    const fields=Buffer.alloc(16*s.length)
    for(let i=0;i<s.length;i++){
     const x=s[i],j=i*16
     fields.writeUInt32BE(x.dur,j);fields.writeUInt32BE(x.size,j+4)
     fields.writeUInt32BE(x.sync?0x02000000:0x01010000,j+8)
     fields.writeInt32BE(x.cto,j+12)
    }
    const trun=box('trun',u(0x01000f01,s.length,offset),fields)
    for(const x of s)offset+=x.size
    return box('traf',box('tfhd',u(0x20000,t.id)),box('tfdt',u(0,s[0].dts)),trun)
  }))
  const moof=make(0)
  let count=8
  for(const p of packets)for(const s of p.s)count+=s.size
  check(count<67108864&&length+count<size*1.25+1048576)
  add(make(moof.length+8));add(Buffer.concat([u(count),Buffer.from('mdat')]))
  for(const p of packets)for(const s of p.s)addSample(s)
  if(!first)first=length
 }
 check(length<4294967296)
 return {length,first,codecs:tracks.map(t=>t.codec).join(','),stamp:st.mtimeMs,size,
  range(start,n){
   check(start>=0&&n>0&&start+n<=length&&n<=2097152)
   const f=fs.openSync(file,'r')
   try{
    const stat=fs.fstatSync(f);check(stat.size===size&&stat.mtimeMs===st.mtimeMs)
    const result=Buffer.allocUnsafe(n)
    let lo=0,hi=spans.length
    while(lo<hi){const mid=(lo+hi)>>1;if(spans[mid].at<=start)lo=mid+1;else hi=mid}
    for(let i=lo-1,w=0;w<n;i++){
     const s=spans[i],skip=start+w-s.at,m=Math.min(n-w,s.n-skip)
     if(s.bytes)s.bytes.copy(result,w,skip,skip+m)
     else check(fs.readSync(f,result,w,m,s.pos+skip)===m)
     w+=m
    }
    return result
   }finally{fs.closeSync(f)}
  }}
 }finally{fs.closeSync(fd)}
}
module.exports={plan}

