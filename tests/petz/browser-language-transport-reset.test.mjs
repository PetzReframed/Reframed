import {createBrowserPhotoFormatSettings} from '../../web/petz/browser-photo-format-settings.js';
import {BROWSER_BACKUP_REMINDERS_KEY,BROWSER_BACKUP_REMINDER_INTERVAL_KEY,BROWSER_BACKUP_REMINDER_STARTED_KEY,createBrowserBackupReminderSetting} from '../../web/petz/browser-general-options-extension.js';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL('../../web/petz/'+n,import.meta.url),'utf8');
import {createBrowserLanguageSettings,BROWSER_LANGUAGE_KEY} from '../../web/petz/browser-language-settings.js';
import {resetBrowserGame} from '../../web/petz/browser-game-reset.js';
import {createBrowserRehomeSetting} from '../../web/shared/browser-online-options.js';
import {createBrowserBallzPoseLink} from '../../web/petz/browser-ballz-pose-link.js';
test('Reset rooms waits for Close, removes language and leaves pet/unrelated storage untouched; cancelled Close preserves it',async()=>{
 for(const accepted of [false,true]){const values=new Map([[BROWSER_LANGUAGE_KEY,'en'],[BROWSER_BACKUP_REMINDERS_KEY,'false'],[BROWSER_BACKUP_REMINDER_INTERVAL_KEY,'15'],[BROWSER_BACKUP_REMINDER_STARTED_KEY,'1800000000000'],['unrelated','keep'],['petz-native.pet-heads.v1','pet marker']]);let finish,reloads=0,dbCalls=0;
 const result=resetBrowserGame({scope:'rooms',storage:{get length(){return values.size;},key:i=>[...values.keys()][i],getItem:k=>values.get(k),removeItem:k=>values.delete(k)},indexedDB:{open(){dbCalls++;throw Error('must preserve pets');}},close:()=>new Promise(r=>finish=r),reload:()=>reloads++});
 assert.equal(values.get(BROWSER_LANGUAGE_KEY),'en');finish(accepted);assert.equal(await result,accepted);assert.equal(values.has(BROWSER_LANGUAGE_KEY),!accepted);assert.equal(values.has(BROWSER_BACKUP_REMINDERS_KEY),!accepted);assert.equal(values.has(BROWSER_BACKUP_REMINDER_INTERVAL_KEY),!accepted,'the backup reminder\'s length goes with its switch');assert.equal(values.has(BROWSER_BACKUP_REMINDER_STARTED_KEY),!accepted,'and so does the stamp of its countdown');assert.equal(values.get('unrelated'),'keep');assert.equal(values.get('petz-native.pet-heads.v1'),'pet marker');assert.equal(dbCalls,0);assert.equal(reloads,Number(accepted));}
});
test('actual host create payload and worker create cache forward explicit selection to the page owner without remote reads',async()=>{
 let receive,payload,worker,stored=null,writes=0;const pageLanguage=createBrowserLanguageSettings({storage:{getItem:()=>stored,setItem:(_k,v)=>{stored=v;writes++;}}});
 const hostSource=read('browser-native-application-host.js').slice(read('browser-native-application-host.js').indexOf('export async function createBrowserNativeApplicationWorker')).replace('export async function','async function').replace("new URL('./browser-native-application-worker.js',import.meta.url)","'worker.js'");
 const hostFactory=new Function('browserNativeApplicationWorkerAvailable','connectBrowserPageWorker',hostSource+';return createBrowserNativeApplicationWorker;')(()=>true,({onMessage})=>{receive=onMessage;return{buffer:{},roots:{},presenter:{}};});
 const sent=[];class Worker{constructor(){worker=this;}postMessage(m){sent.push([m.name,m.args]);if(m.name==='create')payload=m.args[0];queueMicrotask(()=>receive({k:'result',i:m.i,v:true}));}terminate(){}}
 const reminders=createBrowserBackupReminderSetting({fallback:false});
 await hostFactory({backupReminders:reminders,container:{ownerDocument:{defaultView:{Worker}}},optionStorage:{getItem(){}},audioContext:{},viewport:()=>({}),language:pageLanguage});assert.equal(payload.locale,'en');assert.equal(writes,0);
 let source=read('browser-native-application-worker.js');source=source.slice(source.indexOf('async function create('),source.indexOf('const commands='));
 const start=source.indexOf(' const [{createBrowserNativeApplication},{payload,assets},petStorage,playsceneStorage,photoStorage,uploadStorage]=await Promise.all('),end=source.indexOf(" post({k:'progress',v:{stage:'prepare'}});",start);assert.ok(start>0&&end>start);
 source=source.slice(0,start)+" const [{createBrowserNativeApplication},{payload,assets},petStorage,playsceneStorage,photoStorage,uploadStorage]=dependencies;"+source.slice(end);
 let actual;const setting=()=>({subscribe(){},update(){}}),deps=[{createBrowserNativeApplication:async o=>{actual=o;return{gameSpeed:{subscribe(){}}};}},{payload:{}},{},{},{},{}];
 // Resource ownership has real-factory coverage in native-asset-store.test.mjs; this seam keeps preference transport isolated.
 let handoffs=0;const handoff=async(_options,construct)=>{handoffs++;return construct(Promise.resolve(deps[1]));};
 const names=['connectBrowserWorkerPage','createBrowserPhotoFormatSettings','createBrowserLanguageSettings','createBrowserFrameRateSetting','createBrowserRateOverlaySetting','createBrowserGpuDrawingSetting','createBrowserVoiceFeedbackSetting','createBrowserWeatherFastSetting','createBrowserPigsBunniesSetting','createBrowserNeglectOfflineSetting','createBrowserNeglectPutAwaySetting','createBrowserCatsEatMiceSetting','createBrowserGrowWhileAwaySetting','createBrowserNameTagsSetting','createBrowserSkipIntroSetting','createBrowserPetAutosaveSettings','createBrowserBackupReminderSetting','createBrowserRehomeSetting','createBrowserGameplaySettings','poseLink','dependencies','post','self','setInterval','withNativeApplicationAssets','recovered'];
 const create=new Function(...names,'let bridge,application,frameRate,backupReminders,snapshotTimer;const publishSnapshot=()=>{};const reportRuntimeFailure=e=>{throw e;};'+source+';return create;')(()=>({container:{},optionStorage:{getItem(){assert.fail('remote preference read');}},viewport(){},presenter(){}}),createBrowserPhotoFormatSettings,createBrowserLanguageSettings,...Array(13).fill(setting),createBrowserBackupReminderSetting,createBrowserRehomeSetting,setting,createBrowserBallzPoseLink(),deps,m=>{if(m.k==='language'||m.k==='backupReminders')receive(m);},{},()=>0,handoff,()=>assert.fail('nothing to recover from'));
 await create(payload);assert.equal(actual.backupReminders.enabled,false);actual.backupReminders.set(true);assert.equal(reminders.enabled,true);assert.equal(handoffs,1);assert.equal(actual.language.locale,'en');for(let i=0;i<100;i++)assert.equal(actual.language.locale,'en');assert.equal(writes,0);
 actual.language.set('en');assert.equal(writes,1);assert.equal(stored,'en');assert.equal(pageLanguage.locale,'en');assert.throws(()=>actual.language.set('fr'),/Unsupported/);assert.equal(writes,1);
 // Backup reminders the other way (the backup reminder's "Don't show this again" turns them off on the page): the worker,
 // where General Options is, is told by a command; the change General Options made above was not sent back to it.
 const told=()=>sent.filter(([name])=>name==='setBackupReminders').map(([,args])=>args);assert.deepEqual(told(),[]);
 reminders.set(false);assert.deepEqual(told(),[[false]]);
 const full=read('browser-native-application-worker.js'),commands=new Function('backupReminders','const create=()=>{};let application,frameRate;'+full.slice(full.indexOf('const commands='),full.indexOf('\nself.onmessage='))+';return commands;')(actual.backupReminders);
 commands.setBackupReminders(false);assert.equal(actual.backupReminders.enabled,false);assert.equal(reminders.enabled,false);assert.deepEqual(told(),[[false]],'the worker\'s answer is no new command');
 reminders.set(true);commands.setBackupReminders(true);assert.deepEqual([actual.backupReminders.enabled,reminders.enabled,told()],[true,true,[[false],[true]]]);
});
