const encoder=new TextEncoder(),decoder=new TextDecoder();
const ITERATIONS=600000,MAX_BYTES=2*1024*1024;
function b64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
function bytes(s){return Uint8Array.from(atob(s),x=>x.charCodeAt(0));}
async function keyFor(pass,salt){
 if(typeof pass!=='string'||pass.length<12||pass.length>256)throw Error('Phrase secrète de 12 à 256 caractères requise.');
 const raw=await crypto.subtle.importKey('raw',encoder.encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function sealBackup(snapshot,pass){
 const plaintext=encoder.encode(JSON.stringify(snapshot));if(plaintext.length>MAX_BYTES)throw Error('Sauvegarde limitée à 2 Mo.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await keyFor(pass,salt);
 const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode('funds-backup-v1')},key,plaintext));
 return JSON.stringify({format:'funds-backup-v1',kdf:'PBKDF2-SHA256',iterations:ITERATIONS,salt:b64(salt),iv:b64(iv),ciphertext:b64(encrypted)});
}
export async function openBackup(content,pass){
 if(typeof content!=='string'||content.length>3*1024*1024)throw Error('Fichier trop volumineux.');
 const x=JSON.parse(content);
 if(x?.format!=='funds-backup-v1'||x.kdf!=='PBKDF2-SHA256'||x.iterations!==ITERATIONS||!['salt','iv','ciphertext'].every(k=>typeof x[k]==='string'))throw Error('Format non reconnu.');
 const salt=bytes(x.salt),iv=bytes(x.iv),cipher=bytes(x.ciphertext);
 if(salt.length!==16||iv.length!==12||cipher.length<16||cipher.length>MAX_BYTES+16)throw Error('Fichier invalide.');
 try{const key=await keyFor(pass,salt);const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encoder.encode('funds-backup-v1')},key,cipher);return JSON.parse(decoder.decode(plain));}catch{throw Error('Phrase secrète incorrecte ou sauvegarde endommagée.');}
}
