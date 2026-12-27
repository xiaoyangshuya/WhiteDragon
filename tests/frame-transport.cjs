// Local in-process V8 benchmark. No browser, network, or user content.
const inspector=require('node:inspector'),assert=require('node:assert/strict')
const {performance}=require('node:perf_hooks')
const {spawnSync}=require('node:child_process')
async function run(mode){
 const session=new inspector.Session()
 session.connect()
 const post=(name,args)=>new Promise((resolve,reject)=>session.post(name,args,(e,v)=>e?reject(e):resolve(v)))
 let id
 session.on('Runtime.executionContextCreated',e=>{if(e.params.context.auxData?.isDefault)id=e.params.context.id})
 await post('Runtime.enable')
 assert(id)
 let seen=0
 globalThis.__wdFrame=data=>{seen++;assert.equal(data.length,61440);return data.slice(-8)}
 const source=Buffer.alloc(46080,42)
 async function send(i){
  await new Promise(resolve=>setImmediate(resolve))
  source.writeUInt32LE(i,source.length-4)
  const data=source.toString('base64')
  const reply=mode==='expression'
   ?await post('Runtime.evaluate',{expression:"globalThis.__wdFrame?.('"+data+"')",contextId:id,returnByValue:true})
   :await post('Runtime.callFunctionOn',{functionDeclaration:'function(frame){return globalThis.__wdFrame?.(frame)}',executionContextId:id,arguments:[{value:data}],returnByValue:true})
  assert.equal(reply.result.value,data.slice(-8))
 }
 try{
  for(let i=0;i<20;i++)await send(i)
  global.gc()
  const start=performance.now(),base=process.memoryUsage()
  for(let i=20;i<620;i++)await send(i)
  const ms=performance.now()-start
  assert.equal(seen,620)
  global.gc()
  const after=process.memoryUsage()
  console.log(JSON.stringify({mode,frames:600,msPerFrame:ms/600,heapDeltaMiB:(after.heapUsed-base.heapUsed)/1048576,rssDeltaMiB:(after.rss-base.rss)/1048576}))
 }finally{delete globalThis.__wdFrame;session.disconnect()}
}
if(process.argv[2])run(process.argv[2]).catch(e=>{console.error(e);process.exitCode=1})
else for(const mode of ['expression','argument','argument','expression']){
 const child=spawnSync(process.execPath,['--expose-gc',__filename,mode],{stdio:'inherit'})
 if(child.status!==0)throw Error(mode)
}
