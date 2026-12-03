"use strict";
function parseCSV(input){
 const text=input.replace(/^\uFEFF/,""),candidates=[];
 for(const delimiter of [";",",","\t"]){
  const rows=[];let row=[],field="",quoted=false,closed=false,invalid=false;
  function endField(){row.push(field);field="";closed=false;}
  function endRow(){endField();if(row.some(v=>v.trim()))rows.push(row);row=[];}
  for(let i=0;i<text.length;i++){
   const c=text[i];
   if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
   if(c===delimiter){endField();continue;}
   if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;endRow();continue;}
   if(closed){invalid=true;break;}
   if(c==='"'){if(field.length){invalid=true;break;}quoted=true;}else field+=c;
  }
  if(quoted||invalid)continue;
  endRow();
  if(rows.length<2||rows.length>50001||rows[0].length<2||rows[0].length>100)continue;
  const width=rows[0].length;
  if(rows.some(r=>r.length!==width))continue;
  candidates.push(rows);
 }
 if(candidates.length!==1)throw Error(candidates.length?"Séparateur CSV ambigu. Exportez un relevé avec un séparateur unique.":"CSV invalide : vérifiez les guillemets, les colonnes et le nombre de lignes.");
 const rows=candidates[0];
 return {headers:rows[0].map(x=>x.trim()),rows:rows.slice(1)};
}
function normalized(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();}
function dateFrom(s){s=String(s||"").trim();let m=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/),out;
  if(m)out=m[1]+"-"+m[2]+"-"+m[3];else{m=s.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{4})(?:$|[ T])/);if(!m)return null;out=m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0");}
  const d=new Date(out);return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===out?out:null;
}
function centsFrom(s){s=String(s||"").trim().replace(/[€\s\u00a0\u202f]/g,"").replace(/\u2212/g,"-");if(/^\(.*\)$/.test(s))s="-"+s.slice(1,-1);if(s.includes(",")&&s.includes(".")){
    if(s.lastIndexOf(",")>s.lastIndexOf(".")){
      if(!/^[+-]?\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(s))return null;
      s=s.replace(/\./g,"").replace(",",".");
    }else{
      if(!/^[+-]?\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(s))return null;
      s=s.replace(/,/g,"");
    }
  }else if(s.includes(","))s=s.replace(",",".");
  if(!/^[+-]?\d+(?:\.\d{1,2})?$/.test(s))return null;const n=Math.round(Number(s)*100);return Number.isSafeInteger(n)&&n!==0&&Math.abs(n)<=10000000000?n:null;
}
function classify(description,type){const d=normalized(description);const rules=type==="income"?[["Salaire",/salaire|salary|payroll/],["Bourse",/bourse|crous/],["Aides",/\bcaf\b|allocation/],["Ventes",/vinted|vente/]]:[["Abonnements",/spotify|netflix|disney|deezer|openai|chatgpt|apple\.com\/bill|prime video/],["Alimentation",/carrefour|lidl|aldi|auchan|intermarche|leclerc|monoprix|ubereats|uber eats|deliveroo|restaurant|boulangerie|mcdonald/],["Transport",/sncf|ratp|trainline|bolt|uber|totalenergies|essence|parking/],["Logement",/loyer|electricite|edf|engie|eau potable/],["Santé",/pharmacie|doctolib|medecin|dentiste/],["Loisirs",/steam|playstation|nintendo|cinema|roblox/],["Shopping",/amazon|zara|decathlon|fnac|vinted/],["Études",/cned|universite|formation/],["Impôts",/impots|tresor public|dgfip/]];return rules.find(r=>r[1].test(d))?.[0]||"Autres";}

function reconciliationSuggestions(transactions,month){
 const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
 const account=t=>t.account||"Principal";
 const merchant=s=>norm(s).replace(/\b(remboursement|refund|rembourse|reversal|avoir|credit|carte|cb)\b/g,"").replace(/\s+/g," ").trim();
 const transferWords=s=>/\b(virement|transfer|transfert|sepa)\b/.test(norm(s));
 const refundWords=s=>/\b(remboursement|refund|rembourse|reversal|avoir)\b/.test(norm(s));
 const day=t=>Math.round(Date.parse(t.date)/86400000);
 const active=t=>t.date.startsWith(month+"-");
 const buckets=new Map(),refundBuckets=new Map(),duplicates=new Map(),result=[];
 for(const t of transactions){
  const k=t.cents+"|"+day(t)+"|"+t.type;
  if(!t.transfer&&!t.refund&&transferWords(t.description)){if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(t);}
  if(t.type==="expense"&&!t.transfer){
   const label=merchant(t.description);
   if(label){const k=JSON.stringify([account(t),t.cents,label,day(t)]);if(!refundBuckets.has(k))refundBuckets.set(k,[]);refundBuckets.get(k).push(t);}
  }
  if(active(t)){const key=JSON.stringify([account(t),t.date,t.type,t.cents,norm(t.description)]);if(!duplicates.has(key))duplicates.set(key,[]);duplicates.get(key).push(t);}
 }
 function transferMatches(t){
  const out=[];
  for(let offset=-3;offset<=3;offset++){const list=buckets.get(t.cents+"|"+(day(t)+offset)+"|"+(t.type==="income"?"expense":"income"))||[];
   for(const p of list){if(account(p)!==account(t)){out.push(p);if(out.length>1)return out;}}
  }return out;
 }
 for(const t of transactions){
  if(result.length>=150)break;
  if(t.type==="expense"&&!t.transfer&&!t.refund&&transferWords(t.description)){
   const matches=transferMatches(t);
   if(matches.length===1&&transferMatches(matches[0]).length===1&&(active(t)||active(matches[0])))result.push({kind:"transfer",ids:[t.id,matches[0].id]});
  }
  if(t.type==="income"&&!t.transfer&&!t.refund&&active(t)&&refundWords(t.description)){
   const label=merchant(t.description),matches=[];
   if(!label)continue;
   for(let offset=0;offset<=60;offset++){const rows=refundBuckets.get(JSON.stringify([account(t),t.cents,label,day(t)-offset]))||[];for(const p of rows){matches.push(p);if(matches.length>1)break;}if(matches.length>1)break;}
   if(matches.length===1)result.push({kind:"refund",ids:[t.id,matches[0].id]});
  }
 }
 for(const rows of duplicates.values()){if(result.length>=200)break;if(rows.length>1)result.push({kind:"duplicate",ids:rows.slice(0,20).map(t=>t.id),count:rows.length});}
 return result;
}
if(typeof module!=="undefined")module.exports={parseCSV,normalized,dateFrom,centsFrom,classify,reconciliationSuggestions};
