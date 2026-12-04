"use strict";
const $ = id => document.getElementById(id);
const KEY = "funds-manager-v1";
const accountOf = t => t.account || "Principal";
const categories = {
  expense: ["Logement", "Alimentation", "Transport", "Santé", "Loisirs", "Shopping", "Abonnements", "Études", "Impôts", "Autres"],
  income: ["Salaire", "Bourse", "Aides", "Ventes", "Cadeaux", "Autres"]
};
const money = cents => new Intl.NumberFormat("fr-FR", {style:"currency",currency:"EUR"}).format(cents / 100);
const dateLocal = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-"); };
const validDate = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
const validMonth = s => typeof s === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
const validCents = n => Number.isSafeInteger(n) && n > 0 && n <= 10000000000;
const empty = () => ({version:1,transactions:[],budgets:[],accounts:[],assets:[],debts:[],goals:[],schedule:[],foreignAccounts:[],subscriptions:[],rules:[],investments:[],dividends:[]});
function validate(data) {
  if (!data || data.version !== 1 || !Array.isArray(data.transactions) || !Array.isArray(data.budgets) || data.transactions.length > 50000 || data.budgets.length > 10000) throw Error("Format de sauvegarde invalide.");
  const ids = new Set(), keys = new Set();
  for (const t of data.transactions) {
    if (!t || typeof t.id !== "string" || !t.id || t.id.length > 100 || ids.has(t.id) || !["expense","income"].includes(t.type) || !categories[t.type].includes(t.category) || !validDate(t.date) || !validCents(t.cents) || (t.transfer !== undefined && typeof t.transfer !== "boolean") || (t.refund !== undefined && typeof t.refund !== "boolean") || (t.refund===true&&(t.type!=="income"||t.transfer===true)) || (t.account !== undefined && (typeof t.account !== "string" || !t.account.trim() || t.account.length > 60)) || typeof t.description !== "string" || !t.description.trim() || t.description.length > 120) throw Error("Opération invalide.");
    ids.add(t.id);
  }
  for (const b of data.budgets) {
    if (!b || !validMonth(b.month) || !categories.expense.includes(b.category) || !validCents(b.cents) || keys.has(b.month + "|" + b.category)) throw Error("Budget invalide.");
    keys.add(b.month + "|" + b.category);
  }
  for(const t of data.transactions){if(t.original!==undefined&&t.original!==null){const o=t.original;if(!o||o.currency==="EUR"||!Object.hasOwn(currencyDigits,o.currency)||!Number.isSafeInteger(o.minor)||o.minor<=0||o.minor>10000000000)throw Error("Montant d’origine invalide.");}}
  return {version:1,...validateWealth(data),...validateExtras(data),...validateAdvanced(data),dividends:validateDividends(data),schedule:validateSchedule(data),transactions:data.transactions.map(({id,type,category,date,cents,description,account,transfer,refund,original})=>({id,type,category,date,cents,description,account:account||"Principal",transfer:transfer===true,refund:refund===true,...(original?{original:{currency:original.currency,minor:original.minor}}:{})})),budgets:data.budgets.map(({month,category,cents})=>({month,category,cents}))};
}
let state = empty(), editing = null, loadProblem = false, historyPage=0;
const PAGE_SIZE=50;
const readStoredBudget=()=>localStorage.getItem(KEY);
function notice(message, error=false){$("notice").textContent=message;$("notice").classList.toggle("error",error);}
try { const stored=readStoredBudget(); if(stored) state=validate(JSON.parse(stored)); } catch(e){loadProblem=true;notice("Impossible de lire les données locales. Restaurez une sauvegarde JSON.",true);}
function save(next, message, replace=false) {
  if(loadProblem&&!replace){notice("Données locales illisibles. Restaurez une sauvegarde ou confirmez leur effacement avant toute modification.",true);return false;}
  try { const checked=validate(next); localStorage.setItem(KEY,JSON.stringify(checked)); state=checked; loadProblem=false; }
  catch(e){notice("Enregistrement impossible : "+e.message,true);return false;}
  try{render();notice(message);window.dispatchEvent(new Event("funds-data-change"));}catch(e){notice("Données enregistrées, mais affichage incomplet. Rechargez la page.",true);}
  return true;
}
function options(select, values) { select.replaceChildren(...values.map(v=>new Option(v,v))); }
function el(tag, text, cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function action(text, fn, cls="secondary"){const b=el("button",text,cls);b.type="button";b.addEventListener("click",fn);return b;}
function amount(id){return Math.round(Number($(id).value)*100);}
function month(){return $("month").value;}
function monthly(){const account=$("account-filter").value;return state.transactions.filter(t=>t.date.startsWith(month()+"-")&&(!account||accountOf(t)===account));}
function refreshAccounts(){const select=$("account-filter"),selected=select.value;const accounts=[...new Set(["Principal",...state.accounts.map(a=>a.name),...state.transactions.map(accountOf)])].sort((a,b)=>a.localeCompare(b,"fr"));select.replaceChildren(new Option("Tous les comptes",""),...accounts.map(a=>new Option(a,a)));select.value=accounts.includes(selected)?selected:"";$("accounts-list").replaceChildren(...accounts.map(a=>new Option(a)));$("account-summary").textContent=accounts.length+" compte(s) local(aux)";}
function spendByCategory(rows){const totals={};for(const t of rows)if(t.type==="expense"&&!t.transfer)totals[t.category]=(totals[t.category]||0)+t.cents;return totals;}
function bar(parent,label,value,ratio,over=false,note="",remove=null){
  const block=el("div"),title=el("div",undefined,"bar-title");
  title.append(el("span",label),el("strong",value));
  const track=el("div",undefined,"track"),fill=el("div",undefined,"fill"+(over?" over":""));
  fill.style.width=Math.max(0,Math.min(100,ratio*100))+"%";track.setAttribute("aria-hidden","true");track.append(fill);block.append(title,track);
  if(note||remove){const foot=el("div",undefined,"bar-note");foot.append(el("span",note));if(remove)foot.append(action("Supprimer",remove,"danger"));block.append(foot);}
  parent.append(block);
}
function filtered(){
  const q=$("search").value.trim().toLocaleLowerCase("fr"), type=$("filter").value;
  return monthly().filter(t=>(type==="all"||(type==="transfer"?t.transfer:type==="refund"?t.refund:!t.transfer&&t.type===type))&&(!q||(t.description+" "+t.category).toLocaleLowerCase("fr").includes(q))).sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
}
function render(){
  refreshAccounts();
  const rows=monthly(), income=rows.filter(t=>t.type==="income"&&!t.transfer), expenses=rows.filter(t=>t.type==="expense"&&!t.transfer);
  const sum=rows=>rows.reduce((s,t)=>s+t.cents,0), i=sum(income), e=sum(expenses);
  $("balance").textContent=money(i-e);$("income").textContent=money(i);$("expenses").textContent=money(e);
  $("income-count").textContent=income.length+" entrée(s)";const refunds=income.filter(t=>t.refund);$("refund-total").textContent=refunds.length?"Dont remboursements : "+money(sum(refunds)):"";$("expense-count").textContent=expenses.length+" opération(s)";
  $("saving").textContent=i?new Intl.NumberFormat("fr-FR",{style:"percent",maximumFractionDigits:1}).format((i-e)/i):"—";
  const totals=spendByCategory(rows), breakdown=$("breakdown");breakdown.replaceChildren();
  if(!e)breakdown.append(el("p","Aucune dépense ce mois-ci.","empty"));
  for(const [cat,cents] of Object.entries(totals).sort((a,b)=>b[1]-a[1]))bar(breakdown,cat,money(cents),cents/e,false,Math.round(cents/e*100)+" % des dépenses");
  const budgets=$("budgets");budgets.replaceChildren();
  const allAccountTotals=spendByCategory(state.transactions.filter(t=>t.date.startsWith(month()+"-")));
  const list=state.budgets.filter(b=>b.month===month()).sort((a,b)=>a.category.localeCompare(b.category));
  if(!list.length)budgets.append(el("p","Aucun budget défini pour ce mois.","empty"));
  for(const b of list){
    const used=allAccountTotals[b.category]||0, remain=b.cents-used;
    bar(budgets,b.category,money(used)+" / "+money(b.cents),used/b.cents,remain<0,remain<0?"Dépassé de "+money(-remain):"Reste "+money(remain),()=>{if(confirm("Supprimer ce budget ?"))save({...state,budgets:state.budgets.filter(x=>x.month!==b.month||x.category!==b.category)},"Budget supprimé.");});
  }
  renderAnalytics();
  renderWealth();
  renderPlanner();
  renderHistory();
  renderRecent();
  renderReconciliation();
  renderExtras();
  renderAdvanced();
}
function renderHistory(){
  const visible=filtered(), tbody=$("transactions");tbody.replaceChildren();
  const pages=Math.max(1,Math.ceil(visible.length/PAGE_SIZE));historyPage=Math.min(Math.max(0,historyPage),pages-1);
  $("history-prev").disabled=historyPage===0;$("history-next").disabled=historyPage===pages-1;
  $("history-page").textContent=(historyPage+1)+" / "+pages;
  $("results").textContent=visible.length+" opération(s) · "+(visible.length?historyPage*PAGE_SIZE+1:0)+"–"+Math.min(visible.length,(historyPage+1)*PAGE_SIZE);
  if(!visible.length){const tr=el("tr"),td=el("td","Aucune opération à afficher.","muted");td.colSpan=6;tr.append(td);tbody.append(tr);}
  for(const t of visible.slice(historyPage*PAGE_SIZE,(historyPage+1)*PAGE_SIZE)){
    const tr=el("tr"), buttons=el("td");
    tr.append(el("td",t.date.split("-").reverse().join("/")),el("td",t.description+(t.original?" · "+formatForeign(t.original.minor,t.original.currency):"")),el("td",accountOf(t)),el("td",t.transfer?"Transfert interne":t.refund?"Remboursement":t.category,t.transfer?"transfer-label":undefined),el("td",(t.type==="income"?"+":"−")+money(t.cents),"right "+(t.type==="income"?"positive":"negative")));
    buttons.append(action("Modifier",()=>edit(t)),action("Supprimer",()=>{if(confirm("Supprimer cette opération ?")){if(save({...state,transactions:state.transactions.filter(x=>x.id!==t.id)},"Opération supprimée.")&&editing===t.id)resetForm();}},"danger"));tr.append(buttons);const labels=["Date","Libellé","Compte","Catégorie","Montant","Actions"];[...tr.cells].forEach((cell,i)=>cell.dataset.label=labels[i]);tr.classList.add("transaction-row");tbody.append(tr);
  }
}
function resetForm(){editing=null;$("transaction-form").reset();$("original-amount").disabled=true;$("original-editor").open=false;$("type").value="expense";syncRefundField();options($("category"),categories.expense);$("account").value=$("account-filter").value||"Principal";$("date").value=month()===dateLocal().slice(0,7)?dateLocal():month()+"-01";$("form-title").textContent="Nouvelle opération";$("save-transaction").textContent="Ajouter l'opération";$("cancel-edit").hidden=true;}
function edit(t){if(routeFor(location.hash)!=="operations"){location.hash="transaction-entry";showWorkspace("#transaction-entry");}editing=t.id;$("transfer").checked=!!t.transfer;$("account").value=accountOf(t);$("type").value=t.type;$("refund").checked=!!t.refund;syncRefundField();options($("category"),categories[t.type]);$("category").value=t.category;$("amount").value=(t.cents/100).toFixed(2);$("date").value=t.date;$("description").value=t.description;$("original-currency").value=t.original?.currency||"";$("original-amount").value=t.original?String(t.original.minor/10**currencyDigits[t.original.currency]):"";$("original-amount").disabled=!t.original;$("original-editor").open=!!t.original;$("form-title").textContent="Modifier l'opération";$("save-transaction").textContent="Enregistrer";$("cancel-edit").hidden=false;$("transaction-form").scrollIntoView({block:"center"});$("amount").focus();}
$("month").value=dateLocal().slice(0,7); options($("budget-category"),categories.expense);resetForm();
$("month").addEventListener("change",()=>{if(!validMonth(month()))$("month").value=dateLocal().slice(0,7);historyPage=0;resetForm();render();});
function syncRefundField(){const visible=$("type").value==="income"&&!$("transfer").checked;$("refund-label").hidden=!visible;if(!visible)$("refund").checked=false;}
$("type").addEventListener("change",()=>{options($("category"),categories[$("type").value]);syncRefundField();});
$("transfer").addEventListener("change",syncRefundField);
$("cancel-edit").addEventListener("click",resetForm);
$("original-currency").addEventListener("change",()=>{$("original-amount").disabled=!$("original-currency").value;if($("original-amount").disabled)$("original-amount").value="";});
$("transaction-form").addEventListener("submit",event=>{
  event.preventDefault();const cents=amount("amount"),description=$("description").value.trim(),date=$("date").value,account=$("account").value.trim();
  if(!validCents(cents)||!description||!validDate(date)||!account||account.length>60){notice("Vérifiez le montant, la date et le libellé.",true);return;}
  let original;try{const currency=$("original-currency").value;if(currency){const minor=currencyMinor($("original-amount").value,currency);if(minor<=0)throw Error("Le montant d’origine doit être positif.");original={currency,minor};}}catch(e){return notice(e.message,true);}
  const t={id:editing||crypto.randomUUID(),original,type:$("type").value,category:$("category").value,date,cents,description,account,transfer:$("transfer").checked,refund:$("refund").checked};
  const next=editing?state.transactions.map(x=>x.id===editing?t:x):[...state.transactions,t];
  if(save({...state,transactions:next},editing?"Opération modifiée.":"Opération ajoutée.")){$("month").value=date.slice(0,7);resetForm();render();}
});
$("budget-form").addEventListener("submit",event=>{
  event.preventDefault();const cents=amount("budget-amount"),category=$("budget-category").value;
  if(!validCents(cents)||!validMonth(month()))return notice("Plafond invalide.",true);
  const b={month:month(),category,cents};
  if(save({...state,budgets:[...state.budgets.filter(x=>x.month!==b.month||x.category!==category),b]},"Budget enregistré."))$("budget-amount").value="";
});
$("account-filter").addEventListener("change",()=>{historyPage=0;resetForm();render();});$("search").addEventListener("input",()=>{historyPage=0;renderHistory();});$("filter").addEventListener("change",()=>{historyPage=0;renderHistory();});
$("history-prev").addEventListener("click",()=>{historyPage--;renderHistory();});$("history-next").addEventListener("click",()=>{historyPage++;renderHistory();});
function download(name,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=el("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function csvCell(value){if(typeof value==="number"&&Number.isFinite(value))return String(value);let s=String(value);if(/^[\s]*[=+@\-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
$("csv").addEventListener("click",()=>{const lines=[["Date","Type","Compte","Catégorie","Libellé","Montant EUR","Transfert interne","Remboursement","Devise origine","Montant origine"].map(csvCell).join(";")];for(const t of filtered())lines.push([t.date,t.type==="income"?"Revenu":"Dépense",accountOf(t),t.category,t.description].map(csvCell).concat([(t.type==="expense"?"-":"")+(t.cents/100).toFixed(2).replace(".",","),t.transfer?"Oui":"Non",t.refund?"Oui":"Non",t.original?.currency||"",t.original?((t.type==="expense"?"-":"")+(t.original.minor/10**currencyDigits[t.original.currency]).toFixed(currencyDigits[t.original.currency]).replace(".",",")):""]).join(";"));download("funds-"+month()+".csv","\uFEFF"+lines.join("\r\n"),"text/csv;charset=utf-8");notice("Export CSV préparé.");});
$("export").addEventListener("click",()=>{if(loadProblem)return notice("Les données locales sont illisibles. Restaurez une sauvegarde valide.",true);download("funds-backup-"+dateLocal()+".json",JSON.stringify(state,null,2),"application/json");notice("Sauvegarde préparée.");});
$("import").addEventListener("click",()=>$("file").click());
$("file").addEventListener("change",async()=>{
 const input=$("file"),file=input.files[0];if(!file)return;
 input.value="";
 try{
  if(file.size>15*1024*1024)throw Error("Fichier trop volumineux.");
  const previous=state,stored=readStoredBudget();
  const checkUnchanged=()=>{
   if(state!==previous||readStoredBudget()!==stored)throw Error("Les données ont changé pendant la restauration. Réessayez.");
  };
  const data=validate(JSON.parse(await file.text()));
  checkUnchanged();
  if(!confirm("Remplacer toutes les données locales par cette sauvegarde ?"))return;
  checkUnchanged();
  if(save(data,"Sauvegarde restaurée.",true))resetAllEditors();
 }catch(e){notice("Import impossible : "+e.message,true);}
});
let encryptedBackupBusy=false;
function backupBusy(value){encryptedBackupBusy=value;$("backup-encrypt").disabled=value;$("backup-decrypt").disabled=value;}
function takeBackupPassword(){const password=$("backup-password").value,confirmation=$("backup-confirm").value;$("backup-password").value="";$("backup-confirm").value="";return {password,confirmation};}
$("backup-encrypt").addEventListener("click",async()=>{
 if(encryptedBackupBusy||loadProblem)return notice("Sauvegarde indisponible pour le moment.",true);
 const {password,confirmation}=takeBackupPassword();if(password!==confirmation)return notice("Les mots de passe ne correspondent pas.",true);
 backupBusy(true);try{const envelope=await encryptBackup(state,password);download("funds-chiffre-"+dateLocal()+".json",JSON.stringify(envelope),"application/json");notice("Sauvegarde chiffrée préparée. Conservez votre mot de passe séparément.");}catch(e){notice(e.message,true);}finally{backupBusy(false);}
});
$("backup-decrypt").addEventListener("click",()=>{if(!encryptedBackupBusy)$("backup-encrypted-file").click();});
$("backup-encrypted-file").addEventListener("change",async()=>{
 const file=$("backup-encrypted-file").files[0];$("backup-encrypted-file").value="";if(!file||encryptedBackupBusy)return;
 const {password}=takeBackupPassword(),previous=state;backupBusy(true);
 try{if(file.size>21*1024*1024)throw Error("Fichier trop volumineux.");
 const data=validate(await decryptBackup(JSON.parse(await file.text()),password));
 if(state!==previous)throw Error("Les données ont changé pendant la restauration. Réessayez.");
 if(confirm("Remplacer toutes les données locales par cette sauvegarde chiffrée ?")&&save(data,"Sauvegarde chiffrée restaurée.",true))resetAllEditors();
 }catch(e){notice("Restauration impossible : "+e.message,true);}finally{backupBusy(false);}
});

$("reset").addEventListener("click",()=>{if(confirm("Effacer définitivement toutes les données locales, y compris le patrimoine, les dettes et les objectifs ? Cette action est irréversible sans sauvegarde.")&&save(empty(),"Données effacées.",true))resetAllEditors();});
let theme="light";try{theme=localStorage.getItem("funds-theme")||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light");}catch(e){}
function setTheme(){document.documentElement.dataset.theme=theme;$("theme").textContent=theme==="dark"?"Mode clair":"Mode sombre";}
setTheme();$("theme").addEventListener("click",()=>{theme=theme==="dark"?"light":"dark";setTheme();try{localStorage.setItem("funds-theme",theme);}catch(e){}});
let installPrompt;window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;$("install").hidden=false;});
$("install").addEventListener("click",async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;$("install").hidden=true;}});
window.addEventListener("appinstalled",()=>{$("install").hidden=true;});
if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>notice("Le mode hors ligne n'a pas pu être activé.",true));

let bankData=null,prepared=null,bankFileGeneration=0;
const mappingFields=["date","description","amount","currency","status"];
const aliases={date:["completed date","booking date","date operation","date de comptabilisation","date","started date","transaction date"],description:["description","libelle","libelle operation","payee","merchant","name","beneficiaire","reference"],amount:["amount","montant","amount eur","montant eur"],currency:["currency","devise","original currency"],status:["state","status","statut"]};
function invalidatePreview(){prepared=null;$("bank-preview").hidden=true;}
$("bank-file").addEventListener("change",async()=>{const generation=++bankFileGeneration;invalidatePreview();bankData=null;$("bank-mapping").hidden=true;const file=$("bank-file").files[0];if(!file)return;try{if(file.size>5*1024*1024)throw Error("Fichier limité à 5 Mo.");const parsed=parseCSV(await file.text());if(generation!==bankFileGeneration)return;bankData=parsed;for(const name of mappingFields){const select=$("map-"+name);select.replaceChildren(new Option("— Choisir —",""),...bankData.headers.map((h,i)=>new Option(h||"Colonne "+(i+1),String(i))));const headers=bankData.headers.map(normalized);for(const alias of aliases[name]){const i=headers.indexOf(alias);if(i>=0){select.value=String(i);break;}}}$("bank-mapping").hidden=false;notice("Relevé chargé. Vérifiez les colonnes avant la prévisualisation.");}catch(e){notice(e.message,true);}});
for(const name of mappingFields)$("map-"+name).addEventListener("change",invalidatePreview);
$("reverse-sign").addEventListener("change",invalidatePreview);$("import-account").addEventListener("input",invalidatePreview);
async function digest(s){const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");}
$("preview-import").addEventListener("click",async()=>{
  invalidatePreview();if(!bankData)return;const account=$("import-account").value.trim();const map=Object.fromEntries(mappingFields.map(k=>[k,$("map-"+k).value]));const cols=Object.values(map).filter(v=>v!=="");
  if(!account||account.length>60||["date","description","amount"].some(k=>map[k]==="")||new Set(cols).size!==cols.length){notice("Indiquez le compte et choisissez des colonnes distinctes pour la date, le libellé et le montant.",true);return;}
  const token=bankData, reverse=$("reverse-sign").checked;
  const counts=new Map(),existing=new Set(state.transactions.map(t=>t.id)),rows=[];let rejected=0,duplicates=0;
  $("preview-import").disabled=true;
  try{for(const r of token.rows){const get=k=>map[k]===""?"":r[Number(map[k])]||"";const date=dateFrom(get("date")),description=get("description").trim().slice(0,120),currency=get("currency").trim().toUpperCase(),status=normalized(get("status"));
    let signed=centsFrom(get("amount"));if(reverse&&signed!==null)signed=-signed;
    if(!date||!description||signed===null||(currency&&currency!=="EUR"&&currency!=="€")||(status&&!/^(completed|booked|settled|complete|termine|comptabilise|effectue|execute|valide|paid|success)$/.test(status))){rejected++;continue;}
    const type=signed<0?"expense":"income",cents=Math.abs(signed),key=JSON.stringify([normalized(account),date,normalized(description),signed]);const n=(counts.get(key)||0)+1;counts.set(key,n);const id="bank-"+await digest(key+"|"+n);
    if(existing.has(id)){duplicates++;continue;}const candidate={id,date,description,account,type,cents,category:classify(description,type)};const rule=matchCategoryRule(candidate,state.rules);if(rule)candidate.category=rule.category;rows.push(candidate);
  }
  if(bankData!==token||account!==$("import-account").value.trim()||reverse!==$("reverse-sign").checked||mappingFields.some(k=>map[k]!==$("map-"+k).value))return;
  prepared=rows;const body=$("bank-rows");body.replaceChildren();for(const t of rows.slice(0,30)){const tr=el("tr");tr.append(el("td",t.date),el("td",t.description),el("td",t.category),el("td",(t.type==="expense"?"−":"+")+money(t.cents)));body.append(tr);}
  $("bank-report").textContent=rows.length+" nouvelles opération(s), "+duplicates+" déjà importée(s), "+rejected+" ignorée(s) (date, montant, devise ou statut). Aperçu limité aux 30 premières. Les catégories sont des suggestions modifiables.";
  $("confirm-import").disabled=!rows.length;$("bank-preview").hidden=false;
  }catch(e){notice("Prévisualisation impossible : "+e.message,true);}finally{$("preview-import").disabled=false;}
});
$("confirm-import").addEventListener("click",()=>{if(!prepared?.length)return;const ids=new Set(state.transactions.map(t=>t.id)),fresh=prepared.filter(t=>!ids.has(t.id));if(!fresh.length){invalidatePreview();return notice("Ces opérations sont déjà présentes.");}if(!confirm("Importer "+fresh.length+" opération(s) dans le compte "+fresh[0].account+" ?"))return;if(save({...state,transactions:[...state.transactions,...fresh]},fresh.length+" opération(s) importée(s).")){$("month").value=fresh.map(t=>t.date).sort().at(-1).slice(0,7);$("account-filter").value=fresh[0].account;historyPage=0;resetForm();render();invalidatePreview();location.hash="operations";}});

function renderAnalytics(){
  const account=$("account-filter").value;
  const rows=state.transactions.filter(t=>!account||accountOf(t)===account);
  const series=cashflow(rows,month()), chart=$("cashflow");chart.replaceChildren();
  const max=Math.max(1,...series.flatMap(p=>[p.income,p.expense]));
  const formatter=new Intl.DateTimeFormat("fr-FR",{month:"short",year:"2-digit",timeZone:"UTC"});
  for(const p of series){
    const period=el("div",undefined,"cash-period"), bars=el("div",undefined,"cash-bars");
    const label=formatter.format(new Date(p.month+"-01T00:00:00Z"));
    bars.setAttribute("role","img");bars.setAttribute("aria-label",label+(p.count?": revenus "+money(p.income)+", dépenses "+money(p.expense):": aucune donnée"));
    for(const [key,cls] of [["income","cash-in"],["expense","cash-out"]]){const b=el("div",undefined,"cash-bar "+cls);b.style.height=(p[key]/max*100)+"%";b.title=(key==="income"?"Revenus ":"Dépenses ")+money(p[key]);bars.append(b);}
    period.append(bars,el("span",label,"cash-month"),el("span",p.count?money(p.net):"—","cash-net "+(p.net<0?"negative":"positive")));chart.append(period);
  }
  const recurring=recurringExpenses(rows,month()), pending=remainingRecurring(recurring,dateLocal(),month());
  $("recurring-total").textContent=recurring.length?money(recurring.reduce((s,r)=>s+r.cents,0)):"—";
  $("recurring-upcoming").textContent=pending&&recurring.length?money(pending.upcoming):"—";
  $("recurring-overdue").textContent=pending&&recurring.length?money(pending.overdue):"—";
  const list=$("recurring-list");list.replaceChildren();
  if(!recurring.length)list.append(el("p","Aucune récurrence détectée. Importez au moins trois mois complets de relevés.","empty"));
  for(const r of recurring){
    const row=el("div",undefined,"recurring-row"),merchant=el("div"),amount=el("div",undefined,"recurring-amount");
    merchant.append(el("strong",r.label),el("small",r.account+" · "+r.category));
    const status=r.paid?"Paiement retrouvé":r.due<dateLocal()?"Non retrouvé":"Estimé";
    amount.append(el("strong",money(r.paid?r.paidCents:r.cents)),el("small",r.due.split("-").reverse().join("/")));
    row.append(merchant,el("span",status,"recurring-status"),amount);list.append(row);
  }
}

const workspaceViews={"overview":{"title":"Vue d’ensemble","description":"L’essentiel de vos finances pour la période choisie.","sections":[".metrics","#analytics","#spending","#recent","#financial-reports"]},"operations":{"title":"Transactions","description":"Enregistrez, recherchez et corrigez vos mouvements.","sections":["#receipt-scanner","#transaction-entry","#operations","#reconciliation"]},"banking":{"title":"Comptes et imports","description":"Importez vos relevés et gérez les connexions de démonstration disponibles.","sections":["#banking","#bank-sync"]},"wealth":{"title":"Patrimoine","description":"Soldes déclarés, actifs, dettes et objectifs d’épargne.","sections":["#wealth","#foreign-accounts","#investments","#goals"]},"planning":{"title":"Planification","description":"Budgets, échéances, dépenses récurrentes et simulations.","sections":["#planning","#calendar","#subscriptions","#subscription-register","#advanced-sim","#simulators"]},"data":{"title":"Paramètres","description":"Préférences, sauvegardes et confidentialité de vos données.","sections":["#data","#category-rules","#cloud","#mobile-settings"]}};
function routeFor(hash){
 const id=String(hash||"").replace(/^#/,"");
 const aliases={"financial-reports":"overview","category-rules":"data","investments":"wealth","advanced-sim":"planning","receipt-scanner":"operations","foreign-accounts":"wealth","subscription-register":"planning",reconciliation:"operations",analytics:"overview",spending:"overview",recent:"overview",subscriptions:"planning",calendar:"planning",simulators:"planning","bank-sync":"banking",goals:"wealth",cloud:"data","mobile-settings":"data","transaction-entry":"operations"};
 return ["overview","operations","banking","wealth","planning","data"].includes(id)?id:(Object.hasOwn(aliases,id)?aliases[id]:"overview");
}
function showWorkspace(hash=location.hash,scroll=false){
 const route=routeFor(hash),view=workspaceViews[route],main=$("overview");
 main.dataset.view=route;
 for(const [name,config] of Object.entries(workspaceViews))for(const selector of config.sections){
  const node=document.querySelector(selector);if(node)node.classList.toggle("workspace-hidden",name!==route);
 }
 $("workspace-title").textContent=view.title;$("workspace-description").textContent=view.description;
 document.title="Funds Manager — "+view.title;
 for(const link of document.querySelectorAll(".workspace-nav a")){
  if(link.dataset.route===route)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");
 }
 const target=String(hash||"").slice(1);
 if(scroll){
  window.scrollTo({top:0,behavior:"instant"});
  const node=target&&target!==route?document.getElementById(target):null;
  if(node&&!node.hidden&&!node.classList.contains("workspace-hidden"))node.scrollIntoView({block:"start",behavior:"instant"});
 }
}
window.addEventListener("hashchange",()=>showWorkspace(location.hash,true));
for(const link of document.querySelectorAll(".workspace-nav a[data-route]"))link.addEventListener("click",()=>{requestAnimationFrame(()=>{$("workspace-title").focus({preventScroll:true});});});
function renderRecent(){
 const host=$("recent-list"),rows=[...monthly()].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id)).slice(0,5);
 host.replaceChildren();
 if(!rows.length){host.append(el("p","Aucune opération pour la période sélectionnée. Ajoutez une opération ou importez un relevé.","empty"));return;}
 for(const t of rows){
  const item=el("button",undefined,"recent-row"),symbol=el("div",t.transfer?"↔":t.type==="income"?"↙":"↗","recent-symbol "+(t.type==="income"?"incoming":"outgoing")),label=el("div",undefined,"recent-label"),value=el("div",undefined,"recent-value");
  symbol.setAttribute("aria-hidden","true");label.append(el("strong",t.description),el("small",accountOf(t)+" · "+(t.transfer?"Transfert interne":t.refund?"Remboursement":t.category)));
  value.append(el("strong",(t.type==="income"?"+":"−")+money(t.cents),t.type==="income"?"positive":"negative"),el("small",displayDate(t.date)));
  item.type="button";item.setAttribute("aria-label","Modifier "+t.description+" du "+displayDate(t.date));item.addEventListener("click",()=>edit(t));item.append(symbol,label,value);host.append(item);
 }
}


function fillLedgerRow(parent,name,detail,value,editFn,deleteFn){
  const row=el("div",undefined,"ledger-row"),title=el("div"),amount=el("div",undefined,"ledger-amount"),controls=el("div",undefined,"actions");
  title.append(el("strong",name),el("small",detail));amount.append(el("strong",value));
  controls.append(action("Modifier",editFn));if(deleteFn)controls.append(action("Supprimer",deleteFn,"danger"));
  row.append(title,amount,controls);parent.append(row);
}
function displayDate(s){return s?s.split("-").reverse().join("/"):"—";}
function removeWealth(type,id){if(confirm("Supprimer cet élément ? Les opérations bancaires ne seront pas modifiées.")){if(save({...state,[type]:state[type].filter(x=>x.id!==id)},"Élément supprimé.")&&type!=="accounts")resetWealthForm(type);}}
function editAccount(name){
 const ref=state.accounts.find(a=>a.name===name);
 $("balance-account").value=name;$("opening-balance").value=ref?(ref.cents/100).toFixed(2):"";$("balance-date").value=ref?.date||dateLocal();
 $("account-editor").open=true;$("opening-balance").focus();
}
function renderWealth(){
 const today=dateLocal(),w=wealthSummary(state,state.transactions,today),accounts=$("wealth-accounts"),assets=$("wealth-assets"),debts=$("wealth-debts"),goals=$("wealth-goals");
 $("wealth-asof").textContent="Tous les comptes · au "+displayDate(today)+" · valeurs locales non synchronisées";
 $("wealth-status").textContent=!w.hasData?"À renseigner":w.complete?"Déclaratif":"Partiel";
 $("net-worth").textContent=w.hasData?money(w.net):"—";
 $("wealth-completeness").textContent=!w.hasData?"Renseignez vos soldes et actifs.":w.unknown?w.unknown+" compte(s) sans solde de référence valable.":!w.complete?"Certaines évaluations sont futures.":"Estimation à partir des données saisies ; exhaustivité non vérifiée.";
 $("total-cash").textContent=w.balances.some(a=>a.cents!==null)?money(w.cash):"—";
 $("total-assets").textContent=state.assets.some(a=>a.date<=today)?money(w.external):"—";
 $("total-debts").textContent=state.debts.some(a=>a.date<=today)?money(w.debt):"—";
 $("debt-payments").textContent=state.debts.some(a=>a.date<=today)?money(w.monthlyPayments)+" / mois":"—";
 for(const node of [accounts,assets,debts,goals])node.replaceChildren();
 if(!w.balances.length)accounts.append(el("p","Aucun compte renseigné.","empty"));
 for(const a of w.balances)fillLedgerRow(accounts,a.name,a.reference?"Clôture au "+displayDate(a.reference.date):"Solde de référence manquant",a.cents===null?"—":money(a.cents),()=>editAccount(a.name),a.reference?()=>removeWealth("accounts",a.reference.id):null);
 if(!state.assets.length)assets.append(el("p","Aucun autre actif renseigné.","empty"));
 for(const a of state.assets)fillLedgerRow(assets,a.name,"Évalué au "+displayDate(a.date),money(a.cents),()=>editWealth("assets",a),()=>removeWealth("assets",a.id));
 if(!state.debts.length)debts.append(el("p","Aucune dette renseignée.","empty"));
 for(const d of state.debts)fillLedgerRow(debts,d.name,money(d.payment)+" / mois · "+displayDate(d.date),money(d.cents),()=>editWealth("debts",d),()=>removeWealth("debts",d.id));
 if(!state.goals.length)goals.append(el("p","Aucun objectif d’épargne renseigné.","empty"));
 for(const g of state.goals){
   const node=el("div",undefined,"goal-row"),p=goalProgress(g,today);
   fillLedgerRow(node,g.name,g.deadline?"Échéance : "+displayDate(g.deadline):"Sans échéance",money(g.saved)+" / "+money(g.target),()=>editWealth("goals",g),()=>removeWealth("goals",g.id));
   const track=el("div",undefined,"track"),fill=el("div",undefined,"fill");fill.style.width=Math.min(100,p.ratio*100)+"%";track.setAttribute("aria-label",Math.round(p.ratio*100)+" % de l’objectif");track.setAttribute("role","img");track.append(fill);
   const detail=p.remaining===0?"Objectif atteint":p.monthly!==null?money(p.remaining)+" restants · environ "+money(p.monthly)+"/mois":money(p.remaining)+" restants"+(p.days!==null&&p.days<=0?" · échéance atteinte ou dépassée":"");
   node.append(track,el("div",detail,"bar-note"));goals.append(node);
 }
}
$("account-balance-form").addEventListener("submit",event=>{
 event.preventDefault();const name=$("balance-account").value.trim(),date=$("balance-date").value;
 if(!name||!validDate(date)||date>dateLocal())return notice("Indiquez un compte et une date de clôture passée ou actuelle.",true);
 const a={id:name,name,date,cents:amount("opening-balance")};
 if(save({...state,accounts:[...state.accounts.filter(x=>x.id!==name),a]},"Solde de référence enregistré.")){$("account-balance-form").reset();$("balance-date").value=dateLocal();$("account-editor").open=false;}
});
const wealthEditing={assets:null,debts:null,goals:null},wealthPrefix={assets:"asset",debts:"debt",goals:"goal"};
function resetWealthForm(type){
 const prefix=wealthPrefix[type];wealthEditing[type]=null;$(prefix+"-form").reset();$(prefix+"-cancel").hidden=true;
 if(type!=="goals")$(prefix+"-date").value=dateLocal();
}
function editWealth(type,item){
 const p=wealthPrefix[type];wealthEditing[type]=item.id;$(p+"-name").value=item.name;$(p+"-cancel").hidden=false;
 if(type==="goals"){$("goal-target").value=(item.target/100).toFixed(2);$("goal-saved").value=(item.saved/100).toFixed(2);$("goal-deadline").value=item.deadline;}
 else{$(p+"-value").value=(item.cents/100).toFixed(2);$(p+"-date").value=item.date;if(type==="debts")$("debt-payment").value=(item.payment/100).toFixed(2);}
 $(p+"-editor").open=true;$(p+"-name").focus();
}
for(const type of ["assets","debts","goals"]){
 const p=wealthPrefix[type];resetWealthForm(type);
 $(p+"-cancel").addEventListener("click",()=>resetWealthForm(type));
 $(p+"-form").addEventListener("submit",event=>{
   event.preventDefault();const name=$(p+"-name").value.trim(),item={id:wealthEditing[type]||crypto.randomUUID(),name};
   if(type==="goals")Object.assign(item,{target:amount("goal-target"),saved:amount("goal-saved"),deadline:$("goal-deadline").value});
   else{Object.assign(item,{cents:amount(p+"-value"),date:$(p+"-date").value});if(item.date>dateLocal())return notice("La date de référence ne peut pas être future.",true);if(type==="debts")item.payment=amount("debt-payment");}
   if(save({...state,[type]:[...state[type].filter(x=>x.id!==item.id),item]},"Élément enregistré.")){resetWealthForm(type);$(p+"-editor").open=false;}
 });
}
$("balance-date").value=dateLocal();

function renderPlanner(){
 const selected=month(),today=dateLocal(),calendar=$("calendar-grid"),list=$("schedule-list");
 const items=state.schedule.filter(x=>x.date.startsWith(selected+"-")).sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));
 $("calendar-title").textContent=new Intl.DateTimeFormat("fr-FR",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(selected+"-01T00:00:00Z"));
 calendar.replaceChildren();list.replaceChildren();
 for(const d of ["Lun.","Mar.","Mer.","Jeu.","Ven.","Sam.","Dim."])calendar.append(el("div",d,"cal-head"));
 const {offset,days}=monthDays(selected),byDate=new Map();
 for(const x of items){if(!byDate.has(x.date))byDate.set(x.date,[]);byDate.get(x.date).push(x);}
 for(let i=0;i<offset;i++)calendar.append(el("div",undefined,"cal-day blank"));
 for(let day=1;day<=days;day++){
  const date=selected+"-"+String(day).padStart(2,"0"),cell=el("div",undefined,"cal-day"+(date===today?" today":"")),rows=byDate.get(date)||[];
  cell.append(el("strong",String(day)));
  if(rows.length){const pending=rows.filter(x=>!x.settled);cell.append(el("small",rows.length+" échéance(s)"));if(pending.length)cell.append(el("small",pending.length+" à réaliser"));cell.append(action("Voir",()=>{const row=$("schedule-row-"+rows[0].id);if(row)row.scrollIntoView({block:"center"});},"secondary"));}
  calendar.append(cell);
 }
 for(let i=0;i<(7-(offset+days)%7)%7;i++)calendar.append(el("div",undefined,"cal-day blank"));
 if(!items.length)list.append(el("p","Aucune échéance renseignée pour ce mois.","empty"));
 for(const x of items){
  const row=el("div",undefined,"ledger-row"+(x.settled?" schedule-paid":"")),title=el("div"),value=el("div",undefined,"ledger-amount"),controls=el("div",undefined,"actions");row.id="schedule-row-"+x.id;
  title.append(el("strong",x.name),el("small",displayDate(x.date)+" · "+(x.settled?"Réalisée":x.date<today?"En retard":"Prévue")));
  value.append(el("strong",(x.type==="income"?"+":"−")+money(x.cents),x.type==="income"?"positive":"negative"));
  controls.append(action(x.settled?"Rouvrir":"Marquer réalisée",()=>save({...state,schedule:state.schedule.map(t=>t.id===x.id?{...t,settled:!t.settled}:t)},"Statut de l’échéance mis à jour.")),action("Modifier",()=>editSchedule(x)),action("Supprimer",()=>{if(confirm("Supprimer cette échéance ?")){if(save({...state,schedule:state.schedule.filter(t=>t.id!==x.id)},"Échéance supprimée.")&&scheduleEdit===x.id)resetSchedule();}},"danger"));
  row.append(title,value,controls);list.append(row);
 }
 const w=wealthSummary(state,state.transactions,today),known=w.balances.length>0&&w.balances.every(x=>x.cents!==null),start=known?w.cash:null,end=lastOfMonth(today.slice(0,7));
 const projection=projectCash(start,state.schedule,today,end);
 $("projection-start").textContent=start===null?"—":money(start);
 $("projection-end").textContent=projection.balance===null?"—":money(projection.balance);
 $("projection-low").textContent=projection.min===null?"—":money(projection.min);
 $("projection-note").textContent=(known?"Projection partielle selon les échéances non réalisées saisies, du "+displayDate(today)+" au "+displayDate(end)+".":"Renseignez un solde de référence pour chaque compte afin d’obtenir une projection.")+" Entrées prévues : "+money(projection.income)+" ; sorties prévues : "+money(projection.expense)+". "+projection.overdue+" échéance(s) dépassée(s) exclue(s). Vérifiez les paiements déjà importés pour éviter le double comptage.";
 const pl=$("projection-list");pl.replaceChildren();
 for(const x of projection.points){const row=el("div",undefined,"ledger-row");const name=el("div");name.append(el("strong",displayDate(x.date)),el("small","Flux prévu "+money(x.delta)));row.append(name,el("strong",x.balance===null?"—":money(x.balance),"ledger-amount"));pl.append(row);}
}
let scheduleEdit=null;
function resetSchedule(){scheduleEdit=null;$("schedule-form").reset();$("schedule-date").value=dateLocal();$("schedule-cancel").hidden=true;}
function editSchedule(x){scheduleEdit=x.id;$("schedule-name").value=x.name;$("schedule-type").value=x.type;$("schedule-value").value=(x.cents/100).toFixed(2);$("schedule-date").value=x.date;$("schedule-cancel").hidden=false;$("schedule-editor").open=true;$("schedule-name").focus();}
resetSchedule();
$("schedule-cancel").addEventListener("click",resetSchedule);
$("schedule-form").addEventListener("submit",event=>{
 event.preventDefault();const previous=state.schedule.find(x=>x.id===scheduleEdit),x={id:previous?.id||crypto.randomUUID(),name:$("schedule-name").value.trim(),type:$("schedule-type").value,cents:amount("schedule-value"),date:$("schedule-date").value,settled:previous?.settled||false};
 if(save({...state,schedule:[...state.schedule.filter(t=>t.id!==x.id),x]},"Échéance enregistrée.")){ $("month").value=x.date.slice(0,7);resetSchedule();$("schedule-editor").open=false;render(); }
});
let lastLoan=null,lastSavings=null;
function simulationResult(node,headline,details,values){
 node.replaceChildren();const out=el("div",undefined,"sim-output");out.append(el("strong",headline));for(const d of details)out.append(el("p",d,"muted"));
 if(values.length){const chart=el("div",undefined,"sim-chart"),step=Math.max(1,Math.ceil(values.length/18)),sample=values.filter((_,i)=>i%step===0||i===values.length-1),max=Math.max(1,...sample.map(x=>Math.abs(x)));chart.setAttribute("role","img");chart.setAttribute("aria-label","Évolution indicative : de "+money(values[0])+" à "+money(values.at(-1)));for(const v of sample){const b=el("div");b.style.height=(Math.abs(v)/max*100)+"%";b.title=money(v);chart.append(b);}out.append(chart);}node.append(out);
}
function invalidateSimulation(kind){if(kind==="loan")lastLoan=null;else lastSavings=null;$(kind+"-export").hidden=true;$(kind+"-result").replaceChildren();}
for(const kind of ["loan","savings"])$(kind+"-form").addEventListener("input",()=>invalidateSimulation(kind));
$("loan-form").addEventListener("submit",event=>{event.preventDefault();invalidateSimulation("loan");try{lastLoan=loanSchedule(amount("loan-principal"),Number($("loan-rate").value),Number($("loan-months").value));simulationResult($("loan-result"),money(lastLoan.payment)+" / mois",["Intérêts : "+money(lastLoan.totalInterest),"Total remboursé : "+money(lastLoan.totalPaid),"Dernière échéance : "+money(lastLoan.rows.at(-1).payment)],lastLoan.rows.map(x=>x.remaining));$("loan-export").hidden=false;}catch(e){$("loan-result").textContent=e.message;}});
$("savings-form").addEventListener("submit",event=>{event.preventDefault();invalidateSimulation("savings");try{lastSavings=savingsProjection(amount("savings-initial"),amount("savings-contribution"),Number($("savings-rate").value),Number($("savings-months").value));simulationResult($("savings-result"),money(lastSavings.value),["Capital versé : "+money(lastSavings.invested),"Gains ou pertes estimés : "+money(lastSavings.gain)],lastSavings.rows.map(x=>x.value));$("savings-export").hidden=false;}catch(e){$("savings-result").textContent=e.message;}});
function exportSimulation(name,header,rows){const lines=[header.join(";"),...rows.map(r=>r.map((v,i)=>i===0?String(v):(v/100).toFixed(2).replace(".",",")).join(";"))];download(name,"\uFEFF"+lines.join("\r\n"),"text/csv;charset=utf-8");}
$("loan-export").addEventListener("click",()=>{if(lastLoan)exportSimulation("echeancier-credit.csv",["Mois","Echeance EUR","Interets EUR","Capital EUR","Restant EUR"],lastLoan.rows.map(x=>[x.month,x.payment,x.interest,x.capital,x.remaining]));});
$("savings-export").addEventListener("click",()=>{if(lastSavings)exportSimulation("projection-epargne.csv",["Mois","Valeur EUR","Versements EUR"],lastSavings.rows.map(x=>[x.month,x.value,x.contributed]));});

function resetAllEditors(){historyPage=0;resetForm();for(const t of ["assets","debts","goals"])resetWealthForm(t);resetSchedule();invalidatePreview();bankData=null;bankFileGeneration++;$("bank-file").value="";$("bank-mapping").hidden=true;$("account-balance-form").reset();$("balance-date").value=dateLocal();resetExtra("fx");resetExtra("sub");clearReceipt();resetAdvanced();render();}
function renderReconciliation(){
 const list=$("reconciliation-list"),items=reconciliationSuggestions(state.transactions,month()),byId=new Map(state.transactions.map(t=>[t.id,t]));
 list.replaceChildren();$("reconciliation-summary").textContent=items.length?items.length+" suggestion(s), au maximum 200. Vérifiez les détails.":"Aucun rapprochement évident pour cette période.";
 for(const item of items){
  const row=el("article",undefined,"reconcile-item"),heading=el("h3",item.kind==="transfer"?"Virement interne possible":item.kind==="refund"?"Remboursement possible":"Opérations similaires ("+item.count+")");
  row.append(heading);
  for(const id of item.ids){const t=byId.get(id);if(!t)continue;const line=el("div",undefined,"reconcile-line"),label=el("div");label.append(el("strong",t.description),el("small",accountOf(t)+" · "+displayDate(t.date)));line.append(label,el("strong",(t.type==="expense"?"−":"+")+money(t.cents)));row.append(line);}
  if(item.kind==="duplicate"){row.append(el("p","Vérifiez les opérations dans l’historique ; aucune suppression automatique.","muted small"));}
  else{
   row.append(action(item.kind==="transfer"?"Confirmer le virement":"Marquer le remboursement",()=>{
    if(!reconciliationSuggestions(state.transactions,month()).some(x=>x.kind===item.kind&&x.ids.join("|")===item.ids.join("|")))return notice("La suggestion a changé. Vérifiez à nouveau.",true);
    if(!confirm(item.kind==="transfer"?"Marquer les deux opérations comme transfert interne ? Les soldes des comptes ne changent pas.":"Marquer l’entrée comme remboursement ? Les flux bruts restent inchangés."))return;
    const updated=state.transactions.map(t=>item.kind==="transfer"&&item.ids.includes(t.id)?{...t,transfer:true,refund:false}:item.kind==="refund"&&t.id===item.ids[0]?{...t,refund:true}:t);
    if(save({...state,transactions:updated},"Rapprochement confirmé."))resetForm();
   }));
  }
  list.append(row);
 }
}
const extraEdits={fx:null,sub:null};
function formatForeign(minor,code){return new Intl.NumberFormat("fr-FR",{style:"currency",currency:code,minimumFractionDigits:currencyDigits[code],maximumFractionDigits:currencyDigits[code]}).format(minor/10**currencyDigits[code]);}
function resetExtra(kind){extraEdits[kind]=null;$(kind+"-form").reset();$(kind+"-cancel").hidden=true;$(kind==="fx"?"fx-date":"sub-next").value=dateLocal();}
function editExtra(kind,x){
 extraEdits[kind]=x.id;$(kind+"-name").value=x.name;
 if(kind==="fx"){$("fx-currency").value=x.currency;$("fx-balance").value=String(x.minor/10**currencyDigits[x.currency]);$("fx-rate").value=x.rate;$("fx-date").value=x.date;}
 else{$("sub-account").value=x.account;$("sub-price").value=(x.cents/100).toFixed(2);$("sub-interval").value=x.interval;$("sub-next").value=x.next;$("sub-state").value=x.status;}
 $(kind+"-cancel").hidden=false;$(kind+"-editor").open=true;$(kind+"-name").focus();
}
function removeExtra(kind,x){const field=kind==="fx"?"foreignAccounts":"subscriptions";if(confirm("Supprimer cet élément déclaré ?")&&save({...state,[field]:state[field].filter(t=>t.id!==x.id)},"Élément supprimé."))resetExtra(kind);}
for(const kind of ["fx","sub"]){
 resetExtra(kind);$(kind+"-cancel").addEventListener("click",()=>resetExtra(kind));
 $(kind+"-form").addEventListener("submit",e=>{
  e.preventDefault();const field=kind==="fx"?"foreignAccounts":"subscriptions",old=state[field].find(x=>x.id===extraEdits[kind]),id=old?.id||crypto.randomUUID(),name=$(kind+"-name").value.trim();
  try{
   let x;
   if(kind==="fx"){const currency=$("fx-currency").value;x={id,name,currency,minor:currencyMinor($("fx-balance").value,currency),rate:Number($("fx-rate").value),date:$("fx-date").value};}
   else{const next=$("sub-next").value;x={id,name,cents:amount("sub-price"),interval:Number($("sub-interval").value),next,anchor:old&&old.next===next?old.anchor:Number(next.slice(8)),status:$("sub-state").value,account:$("sub-account").value.trim()};}
   const updated={...state,[field]:[...state[field].filter(t=>t.id!==id),x]};validateExtras(updated);
   if(save(updated,"Élément enregistré.")){resetExtra(kind);$(kind+"-editor").open=false;}
  }catch(e){notice(e.message,true);}
 });
}
function renderExtras(){
 const fx=$("fx-list"),subs=$("sub-list"),today=dateLocal();fx.replaceChildren();subs.replaceChildren();
 const current=state.foreignAccounts.filter(x=>x.date<=today);
 $("fx-total").textContent=current.length?money(current.reduce((s,x)=>s+currencyEUR(x.minor,x.currency,x.rate),0)):"—";
 if(!state.foreignAccounts.length)fx.append(el("p","Aucun solde en devise déclaré.","empty"));
 for(const x of state.foreignAccounts)fillLedgerRow(fx,x.name,formatForeign(x.minor,x.currency)+" · 1 "+x.currency+" = "+x.rate+" EUR · "+displayDate(x.date)+(x.date>today?" · date future, exclu du total":""),money(currencyEUR(x.minor,x.currency,x.rate)),()=>editExtra("fx",x),()=>removeExtra("fx",x));
 const totals=subscriptionTotals(state.subscriptions,today);$("sub-monthly").textContent=money(totals.monthly);$("sub-annual").textContent=money(totals.annual);$("sub-upcoming").textContent=money(totals.upcoming);$("sub-overdue").textContent=totals.overdue+" renouvellement(s) dépassé(s) à vérifier.";
 if(!state.subscriptions.length)subs.append(el("p","Aucun abonnement déclaré.","empty"));
 for(const x of [...state.subscriptions].sort((a,b)=>a.next.localeCompare(b.next))){
  const row=el("div",undefined,"ledger-row"),label=el("div"),value=el("div",undefined,"ledger-amount"),controls=el("div",undefined,"actions");
  label.append(el("strong",x.name),el("small",x.account+" · "+({1:"Mensuel",3:"Trimestriel",6:"Semestriel",12:"Annuel"}[x.interval])+" · "+({active:"Actif",paused:"En pause",cancelled:"Résilié"}[x.status])+" · "+displayDate(x.next)));
  value.append(el("strong",money(x.cents)));
  if(x.status==="active")controls.append(action("Renouvelé",()=>{if(confirm("Confirmer le renouvellement et avancer la date sans créer de transaction ?")){if(save({...state,subscriptions:state.subscriptions.map(t=>t.id===x.id?{...t,next:renewalDate(t.next,t.interval,t.anchor)}:t)},"Date de renouvellement avancée."))resetExtra("sub");}}));
  controls.append(action("Modifier",()=>editExtra("sub",x)),action("Supprimer",()=>removeExtra("sub",x),"danger"));row.append(label,value,controls);subs.append(row);
 }
}
let receiptFile=null,receiptBusy=false,receiptGeneration=0,receiptWorker=null,ocrLibrary=null;
const receiptStatus=s=>{$("receipt-status").textContent=s;};
function clearReceipt(){
 receiptGeneration++;receiptFile=null;$("receipt-image").value="";$("receipt-camera").value="";$("receipt-text").value="";$("receipt-merchant").value="";$("receipt-date").value="";$("receipt-total").value="";$("receipt-result").hidden=true;$("receipt-scan").disabled=true;receiptStatus("");
 // Invalidate pending results; the worker terminates in finally after its current job.
}
for(const id of ["receipt-image","receipt-camera"])$(id).addEventListener("change",()=>{
 const file=$(id).files[0];clearReceipt();
 if(!file)return;
 if(file.size>10*1024*1024||!["image/jpeg","image/png","image/webp"].includes(file.type)){receiptStatus("Choisissez une image JPEG, PNG ou WebP de moins de 10 Mo.");return;}
 receiptFile=file;receiptStatus("Image sélectionnée. Lancez l’analyse.");$("receipt-scan").disabled=receiptBusy;
});
$("receipt-clear").addEventListener("click",clearReceipt);
function populateReceipt(){
 const result=parseReceiptText($("receipt-text").value);
 $("receipt-merchant").value=result.merchant;$("receipt-date").value=result.date;$("receipt-total").value=result.cents===null?"":(result.cents/100).toFixed(2);
 $("receipt-warning").textContent=result.foreign?"Devise étrangère possible : saisissez vous-même le montant réellement payé en EUR.":result.ambiguous||result.cents===null||!result.date?"Informations incomplètes ou ambiguës : vérifiez la date et le total sur le ticket.":"Informations suggérées, vérifiez chaque champ sur le ticket.";
 $("receipt-result").hidden=false;
}
$("receipt-parse").addEventListener("click",populateReceipt);
function loadOCR(){
 if(window.Tesseract?.createWorker)return Promise.resolve(window.Tesseract);
 if(!ocrLibrary)ocrLibrary=new Promise((resolve,reject)=>{
  const script=document.createElement("script");script.src="./ocr/tesseract.min.js";script.onload=()=>window.Tesseract?.createWorker?resolve(window.Tesseract):reject(Error("Moteur OCR indisponible."));script.onerror=()=>{script.remove();reject(Error("Moteur OCR non préparé. Lancez npm run ocr:prepare ou utilisez le build public/mobile."));};document.head.append(script);
 }).catch(e=>{ocrLibrary=null;throw e;});
 return ocrLibrary;
}
$("receipt-scan").addEventListener("click",async()=>{
 if(!receiptFile||receiptBusy)return;
 const generation=receiptGeneration,file=receiptFile;receiptBusy=true;$("receipt-scan").disabled=true;$("receipt-result").hidden=true;$("receipt-text").value="";
 let worker=null,bitmap=null,canvas=null;
 try{
  receiptStatus("Préparation du moteur de reconnaissance…");
  const engine=await loadOCR();if(generation!==receiptGeneration)return;
  bitmap=await createImageBitmap(file);
  if(bitmap.width*bitmap.height>40000000)throw Error("Image trop grande. Réduisez sa résolution.");
  const factor=Math.min(1,2200/Math.max(bitmap.width,bitmap.height));canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(bitmap.width*factor));canvas.height=Math.max(1,Math.round(bitmap.height*factor));const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();bitmap=null;
  const path=p=>new URL("./ocr/"+p,location.href).href;
  worker=await engine.createWorker(["fra","eng"],1,{workerPath:path("worker.min.js"),corePath:path("core"),langPath:path("lang"),workerBlobURL:false,cacheMethod:"none",logger:m=>{if(generation===receiptGeneration&&m.status==="recognizing text")receiptStatus("Reconnaissance : "+Math.round(m.progress*100)+" %");}});
  if(generation!==receiptGeneration)return;receiptWorker=worker;
  const result=await worker.recognize(canvas.toDataURL("image/png"));
  if(generation!==receiptGeneration)return;
  $("receipt-text").value=String(result.data.text||"").slice(0,20000);populateReceipt();receiptStatus("Reconnaissance terminée. Vérifiez les informations.");
 }catch(e){if(generation===receiptGeneration)receiptStatus("Reconnaissance impossible : "+e.message+" Vous pouvez coller le texte manuellement.");}
 finally{if(bitmap)bitmap.close();if(canvas){canvas.width=0;canvas.height=0;}if(worker)await worker.terminate().catch(()=>{});if(receiptWorker===worker)receiptWorker=null;receiptBusy=false;$("receipt-scan").disabled=!receiptFile;}
});
$("receipt-apply").addEventListener("click",()=>{
 const merchant=$("receipt-merchant").value.trim(),date=$("receipt-date").value,cents=amount("receipt-total");
 if(!merchant||!validDate(date)||!validCents(cents))return receiptStatus("Vérifiez le commerçant, la date et le montant en euros.");
 if(!confirm("Préremplir une nouvelle dépense ? La saisie en cours sera remplacée, sans modifier les transactions enregistrées."))return;
 $("month").value=date.slice(0,7);resetForm();$("type").value="expense";$("category").value=classify(merchant,"expense");$("description").value=merchant;$("date").value=date;$("amount").value=(cents/100).toFixed(2);
 clearReceipt();location.hash="transaction-entry";showWorkspace("#transaction-entry",true);$("amount").focus({preventScroll:true});notice("Dépense préremplie. Vérifiez et enregistrez manuellement.");
});
let investmentEdit=null,rulePending=null,scenarioOutput=null;
function resetAdvanced(){resetDividend();investmentEdit=null;rulePending=null;scenarioOutput=null;$("investment-form").reset();$("investment-date").value=dateLocal();$("investment-cancel").hidden=true;$("rule-form").reset();options($("rule-category"),ruleCategories.expense);$("rule-changes").replaceChildren();$("rule-summary").textContent="";$("rule-apply").hidden=true;$("scenario-results").replaceChildren();$("scenario-export").hidden=true;}
function reportData(){const m=month(),year=m.slice(0,4),annual=$("report-period").value==="year",from=annual?year+"-01":m,prevFrom=annual?shiftMonth(from,-12):shiftMonth(m,-1),prevTo=annual?shiftMonth(m,-12):prevFrom,account=$("account-filter").value;return {from,to:m,prevFrom,prevTo,account,current:reportPeriod(state.transactions,from,m,account),previous:reportPeriod(state.transactions,prevFrom,prevTo,account)};}
function renderReport(){
 const r=reportData(),p=r.current,q=r.previous;
 $("report-range").textContent=r.from+" — "+r.to+" · "+(r.account||"Tous les comptes")+" · "+p.count+" opération(s) · "+p.days+" jour(s) avec opérations";
 $("report-income").textContent=money(p.income);$("report-expense").textContent=money(p.expense);$("report-net").textContent=money(p.net);
 $("report-comparison").textContent=(q.count?"Comparaison "+r.prevFrom+" — "+r.prevTo+" : flux net "+money(q.net)+" · écart "+money(p.net-q.net):"Aucune opération dans la période de comparaison.")+" Remboursements inclus dans les entrées : "+money(p.refunds)+".";
 const months=$("report-months"),cats=$("report-categories"),insights=$("finance-insights");months.replaceChildren();cats.replaceChildren();insights.replaceChildren();
 for(const m of p.months){const row=el("div",undefined,"ledger-row"),label=el("div");label.append(el("strong",m.month),el("small",money(m.income)+" entrées · "+money(m.expense)+" sorties"));row.append(label,el("strong",money(m.net)));months.append(row);}
 if(!p.count)months.append(el("p","Aucune donnée enregistrée.","empty"));
 for(const c of p.categories)bar(cats,c.category,money(c.cents),p.expense?c.cents/p.expense:0);
 if(!p.categories.length)cats.append(el("p","Aucune sortie enregistrée.","empty"));
 const all=spendByCategory(state.transactions.filter(t=>t.date.startsWith(month()+"-"))),over=state.budgets.filter(b=>b.month===month()&&(all[b.category]||0)>b.cents);
 for(const s of financeInsights(p,q,over,subscriptionTotals(state.subscriptions,dateLocal())))insights.append(el("p",s,"insight-line"));
}
$("report-period").addEventListener("change",renderReport);
$("report-export").addEventListener("click",()=>{const r=reportData(),p=r.current,lines=[["Période début","Période fin","Compte","Entrées EUR","Sorties EUR","Remboursements EUR","Flux net EUR","Opérations"].map(csvCell).join(";"),[r.from,r.to,r.account||"Tous",p.income/100,p.expense/100,p.refunds/100,p.net/100,p.count].map(csvCell).join(";"),"",["Mois","Entrées EUR","Sorties EUR","Flux net EUR"].map(csvCell).join(";"),...p.months.map(x=>[x.month,x.income/100,x.expense/100,x.net/100].map(csvCell).join(";")),"",["Catégorie","Dépenses EUR"].map(csvCell).join(";"),...p.categories.map(x=>[x.category,x.cents/100].map(csvCell).join(";"))];download("funds-rapport-"+r.to+".csv","\uFEFF"+lines.join("\r\n"),"text/csv;charset=utf-8");notice("Rapport CSV préparé.");});
function buildPrintableReport(r){
 const sheet=$("report-print-sheet"),p=r.current,q=r.previous;
 sheet.replaceChildren();
 sheet.append(el("h1","Funds Manager — Bilan financier"),el("p","Période : "+r.from+" à "+r.to+" · Compte : "+(r.account||"Tous les comptes")),el("p","Édité le "+displayDate(dateLocal())+" · "+p.count+" opération(s) · "+p.days+" jour(s) avec opérations"));
 const table=(title,headers,rows)=>{sheet.append(el("h2",title));const t=el("table"),head=el("thead"),tr=el("tr");for(const h of headers){const th=el("th",h);th.scope="col";tr.append(th);}head.append(tr);t.append(head);const body=el("tbody");for(const row of rows){const line=el("tr");for(const v of row)line.append(el("td",v));body.append(line);}t.append(body);sheet.append(t);};
 table("Synthèse",["Indicateur","Montant"],[["Entrées brutes",money(p.income)],["Sorties brutes",money(p.expense)],["Dont remboursements (entrées)",money(p.refunds)],["Flux net",money(p.net)]]);
 sheet.append(el("p",q.count?"Comparaison "+r.prevFrom+" à "+r.prevTo+" : flux net "+money(q.net)+" ; écart "+money(p.net-q.net):"Aucune opération enregistrée pour la période de comparaison."));
 if(p.months.length)table("Détail mensuel",["Mois","Entrées","Sorties","Flux net"],p.months.map(m=>[m.month,money(m.income),money(m.expense),money(m.net)]));
 if(p.categories.length)table("Dépenses par catégorie",["Catégorie","Montant"],p.categories.map(c=>[c.category,money(c.cents)]));
 if(!p.count)sheet.append(el("p","Aucune opération enregistrée : cela ne prouve pas l’absence de dépenses ou de revenus."));
 sheet.append(el("p","Données déclarées, transferts internes exclus. Document informatif non certifié ; ni relevé bancaire ni déclaration fiscale. Contient des informations financières personnelles."));
}
function clearPrintableReport(){document.body.classList.remove("print-financial");$("report-print-sheet").replaceChildren();}
window.addEventListener("afterprint",clearPrintableReport);
$("report-print").addEventListener("click",()=>{if(loadProblem)return notice("Restaurez une sauvegarde valide avant d’imprimer.",true);if(typeof window.print!=="function")return notice("Impression non disponible sur cet appareil.",true);buildPrintableReport(reportData());document.body.classList.add("print-financial");try{window.print();}catch(error){clearPrintableReport();notice("Impression indisponible : "+error.message,true);}});

function resetInvestment(){investmentEdit=null;$("investment-form").reset();$("investment-date").value=dateLocal();$("investment-cancel").hidden=true;}
$("investment-date").value=dateLocal();$("investment-cancel").addEventListener("click",resetInvestment);
$("investment-form").addEventListener("submit",e=>{e.preventDefault();const x={id:investmentEdit||crypto.randomUUID(),name:$("investment-name").value.trim(),kind:$("investment-kind").value,cost:amount("investment-basis"),value:amount("investment-valuation"),date:$("investment-date").value};let next;try{next=investmentWithHistory(state.investments.find(a=>a.id===x.id),x);}catch(error){return notice(error.message,true);}if(save({...state,investments:[...state.investments.filter(a=>a.id!==x.id),next]},"Position enregistrée.")){resetInvestment();$("investment-editor").open=false;}});
$("investment-export").addEventListener("click",()=>{if(!state.investments.length||loadProblem)return;download("funds-portefeuille-"+dateLocal()+".csv",investmentExportCsv(state.investments,dateLocal()),"text/csv;charset=utf-8");notice("Portefeuille exporté. Ce fichier contient vos données déclarées.");});
function renderInvestmentChart(){
 const target=$("investment-chart"),position=state.investments.find(p=>p.id===$("investment-chart-select").value);target.replaceChildren();
 if(!position)return;
 const {points,max}=investmentChartPoints(position,dateLocal());
 if(!points.length){target.append(el("p","Aucune valorisation passée pour cette position.","empty"));return;}
 const svg=(tag,attrs)=>{const n=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
 const chart=svg("svg",{viewBox:"0 0 360 180",role:"img","aria-label":"Évolution des coûts et valeurs déclarés de "+position.name});chart.style.width="100%";chart.style.maxWidth="680px";
 const x=p=>30+p.x*300,y=v=>12+v*136;
 chart.append(svg("path",{d:"M30 12V148H330",fill:"none",stroke:"currentColor","stroke-opacity":".4"}));
 for(const [key,dash] of [["costY","5 4"],["valueY",""]]){
   const line=svg("polyline",{points:points.map(p=>x(p)+","+y(p[key])).join(" "),fill:"none",stroke:"currentColor","stroke-width":key==="valueY"?2.5:1.5,"stroke-dasharray":dash});
   chart.append(line);
   for(const p of points){const dot=svg("circle",{cx:x(p),cy:y(p[key]),r:key==="valueY"?3:2,fill:"currentColor"});const tip=svg("title",{});tip.textContent=displayDate(p.date)+" : "+money(key==="valueY"?p.value:p.cost);dot.append(tip);chart.append(dot);}
 }
 target.append(el("p","Échelle : 0 à "+money(max)+" · trait continu : valeur · pointillés : coût","muted small"),chart,el("p",displayDate(points[0].date)+" → "+displayDate(points.at(-1).date)+" · "+points.length+" valorisation(s). Ce graphique n’est pas un calcul de rendement.","muted small"));
}
$("investment-chart-select").addEventListener("change",renderInvestmentChart);
$("investment-history-export").addEventListener("click",()=>{if(!state.investments.length||loadProblem)return;download("funds-valorisations-"+dateLocal()+".csv",investmentHistoryCsv(state.investments,dateLocal()),"text/csv;charset=utf-8");notice("Historique exporté. Ce fichier contient vos données déclarées.");});

let dividendEdit=null;
function resetDividend(){dividendEdit=null;$("dividend-form").reset();$("dividend-date").value=dateLocal();$("dividend-date").max=dateLocal();$("dividend-cancel").hidden=true;}
$("dividend-cancel").onclick=resetDividend;
$("dividend-form").addEventListener("submit",e=>{e.preventDefault();const x={id:dividendEdit||crypto.randomUUID(),name:$("dividend-name").value.trim(),date:$("dividend-date").value,gross:amount("dividend-amount"),withholding:amount("dividend-withholding")};if(x.date>dateLocal())return notice("La date d’encaissement ne peut pas être future.",true);if(save({...state,dividends:[...state.dividends.filter(a=>a.id!==x.id),x]},"Dividende enregistré."))resetDividend();});
$("dividend-export").addEventListener("click",()=>{if(loadProblem)return;const year=month().slice(0,4);download("funds-dividendes-"+year+".csv",dividendExportCsv(state.dividends,year,dateLocal()),"text/csv;charset=utf-8");notice("Dividendes exportés. Ce fichier contient vos données déclarées.");});
function renderDividends(){
 const year=month().slice(0,4),today=dateLocal(),r=dividendSummary(state.dividends,year,today),list=$("dividend-list"),bars=$("dividend-months");
 $("dividend-year").textContent=year+" · "+r.count+" distribution(s) encaissée(s) jusqu’au "+displayDate(today)+".";
 $("dividend-export").disabled=!r.count||!!loadProblem;
 $("dividend-gross").textContent=money(r.gross);$("dividend-tax").textContent=money(r.withholding);$("dividend-net").textContent=money(r.net);
 list.replaceChildren();bars.replaceChildren();
 const rows=state.dividends.filter(x=>x.date.startsWith(year+"-")).sort((a,b)=>b.date.localeCompare(a.date));
 if(!rows.length)list.append(el("p","Aucun dividende déclaré pour cette année.","empty"));
 for(const x of rows)fillLedgerRow(list,x.name,displayDate(x.date)+" · brut "+money(x.gross)+" · retenue "+money(x.withholding)+(x.date>today?" · date future exclue":""),money(x.gross-x.withholding),()=>{dividendEdit=x.id;$("dividend-name").value=x.name;$("dividend-date").value=x.date;$("dividend-amount").value=(x.gross/100).toFixed(2);$("dividend-withholding").value=(x.withholding/100).toFixed(2);$("dividend-cancel").hidden=false;$("dividend-name").focus();},()=>{if(confirm("Supprimer cette distribution déclarée ?")&&save({...state,dividends:state.dividends.filter(a=>a.id!==x.id)},"Dividende supprimé."))resetDividend();});
 const max=Math.max(1,...r.months.map(m=>m.net));for(const m of r.months)if(m.net)bar(bars,m.month,money(m.net),m.net/max);
 if(!bars.children.length)bars.append(el("p","Aucune distribution nette enregistrée.","empty"));
}

function renderInvestments(){
 renderDividends();
 $("investment-export").disabled=!state.investments.length||!!loadProblem;
 $("investment-history-export").disabled=!state.investments.length||!!loadProblem;
 const select=$("investment-chart-select"),previous=select.value;select.replaceChildren(...state.investments.map(p=>new Option(p.name,p.id)));if(state.investments.some(p=>p.id===previous))select.value=previous;select.disabled=!state.investments.length;renderInvestmentChart();
 const r=investmentSummary(state.investments,dateLocal()),list=$("investment-list"),allocation=$("investment-allocation");list.replaceChildren();allocation.replaceChildren();
 $("investment-cost").textContent=money(r.cost);$("investment-value").textContent=money(r.value);$("investment-gain").textContent=money(r.gain)+(r.ratio===null?"":" · "+new Intl.NumberFormat("fr-FR",{style:"percent",maximumFractionDigits:1}).format(r.ratio));
 const dashboard=investmentDashboard(state.investments,dateLocal());
 $("investment-coverage").textContent=dashboard.count+" position(s) incluse(s) · "+dashboard.excluded+" date(s) future(s) exclue(s)"+(dashboard.oldest?" · valorisation la plus ancienne : "+displayDate(dashboard.oldest):"")+". Données manuelles.";
 $("investment-positive").textContent=String(dashboard.positive);$("investment-negative").textContent=String(dashboard.negative);$("investment-flat").textContent=String(dashboard.unchanged);
 const extremes=$("investment-extremes");extremes.replaceChildren();
 for(const [label,x] of [["Plus grand écart latent positif",dashboard.topGain],["Plus grand écart latent négatif",dashboard.topLoss]])if(x){const row=el("div",undefined,"ledger-row"),desc=el("div");desc.append(el("strong",label),el("small",x.name+" · "+displayDate(x.date)));row.append(desc,el("strong",money(x.gain)));extremes.append(row);}
 if(!state.investments.length)list.append(el("p","Aucune position déclarée.","empty"));
 for(const x of state.investments)fillLedgerRow(list,x.name,x.kind+" · coût "+money(x.cost)+" · "+displayDate(x.date)+(x.date>dateLocal()?" · date future exclue":""),money(x.value),()=>{investmentEdit=x.id;$("investment-name").value=x.name;$("investment-kind").value=x.kind;$("investment-basis").value=(x.cost/100).toFixed(2);$("investment-valuation").value=(x.value/100).toFixed(2);$("investment-date").value=x.date;$("investment-editor").open=true;$("investment-cancel").hidden=false;$("investment-name").focus();},()=>{if(confirm("Supprimer cette position déclarée et son historique ?")&&save({...state,investments:state.investments.filter(a=>a.id!==x.id)},"Position supprimée."))resetInvestment();});
 for(const x of r.allocation)bar(allocation,x.kind,money(x.cents),r.value?x.cents/r.value:0);
 const concentration=$("investment-concentration");concentration.replaceChildren();const weights=investmentConcentration(state.investments,dateLocal());for(const x of weights.rows)bar(concentration,x.name,money(x.value),x.share,false,new Intl.NumberFormat("fr-FR",{style:"percent",maximumFractionDigits:1}).format(x.share));if(!weights.rows.length)concentration.append(el("p","Aucune position positive déclarée.","empty"));
 const history=$("investment-history");history.replaceChildren();
 for(const x of state.investments){const entries=investmentHistory(x,dateLocal());if(!entries.length)continue;const group=el("details");group.append(el("summary",x.name+" · "+entries.length+" valorisation(s)"));for(const item of entries.slice().reverse()){const row=el("div",undefined,"ledger-row"),label=el("div");label.append(el("strong",displayDate(item.date)),el("small","Coût : "+money(item.cost)+" · Écart latent : "+money(item.value-item.cost)));row.append(label,el("strong",money(item.value)));group.append(row);}history.append(group);}
 if(!history.children.length)history.append(el("p","Aucune valorisation à cette date.","empty"));
}
options($("rule-category"),ruleCategories.expense);
$("rule-type").addEventListener("change",()=>options($("rule-category"),ruleCategories[$("rule-type").value]));
function invalidateRulePreview(){rulePending=null;$("rule-summary").textContent="";$("rule-changes").replaceChildren();$("rule-apply").hidden=true;}
$("rule-form").addEventListener("submit",e=>{e.preventDefault();const x={id:crypto.randomUUID(),pattern:$("rule-pattern").value.trim(),type:$("rule-type").value,category:$("rule-category").value,account:$("rule-account").value.trim(),active:$("rule-active").checked};if(save({...state,rules:[...state.rules,x]},"Règle ajoutée.")){$("rule-form").reset();options($("rule-category"),ruleCategories.expense);}});
function renderRules(){
 const list=$("rule-list");list.replaceChildren();invalidateRulePreview();
 if(!state.rules.length)list.append(el("p","Aucune règle personnalisée.","empty"));
 for(const [i,r] of state.rules.entries()){const row=el("div",undefined,"ledger-row"),label=el("div"),buttons=el("div",undefined,"actions");label.append(el("strong",(i+1)+". "+r.pattern+" → "+r.category),el("small",(r.type==="income"?"Revenu":"Dépense")+" · "+(r.account||"Tous les comptes")+" · "+(r.active?"Active":"Inactive")));
 buttons.append(action(r.active?"Suspendre":"Activer",()=>save({...state,rules:state.rules.map(x=>x.id===r.id?{...x,active:!x.active}:x)},"Règle modifiée.")),action("Supprimer",()=>{if(confirm("Supprimer la règle ? Les anciennes catégories ne changeront pas."))save({...state,rules:state.rules.filter(x=>x.id!==r.id)},"Règle supprimée.");},"danger"));row.append(label,buttons);list.append(row);}
}
function proposedRules(){return monthly().flatMap(t=>{const r=matchCategoryRule(t,state.rules);return r&&r.category!==t.category?[{id:t.id,old:t.category,category:r.category,description:t.description}]:[];});}
$("rule-preview").addEventListener("click",()=>{rulePending=proposedRules();const list=$("rule-changes");list.replaceChildren();$("rule-summary").textContent=rulePending.length+" modification(s) proposée(s) (aperçu des 50 premières).";for(const x of rulePending.slice(0,50))list.append(el("p",x.description+" : "+x.old+" → "+x.category,"insight-line"));$("rule-apply").hidden=!rulePending.length;});
$("rule-apply").addEventListener("click",()=>{const fresh=proposedRules();if(!rulePending||JSON.stringify(fresh)!==JSON.stringify(rulePending))return invalidateRulePreview();if(!confirm("Appliquer "+fresh.length+" changement(s) de catégorie ?"))return;const map=new Map(fresh.map(x=>[x.id,x.category]));if(save({...state,transactions:state.transactions.map(t=>map.has(t.id)?{...t,category:map.get(t.id)}:t)},"Catégories mises à jour."))resetForm();});
$("scenario-form").addEventListener("input",()=>{scenarioOutput=null;$("scenario-results").replaceChildren();$("scenario-export").hidden=true;});
$("scenario-form").addEventListener("submit",e=>{e.preventDefault();const result=$("scenario-results");result.replaceChildren();scenarioOutput=null;$("scenario-export").hidden=true;try{const initial=amount("scenario-initial"),monthly=amount("scenario-monthly"),rates=["low","mid","high"].map(x=>Number($("scenario-"+x).value)),years=Number($("scenario-years").value),inflation=Number($("scenario-inflation").value);if(rates[0]>rates[1]||rates[1]>rates[2])throw Error("Classez les hypothèses par ordre croissant.");const outputs=rates.map(rate=>({rate,...financeScenario(initial,monthly,rate,years,inflation)}));scenarioOutput=outputs;for(const [i,x] of outputs.entries()){const row=el("div",undefined,"ledger-row"),label=el("div");label.append(el("strong",["Basse","Centrale","Haute"][i]+" · "+x.rate+" %"),el("small","Pouvoir d’achat estimé : "+money(x.real)+" · Capital versé : "+money(x.contributed)));row.append(label,el("strong",money(x.value)));result.append(row);}$("scenario-export").hidden=false;}catch(e){result.textContent=e.message;}});
$("scenario-export").addEventListener("click",()=>{if(!scenarioOutput)return;const lines=[["Rendement annuel %","Année","Valeur EUR","Valeur réelle EUR","Versements EUR"].map(csvCell).join(";")];for(const x of scenarioOutput)for(const y of x.rows)lines.push([x.rate,y.year,y.value/100,y.real/100,y.contributed/100].map(csvCell).join(";"));download("funds-scenarios.csv","\uFEFF"+lines.join("\r\n"),"text/csv;charset=utf-8");});
function renderAdvanced(){renderReport();renderInvestments();renderRules();}
resetDividend();
render();
showWorkspace(location.hash);
