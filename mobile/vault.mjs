import { gcm } from '@noble/ciphers/aes.js';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const AAD=enc.encode('funds-mobile-vault-v1'),ITER=600000,MAX=2*1024*1024;
export const VAULT_KEY='funds-mobile-vault-v1',LEGACY_KEY='funds-manager-v1';
function encode(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);}
function decode(s){return Uint8Array.from(atob(s),x=>x.charCodeAt(0));}
async function derive(pass,salt){
 if(typeof pass!=='string'||pass.length<16||pass.length>256)throw Error('Phrase secrète de 16 à 256 caractères requise.');
 const p=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']);
 return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITER},p,256));
}
function unpack(raw){
 if(typeof raw!=='string'||raw.length>3*1024*1024)throw Error('Coffre invalide ou trop volumineux.');
 const x=JSON.parse(raw);
 if(x?.version!==1||x.kdf!=='PBKDF2-SHA256'||x.iterations!==ITER||!['salt','nonce','ciphertext'].every(k=>typeof x[k]==='string'))throw Error('Format du coffre inconnu.');
 const salt=decode(x.salt),nonce=decode(x.nonce),ciphertext=decode(x.ciphertext);
 if(salt.length!==16||nonce.length!==12||ciphertext.length<16||ciphertext.length>MAX+16)throw Error('Coffre invalide.');
 return {salt,nonce,ciphertext};
}
function session(storage,key,salt){
 let active=true;
 function ensure(){if(!active)throw Error('Coffre verrouillé.');}
 function read(){ensure();const x=unpack(storage.getItem(VAULT_KEY));if(encode(x.salt)!==encode(salt))throw Error('Coffre modifié.');return dec.decode(gcm(key,x.nonce,AAD).decrypt(x.ciphertext));}
 function write(raw){
  ensure();const data=enc.encode(raw);if(data.length>MAX)throw Error('Coffre limité à 2 Mo.');
  const nonce=crypto.getRandomValues(new Uint8Array(12)),ciphertext=gcm(key,nonce,AAD).encrypt(data);
  storage.setItem(VAULT_KEY,JSON.stringify({version:1,kdf:'PBKDF2-SHA256',iterations:ITER,salt:encode(salt),nonce:encode(nonce),ciphertext:encode(ciphertext)}));
 }
 return {read,write,lock(){active=false;key.fill(0);}};
}
export async function unlockVault(storage,pass){
 const raw=storage.getItem(VAULT_KEY);if(raw===null)throw Error('Coffre absent.');
 const x=unpack(raw),key=await derive(pass,x.salt),s=session(storage,key,x.salt);
 try{s.read();return s;}catch{ s.lock();throw Error('Phrase secrète incorrecte ou coffre endommagé.');}
}
export async function createVault(storage,pass,initial){
 if(storage.getItem(VAULT_KEY)!==null)throw Error('Un coffre existe déjà.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),key=await derive(pass,salt),s=session(storage,key,salt);
 try{if(storage.getItem(VAULT_KEY)!==null)throw Error('Un coffre existe déjà.');s.write(initial);if(s.read()!==initial)throw Error('Vérification du coffre impossible.');return s;}catch(e){s.lock();throw e;}
}
