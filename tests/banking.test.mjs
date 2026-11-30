import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSnapshot,allowedPage } from '../backend/banking.mjs';
const a={id:1,currency:{id:'EUR'},type:{name:'checking'},name:'Demo',balance:123.45};
const t={id:3,id_account:1,date:'2026-11-30',value:-12.99,wording:'Spotify',coming:false};
test('normalize EUR checking accounts, booked transactions, deduplicate',()=>{
 const s=normalizeSnapshot([a,{...a,id:2,currency:{id:'USD'}}],[t,t,{...t,id:4,coming:true},{...t,id:5,date:'2026-02-31'},{...t,id:6,id_account:2}]);
 assert.equal(s.accounts.length,1);assert.equal(s.accounts[0].cents,12345);assert.equal(s.transactions.length,1);assert.equal(s.transactions[0].cents,-1299);assert.equal(s.ignored.transactions,3);
});
test('pagination cannot leak tokens to another host or endpoint',()=>{
 const base='https://demo-sandbox.biapi.pro/2.0/',path='/2.0/users/me/transactions';
 assert.equal(allowedPage(base,base+'users/me/transactions?limit=100',path),base+'users/me/transactions?limit=100');
 assert.throws(()=>allowedPage(base,'https://foreign.example'+path,path));assert.throws(()=>allowedPage(base,base+'users/me',path));
});
