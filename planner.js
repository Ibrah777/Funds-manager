"use strict";
function validateSchedule(data){
 const rows=data.schedule===undefined?[]:data.schedule;
 if(!Array.isArray(rows)||rows.length>5000)throw Error("Calendrier invalide.");
 const ids=new Set();
 return rows.map(x=>{
  if(!x||typeof x.id!=="string"||!x.id||x.id.length>100||ids.has(x.id)||typeof x.name!=="string"||!x.name.trim()||x.name.length>120||!["income","expense"].includes(x.type)||!Number.isSafeInteger(x.cents)||x.cents<=0||x.cents>10000000000||typeof x.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||new Date(x.date).toISOString().slice(0,10)!==x.date||typeof x.settled!=="boolean")throw Error("Échéance invalide.");
  ids.add(x.id);return {id:x.id,name:x.name,type:x.type,cents:x.cents,date:x.date,settled:x.settled};
 });
}

function lastOfMonth(month){
 const [y,m]=month.split("-").map(Number),d=new Date(0);d.setUTCFullYear(y,m,0);return d.toISOString().slice(0,10);
}

function monthDays(month){
 const [y,m]=month.split("-").map(Number),d=new Date(0);d.setUTCFullYear(y,m-1,1);
 return {offset:(d.getUTCDay()+6)%7,days:Number(lastOfMonth(month).slice(-2))};
}

function projectCash(start,schedule,today,end){
 const items=schedule.filter(x=>!x.settled&&x.date>=today&&x.date<=end).sort((a,b)=>a.date.localeCompare(b.date));
 let balance=start,min=start,income=0,expense=0;const points=[];
 for(let i=0;i<items.length;){
  const date=items[i].date;let delta=0;
  while(i<items.length&&items[i].date===date){const x=items[i++];if(x.type==="income"){income+=x.cents;delta+=x.cents;}else{expense+=x.cents;delta-=x.cents;}}
  if(balance!==null){balance+=delta;min=Math.min(min,balance);}
  points.push({date,delta,balance});
 }
 return {balance,min,income,expense,points,overdue:schedule.filter(x=>!x.settled&&x.date<today).length};
}

function loanSchedule(principal,annualRate,months){
 if(!Number.isSafeInteger(principal)||principal<=0||principal>10000000000||!Number.isFinite(annualRate)||annualRate<0||annualRate>100||!Number.isInteger(months)||months<1||months>600)throw Error("Paramètres de crédit invalides.");
 const r=annualRate/1200;
 const payment=Math.max(1,Math.round(r?principal*r/(-Math.expm1(-months*Math.log1p(r))):principal/months));
 let remaining=principal,totalInterest=0,totalPaid=0;const rows=[];
 for(let i=1;i<=months&&remaining>0;i++){
  const interest=Math.round(remaining*r);
  const due=i===months?remaining+interest:Math.min(remaining+interest,Math.max(interest+1,payment));
  const capital=due-interest;remaining-=capital;totalInterest+=interest;totalPaid+=due;
  rows.push({month:i,payment:due,interest,capital,remaining});
 }
 return {payment:rows[0].payment,totalInterest,totalPaid,rows};
}

function savingsProjection(initial,contribution,annualRate,months){
 if(![initial,contribution].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000000)||!Number.isFinite(annualRate)||annualRate< -99||annualRate>100||!Number.isInteger(months)||months<1||months>600)throw Error("Paramètres d’épargne invalides.");
 const r=Math.expm1(Math.log1p(annualRate/100)/12);
 let value=initial;const rows=[];
 for(let i=1;i<=months;i++){
  value=Math.round(value*(1+r))+contribution;
  if(!Number.isSafeInteger(value)||value>100000000000000)throw Error("Résultat trop élevé pour une simulation fiable.");
  rows.push({month:i,value,contributed:initial+contribution*i});
 }
 const invested=initial+contribution*months;
 return {value,invested,gain:value-invested,rows};
}
const currencyDigits={"EUR":2,"USD":2,"GBP":2,"CHF":2,"JPY":0,"CAD":2,"AUD":2,"CNY":2,"KRW":0,"BRL":2,"SEK":2,"NOK":2,"PLN":2,"INR":2};
function currencyMinor(text,code){
 if(!Object.hasOwn(currencyDigits,code))throw Error("Devise inconnue.");
 const digits=currencyDigits[code],s=String(text).trim().replace(",",".");
 if(!/^-?\d+(?:\.\d+)?$/.test(s)||((s.split(".")[1]||"").length>digits))throw Error("Montant incompatible avec la précision de la devise.");
 const [whole,fraction=""]=s.replace(/^-/,"").split(".");
 const n=(Number(whole)*10**digits+Number(fraction.padEnd(digits,"0")||0))*(s.startsWith("-")?-1:1);
 if(!Number.isSafeInteger(n)||Math.abs(n)>10000000000)throw Error("Montant hors limites.");
 return n;
}

function currencyEUR(minor,code,rate){
 if(!Object.hasOwn(currencyDigits,code)||!Number.isSafeInteger(minor)||Math.abs(minor)>10000000000||!Number.isFinite(rate)||rate<=0||rate>1000000)throw Error("Montant ou taux invalide.");
 const cents=Math.round(Math.abs(minor)/10**currencyDigits[code]*rate*100)*Math.sign(minor);
 if(!Number.isSafeInteger(cents)||Math.abs(cents)>10000000000)throw Error("Contre-valeur hors limites.");
 return cents;
}

function renewalDate(date,months,anchor){
 const [y,m]=date.split("-").map(Number),d=new Date(0);d.setUTCFullYear(y,m-1+months,1);
 const end=new Date(0);end.setUTCFullYear(d.getUTCFullYear(),d.getUTCMonth()+1,0);
 d.setUTCDate(Math.min(anchor,end.getUTCDate()));return d.toISOString().slice(0,10);
}

function validateExtras(data){
 const output={foreignAccounts:[],subscriptions:[]};
 const text=(x,max)=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
 const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 for(const type of Object.keys(output)){
  const rows=data[type]===undefined?[]:data[type],ids=new Set();
  if(!Array.isArray(rows)||rows.length>1000)throw Error("Données de devises ou abonnements invalides.");
  for(const x of rows){
   if(!x||!text(x.id,100)||ids.has(x.id)||!text(x.name,60))throw Error("Identifiant ou nom invalide.");
   ids.add(x.id);
   if(type==="foreignAccounts"){
    if(x.currency==="EUR"||!Object.hasOwn(currencyDigits,x.currency)||!date(x.date))throw Error("Compte en devise invalide.");
    currencyEUR(x.minor,x.currency,x.rate);
    output[type].push({id:x.id,name:x.name,currency:x.currency,minor:x.minor,rate:x.rate,date:x.date});
   }else{
    if(!Number.isSafeInteger(x.cents)||x.cents<=0||x.cents>10000000000||![1,3,6,12].includes(x.interval)||!date(x.next)||!Number.isInteger(x.anchor)||x.anchor<1||x.anchor>31||!["active","paused","cancelled"].includes(x.status)||!text(x.account,60))throw Error("Abonnement invalide.");
    output[type].push({id:x.id,name:x.name,cents:x.cents,interval:x.interval,next:x.next,anchor:x.anchor,status:x.status,account:x.account});
   }
  }
 }
 return output;
}

function subscriptionTotals(rows,today){
 const active=rows.filter(x=>x.status==="active"),annual=active.reduce((s,x)=>s+x.cents*(12/x.interval),0);
 return {annual,monthly:Math.round(annual/12),overdue:active.filter(x=>x.next<today).length,upcoming:active.filter(x=>x.next>=today&&x.next.slice(0,7)===today.slice(0,7)).reduce((s,x)=>s+x.cents,0)};
}
function parseReceiptText(raw){
 const lines=String(raw||"").slice(0,20000).split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,250);
 const normalize=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const totals=[],dates=new Set();
 const foreign=lines.some(l=>/\b(?:USD|GBP|CHF|JPY|CAD|AUD|CNY|KRW|BRL|SEK|NOK|PLN|INR)\b|[$£¥]/i.test(l));
 for(const line of lines){
  const n=normalize(line);
  if(!/\b(?:sous[\s-]*total|sub[\s-]*total|total\s+(?:ht|tva|tax|remise|articles)|tva|monnaie|change|rendu|economies|discount)\b/.test(n)&&/\b(?:total\s+(?:ttc|a payer|du|paid)|net a payer|montant\s+(?:paye|total|debite)|grand total|amount due|total)\b/.test(n)){
   const matches=[...line.matchAll(/(?:^|[^\d.,-])(\d{1,7}(?:[ \u00a0\u202f]\d{3})*[,.]\d{2})(?![\d.,])/g)];
   if(matches.length===1){const cents=Math.round(Number(matches[0][1].replace(/[ \u00a0\u202f]/g,"").replace(",","."))*100);if(Number.isSafeInteger(cents)&&cents>0&&cents<=10000000000)totals.push({cents,strong:/\b(?:ttc|a payer|net a payer|grand total|amount due|montant paye)\b/.test(n)});}
  }
  for(const m of line.matchAll(/\b(?:(\d{4})[-/](\d{2})[-/](\d{2})|(\d{2})[./-](\d{2})[./-](\d{4}))\b/g)){
   const date=m[1]?m[1]+"-"+m[2]+"-"+m[3]:m[6]+"-"+m[5]+"-"+m[4];
   if(Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date)dates.add(date);
  }
 }
 const strong=totals.filter(t=>t.strong),values=[...new Set((strong.length?strong:totals).map(t=>t.cents))];
 const merchant=lines.slice(0,6).find(l=>/[a-zÀ-ÿ]{3}/i.test(l)&&!/\b(?:ticket|receipt|facture|date|siret|tva|total|bienvenue|merci|www|tel|telephone)\b/i.test(l)&&!/\d{4}/.test(l))||"";
 return {merchant:merchant.slice(0,120),date:dates.size===1?[...dates][0]:"",cents:!foreign&&values.length===1?values[0]:null,candidates:values.slice(0,10),foreign,ambiguous:values.length>1||dates.size>1};
}
function reportPeriod(rows,from,to,account=""){
 const out={income:0,refunds:0,expense:0,net:0,count:0,days:0,categories:[],months:[]},cats=new Map(),months=new Map(),dates=new Set();
 for(const t of rows){const m=t.date.slice(0,7);if(m<from||m>to||t.transfer||(account&&(t.account||"Principal")!==account))continue;
  if(!months.has(m))months.set(m,{month:m,income:0,expense:0,net:0,count:0});
  const p=months.get(m);out.count++;p.count++;dates.add(t.date);
  if(t.type==="income"){out.income+=t.cents;p.income+=t.cents;if(t.refund)out.refunds+=t.cents;}
  else{out.expense+=t.cents;p.expense+=t.cents;cats.set(t.category,(cats.get(t.category)||0)+t.cents);}
 }
 out.net=out.income-out.expense;out.days=dates.size;
 out.categories=[...cats].map(([category,cents])=>({category,cents})).sort((a,b)=>b.cents-a.cents||a.category.localeCompare(b.category));
 out.months=[...months.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(p=>({...p,net:p.income-p.expense}));
 return out;
}

function ruleText(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim().replace(/\s+/g," ");}

function matchCategoryRule(t,rules){
 if(t.transfer||t.refund)return null;
 const value=ruleText(t.description);
 return rules.find(r=>r.active&&r.type===t.type&&(!r.account||r.account===(t.account||"Principal"))&&value.includes(ruleText(r.pattern)))||null;
}

function investmentSummary(rows,today){
 const eligible=rows.filter(x=>x.date<=today);
 const cost=eligible.reduce((s,x)=>s+x.cost,0),value=eligible.reduce((s,x)=>s+x.value,0);
 const allocation=new Map();for(const x of eligible)allocation.set(x.kind,(allocation.get(x.kind)||0)+x.value);
 return {cost,value,gain:value-cost,ratio:cost?(value-cost)/cost:null,allocation:[...allocation].map(([kind,cents])=>({kind,cents})).sort((a,b)=>b.cents-a.cents),excluded:rows.length-eligible.length};
}

function investmentDashboard(rows,today){
 const eligible=rows.filter(x=>x.date<=today);
 const gains=eligible.map(x=>({...x,gain:x.value-x.cost})).sort((a,b)=>b.gain-a.gain);
 return {count:eligible.length,excluded:rows.length-eligible.length,positive:gains.filter(x=>x.gain>0).length,negative:gains.filter(x=>x.gain<0).length,unchanged:gains.filter(x=>x.gain===0).length,oldest:eligible.reduce((d,x)=>!d||x.date<d?x.date:d,""),topGain:gains.find(x=>x.gain>0)||null,topLoss:gains.slice().reverse().find(x=>x.gain<0)||null};
}

function investmentWithHistory(previous,next){
 const history=(previous?.history||[]).map(x=>({...x}));
 if(previous&&next.date<previous.date&&history.length)throw Error("La date ne peut pas précéder la dernière valorisation enregistrée.");
 if(previous&&next.date>previous.date){
   if(history.length>=100)throw Error("Historique limité à 100 anciennes valorisations. Exportez vos données avant de créer une autre position.");
   history.push({date:previous.date,cost:previous.cost,value:previous.value});
 }
 return {...next,...(history.length?{history}:{})};
}
function investmentHistory(position,today){
 return [...(position.history||[]),{date:position.date,cost:position.cost,value:position.value}].filter(x=>x.date<=today).sort((a,b)=>a.date.localeCompare(b.date));
}

function investmentChartPoints(position,today){
 const entries=investmentHistory(position,today);
 if(!entries.length)return {points:[],max:0};
 const start=Date.parse(entries[0].date),end=Date.parse(entries.at(-1).date);
 const max=Math.max(1,...entries.flatMap(x=>[x.cost,x.value]));
 const points=entries.map(x=>({...x,x:end===start?.5:(Date.parse(x.date)-start)/(end-start),costY:1-x.cost/max,valueY:1-x.value/max}));
 return {points,max};
}
function investmentHistoryCsv(rows,today){
 const cell=value=>{let s=String(value);if(/^[\s]*[=+@\-\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const euro=n=>(n/100).toFixed(2).replace(".",",");
 const lines=[["Position","Type actuel","Date de valorisation","Coût EUR","Valeur EUR","Écart latent EUR","Date future"].map(cell).join(";")];
 for(const p of rows)for(const x of [...(p.history||[]),p])lines.push([cell(p.name),cell(p.kind),cell(x.date),euro(x.cost),euro(x.value),euro(x.value-x.cost),cell(x.date>today?"Oui":"Non")].join(";"));
 return "\uFEFF"+lines.join("\r\n");
}

function investmentExportCsv(rows,today){
 const cell=value=>{let s=String(value);if(/^[\s]*[=+@\-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const euro=cents=>(cents/100).toFixed(2).replace(".",",");
 const header=["Position","Type","Date de valorisation","Coût EUR","Valeur EUR","Écart latent EUR","Incluse dans le total"];
 const lines=[header.map(cell).join(";")];
 for(const x of rows)lines.push([cell(x.name),cell(x.kind),cell(x.date),euro(x.cost),euro(x.value),euro(x.value-x.cost),cell(x.date<=today?"Oui":"Non (date future)")].join(";"));
 return "\uFEFF"+lines.join("\r\n");
}

function validateDividends(data){
 const rows=data.dividends===undefined?[]:data.dividends,ids=new Set();
 if(!Array.isArray(rows)||rows.length>1000)throw Error("Registre des dividendes invalide.");
 const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000000;
 return rows.map(x=>{
  if(!x||typeof x.id!=="string"||!x.id||x.id.length>100||ids.has(x.id)||typeof x.name!=="string"||!x.name.trim()||x.name.length>60||typeof x.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x.date)||!Number.isFinite(Date.parse(x.date))||new Date(x.date).toISOString().slice(0,10)!==x.date||!money(x.gross)||x.gross===0||!money(x.withholding)||x.withholding>x.gross)throw Error("Dividende invalide.");
  ids.add(x.id);return {id:x.id,name:x.name.trim(),date:x.date,gross:x.gross,withholding:x.withholding};
 });
}
function dividendSummary(rows,year,today){
 const eligible=rows.filter(x=>x.date.startsWith(year+"-")&&x.date<=today);
 const gross=eligible.reduce((s,x)=>s+x.gross,0),withholding=eligible.reduce((s,x)=>s+x.withholding,0);
 const months=Array.from({length:12},(_,i)=>({month:year+"-"+String(i+1).padStart(2,"0"),net:0}));
 for(const x of eligible)months[Number(x.date.slice(5,7))-1].net+=x.gross-x.withholding;
 return {gross,withholding,net:gross-withholding,count:eligible.length,months};
}
function dividendExportCsv(rows,year,today){
 const cell=value=>{let s=String(value);if(/^[\s]*[=+@\-\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const euro=n=>(n/100).toFixed(2).replace(".",",");
 const lines=[["Émetteur","Date","Brut EUR","Retenue EUR","Net EUR"].map(cell).join(";")];
 for(const x of rows.filter(x=>x.date.startsWith(year+"-")&&x.date<=today).sort((a,b)=>a.date.localeCompare(b.date)))lines.push([cell(x.name),cell(x.date),euro(x.gross),euro(x.withholding),euro(x.gross-x.withholding)].join(";"));
 return "\uFEFF"+lines.join("\r\n");
}

function investmentConcentration(rows,today){
 const eligible=rows.filter(x=>x.date<=today&&x.value>0),total=eligible.reduce((s,x)=>s+x.value,0);
 return {total,rows:eligible.map(x=>({id:x.id,name:x.name,value:x.value,share:x.value/total})).sort((a,b)=>b.value-a.value)};
}

function financeScenario(initial,monthly,annual,years,inflation){
 if(!Number.isSafeInteger(initial)||initial<0||initial>10000000000||!Number.isSafeInteger(monthly)||monthly<0||monthly>10000000000||!Number.isFinite(annual)||annual<=-100||annual>100||!Number.isFinite(inflation)||inflation<=-100||inflation>100||!Number.isInteger(years)||years<1||years>50)throw Error("Hypothèses invalides.");
 const growth=Math.expm1(Math.log1p(annual/100)/12);let value=initial,rows=[];
 for(let m=1;m<=years*12;m++){value=Math.round(value*(1+growth))+monthly;if(!Number.isSafeInteger(value)||value>100000000000000)throw Error("Projection trop élevée.");if(m%12===0){const year=m/12,real=Math.round(value/(1+inflation/100)**year);if(!Number.isSafeInteger(real)||real>100000000000000)throw Error("Projection réelle trop élevée.");rows.push({year,value,real,contributed:initial+monthly*m});}}
 return {rows,...rows[rows.length-1]};
}

function financeInsights(current,previous,budgets,subscriptions){
 const out=[];
 if(!current.count){out.push("Aucune opération enregistrée sur cette période. Cela ne signifie pas que vos dépenses sont nulles.");return out;}
 if(current.net<0)out.push("Les sorties enregistrées dépassent les entrées de "+(-current.net/100).toFixed(2)+" EUR.");
 if(previous.count&&previous.expense>0){const pct=(current.expense/previous.expense-1)*100;if(Math.abs(pct)>=10)out.push("Les dépenses enregistrées ont "+(pct>0?"augmenté":"diminué")+" de "+Math.abs(Math.round(pct))+" % par rapport à la période de comparaison. Vérifiez que les relevés couvrent des périodes comparables.");}
 if(current.expense&&current.categories[0]&&current.categories[0].cents/current.expense>=.4)out.push(current.categories[0].category+" représente "+Math.round(current.categories[0].cents/current.expense*100)+" % des dépenses enregistrées.");
 if(budgets.length)out.push(budgets.length+" plafond(s) budgétaire(s) dépassé(s) sur le mois sélectionné, tous comptes confondus.");
 if(subscriptions.overdue)out.push(subscriptions.overdue+" renouvellement(s) déclaré(s) à vérifier (pas nécessairement impayés).");
 if(!out.length)out.push("Aucun signal déterministe supplémentaire. Les résultats dépendent des opérations saisies.");
 return out;
}
const ruleCategories={"expense":["Logement","Alimentation","Transport","Santé","Loisirs","Shopping","Abonnements","Études","Impôts","Autres"],"income":["Salaire","Bourse","Aides","Ventes","Cadeaux","Autres"]};
const assetKinds=["Actions","ETF","Obligations","Fonds","Cryptoactifs","Autres"];
function validateAdvanced(data){
 const output={rules:[],investments:[]},text=(v,n)=>typeof v==="string"&&v.trim().length>0&&v.length<=n,date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,amount=v=>Number.isSafeInteger(v)&&v>=0&&v<=10000000000;
 for(const field of Object.keys(output)){const rows=data[field]??[],ids=new Set();if(!Array.isArray(rows)||rows.length>(field==="rules"?100:1000))throw Error("Registre avancé invalide.");
 for(const x of rows){if(!x||!text(x.id,100)||ids.has(x.id))throw Error("Identifiant invalide.");ids.add(x.id);
  if(field==="rules"){if(!text(x.pattern,80)||ruleText(x.pattern).length<3||!Object.hasOwn(ruleCategories,x.type)||!ruleCategories[x.type].includes(x.category)||typeof x.active!=="boolean"||typeof x.account!=="string"||x.account.length>60)throw Error("Règle invalide.");
   output.rules.push({id:x.id,pattern:x.pattern.trim(),type:x.type,category:x.category,active:x.active,account:x.account.trim()});}
  else{if(!text(x.name,60)||!assetKinds.includes(x.kind)||!amount(x.cost)||!amount(x.value)||!date(x.date))throw Error("Position invalide.");const history=x.history===undefined?[]:x.history;
   if(!Array.isArray(history)||history.length>100)throw Error("Historique de position invalide.");
   let last="";
   for(const h of history){if(!h||!date(h.date)||h.date<=last||h.date>=x.date||!amount(h.cost)||!amount(h.value))throw Error("Valorisation historique invalide.");last=h.date;}
   output.investments.push({id:x.id,name:x.name,kind:x.kind,cost:x.cost,value:x.value,date:x.date,...(history.length?{history:history.map(h=>({date:h.date,cost:h.cost,value:h.value}))}:{})});}
 }}return output;
}
const BACKUP_LIMIT=15*1024*1024;
const BACKUP_ROUNDS=600000;
function backupCrypto(){
 const api=globalThis.crypto;
 if(!api?.subtle||!api.getRandomValues)throw Error("Chiffrement indisponible : utilisez HTTPS ou localhost sur un navigateur compatible.");
 return api;
}
function backupBase64(bytes){
 let binary="";
 for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
 return btoa(binary);
}
function backupDecode(value,max){
 if(typeof value!=="string"||value.length>4*Math.ceil(max/3)||value.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(value))throw Error("Sauvegarde chiffrée invalide.");
 let bytes;
 try{bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0));}catch{throw Error("Sauvegarde chiffrée invalide.");}
 if(bytes.length>max||backupBase64(bytes)!==value)throw Error("Sauvegarde chiffrée invalide.");
 return bytes;
}
async function backupKey(api,password,salt){
 if(typeof password!=="string"||password.length<12||password.length>256)throw Error("Mot de passe de 12 à 256 caractères requis.");
 const material=await api.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveKey"]);
 return api.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:BACKUP_ROUNDS},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
const backupAAD=()=>new TextEncoder().encode("Funds Manager backup v1");
async function encryptBackup(data,password){
 const api=backupCrypto(),plain=new TextEncoder().encode(JSON.stringify(data));
 if(plain.length>BACKUP_LIMIT)throw Error("Sauvegarde trop volumineuse.");
 const salt=api.getRandomValues(new Uint8Array(16)),iv=api.getRandomValues(new Uint8Array(12)),key=await backupKey(api,password,salt);
 const ciphertext=await api.subtle.encrypt({name:"AES-GCM",iv,additionalData:backupAAD(),tagLength:128},key,plain);
 return {format:"funds-encrypted-backup",version:1,kdf:"PBKDF2-SHA256",iterations:BACKUP_ROUNDS,cipher:"AES-256-GCM",salt:backupBase64(salt),iv:backupBase64(iv),data:backupBase64(new Uint8Array(ciphertext))};
}
async function decryptBackup(envelope,password){
 if(!envelope||envelope.format!=="funds-encrypted-backup"||envelope.version!==1||envelope.kdf!=="PBKDF2-SHA256"||envelope.iterations!==BACKUP_ROUNDS||envelope.cipher!=="AES-256-GCM")throw Error("Format de sauvegarde chiffrée non reconnu.");
 const salt=backupDecode(envelope.salt,16),iv=backupDecode(envelope.iv,12),data=backupDecode(envelope.data,BACKUP_LIMIT+16);
 if(salt.length!==16||iv.length!==12||data.length<16)throw Error("Sauvegarde chiffrée invalide.");
 const api=backupCrypto(),key=await backupKey(api,password,salt);
 let plain;
 try{plain=await api.subtle.decrypt({name:"AES-GCM",iv,additionalData:backupAAD(),tagLength:128},key,data);}catch{throw Error("Mot de passe incorrect ou fichier altéré.");}
 try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(plain));}catch{throw Error("Contenu de sauvegarde invalide.");}
}

if(typeof module!=="undefined")module.exports={validateSchedule,lastOfMonth,monthDays,projectCash,loanSchedule,savingsProjection,currencyMinor,currencyEUR,renewalDate,validateExtras,subscriptionTotals,parseReceiptText,reportPeriod,ruleText,matchCategoryRule,investmentSummary,investmentDashboard,investmentWithHistory,investmentHistory,investmentChartPoints,investmentHistoryCsv,investmentExportCsv,validateDividends,dividendSummary,dividendExportCsv,investmentConcentration,financeScenario,financeInsights,validateAdvanced,encryptBackup,decryptBackup};
