import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL('../web/'+n,import.meta.url),'utf8');
import {createBrowserPhotoFormatSettings} from '../web/browser-photo-format-settings.js';
import {createBrowserLanguageSettings} from '../web/browser-language-settings.js';
import {createBrowserBallzPoseLink} from '../web/browser-ballz-pose-link.js';
test('actual host and worker transport cached photo format and subsequent change/Cancel to page owner',async()=>{
 let receive,payload,worker,stored='gif',writes=0;const pageFormat=createBrowserPhotoFormatSettings({storage:{getItem:()=>stored,setItem:(_k,v)=>{stored=v;writes++;}}});
 const hostSource=read('browser-native-application-host.js').slice(read('browser-native-application-host.js').indexOf('export async function createBrowserNativeApplicationWorker')).replace('export async function','async function').replace("new URL('./browser-native-application-worker.js',import.meta.url)","'worker.js'");
 const hostFactory=new Function('browserNativeApplicationWorkerAvailable','connectBrowserPageWorker',hostSource+';return createBrowserNativeApplicationWorker;')(()=>true,({onMessage})=>{receive=onMessage;return{buffer:{},roots:{},presenter:{}};});
 class Worker{constructor(){worker=this;}postMessage(m){if(m.name==='create')payload=m.args[0];queueMicrotask(()=>receive({k:'result',i:m.i,v:true}));}terminate(){}}
 await hostFactory({container:{ownerDocument:{defaultView:{Worker}}},optionStorage:{getItem(){}},audioContext:{},viewport:()=>({}),photoFormat:pageFormat});assert.equal(payload.photoFormat,'gif');assert.equal(writes,0);
 let source=read('browser-native-application-worker.js');source=source.slice(source.indexOf('async function create('),source.indexOf('const commands='));
 const start=source.indexOf(' const [{createBrowserNativeApplication},{payload,assets},petStorage,playsceneStorage,photoStorage,uploadStorage]=await Promise.all('),end=source.indexOf(" post({k:'progress',v:{stage:'prepare'}});",start);assert.ok(start>0&&end>start);
 source=source.slice(0,start)+" const [{createBrowserNativeApplication},{payload,assets},petStorage,playsceneStorage,photoStorage,uploadStorage]=dependencies;"+source.slice(end);
 let actual;const setting=()=>({subscribe(){},update(){}}),deps=[{createBrowserNativeApplication:async o=>{actual=o;return{gameSpeed:{subscribe(){}}};}},{payload:{}},{},{},{},{}];
 const names=['connectBrowserWorkerPage','createBrowserLanguageSettings','createBrowserPhotoFormatSettings','createBrowserFrameRateSetting','createBrowserRateOverlaySetting','createBrowserGpuDrawingSetting','createBrowserVoiceFeedbackSetting','createBrowserWeatherFastSetting','createBrowserPigsBunniesSetting','createBrowserNeglectOfflineSetting','createBrowserNeglectPutAwaySetting','createBrowserCatsEatMiceSetting','createBrowserPetAutosaveSettings','poseLink','dependencies','post','self','setInterval'];
 const create=new Function(...names,'let bridge,application,frameRate,snapshotTimer;const publishSnapshot=()=>{};const reportRuntimeFailure=e=>{throw e;};'+source+';return create;')(()=>({container:{},optionStorage:{getItem(){assert.fail('remote preference read');}},viewport(){},presenter(){}}),createBrowserLanguageSettings,createBrowserPhotoFormatSettings,...Array(10).fill(setting),createBrowserBallzPoseLink(),deps,m=>{if(m.k==='photoFormat')receive(m);},{},()=>0);
 await create(payload);assert.equal(actual.photoFormat.format,'gif');for(let i=0;i<100;i++)assert.equal(actual.photoFormat.format,'gif');assert.equal(writes,0);
 actual.photoFormat.set('png');assert.equal(writes,1);assert.equal(stored,'png');assert.equal(pageFormat.format,'png');actual.photoFormat.set('gif');assert.equal(writes,2);assert.equal(stored,'gif');assert.equal(pageFormat.format,'gif');assert.throws(()=>actual.photoFormat.set('jpeg'),/Unsupported/);assert.equal(writes,2);
});
test('the dialog\'s Toyz and Transparent boxes cross the same way: the worker starts from the page\'s stored boxes and a change in the worker is stored by the page',async()=>{
 const {BROWSER_PHOTO_TOYS_KEY,BROWSER_PHOTO_TRANSPARENT_KEY,BROWSER_PHOTO_FORMAT_KEY}=await import('../web/browser-photo-format-settings.js');
 const values=new Map([[BROWSER_PHOTO_TOYS_KEY,'false']]),writes=[],pageFormat=createBrowserPhotoFormatSettings({storage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>{values.set(k,v);writes.push([k,v]);}}});
 assert.deepEqual(pageFormat.snapshot(),{[BROWSER_PHOTO_TOYS_KEY]:'false',[BROWSER_PHOTO_TRANSPARENT_KEY]:'false'});
 const host=read('browser-native-application-host.js'),worker=read('browser-native-application-worker.js');
 assert.ok(host.includes("photoOptions:photoFormat?.snapshot?.()??null,"),'the page hands its boxes to the worker');assert.ok(host.includes("case 'photoFormat':photoFormat?.store(data.key,data.v);break;"));
 const line=worker.split(/\r?\n/).find(l=>l.includes('const photoFormat=createBrowserPhotoFormatSettings('));assert.ok(line);
 // The worker's own line, run with what the page sent and a post that reaches the page's owner as the host does.
 const posts=[],make=new Function('createBrowserPhotoFormatSettings','photoStored','photoPreference','post',line+String.fromCharCode(10)+'return photoFormat;');
 const inWorker=make(createBrowserPhotoFormatSettings,pageFormat.snapshot(),pageFormat.format,m=>{posts.push(m);pageFormat.store(m.key,m.v);});
 assert.deepEqual([inWorker.format,inWorker.toys,inWorker.transparent],['jxl',false,false]);assert.deepEqual(writes,[]);
 inWorker.setToys(true);inWorker.setTransparent(true);inWorker.set('gif');
 assert.deepEqual(posts,[{k:'photoFormat',v:'true',key:BROWSER_PHOTO_TOYS_KEY},{k:'photoFormat',v:'true',key:BROWSER_PHOTO_TRANSPARENT_KEY},{k:'photoFormat',v:'gif',key:BROWSER_PHOTO_FORMAT_KEY}]);
 assert.deepEqual([pageFormat.toys,pageFormat.transparent,pageFormat.format],[true,true,'gif']);assert.deepEqual(writes,[[BROWSER_PHOTO_TOYS_KEY,'true'],[BROWSER_PHOTO_TRANSPARENT_KEY,'true'],[BROWSER_PHOTO_FORMAT_KEY,'gif']]);
 assert.deepEqual([make(createBrowserPhotoFormatSettings,null,'bmp',()=>{}).format,make(createBrowserPhotoFormatSettings,null,'bmp',()=>{}).toys],['bmp',true],'an older page that sends no boxes');
});
