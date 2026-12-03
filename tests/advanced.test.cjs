const test=require('node:test');const assert=require('node:assert/strict');const {reportPeriod,matchCategoryRule,investmentSummary,investmentDashboard,investmentWithHistory,investmentHistory,investmentChartPoints,investmentHistoryCsv,investmentExportCsv,validateDividends,dividendSummary,dividendExportCsv,investmentConcentration,encryptBackup,decryptBackup,financeScenario,financeInsights,validateAdvanced}=require('../planner.js');
const tx=[{date:'2026-01-01',type:'income',cents:10000,category:'Salaire',account:'A'},{date:'2026-02-01',type:'expense',cents:4000,category:'Courses',account:'A'},{date:'2026-02-02',type:'income',cents:1000,refund:true,account:'A'},{date:'2026-02-02',type:'income',cents:9000,transfer:true,account:'A'},{date:'2026-02-02',type:'expense',cents:2000,category:'Courses',account:'B'}];
test('period/account report excludes internal transfers and separates refunds',()=>{const p=reportPeriod(tx,'2026-01','2026-02','A');assert.equal(p.net,7000);assert.equal(p.refunds,1000);assert.equal(p.count,3);assert.equal(p.categories[0].cents,4000);});
test('ordered rules, case/accent normalization, exclusions',()=>{const r={active:true,type:'expense',account:'A',pattern:'Café',category:'Alimentation'};assert.equal(matchCategoryRule({type:'expense',account:'A',description:'CAFE SHOP'},[r]),r);assert.equal(matchCategoryRule({type:'expense',account:'B',description:'CAFE SHOP'},[r]),null);assert.equal(matchCategoryRule({type:'expense',account:'A',description:'CAFE',transfer:true},[r]),null);});
test('investment valuations exclude future dates',()=>{assert.equal(investmentSummary([{kind:'ETF',cost:1000,value:1200,date:'2026-01-01'},{kind:'ETF',cost:1000,value:4000,date:'2027-01-01'}],'2026-11-30').gain,200);});
test('scenario with zero return, inflation and invalid input',()=>{assert.equal(financeScenario(10000,1000,0,1,0).value,22000);assert.equal(financeScenario(10000,0,0,1,10).real,9091);assert.throws(()=>financeScenario(10000,0,0,0,0));});
test('legacy defaults and invalid rule rejected',()=>{assert.deepEqual(validateAdvanced({}),{rules:[],investments:[]});assert.throws(()=>validateAdvanced({rules:[{id:'r',pattern:'a',type:'expense',category:'Autres',account:'',active:true}]}));});
test('empty financial report is explicitly incomplete',()=>assert.match(financeInsights(reportPeriod([],'2026-01','2026-01'),reportPeriod([],'2025-12','2025-12'),[],{})[0],/Aucune opération/));

test('portfolio CSV quotes labels, neutralizes formulas, preserves negative gains and marks future positions',()=>{
 const rows=[{name:'=1+1',kind:'ETF',date:'2026-01-01',cost:1200,value:1000},{name:'A;"B"',kind:'Actions',date:'2027-01-01',cost:1000,value:1200}];
 const csv=investmentExportCsv(rows,'2026-12-03');
 assert.ok(csv.startsWith('\uFEFF'));assert.ok(csv.includes('"\'=1+1"'));
 assert.ok(csv.includes('"A;""B"""'));assert.ok(csv.includes('12,00;10,00;-2,00;"Oui"'));
 assert.ok(csv.includes('10,00;12,00;2,00;"Non (date future)"'));
 assert.equal(investmentExportCsv([],'2026-12-03').split('\r\n').length,1);
});

test('valuation history preserves previous dates, allows same-day corrections and validates backups',()=>{
 const a={id:'p',name:'ETF fictif',kind:'ETF',date:'2026-01-01',cost:1000,value:1200};
 const b=investmentWithHistory(a,{...a,date:'2026-02-01',value:1500});
 assert.deepEqual(b.history,[{date:a.date,cost:a.cost,value:a.value}]);
 assert.equal(investmentWithHistory(b,{...a,date:b.date,value:1600}).history.length,1);
 assert.equal(investmentHistory(b,'2026-01-15').length,1);
 assert.deepEqual(validateAdvanced({investments:[b]}).investments,[b]);
 assert.throws(()=>investmentWithHistory(b,a));
 assert.throws(()=>validateAdvanced({investments:[{...b,history:[{date:b.date,cost:1000,value:1500}]}]}));
 assert.deepEqual(validateAdvanced({investments:[a]}).investments,[a]);
});

test('valuation chart and complete CSV exclude future chart points but retain labelled future exports',()=>{
 const p={name:'=test',kind:'ETF',date:'2026-03-01',cost:1000,value:1500,history:[{date:'2026-01-01',cost:1000,value:1000},{date:'2026-02-01',cost:1000,value:900}]};
 const r=investmentChartPoints(p,'2026-02-28');
 assert.equal(r.points.length,2);assert.equal(r.max,1000);assert.equal(r.points[0].x,0);assert.equal(r.points[1].x,1);assert.ok(Math.abs(r.points[1].valueY-.1)<1e-10);
 assert.equal(investmentChartPoints(p,'2025-12-01').points.length,0);
 assert.equal(investmentChartPoints(p,'2026-01-01').points[0].x,.5);
 const csv=investmentHistoryCsv([p],'2026-02-28');assert.ok(csv.includes('"\'=test"'));assert.ok(csv.includes('10,00;9,00;-1,00;"Non"'));assert.ok(csv.includes('10,00;15,00;5,00;"Oui"'));
});

test('dividends validate legacy data, withholding, dates, duplicates and yearly totals',()=>{
 const a={id:'a',name:'ETF fictif',date:'2026-01-03',gross:1000,withholding:200},b={...a,id:'b',date:'2026-12-30'};
 assert.deepEqual(validateDividends({}),[]);assert.deepEqual(validateDividends({dividends:[a]}),[a]);
 const r=dividendSummary([a,b],'2026','2026-12-03');assert.equal(r.net,800);assert.equal(r.months[0].net,800);
 assert.throws(()=>validateDividends({dividends:[a,a]}));assert.throws(()=>validateDividends({dividends:[{...a,withholding:1001}]}));assert.throws(()=>validateDividends({dividends:[{...a,date:'2026-02-30'}]}));
});
test('concentration is descriptive and excludes zero or future valuations',()=>{
 const a={id:'a',name:'A',date:'2026-01-01',value:300},b={...a,id:'b',value:100},c={...a,id:'c',date:'2027-01-01',value:1000};
 assert.equal(investmentConcentration([a,b,c],'2026-12-03').rows[0].share,.75);
 assert.deepEqual(investmentConcentration([{...a,value:0}],'2026-12-03').rows,[]);
});

test('dividend CSV exports only received distributions from selected year and quotes labels',()=>{
 const a={name:'=ETF;"A"',date:'2026-01-03',gross:1000,withholding:200};
 const csv=dividendExportCsv([a,{...a,date:'2026-12-30'},{...a,date:'2025-01-03'}],'2026','2026-12-03');
 assert.ok(csv.startsWith('\uFEFF'));assert.ok(csv.includes('"\'=ETF;""A"""'));assert.ok(csv.includes('10,00;2,00;8,00'));
 assert.equal(csv.split('\r\n').length,2);assert.equal(dividendExportCsv([],'2026','2026-12-03').split('\r\n').length,1);
});

test('portfolio dashboard counts only eligible valuations and distinguishes latent gains and losses',()=>{
 const rows=[{date:'2026-01-01',cost:100,value:120},{date:'2026-02-01',cost:100,value:80},{date:'2026-03-01',cost:100,value:100},{date:'2027-01-01',cost:1,value:20}];
 const d=investmentDashboard(rows,'2026-12-03');assert.equal(d.count,3);assert.equal(d.excluded,1);assert.equal(d.positive,1);assert.equal(d.negative,1);assert.equal(d.unchanged,1);assert.equal(d.topLoss.gain,-20);assert.equal(d.oldest,'2026-01-01');
 assert.equal(investmentDashboard([],'2026-12-03').topGain,null);
});

test('encrypted backups authenticate ciphertext, reject wrong passwords and preserve data',async()=>{
 const original={version:1,transactions:[{description:'Donnée fictive privée'}]},password='phrase de test longue';
 const a=await encryptBackup(original,password),b=await encryptBackup(original,password);
 assert.notEqual(a.salt,b.salt);assert.notEqual(a.iv,b.iv);assert.ok(!JSON.stringify(a).includes('Donnée fictive'));
 assert.deepEqual(await decryptBackup(a,password),original);
 await assert.rejects(decryptBackup(a,'mot de passe erroné'));
 const tampered={...a,data:(a.data[0]==='A'?'B':'A')+a.data.slice(1)};
 await assert.rejects(decryptBackup(tampered,password));await assert.rejects(decryptBackup({...a,iterations:1},password));
 await assert.rejects(encryptBackup(original,'court'));
});
