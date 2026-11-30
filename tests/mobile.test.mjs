import test from 'node:test';
import assert from 'node:assert/strict';
import { reminderPlan } from '../mobile/reminders.mjs';
import { sealBackup,openBackup } from '../mobile/backup.mjs';
test('reminders group dates and omit settled and elapsed',()=>{
 const rows=[{date:'2026-12-03',settled:false},{date:'2026-12-03',settled:false},{date:'2026-12-04',settled:true},{date:'2026-11-29',settled:false}];
 const plan=reminderPlan(rows,new Date(2026,10,30,12));assert.equal(plan.length,1);assert.equal(plan[0].count,2);assert.equal(plan[0].at.getDate(),2);assert.equal(plan[0].at.getHours(),9);
 assert.equal(reminderPlan(rows,new Date(2026,11,2,10)).length,0);
});
test('encrypted backup roundtrip and incorrect password',async()=>{
 const data={version:1,transactions:[],budgets:[]},pass='long test password';
 const content=await sealBackup(data,pass);assert.deepEqual(await openBackup(content,pass),data);
 await assert.rejects(openBackup(content,'incorrect password'));
 const x=JSON.parse(content);x.ciphertext=(x.ciphertext[0]==='A'?'B':'A')+x.ciphertext.slice(1);await assert.rejects(openBackup(JSON.stringify(x),pass));
});
