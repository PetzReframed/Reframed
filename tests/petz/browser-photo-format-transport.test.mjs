import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL('../../web/petz/'+n,import.meta.url),'utf8');
import {createBrowserPhotoFormatSettings} from '../../web/petz/browser-photo-format-settings.js';
import {createBrowserLanguageSettings} from '../../web/petz/browser-language-settings.js';
import {createBrowserRehomeSetting} from '../../web/shared/browser-online-options.js';
import {createBrowserBallzPoseLink} from '../../web/petz/browser-ballz-pose-link.js';
test('actual host and worker always use JPEG XL despite an old stored GIF preference',async()=>{
 let receive,payload,worker,stored='gif',writes=0;const pageFormat=createBrowserPhotoFormatSettings({storage:{getItem:()=>stored,setItem:(_k,v)=>{stored=v;writes++;}}});
 const hostSource=read('browser-native-application-host.js').slice(read('browser-native-application-host.js').indexOf('export async function createBrowserNativeApplicationWorker')).replace('export async function','async function').replace("new URL('./browser-native-application-worker.js',import.meta.url)","'worker.js'");
 const hostFactory=new Function('browserNativeApplicationWorkerAvailable','connectBrowserPageWorker',hostSource+';return createBrowserNativeApplicationWorker;')(()=>true,({onMessage})=>{receive=onMessage;return{buffer:{},roots:{},presenter:{}};});
 class Worker{constructor(){worker=this;}postMessage(m){if(m.name==='create')payload=m.args[0];queueMicrotask(()=>receive({k:'result',i:m.i,v:true}));}terminate(){}}
 await hostFactory({container:{ownerDocument:{defaultView:{Worker}}},optionStorage:{getItem(){}},audioContext:{},viewport:()=>({}),photoFormat:pageFormat});assert.equal(payload.photoFormat,'jxl');assert.equal(writes,0);
 let source=read('browser-native-application-worker.js');source=source.slice(source.indexOf('async function create('),source.indexOf('const commands='));
 const start=source.indexOf(' const [{createBrowserNativeApplication},{payload,assets},petStorage,playsceneStorage,photoStorage,uploadStorage]=await Promise.all('),end=source.indexOf(" post({k:'progress',v:{stage:'prepare'}});",start);assert.ok(start>0&&end>start);
 source=source.slice(0,start)+" const [{createBrowserNativeApplication},{payload,assets},petStorage,playsceneStorage,photoStorage,uploadStorage]=dependencies;"+source.slice(end);
 let actual;const setting=()=>({subscribe(){},update(){}}),deps=[{createBrowserNativeApplication:async o=>{actual=o;return{gameSpeed:{subscribe(){}}};}},{payload:{}},{},{},{},{}];
 // Resource ownership has real-factory coverage in native-asset-store.test.mjs; this seam keeps preference transport isolated.
 let handoffs=0;const handoff=async(_options,construct)=>{handoffs++;return construct(Promise.resolve(deps[1]));};
 const names=['connectBrowserWorkerPage','createBrowserLanguageSettings','createBrowserPhotoFormatSettings','createBrowserFrameRateSetting','createBrowserRateOverlaySetting','createBrowserGpuDrawingSetting','createBrowserVoiceFeedbackSetting','createBrowserWeatherFastSetting','createBrowserPigsBunniesSetting','createBrowserHorsesSetting','createBrowserNeglectOfflineSetting','createBrowserNeglectPutAwaySetting','createBrowserCatsEatMiceSetting','createBrowserCatsEatFishSetting','createBrowserWidescreenPlayroomsSetting','createBrowserPetAutosaveSettings','createBrowserBackupReminderSetting','createBrowserGrowWhileAwaySetting','createBrowserNameTagsSetting','createBrowserSkipIntroSetting','createBrowserRehomeSetting','createBrowserGameplaySettings','poseLink','dependencies','post','self','setInterval','withNativeApplicationAssets','recovered'];
 const create=new Function(...names,'let bridge,application,frameRate,backupReminders,snapshotTimer;const publishSnapshot=()=>{};const reportRuntimeFailure=e=>{throw e;};'+source+';return create;')(()=>({container:{},optionStorage:{getItem(){assert.fail('remote preference read');}},viewport(){},presenter(){}}),createBrowserLanguageSettings,createBrowserPhotoFormatSettings,...Array(17).fill(setting),createBrowserRehomeSetting,setting,createBrowserBallzPoseLink(),deps,m=>{if(m.k==='photoFormat')receive(m);},{},()=>0,handoff,()=>assert.fail('nothing to recover from'));
 await create(payload);assert.equal(handoffs,1);assert.equal(actual.photoFormat.format,'jxl');for(let i=0;i<100;i++)assert.equal(actual.photoFormat.format,'jxl');assert.equal(writes,0);
 actual.photoFormat.set('jxl');for(const format of['png','gif','jpeg'])assert.throws(()=>actual.photoFormat.set(format),/Unsupported/);assert.equal(writes,0);assert.equal(stored,'gif');assert.equal(pageFormat.format,'jxl');
});
test('the dialog\'s Toyz and Transparent boxes cross the same way: the worker starts from the page\'s stored boxes and a change in the worker is stored by the page',async()=>{
 const {BROWSER_PHOTO_TOYS_KEY,BROWSER_PHOTO_TRANSPARENT_KEY,BROWSER_PHOTO_NAME_TAGS_KEY,BROWSER_PHOTO_FORMAT_KEY}=await import('../../web/petz/browser-photo-format-settings.js');
 const values=new Map([[BROWSER_PHOTO_TOYS_KEY,'false']]),writes=[],pageFormat=createBrowserPhotoFormatSettings({storage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>{values.set(k,v);writes.push([k,v]);}}});
 assert.deepEqual(pageFormat.snapshot(),{[BROWSER_PHOTO_TOYS_KEY]:'false',[BROWSER_PHOTO_TRANSPARENT_KEY]:'false',[BROWSER_PHOTO_NAME_TAGS_KEY]:'false'});
 const host=read('browser-native-application-host.js'),worker=read('browser-native-application-worker.js');
 assert.ok(host.includes("photoOptions:photoFormat?.snapshot?.()??null,"),'the page hands its boxes to the worker');assert.ok(host.includes("case 'photoFormat':photoFormat?.store(data.key,data.v);break;"));
 const line=worker.split(/\r?\n/).find(l=>l.includes('const photoFormat=createBrowserPhotoFormatSettings('));assert.ok(line);
 // The worker's own line, run with what the page sent and a post that reaches the page's owner as the host does.
 const posts=[],make=new Function('createBrowserPhotoFormatSettings','photoStored','photoPreference','post',line+String.fromCharCode(10)+'return photoFormat;');
 const inWorker=make(createBrowserPhotoFormatSettings,pageFormat.snapshot(),pageFormat.format,m=>{posts.push(m);pageFormat.store(m.key,m.v);});
 assert.deepEqual([inWorker.format,inWorker.toys,inWorker.transparent],['jxl',false,false]);assert.deepEqual(writes,[]);
 inWorker.setToys(true);inWorker.setTransparent(true);inWorker.set('jxl');
 assert.deepEqual(posts,[{k:'photoFormat',v:'true',key:BROWSER_PHOTO_TOYS_KEY},{k:'photoFormat',v:'true',key:BROWSER_PHOTO_TRANSPARENT_KEY}]);
 assert.deepEqual([pageFormat.toys,pageFormat.transparent,pageFormat.format],[true,true,'jxl']);assert.deepEqual(writes,[[BROWSER_PHOTO_TOYS_KEY,'true'],[BROWSER_PHOTO_TRANSPARENT_KEY,'true']]);
 assert.deepEqual([make(createBrowserPhotoFormatSettings,null,'bmp',()=>{}).format,make(createBrowserPhotoFormatSettings,null,'bmp',()=>{}).toys],['jxl',true],'an older page that sends no boxes');
 // The Name tags box crosses the same way, both ways.
 assert.equal(inWorker.nameTags,false);inWorker.setNameTags(true);
 assert.deepEqual(posts.at(-1),{k:'photoFormat',v:'true',key:BROWSER_PHOTO_NAME_TAGS_KEY});assert.equal(pageFormat.nameTags,true);assert.deepEqual(writes.at(-1),[BROWSER_PHOTO_NAME_TAGS_KEY,'true']);
 assert.equal(make(createBrowserPhotoFormatSettings,pageFormat.snapshot(),pageFormat.format,()=>{}).nameTags,true,'a worker started later takes the page\'s stored box');
 assert.equal(make(createBrowserPhotoFormatSettings,null,'bmp',()=>{}).nameTags,false);
});
