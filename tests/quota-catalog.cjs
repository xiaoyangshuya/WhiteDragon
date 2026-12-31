'use strict'
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict')
const {collect}=require('../WallpaperStudio/usage.cjs')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wd-fixture-'))
try {
 fs.mkdirSync(path.join(dir,'sqlite'))
 const db=new (require('node:sqlite').DatabaseSync)(path.join(dir,'sqlite','codex.db'))
 try {
  db.exec("CREATE TABLE local_thread_catalog(host_id,source_kind,missing_candidate,display_title,source_updated_at,source_recency_at); INSERT INTO local_thread_catalog VALUES(1,'chatgpt',0,'fixture',1000,1200),(1,'chatgpt',1,'missing',1300,1400)")
  const r=collect(dir)
  assert.deepEqual(r.activity,{title:'fixture',t:1200000,count:1})
  assert.equal(r.rows.length,0)
  db.exec("INSERT INTO local_thread_catalog VALUES(2,'chatgpt',0,'another',1500,1600)")
  assert.equal(collect(dir).activity,null)
 } finally {db.close()}
} finally {fs.rmSync(dir,{recursive:true,force:true})}
console.log('PASS synthetic catalog, no fabricated usage, mixed hosts')
