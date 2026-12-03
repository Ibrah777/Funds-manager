import http from 'node:http';
import { createBanking,BankError } from './banking.mjs';
import { DatabaseSync } from 'node:sqlite';
import { createHash, createCipheriv, createDecipheriv, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { mkdirSync, readFileSync, chmodSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const derive=promisify(scrypt), LIMIT=2*1024*1024, SESSION_MS=43200000;
const files=['index.html','style.css','app.js','bank-import.js','analytics.js','wealth.js','planner.js','cloud.js','banking.js','bank-callback.html','bank-callback.js','sw.js','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png'];
const types={wasm:'application/wasm',gz:'application/octet-stream',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png'};
const hash=x=>createHash('sha256').update(x).digest('hex');
const validPassword=p=>typeof p==='string'&&p.length>=12&&Buffer.byteLength(p)<=256;
class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
function fail(status,message){throw new HttpError(status,message);}
async function passwordHash(password,salt){return Buffer.from(await derive(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024}));}
export function encrypt(key,id,revision,data){
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);
 c.setAAD(Buffer.from('funds:v1:'+id+':'+revision));
 const encrypted=Buffer.concat([c.update(JSON.stringify(data),'utf8'),c.final()]);
 return Buffer.concat([iv,c.getAuthTag(),encrypted]);
}
export function decrypt(key,id,revision,payload){
 const p=Buffer.from(payload),d=createDecipheriv('aes-256-gcm',key,p.subarray(0,12));
 d.setAAD(Buffer.from('funds:v1:'+id+':'+revision));d.setAuthTag(p.subarray(12,28));
 return JSON.parse(Buffer.concat([d.update(p.subarray(28)),d.final()]).toString('utf8'));
}
function validateBackup(data){
 if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==1||!Array.isArray(data.transactions)||!Array.isArray(data.budgets)||data.transactions.length>50000||data.budgets.length>10000)fail(400,'Sauvegarde invalide.');
 for(const k of ['accounts','assets','debts','goals','schedule','foreignAccounts','subscriptions','rules','investments','dividends'])if(data[k]!==undefined&&(!Array.isArray(data[k])||data[k].length>5000))fail(400,'Sauvegarde invalide.');
}
async function body(req){
 if((req.headers['content-type']||'').split(';')[0].trim()!=='application/json')fail(415,'JSON requis.');
 if(Number(req.headers['content-length']||0)>LIMIT)fail(413,'Requête trop volumineuse.');
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>LIMIT)fail(413,'Requête trop volumineuse.');chunks.push(chunk);}
 try{const x=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!x||typeof x!=='object'||Array.isArray(x))throw Error();return x;}catch{fail(400,'JSON invalide.');}
}
export function createServer({origin,key,dataDir,registration=false,bankConfig=null,bankFetch=fetch}){
 const url=new URL(origin);
 if(url.origin!==origin||!(url.protocol==='https:'||(url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname))))throw Error('APP_ORIGIN doit être une origine HTTPS, ou localhost en développement.');
 if(!Buffer.isBuffer(key)||key.length!==32)throw Error('Clé AES de 32 octets requise.');
 const secure=url.protocol==='https:',cookieName=secure?'__Host-funds_session':'funds_session';
 mkdirSync(dataDir,{recursive:true,mode:0o700});
 const dbPath=resolve(dataDir,'funds.sqlite'),db=new DatabaseSync(dbPath);chmodSync(dbPath,0o600);
 db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
 db.exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, salt BLOB NOT NULL, password BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
 CREATE TABLE IF NOT EXISTS backups(user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,revision INTEGER NOT NULL,updated TEXT NOT NULL,payload BLOB);`);
 const banking=createBanking({db,key,origin,encrypt,decrypt,config:bankConfig,fetcher:bankFetch});
 const buckets=new Map();let authActive=0;
 function rate(label,limit){
  const now=Date.now();if(buckets.size>10000){for(const [k,v] of buckets)if(v.until<=now)buckets.delete(k);if(buckets.size>10000)fail(429,'Trop de requêtes.');}
  let b=buckets.get(label);if(!b||b.until<=now){b={until:now+60000,count:0};buckets.set(label,b);}
  if(++b.count>limit)fail(429,'Trop de requêtes. Réessayez plus tard.');
 }
 function cookie(res,token,age){res.setHeader('Set-Cookie',cookieName+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':''));}
 function tokenFrom(req){const found=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='));const token=found?.slice(cookieName.length+1);return token&&/^[a-f0-9]{64}$/.test(token)?hash(token):null;}
 function session(req){const token=tokenFrom(req);return token?db.prepare('SELECT users.id,users.username FROM sessions JOIN users ON sessions.user_id=users.id WHERE token=? AND expires>?').get(token,Date.now()):null;}
 function startSession(req,res,id){
  const old=tokenFrom(req),token=randomBytes(32).toString('hex');
  if(old)db.prepare('DELETE FROM sessions WHERE token=?').run(old);
  db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),id,Date.now()+SESSION_MS);cookie(res,token,SESSION_MS/1000);
 }
 function send(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000');
  try{
   const path=new URL(req.url,'http://localhost').pathname;
   if(!path.startsWith('/api/')){
    const file=path==='/'?'index.html':path.slice(1);
    if((!files.includes(file)&&!/^ocr\/(?:tesseract\.min\.js|worker\.min\.js|core\/tesseract-core(?:-[a-z]+)*\.wasm(?:\.js)?|lang\/(?:fra|eng)\.traineddata\.gz)$/.test(file))||!['GET','HEAD'].includes(req.method))fail(404,'Introuvable.');
    const content=readFileSync(resolve(root,file));res.writeHead(200,{'Content-Type':types[file.split('.').at(-1)],'Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:content);return;
   }
   res.setHeader('Cache-Control','no-store');
   if(req.method!=='POST')fail(405,'Méthode non autorisée.');
   if(req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')fail(403,'Origine non autorisée.');
   const ip=req.socket.remoteAddress||'unknown';rate('api:'+ip,120);
   const input=await body(req);
   if(path==='/api/register'||path==='/api/login'){
    rate('auth:'+ip,10);rate('auth:global',100);
    const username=typeof input.username==='string'&&/^[a-zA-Z0-9._-]{3,48}$/.test(input.username)?input.username.toLowerCase():null;
    if(!username||!validPassword(input.password))fail(400,'Identifiant ou mot de passe invalide (12 caractères minimum).');
    rate('user:'+username,6);if(authActive>=4)fail(429,'Service occupé.');
    authActive++;try{
     if(path==='/api/register'){
      if(!registration)fail(403,'Inscriptions fermées.');
      const salt=randomBytes(32),password=await passwordHash(input.password,salt),id=randomBytes(16).toString('hex');
      if(!db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?)').run(id,username,salt,password).changes)fail(409,'Identifiant indisponible.');
      startSession(req,res,id);send(res,201,{username});return;
     }
     const user=db.prepare('SELECT * FROM users WHERE username=?').get(username);
     const computed=await passwordHash(input.password,user?Buffer.from(user.salt):Buffer.alloc(32));
     if(!user||!timingSafeEqual(computed,Buffer.from(user.password)))fail(401,'Identifiants incorrects.');
     startSession(req,res,user.id);send(res,200,{username:user.username});return;
    }finally{authActive--;}
   }
   if(path==='/api/session'){send(res,200,{service:'funds-manager',username:session(req)?.username||null,registration});return;}
   if(path==='/api/logout'){const token=tokenFrom(req);if(token)db.prepare('DELETE FROM sessions WHERE token=?').run(token);cookie(res,'',0);send(res,200,{ok:true});return;}
   const u=session(req);if(!u)fail(401,'Connexion requise.');
   if(path.startsWith('/api/bank/')){rate('bank:'+u.id,12);send(res,200,await banking.dispatch(u.id,path.slice('/api/bank/'.length),input));return;}
   const getBackup=()=>db.prepare('SELECT revision,updated,payload FROM backups WHERE user_id=?').get(u.id);
   if(path==='/api/backup/status'){const row=getBackup();send(res,200,{revision:row?.revision||0,updated:row?.payload?row.updated:null,exists:!!row?.payload});return;}
   if(path==='/api/backup/read'){const row=getBackup();if(!row?.payload)fail(404,'Aucune sauvegarde.');send(res,200,{revision:row.revision,data:decrypt(key,u.id,row.revision,row.payload)});return;}
   if(path==='/api/backup/write'||path==='/api/backup/delete'){
    const row=getBackup(),revision=row?.revision||0;
    if(input.revision!==revision)fail(409,'Sauvegarde modifiée ailleurs. Actualisez son état.');
    if(path.endsWith('/write'))validateBackup(input.data);
    const next=revision+1,updated=new Date().toISOString(),payload=path.endsWith('/write')?encrypt(key,u.id,next,input.data):null;
    db.prepare('INSERT INTO backups VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET revision=excluded.revision,updated=excluded.updated,payload=excluded.payload').run(u.id,next,updated,payload);
    send(res,200,{revision:next,updated:payload?updated:null,exists:!!payload});return;
   }
   if(path==='/api/account/delete'){
    rate('delete:'+u.id,3);if(!validPassword(input.password))fail(400,'Mot de passe requis.');
    if(authActive>=4)fail(429,'Service occupé.');
    authActive++;try{
     const user=db.prepare('SELECT * FROM users WHERE id=?').get(u.id);
     if(!user||!timingSafeEqual(await passwordHash(input.password,Buffer.from(user.salt)),Buffer.from(user.password)))fail(401,'Mot de passe incorrect.');
     if(banking.has(u.id))fail(409,'Supprimez d’abord votre connexion bancaire de test.');
     db.prepare('DELETE FROM users WHERE id=?').run(u.id);cookie(res,'',0);send(res,200,{ok:true});return;
    }finally{authActive--;}
   }
   fail(404,'Introuvable.');
  }catch(e){if(!res.headersSent)send(res,e instanceof HttpError||e instanceof BankError?e.status:500,e instanceof HttpError||e instanceof BankError?{error:e.message}:{error:'Erreur serveur.'});else res.end();}
 });
 server.requestTimeout=30000;server.headersTimeout=10000;server.maxHeadersCount=60;
 server.on('close',()=>db.close());return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const keyText=process.env.FUNDS_KEY||'';
 if(!/^[a-fA-F0-9]{64}$/.test(keyText))throw Error('FUNDS_KEY : 64 caractères hexadécimaux requis.');
 const port=Number(process.env.PORT||8787),origin=process.env.APP_ORIGIN||'http://localhost:'+port;
 createServer({origin,key:Buffer.from(keyText,'hex'),dataDir:resolve(process.env.DATA_DIR||'./data'),registration:process.env.ALLOW_REGISTRATION==='true',bankConfig:{domain:process.env.POWENS_DOMAIN,clientId:process.env.POWENS_CLIENT_ID,clientSecret:process.env.POWENS_CLIENT_SECRET,connectorIds:process.env.POWENS_TEST_CONNECTOR_IDS}}).listen(port,process.env.HOST||'127.0.0.1',()=>console.log('Funds Manager listening on '+origin));
}
