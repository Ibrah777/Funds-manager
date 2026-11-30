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
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await new Promise(r=>server.close(r));}
});
