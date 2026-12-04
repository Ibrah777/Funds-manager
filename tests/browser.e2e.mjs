import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdtempSync,rmSync,readFileSync } from 'node:fs';
import { createServer as createStaticServer } from 'node:http';
import { resolve,extname,sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createServer } from '../backend/server.mjs';
test('browser dashboard, transaction, reload, CSV import and offline shell',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'funds-browser-')),origin='http://localhost:8787';
 const server=createServer({origin,key:randomBytes(32),dataDir:dir,registration:true});
 await new Promise(resolve=>server.listen(8787,'localhost',resolve));
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({locale:'fr-FR'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto(origin);await page.locator('#recent-list').waitFor();
  assert.equal(await page.locator('#operations').isVisible(),false);
  await page.locator('.workspace-nav a[data-route=operations]').click();await page.locator('#history-page').waitFor();
  await page.locator('#amount').fill('12.99');await page.locator('#description').fill('Test café');await page.locator('#save-transaction').click();
  await page.locator('#transactions').getByText('Test café').waitFor();
  await page.locator('.workspace-nav a[data-route=overview]').click();await page.locator('#expenses').waitFor();assert.match(await page.locator('#expenses').innerText(),/12,99/);
  await page.locator('.workspace-nav a[data-route=operations]').click();await page.locator('#history-page').waitFor();
  await page.reload();await page.locator('#transactions').getByText('Test café').waitFor();
  const day=await page.locator('#date').inputValue();
  await page.locator('.workspace-nav a[data-route=banking]').click();await page.locator('#banking').waitFor();
  await page.locator('#import-account').fill('Test bank');
  await page.locator('#bank-file').setInputFiles({name:'fixture.csv',mimeType:'text/csv',buffer:Buffer.from('Date;Libellé;Montant\n'+day+';Spotify;-9,99')});
  await page.locator('#bank-mapping').waitFor();await page.locator('#preview-import').click();
  await page.locator('#bank-rows').getByText('Spotify').waitFor();await page.locator('#confirm-import').click();
  await page.locator('#transactions').getByText('Spotify').waitFor();
  await page.locator('.workspace-nav a[data-route=overview]').click();await page.locator('#expenses').waitFor();assert.match(await page.locator('#expenses').innerText(),/9,99/);
  await page.locator('#recent-list').getByText('Spotify').waitFor();
  await page.locator('#recent-list button').filter({hasText:'Spotify'}).click();await page.locator('#amount').waitFor();assert.equal(await page.locator('#amount').inputValue(),'9.99');await page.locator('#cancel-edit').click();
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.locator('.workspace-nav').evaluate(n=>getComputedStyle(n).position),'fixed');
  await page.locator('.workspace-nav a[data-route=operations]').click();await page.locator('#transactions').getByText('Spotify').waitFor();
  assert.equal(await page.locator('#transactions .transaction-row').first().evaluate(n=>getComputedStyle(n).display),'grid');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);await page.reload();await page.locator('#transactions').getByText('Spotify').waitFor();
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true});}
});

test('JSON restore preserves edits made before the file finishes loading',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'funds-restore-'));
 const server=createServer({origin:'http://127.0.0.1',key:randomBytes(32),dataDir:dir,registration:false});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const context=await browser.newContext(),page=await context.newPage(),origin='http://127.0.0.1:'+server.address().port;
  const dialogs=[];
  page.on('dialog',async dialog=>{dialogs.push(dialog.message());await dialog.accept();});
  await page.goto(origin+'/#data');
  const backup={name:'backup.json',mimeType:'application/json',buffer:Buffer.from('{"version":1,"transactions":[],"budgets":[]}')};
  const file=page.locator('#file');
  await page.evaluate(()=>{
   const read=File.prototype.text;
   File.prototype.text=function(){
    return new Promise(resolve=>{window.finishBackupRead=()=>resolve(read.call(this));});
   };
  });
  async function addExpense(target,label){
   await target.locator('.workspace-nav a[data-route=operations]').click();
   await target.locator('#amount').fill('12.99');
   await target.locator('#description').fill(label);
   await target.locator('#save-transaction').click();
   await target.locator('#transactions').getByText(label).waitFor();
  }
  async function waitForBackup(){
   await file.setInputFiles(backup);
   await page.waitForFunction(()=>typeof window.finishBackupRead==='function');
  }
  async function finishBackup(){
   await page.evaluate(()=>{window.finishBackupRead();delete window.finishBackupRead;});
  }
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('funds-manager-v1')).transactions.map(x=>x.description));
  const noOverwrite=async()=>{
   await finishBackup();
   await page.waitForFunction(()=>/ont changé pendant la restauration|Sauvegarde restaurée/.test(document.getElementById('notice').textContent));
   assert.match(await page.locator('#notice').textContent(),/ont changé pendant la restauration/);
   assert.deepEqual(dialogs,[]);
  };
  await waitForBackup();
  await addExpense(page,'Dépense du même onglet');
  await noOverwrite();
  assert.deepEqual(await saved(),['Dépense du même onglet']);

  await page.locator('.workspace-nav a[data-route=data]').click();
  await waitForBackup();
  const other=await page.context().newPage();
  await other.goto(origin+'/#operations');
  await addExpense(other,'Dépense d’un autre onglet');
  await noOverwrite();
  assert.deepEqual((await saved()).sort(),['Dépense du même onglet','Dépense d’un autre onglet'].sort());

  await waitForBackup();
  await finishBackup();
  await page.waitForFunction(()=>document.getElementById('notice').textContent==='Sauvegarde restaurée.');
  assert.equal(dialogs.length,1);
  assert.deepEqual(await saved(),[]);
 }finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
  rmSync(dir,{recursive:true,force:true});
 }
});

test('isolated public demo on a phone viewport',async()=>{
 execFileSync(process.execPath,['scripts/build-site.mjs'],{stdio:'inherit'});
 const root=resolve('public-dist');
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'};
 const server=createStaticServer((req,res)=>{
  try{const u=new URL(req.url,'http://localhost');const path=resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
   if(!path.startsWith(root+sep))throw Error('outside');
   const data=readFileSync(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(data);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},locale:'fr-FR'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 try{
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.getByText('Essayer la démonstration').click();
  await page.locator('#load-example').click();
  await page.locator('#recent-list .recent-row').first().waitFor();
  assert.equal(await page.locator('#cloud,#bank-sync,#mobile-settings').count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('funds-manager-v1')),null);
  assert.ok(await page.evaluate(()=>localStorage.getItem('funds-demo-v1')));
  await page.locator('.workspace-nav a[data-route=operations]').click();
  await page.locator('#transactions .transaction-row').first().waitFor();
  assert.equal(await page.locator('#transactions .transaction-row').first().evaluate(n=>getComputedStyle(n).display),'grid');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
  await page.locator('.workspace-nav a[data-route=data]').click();
  await page.locator('#data').waitFor();
  await page.locator('#rule-editor summary').click();
  await page.locator('#rule-pattern').fill('Salaire fictif');
  await page.locator('#rule-type').selectOption('income');
  await page.locator('#rule-category').selectOption('Autres');
  await page.locator('#rule-form button[type=submit],#rule-form button:not([type])').click();
  await page.locator('#rule-list').getByText('Salaire fictif', {exact:false}).waitFor();
  await page.locator('#rule-preview').click();
  await page.locator('#rule-apply').click();
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('funds-demo-v1')).transactions.some(t=>t.description==='Salaire fictif'&&t.category==='Autres')));
  await page.locator('.workspace-nav a[data-route=wealth]').click();
  await page.locator('#investment-editor summary').click();
  await page.locator('#investment-name').fill('ETF fictif');
  await page.locator('#investment-kind').selectOption('ETF');
  await page.locator('#investment-basis').fill('1000');
  await page.locator('#investment-valuation').fill('1100');
  await page.locator('#investment-form button:not([type])').click();
  await page.locator('#investment-list').getByText('ETF fictif').waitFor();
  assert.match(await page.locator('#investment-gain').innerText(),/100,00/);
  await page.locator('.workspace-nav a[data-route=planning]').click();
  await page.locator('#scenario-form button').click();
  await page.locator('#scenario-results .ledger-row').last().waitFor();
  assert.equal(await page.locator('#scenario-results .ledger-row').count(),3);
  await page.locator('.workspace-nav a[data-route=overview]').click();
  await page.locator('#report-period').selectOption('year');
  assert.match(await page.locator('#report-range').innerText(),/opération/);
  await page.emulateMedia({media:'print'});
  await page.evaluate(()=>{window.print=()=>{const sheet=document.getElementById('report-print-sheet');window.__reportCheck={visible:getComputedStyle(sheet).display!=='none',mainHidden:getComputedStyle(document.querySelector('main')).display==='none',text:sheet.textContent};window.dispatchEvent(new Event('afterprint'));};});
  await page.locator('#report-print').click();
  const printed=await page.evaluate(()=>window.__reportCheck);
  assert.equal(printed.visible,true);assert.equal(printed.mainHidden,true);assert.match(printed.text,/Bilan financier/);
  assert.match(printed.text,/Tous les comptes/);
  assert.equal(await page.locator('#report-print-sheet').textContent(),'');
  await page.emulateMedia({media:'screen'});

  await page.locator('.workspace-nav a[data-route=operations]').click();
  await page.locator('#receipt-text').fill('SHOP TEST\n30/11/2026\nTOTAL TTC 14,40 EUR');
  await page.locator('#receipt-parse').click();
  assert.equal(await page.locator('#receipt-total').inputValue(),'14.40');
  await page.locator('#receipt-apply').click();
  assert.equal(await page.locator('#amount').inputValue(),'14.40');
  assert.equal(await page.locator('#description').inputValue(),'SHOP TEST');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await new Promise(r=>server.close(r));}
});
