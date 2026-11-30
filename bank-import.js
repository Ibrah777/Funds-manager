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
function centsFrom(s){s=String(s||"").trim().replace(/[€\s\u00a0\u202f]/g,"").replace(/\u2212/g,"-");if(/^\(.*\)$/.test(s))s="-"+s.slice(1,-1);if(s.includes(",")&&s.includes(".")){if(s.lastIndexOf(",")>s.lastIndexOf("."))s=s.replace(/\./g,"").replace(",",".");else s=s.replace(/,/g,"");}else if(s.includes(","))s=s.replace(",",".");
  if(!/^[+-]?\d+(?:\.\d{1,2})?$/.test(s))return null;const n=Math.round(Number(s)*100);return Number.isSafeInteger(n)&&n!==0&&Math.abs(n)<=10000000000?n:null;
}
function classify(description,type){const d=normalized(description);const rules=type==="income"?[["Salaire",/salaire|salary|payroll/],["Bourse",/bourse|crous/],["Aides",/\bcaf\b|allocation/],["Ventes",/vinted|vente/]]:[["Abonnements",/spotify|netflix|disney|deezer|openai|chatgpt|apple\.com\/bill|prime video/],["Alimentation",/carrefour|lidl|aldi|auchan|intermarche|leclerc|monoprix|ubereats|uber eats|deliveroo|restaurant|boulangerie|mcdonald/],["Transport",/sncf|ratp|trainline|bolt|uber|totalenergies|essence|parking/],["Logement",/loyer|electricite|edf|engie|eau potable/],["Santé",/pharmacie|doctolib|medecin|dentiste/],["Loisirs",/steam|playstation|nintendo|cinema|roblox/],["Shopping",/amazon|zara|decathlon|fnac|vinted/],["Études",/cned|universite|formation/],["Impôts",/impots|tresor public|dgfip/]];return rules.find(r=>r[1].test(d))?.[0]||"Autres";}

if(typeof module!=="undefined")module.exports={parseCSV,normalized,dateFrom,centsFrom,classify};
