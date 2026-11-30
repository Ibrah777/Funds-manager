import test from 'node:test';
import assert from 'node:assert/strict';
import {createVault,unlockVault,VAULT_KEY,LEGACY_KEY} from '../mobile/vault.mjs';
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
const pass='test long passphrase 123';
test('vault creation, authenticated roundtrip, fresh nonce, lock and wrong password',async()=>{
 const s=storage();s.setItem(LEGACY_KEY,'legacy fake data');
 const v=await createVault(s,pass,'legacy fake data');
 assert.equal(v.read(),'legacy fake data');assert.equal(s.getItem(LEGACY_KEY),'legacy fake data');assert.ok(!s.getItem(VAULT_KEY).includes('legacy fake data'));
 const before=JSON.parse(s.getItem(VAULT_KEY)).nonce;v.write('changed fake data');assert.notEqual(JSON.parse(s.getItem(VAULT_KEY)).nonce,before);v.lock();assert.throws(()=>v.read());assert.throws(()=>v.write('x'));
 await assert.rejects(unlockVault(s,'incorrect long passphrase'));const opened=await unlockVault(s,pass);assert.equal(opened.read(),'changed fake data');opened.lock();
 const data=JSON.parse(s.getItem(VAULT_KEY));data.ciphertext=(data.ciphertext[0]==='A'?'B':'A')+data.ciphertext.slice(1);s.setItem(VAULT_KEY,JSON.stringify(data));await assert.rejects(unlockVault(s,pass));
});
test('failed write preserves old plaintext during migration',async()=>{
 const s=storage();s.setItem(LEGACY_KEY,'old');const set=s.setItem;s.setItem=(k,v)=>{if(k===VAULT_KEY)throw Error('quota');set(k,v);};
 await assert.rejects(createVault(s,pass,'old'));assert.equal(s.getItem(LEGACY_KEY),'old');assert.equal(s.getItem(VAULT_KEY),null);
});
