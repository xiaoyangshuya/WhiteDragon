const fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process')
const mime={'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.gif':'image/gif','.mp4':'video/mp4','.webm':'video/webm'}
const type=f=>mime[p.extname(f||'').toLowerCase()]
function safe(dir,name){
 if(typeof name!=='string'||!name||name.includes(':')||p.isAbsolute(name)||name.split(/[\\/]/).includes('..'))return
 try{
  const f=fs.realpathSync.native(p.join(dir,name))
  if(!f.startsWith(dir+p.sep)||!type(f)||!fs.statSync(f).isFile())return
  return f
 }catch{}
}
function dirs(root){
 try{return fs.readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()&&!d.isSymbolicLink()).map(d=>p.join(root,d.name))}catch{return []}
}
function steam(){
 const roots=new Set([process.env['ProgramFiles(x86)']+'\\Steam','C:\\Program Files (x86)\\Steam'])
 try{const s=cp.execFileSync('reg.exe',['query','HKCU\\Software\\Valve\\Steam','/v','SteamPath'],{encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore'],timeout:2000});const m=s.match(/REG_SZ\s+(.+)/);if(m)roots.add(p.resolve(m[1].trim()))}catch{}
 for(const r of [...roots])try{
  const v=fs.readFileSync(p.join(r,'steamapps/libraryfolders.vdf'),'utf8')
  for(const m of v.matchAll(/"path"\s*"([^"]+)"/g))if(/^[A-Z]:\\/i.test(m[1]))roots.add(p.normalize(m[1]))
 }catch{}
 for(let i=67;i<=90;i++)roots.add(String.fromCharCode(i)+':\\SteamLibrary')
 return [...new Set([...roots].map(r=>p.join(r,'steamapps/workshop/content/431960')).filter(fs.existsSync).map(r=>fs.realpathSync.native(r)))]
}
function scan(base){
 const items=[],seen=new Set()
 function add(title,kind,cover,file,source){
  const id=crypto.createHash('sha256').update(source).digest('hex').slice(0,24)
  if(seen.has(id))return
  seen.add(id)
  const nativeId=kind==='scene'&&roots.includes(p.dirname(source))&&/^[0-9]+$/.test(p.basename(source))&&fs.existsSync(p.join(source,'scene.pkg'))?p.basename(source):null
  items.push({id,nativeId,title:String(title).slice(0,160),kind,cover,file,size:file?fs.statSync(file).size:0,source:p.basename(source)})
 }
 const roots=steam()
 for(const root of roots)for(const d of dirs(root)){
  if(!/^\d+$/.test(p.basename(d)))continue
  try{
   const meta=p.join(d,'project.json')
   if(fs.lstatSync(meta).isSymbolicLink()||fs.statSync(meta).size>8388608)continue
   const j=JSON.parse(fs.readFileSync(meta,'utf8').replace(/^\uFEFF/,''))
   const t=String(j.type).toLowerCase(),kind=['video','scene','web'].includes(t)?t:'other'
   const cover=safe(d,j.preview),file=kind==='video'?safe(d,j.file):null
   add(j.title||p.basename(d),kind,type(cover)?.startsWith('image/')?cover:null,type(file)?.startsWith('video/')?file:null,d)
  }catch{add(p.basename(d),'other',null,null,d)}
 }
 const local=p.join(base,'我的壁纸')
 fs.mkdirSync(local,{recursive:true})
 for(const name of fs.readdirSync(local)){
  const f=safe(local,name)
  if(f)try{const video=type(f).startsWith('video/');add(p.parse(f).name,video?'video':'image',video?null:f,f,f)}catch{}
 }
 return {items,roots:roots.length}
}
module.exports={scan,type}

