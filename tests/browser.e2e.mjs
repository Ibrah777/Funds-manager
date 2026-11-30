import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdtempSync,rmSync } from 'node:fs';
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
  await page.goto(origin);await page.locator('#history-page').waitFor();
  await page.locator('#amount').fill('12.99');await page.locator('#description').fill('Test café');await page.locator('#save-transaction').click();
  await page.locator('#transactions').getByText('Test café').waitFor();
  assert.match(await page.locator('#expenses').innerText(),/12,99/);
  await page.reload();await page.locator('#transactions').getByText('Test café').waitFor();
  const day=await page.locator('#date').inputValue();
  await page.locator('#import-account').fill('Test bank');
  await page.locator('#bank-file').setInputFiles({name:'fixture.csv',mimeType:'text/csv',buffer:Buffer.from('Date;Libellé;Montant\n'+day+';Spotify;-9,99')});
  await page.locator('#bank-mapping').waitFor();await page.locator('#preview-import').click();
  await page.locator('#bank-rows').getByText('Spotify').waitFor();await page.locator('#confirm-import').click();
  await page.locator('#transactions').getByText('Spotify').waitFor();
  assert.match(await page.locator('#expenses').innerText(),/9,99/);
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);await page.reload();await page.locator('#transactions').getByText('Spotify').waitFor();
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await new Promise(r=>server.close(r));rmSync(dir,{recursive:true,force:true});}
});
