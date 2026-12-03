const test=require('node:test');const assert=require('node:assert/strict');const {parseCSV,centsFrom,dateFrom,classify}=require('../bank-import.js');
test('French CSV, escaped quotes, CRLF and BOM',()=>assert.deepEqual(parseCSV('\uFEFFDate;Libellé;Montant\r\n2026-11-01;"A ""B""";-12,99').rows,[['2026-11-01','A "B"','-12,99']]));
test('comma and tab separators, multiline values',()=>{assert.equal(parseCSV('Date,Description,Amount\n2026-01-01,"A, B",-12.99').rows[0][1],'A, B');assert.equal(parseCSV('Date\tDescription\tAmount\n2026-01-01\t"A\nB"\t-12.99').rows[0][1],'A\nB');});
test('reject truncated rows and malformed quotes',()=>{for(const s of ['Date;Libellé;Montant\n2026-01-01;test','Date;Libellé;Montant\n2026-01-01;"test;-12','Date;Libellé;Montant\n2026-01-01;"test"junk;-12'])assert.throws(()=>parseCSV(s));});
test('date, cents and category rules',()=>{assert.equal(dateFrom('31/02/2026'),null);assert.equal(centsFrom('-1.234,56'),-123456);assert.equal(classify('Spotify','expense'),'Abonnements');});

test('mixed thousands and decimal separators must be grouped correctly',()=>{
 for(const [input,expected] of [["-1.234,56",-123456],["1,234.56",123456],["1.234.567,89",123456789],["(1,234.56)",-123456],["12,99",1299],["1 234,56",123456]])assert.equal(centsFrom(input),expected,input);
 for(const input of ["1.2.3,45","12,34.56","1234.567,89","1.234,567","1,234.567","1.234,5,6"])assert.equal(centsFrom(input),null,input);
});
