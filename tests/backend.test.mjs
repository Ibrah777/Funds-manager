import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createServer,encrypt,decrypt } from '../backend/server.mjs';
test('authenticated encryption binds account and revision',()=>{
 const key=randomBytes(32),data={message:'private'},p=encrypt(key,'alice',1,data);
 assert.deepEqual(decrypt(key,'alice',1,p),data);
 assert.throws(()=>decrypt(key,'bob',1,p));assert.throws(()=>decrypt(key,'alice',2,p));
 assert.ok(!p.includes(Buffer.from('private')));
});
test('auth, origin, isolation, revision and deletion',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'funds-')),origin='http://localhost:8787';
 const server=createServer({origin,key:randomBytes(32),dataDir:dir,registration:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 async function call(path,body={},cookie='',requestOrigin=origin){
  const res=await fetch(base+'/api/'+path,{method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json',Cookie:cookie},body:JSON.stringify(body)});
  return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
 }
 try{
  assert.equal((await call('backup/status')).status,401);
  assert.equal((await call('session',{},'','https://foreign.example')).status,403);
  const a=await call('register',{username:'alice',password:'long-password-123'});assert.equal(a.status,201);
  const b=await call('register',{username:'bob',password:'long-password-456'});assert.equal(b.status,201);
  const snapshot={version:1,transactions:[{description:'private-record-8e3f'}],budgets:[]};
  const write=await call('backup/write',{revision:0,data:snapshot},a.cookie);assert.equal(write.status,200);assert.equal(write.data.revision,1);
  assert.deepEqual((await call('backup/read',{},a.cookie)).data.data,snapshot);
  assert.equal((await call('backup/read',{},b.cookie)).status,404);
  assert.equal((await call('backup/write',{revision:0,data:snapshot},a.cookie)).status,409);
  assert.equal((await call('backup/delete',{revision:1},a.cookie)).status,200);
  assert.equal((await call('backup/read',{},a.cookie)).status,404);
  assert.equal((await call('backup/write',{revision:0,data:snapshot},a.cookie)).status,409);
  assert.equal((await call('account/delete',{password:'long-password-123'},a.cookie)).status,200);
  assert.equal((await call('backup/status',{},a.cookie)).status,401);
  assert.equal((await call('logout',{},b.cookie)).status,200);
  assert.equal((await call('backup/status',{},b.cookie)).status,401);
 }finally{await new Promise(resolve=>server.close(resolve));assert.ok(!readFileSync(join(dir,'funds.sqlite')).includes(Buffer.from('private-record-8e3f')));rmSync(dir,{recursive:true,force:true});}
});
