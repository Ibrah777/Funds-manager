import { randomBytes,createHash,timingSafeEqual } from 'node:crypto';
export function normalizeSnapshot(accounts,transactions){
 const known=new Map(),ignored={accounts:0,transactions:0};
 for(const a of accounts){
  if(!a||!Number.isSafeInteger(a.id)||a.id<=0||a.disabled||a.deleted||a.display===false||a.currency?.id!=="EUR"||a.type?.name!=="checking"){ignored.accounts++;continue;}
  known.set(a.id,{id:String(a.id),name:String(a.name||a.original_name||"Compte").slice(0,100),cents:typeof a.balance==="number"&&Number.isSafeInteger(Math.round(a.balance*100))?Math.round(a.balance*100):null,updated:typeof a.last_update==="string"?a.last_update.slice(0,40):null});
 }
 const rows=new Map();
 for(const t of transactions){
  const a=known.get(t?.id_account),date=t?.date;
  if(!a||!Number.isSafeInteger(t.id)||t.id<=0||t.coming||t.deleted||t.active===false||typeof t.value!=="number"||!Number.isSafeInteger(Math.round(t.value*100))||Math.round(t.value*100)===0||typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date){ignored.transactions++;continue;}
  const id=a.id+":"+t.id;
  rows.set(id,{id,accountId:a.id,date,cents:Math.round(t.value*100),description:String(t.wording||t.simplified_wording||t.original_wording||"Opération").slice(0,120)});
 }
 return {accounts:[...known.values()],transactions:[...rows.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)),ignored};
}
export function allowedPage(base,href,path){
 const u=new URL(href,base);
 if(u.origin!==new URL(base).origin||u.pathname!==path||u.username||u.password||u.hash)throw Error('Pagination fournisseur inattendue.');
 return u.href;
}
export function compareBankSnapshots(previous,current){
 const before=new Map((previous||[]).map(t=>[t.id,t.signature])),after=new Map(current.map(t=>[t.id,t.signature]));
 let added=0,changed=0,unchanged=0,missing=0;
 for(const [id,sig] of after){if(!before.has(id))added++;else if(before.get(id)!==sig)changed++;else unchanged++;}
 for(const id of before.keys())if(!after.has(id))missing++;
 return {initial:previous===null,added,changed,unchanged,missing};
}
const digest=x=>createHash('sha256').update(x).digest('hex');
export class BankError extends Error{constructor(status,message){super(message);this.status=status;}}
const stop=(status,message)=>{throw new BankError(status,message);};
export function createBanking({db,key,origin,encrypt,decrypt,config,fetcher=fetch}){
 db.exec(`CREATE TABLE IF NOT EXISTS bank_sandbox(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,payload BLOB NOT NULL,state_hash TEXT,expires INTEGER);`);
 db.exec('CREATE TABLE IF NOT EXISTS bank_snapshot_index(user_id TEXT PRIMARY KEY REFERENCES bank_sandbox(user_id) ON DELETE CASCADE,payload BLOB NOT NULL);');
 const base=config?.domain&&/^[a-z0-9][a-z0-9-]*-sandbox\.biapi\.pro$/.test(config.domain)?'https://'+config.domain+'/2.0/':null;
 const enabled=!!(base&&/^\d+$/.test(String(config.clientId||''))&&config.clientSecret&&/^\d+(,\d+)*$/.test(config.connectorIds||''));
 const busy=new Set(),read=id=>db.prepare('SELECT * FROM bank_sandbox WHERE user_id=?').get(id);
 const has=id=>!!read(id)||busy.has(id);
 const tokenOf=(id,row)=>decrypt(key,'bank-sandbox:'+id,1,row.payload).token;
 async function call(path,token,method='GET',body){
  const url=new URL(path,base);
  if(url.origin!==new URL(base).origin||!url.pathname.startsWith('/2.0/')||url.username||url.password||url.hash)stop(502,'Adresse fournisseur invalide.');
  let response;
  try{response=await fetcher(url,{method,headers:{Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(7000)});}catch{stop(502,'Fournisseur de test indisponible.');}
  if(!response.ok)stop(response.status===401||response.status===403?409:502,'Powens sandbox : HTTP '+response.status+'.');
  if(response.status===204)return null;
  try{return await response.json();}catch{stop(502,'Réponse fournisseur invalide.');}
 }
 async function listTransactions(token){
  const rows=[],visited=new Set(),path='/2.0/users/me/transactions';
  let next=new URL('users/me/transactions?limit=1000',base).href;
  while(next){
   if(visited.size>=5||visited.has(next))stop(502,'Historique trop volumineux ou pagination incomplète.');
   visited.add(next);
   const p=await call(next,token);if(!Array.isArray(p?.transactions))stop(502,'Historique invalide.');
   rows.push(...p.transactions);
   const href=p._links?.next?.href;next=href?allowedPage(base,href,path):null;
  }
  return rows;
 }
 async function dispatch(id,action,input){
  if(action==='status')return {enabled,registered:!!read(id),mode:'sandbox'};
  if(!enabled)stop(503,'Sandbox non configuré. Consultez docs/banking-sandbox.md.');
  if(busy.has(id))stop(409,'Une opération bancaire de test est déjà en cours.');
  busy.add(id);
  try{
   let row=read(id),token=row?tokenOf(id,row):null;
   if(action==='start'){
    if(!token){
     const result=await call('auth/init',null,'POST',{client_id:config.clientId,client_secret:config.clientSecret});
     if(typeof result?.auth_token!=='string'||!result.auth_token)stop(502,'Jeton fournisseur absent.');
     token=result.auth_token;
     db.prepare('INSERT INTO bank_sandbox(user_id,payload) VALUES(?,?)').run(id,encrypt(key,'bank-sandbox:'+id,1,{token}));
    }
    const result=await call('auth/token/code?type=singleAccess',token);
    if(typeof result?.code!=='string'||!result.code)stop(502,'Code temporaire absent.');
    const state=randomBytes(32).toString('hex');
    db.prepare('UPDATE bank_sandbox SET state_hash=?,expires=? WHERE user_id=?').run(digest(state),Date.now()+25*60000,id);
    const link=new URL('https://webview.powens.com/fr/connect');
    link.search=new URLSearchParams({domain:config.domain,client_id:String(config.clientId),redirect_uri:origin+'/bank-callback.html',code:result.code,state,connector_capabilities:'bank',connector_ids:config.connectorIds,account_types:'checking'}).toString();
    return {url:link.href,mode:'sandbox'};
   }
   if(!row||!token)stop(404,'Aucune connexion de test initialisée.');
   if(action==='finish'){
    if(typeof input.state!=='string'||!row.state_hash||row.expires<Date.now()||!timingSafeEqual(Buffer.from(digest(input.state)),Buffer.from(row.state_hash)))stop(403,'Retour de consentement invalide ou expiré.');
    db.prepare('UPDATE bank_sandbox SET state_hash=NULL,expires=NULL WHERE user_id=?').run(id);
    if(input.error)stop(400,'Autorisation de test annulée ou refusée.');
    const connection=Number(input.connectionId);
    if(!Number.isSafeInteger(connection)||connection<=0)stop(400,'Identifiant de connexion invalide.');
    const result=await call('users/me/connections/'+connection,token);
    if(result?.id!==connection||!config.connectorIds.split(',').includes(String(result.id_connector)))stop(403,'Connexion de test non reconnue.');
    return {accepted:true,state:result.state??null};
   }
   if(action==='snapshot'){
    if(row.state_hash&&row.expires>=Date.now())stop(409,'Terminez le consentement avant de lire les données.');
    const connections=await call('users/me/connections',token);
    if(!Array.isArray(connections?.connections))stop(502,'Liste de connexions invalide.');
    const permitted=connections.connections.filter(c=>config.connectorIds.split(',').includes(String(c.id_connector)));
    if(!permitted.length)return {accounts:[],transactions:[],ignored:{accounts:0,transactions:0},connections:[],readAt:new Date().toISOString()};
    const ids=new Set(permitted.map(c=>c.id)),accounts=await call('users/me/accounts',token);
    if(!Array.isArray(accounts?.accounts))stop(502,'Liste de comptes invalide.');
    const snapshot=normalizeSnapshot(accounts.accounts.filter(a=>ids.has(a.id_connection)),await listTransactions(token));
    const readAt=new Date().toISOString(),connectionStates=permitted.map(c=>({id:c.id,state:c.state??null}));
    // Do not advance baseline if the provider reports an unhealthy connection.
    const previous=db.prepare('SELECT payload FROM bank_snapshot_index WHERE user_id=?').get(id);
    const old=previous?decrypt(key,'bank-index:'+id,1,previous.payload):null;
    const current=snapshot.transactions.map(t=>({id:t.id,signature:digest(JSON.stringify([t.accountId,t.date,t.cents,t.description]))}));
    const healthy=connectionStates.every(c=>c.state===null);
    const changes=healthy?{...compareBankSnapshots(old?.rows??null,current),previousReadAt:old?.readAt??null}:null;
    if(healthy)db.prepare('INSERT INTO bank_snapshot_index VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET payload=excluded.payload').run(id,encrypt(key,'bank-index:'+id,1,{rows:current,readAt}));
    return {...snapshot,connections:connectionStates,readAt,changes};
   }
   if(action==='disconnect'){
    await call('users/me',token,'DELETE');
    db.prepare('DELETE FROM bank_sandbox WHERE user_id=?').run(id);return {ok:true};
   }
   stop(404,'Route bancaire introuvable.');
  }finally{busy.delete(id);}
 }
 return {dispatch,has};
}
