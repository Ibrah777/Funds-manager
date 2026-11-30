import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { reminderPlan } from './reminders.mjs';
import { sealBackup,openBackup } from './backup.mjs';
import { startVault } from './vault-gate.mjs';
const get=id=>document.getElementById(id);
if(Capacitor.isNativePlatform()){
 startVault(startMobile).catch(()=>{document.getElementById('vault-status').textContent='Coffre indisponible. Vérifiez le stockage de cet appareil.';});
}
function startMobile(lock){
 get('vault-lock').addEventListener('click',lock);
 document.body.classList.add('native-app');
 get('mobile-settings').hidden=false;
 // Mobile settings are available in the shared Paramètres workspace.
 let queue=Promise.resolve(),enabled=false;
 try{enabled=localStorage.getItem('funds-reminders')==='yes';}catch{}
 const status=msg=>{get('mobile-reminders-status').textContent=msg;};
 const backupStatus=msg=>{get('mobile-backup-status').textContent=msg;};
 async function reconcile(){
  const pending=await LocalNotifications.getPending();
  const ours=pending.notifications.filter(n=>Number.isInteger(n.id)&&n.id>=20000000&&n.id<=110000000);
  if(ours.length)await LocalNotifications.cancel({notifications:ours.map(n=>({id:n.id}))});
  if(!enabled){status('Rappels désactivés.');return;}
  if((await LocalNotifications.checkPermissions()).display!=='granted'){status('Autorisation de notification manquante.');return;}
  const plan=reminderPlan(state.schedule,new Date());
  if(plan.length)await LocalNotifications.schedule({notifications:plan.map(n=>({id:n.id,title:'Funds Manager',body:'Une échéance est prévue prochainement. Ouvrez votre calendrier.',schedule:{at:n.at,exact:false}}))});
  status(plan.length+' rappel(s) programmé(s). Horaire indicatif selon le système.');
 }
 function enqueue(work){queue=queue.catch(()=>{}).then(work).catch(e=>status('Rappels : '+e.message));}
 get('mobile-reminders-on').addEventListener('click',()=>enqueue(async()=>{
  const permission=await LocalNotifications.requestPermissions();
  if(permission.display!=='granted'){enabled=false;localStorage.removeItem('funds-reminders');await reconcile();status('Autorisation refusée.');return;}
  enabled=true;localStorage.setItem('funds-reminders','yes');await reconcile();
 }));
 get('mobile-reminders-off').addEventListener('click',()=>enqueue(async()=>{enabled=false;localStorage.removeItem('funds-reminders');await reconcile();}));
 window.addEventListener('funds-data-change',()=>enqueue(reconcile));
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')enqueue(reconcile);});
 enqueue(reconcile);
 let backupBusy=false;
 async function backupRun(fn){if(backupBusy)return;backupBusy=true;try{await fn();}catch(e){backupStatus(e.message);}finally{backupBusy=false;}}
 get('mobile-backup-form').addEventListener('submit',e=>{e.preventDefault();if(backupBusy)return;const pass=get('mobile-passphrase').value;get('mobile-passphrase').value='';backupRun(async()=>{
  if(loadProblem)throw Error('Données locales illisibles.');
  const content=await sealBackup(validate(state),pass),path='funds-'+dateLocal()+'-'+crypto.randomUUID()+'.funds';
  const file=await Filesystem.writeFile({path,data:content,directory:Directory.Cache,encoding:Encoding.UTF8});
  try{await Share.share({title:'Sauvegarde Funds Manager',files:[file.uri],dialogTitle:'Enregistrer la sauvegarde chiffrée'});backupStatus('Partage terminé ou fermé. Vérifiez la présence du fichier à destination.');}finally{await Filesystem.deleteFile({path,directory:Directory.Cache}).catch(()=>{});}
 });});
 get('mobile-restore').addEventListener('click',()=>{if(!backupBusy)get('mobile-file').click();});
 get('mobile-file').addEventListener('change',()=>{const file=get('mobile-file').files[0];get('mobile-file').value='';if(!file||backupBusy)return;const pass=get('mobile-passphrase').value;get('mobile-passphrase').value='';backupRun(async()=>{
  if(file.size>3*1024*1024)throw Error('Fichier trop volumineux.');
  const data=validate(await openBackup(await file.text(),pass));
  if(!confirm('Remplacer toutes les données locales par cette sauvegarde ?'))return;
  if(save(data,'Sauvegarde chiffrée restaurée.',true)){resetAllEditors();backupStatus('Sauvegarde restaurée.');}
 });});
}
