import { readFile,readdir,access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
const html=await readFile('index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
if(new Set(ids).size!==ids.length)throw Error('Duplicate HTML ID');
for(const m of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g))await access(m[1]);
for(const name of ['app.js','cloud.js','banking.js']){
 const code=await readFile(name,'utf8');
 const pattern=name==='app.js'?/\$\("([^"]+)"\)/g:/\bget\("((?:cloud|bank)-[^"]+)"\)/g;
 for(const m of code.matchAll(pattern))if(!ids.includes(m[1]))throw Error(name+': missing element '+m[1]);
}
const dirs=['.','backend','mobile','scripts','tests'];
for(const dir of dirs)for(const name of await readdir(dir)){
 if(!/\.(?:js|mjs|cjs)$/.test(name))continue;
 const r=spawnSync(process.execPath,['--check',dir+'/'+name],{stdio:'inherit'});if(r.status!==0)throw Error('Syntax check failed: '+name);
}
console.log('HTML references, duplicate IDs and JavaScript syntax checked.');
