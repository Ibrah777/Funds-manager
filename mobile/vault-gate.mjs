import {createVault,unlockVault,VAULT_KEY,LEGACY_KEY} from './vault.mjs';
export async function startVault(start){
 const overlay=document.getElementById('vault-gate'),form=document.getElementById('vault-form'),pass=document.getElementById('vault-pass'),repeat=document.getElementById('vault-repeat'),repeatLabel=document.getElementById('vault-repeat-label'),message=document.getElementById('vault-status'),submit=document.getElementById('vault-submit');
 let busy=false,session=null,started=false,hiddenAt=0,lastActivity=Date.now();
 const existing=localStorage.getItem(VAULT_KEY)!==null;
 repeatLabel.hidden=existing;repeat.required=!existing;submit.textContent=existing?'Déverrouiller':'Créer le coffre';
 document.getElementById('vault-title').textContent=existing?'Coffre verrouillé':'Protégez votre espace';
 message.textContent=existing?'Saisissez votre phrase secrète.':'Choisissez une phrase secrète longue. Aucun mécanisme de récupération automatique.';
 const content=[document.querySelector('.topbar'),document.querySelector('.workspace-nav'),document.querySelector('main'),document.querySelector('footer')].filter(Boolean);
 function conceal(){for(const n of content)n.inert=true;overlay.hidden=false;document.body.classList.add('vault-locked');}
 function reveal(){for(const n of content)n.inert=false;overlay.hidden=true;document.body.classList.remove('vault-locked');}
 function lock(){conceal();session?.lock();session=null;location.reload();}
 conceal();
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||started)return;
  const secret=pass.value,confirmation=repeat.value;pass.value='';repeat.value='';
  if(!existing&&secret!==confirmation){message.textContent='Les phrases secrètes diffèrent.';return;}
  busy=true;submit.disabled=true;
  try{
   const legacy=localStorage.getItem(LEGACY_KEY);
   const empty=JSON.stringify({version:1,transactions:[],budgets:[],accounts:[],assets:[],debts:[],goals:[],schedule:[]});
   session=existing?await unlockVault(localStorage,secret):await createVault(localStorage,secret,legacy??empty);
   Object.defineProperty(window,'fundsNativeStorage',{value:{read:()=>session.read(),write:raw=>session.write(raw)},configurable:false});
   await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='./app.js';script.onload=resolve;script.onerror=()=>reject(Error('Application indisponible.'));document.head.append(script);});
   if(!window.fundsNativeStorage||typeof loadProblem==='undefined')throw Error('Démarrage du coffre impossible.');
   // Keep the old copy unless the app has parsed the encrypted content successfully.
   if(!loadProblem&&legacy!==null&&session.read()===legacy)localStorage.removeItem(LEGACY_KEY);
   if(legacy!==null&&localStorage.getItem(LEGACY_KEY)!==null)document.getElementById('vault-migration-note').hidden=false;
   started=true;lastActivity=Date.now();start(lock);reveal();
   if(document.visibilityState!=='visible'){hiddenAt=Date.now();conceal();}
  }catch(e){session?.lock();session=null;message.textContent=e.message;if(window.fundsNativeStorage||(!existing&&localStorage.getItem(VAULT_KEY)!==null)){message.textContent+=' Rechargez l’application avant de réessayer.';return;}}
  finally{busy=false;submit.disabled=false;}
 });
 for(const event of ['pointerdown','keydown','touchstart'])document.addEventListener(event,()=>{if(started)lastActivity=Date.now();},{passive:true});
 setInterval(()=>{if(started&&Date.now()-lastActivity>=180000)lock();},10000);
 document.addEventListener('visibilitychange',()=>{
  if(!started)return;
  if(document.visibilityState!=='visible'){hiddenAt=Date.now();conceal();}
  else if(hiddenAt&&Date.now()-hiddenAt>=60000||Date.now()-lastActivity>=180000)lock();
  else{hiddenAt=0;reveal();}
 });
}
