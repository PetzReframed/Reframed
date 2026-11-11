import {createBrowserPhotoFormatSettings} from './browser-photo-format-settings.js';
// Dedicated worker that owns one native Application, its message queue, timers
// and native drawing. Page objects (the game container, its document and
// window, option storage, the viewport) are synchronous remote proxies; the page
// presents canvases and forwards events. See browser-native-application-host.js.
import {connectBrowserWorkerPage} from './browser-worker-bridge.js';
import {openBrowserNativePetStorage} from './browser-native-pet-storage.js';
import {loadNativeApplicationPayload} from './native-application-loader.js';
import {createBrowserFrameRateSetting} from './browser-frame-rate-setting.js';
import {createBrowserLanguageSettings} from './browser-language-settings.js';
import {createBrowserPetAutosaveSettings} from './browser-pet-autosave-settings.js';
import {createBrowserRateOverlaySetting} from './browser-rate-overlay.js';
import {createBrowserVoiceFeedbackSetting,createBrowserWeatherFastSetting,createBrowserPigsBunniesSetting,createBrowserNeglectOfflineSetting,createBrowserNeglectPutAwaySetting} from './browser-general-options-extension.js';

let bridge=null,application=null,snapshotTimer=0,frameRate=null;
const closeRequests=new Map();let nextCloseRequest=1;
const pictureRequests=new Map();let nextPictureRequest=1;
const post=(message,transfer=[])=>self.postMessage(message,transfer);
const failure=error=>({m:String(error?.message??error),n:error?.name??'Error',s:String(error?.stack??''),...(Number.isInteger(error?.nativeCode)?{nativeCode:error.nativeCode}:{})});
function publishSnapshot(){if(application)post({k:'snapshot',v:JSON.parse(JSON.stringify(application.snapshot()))});}
let failureReported=false;
function reportRuntimeFailure(error){
 if(failureReported)return;failureReported=true;
 if(snapshotTimer){clearInterval(snapshotTimer);snapshotTimer=0;}
 // Keep the original failure report even if a damaged owner cannot be sampled.
 try{publishSnapshot();}catch{}
 post({k:'failure',e:failure(error)});
}
function fatalRuntimeFailure(error){
 if(failureReported)return;
 if(snapshotTimer){clearInterval(snapshotTimer);snapshotTimer=0;}
 try{if(typeof application?.fail==='function'){application.fail(error);return;}application?.stop();}catch{}
 reportRuntimeFailure(error);
}


async function create({buffer,roots,locale='en',photoFormat:photoPreference='png',petAutosave:autosavePreferences,uiConfiguration,storageNamespace,helpMenu,frameRate:fps=60,rateOverlay:overlay=false,voiceFeedback:feedback=true,weatherFast:fast=true,pigsBunnies:pigs=false,neglectOffline:protect=false,neglectPutAway:protectPutAway=false}){
 bridge=connectBrowserWorkerPage({buffer,roots,post});
 const {container,optionStorage,audioContext,viewport}=bridge;
 // General Options' Presentation FPS changes the frame rate here; the page persists it and presents with it.
 frameRate=createBrowserFrameRateSetting({defaultFps:fps});frameRate.subscribe(value=>post({k:'frameRate',v:value}));
 // General Options' FPS / TPS overlay switch (port setting): the page persists it and shows the overlay.
 const rateOverlay=createBrowserRateOverlaySetting({storage:{getItem:()=>String(overlay===true),setItem(){}}});rateOverlay.subscribe(value=>post({k:'rateOverlay',v:value}));
 // Its voice command feedback switch (port setting, on by default): the page persists it and shows the feedback.
 const voiceFeedback=createBrowserVoiceFeedbackSetting({storage:{getItem:()=>String(feedback!==false),setItem(){}}});voiceFeedback.subscribe(value=>post({k:'voiceFeedback',v:value}));
 // Its fast weather switch (port setting, on by default): the page persists it; the game here applies it.
 const weatherFast=createBrowserWeatherFastSetting({storage:{getItem:()=>String(fast!==false),setItem(){}}});weatherFast.subscribe(value=>post({k:'weatherFast',v:value}));
 const pigsBunnies=createBrowserPigsBunniesSetting({storage:{getItem:()=>String(pigs===true),setItem(){}}});pigsBunnies.subscribe(value=>post({k:'pigsBunnies',v:value}));
 const neglectOffline=createBrowserNeglectOfflineSetting({storage:{getItem:()=>String(protect===true),setItem(){}}});neglectOffline.subscribe(value=>post({k:'neglectOffline',v:value}));
 const neglectPutAway=createBrowserNeglectPutAwaySetting({storage:{getItem:()=>String(protectPutAway===true),setItem(){}}});neglectPutAway.subscribe(value=>post({k:'neglectPutAway',v:value}));
 // Cached local preference; only explicit writes cross to the page's persistent owner.
 const photoFormat=createBrowserPhotoFormatSettings({storage:{getItem:()=>photoPreference,setItem:(_key,value)=>post({k:'photoFormat',v:value})}});
 const language=createBrowserLanguageSettings({storage:{getItem:()=>locale,setItem:(_key,value)=>post({k:'language',v:value})}});
 const petAutosave=createBrowserPetAutosaveSettings();if(autosavePreferences)petAutosave.update(autosavePreferences);petAutosave.subscribe(value=>post({k:'petAutosave',v:value}));
 const [{createBrowserNativeApplication},payload,petStorage,playsceneStorage,photoStorage,uploadStorage]=await Promise.all([import('./browser-native-application.js'),loadNativeApplicationPayload({onProgress:progress=>post({k:'progress',v:progress})}),openBrowserNativePetStorage(),import('./browser-native-playscene-storage.js').then(m=>m.openBrowserNativePlaysceneStorage()),import('./browser-native-photo-storage.js').then(m=>m.openBrowserNativePhotoStorage()),import('./browser-native-upload-storage.js').then(m=>m.openBrowserNativeUploadStorage())]);
 post({k:'progress',v:{stage:'prepare'}});
 application=await createBrowserNativeApplication({language,photoFormat,petAutosave,onAutosaveStatus:status=>post({k:'autosaveStatus',v:status}),uiConfiguration,helpMenu,payload,container,optionStorage,audioContext,petStorage,playsceneStorage,photoStorage,uploadStorage,storageNamespace,frameRate,rateOverlay,voiceFeedback,weatherFast,pigsBunnies,neglectOffline,neglectPutAway,framePresenter:bridge.presenter({interpolation:uiConfiguration?.frameInterpolation}),
  viewport:()=>viewport(),
  onFailure:reportRuntimeFailure,
  onCloseRequest:request=>{const id=nextCloseRequest++;closeRequests.set(id,request);post({k:'closeRequest',i:id});},
  // File > Import From > Petz 5... (port): the page owns the file picker.
  onImportRequest:()=>post({k:'importPet'}),
  onPlayerFilesRequest:kind=>post({k:'playerFiles',v:kind}),
  onPictureRequest:intent=>new Promise((resolve,reject)=>{const id=nextPictureRequest++;pictureRequests.set(id,{resolve,reject});post({k:'pictureRequest',i:id,v:intent});}),
  // Import From's GetOpenFileNameA: the page's file picker answers {name,bytes,mtime} or null.
  onOpenFileRequest:intent=>new Promise((resolve,reject)=>{const id=nextPictureRequest++;pictureRequests.set(id,{resolve,reject});post({k:'openFileRequest',i:id,v:intent});}),
  onFileDownload:({name,bytes})=>post({k:'fileDownload',v:{name,bytes}}),
  onOptionsRequest:kind=>post({k:'options',v:kind}),
  onHelpMenuRequest:item=>post({k:'helpMenu',v:item}),
  onJukeboxRequest:value=>post({k:'jukebox',v:value}),
  onRehomeRequest:kind=>post({k:'rehome',v:kind}),
  onRehomeConfirm:()=>new Promise((resolve,reject)=>{const id=nextPictureRequest++;pictureRequests.set(id,{resolve,reject});post({k:'rehomeConfirm',i:id});}),
  onSceneLoad:load=>post({k:'sceneLoad',v:load}),
  // WinHelpA (Help > Help...): the page owns the help viewer window.
  onHelpRequest:request=>post({k:'help',v:request})});
 // Same inspection surface as the page's applicationSession.runtime (owners).
 self.nativeApplicationRuntime=application;
 // Options > Game Speed runs here (the menu is in the worker); the page presenter needs the speed for its in-between phases.
 application.gameSpeed.subscribe(value=>post({k:'gameSpeed',v:value}));
 snapshotTimer=setInterval(publishSnapshot,50);
}

const commands={
 create,
 setFrameRate:fps=>frameRate.set(fps),
 initialize:()=>application.initialize(),
 start:()=>application.start(),
 stop:()=>application.stop(),
 savePets:()=>application.savePets(),
 setTouchArrow:(code,held)=>application.setTouchArrow(code,held),
 jukeboxSnapshot:id=>application.jukebox.snapshot(id),
 jukeboxCommand:(id,action,index)=>application.jukebox.command(id,action,index),
 soundSnapshot:()=>application.soundOptions.snapshot(),
 soundApply:value=>application.soundOptions.apply(value),
 hostSnapshot:()=>application.hostOptions.snapshot(),
 hostApply:value=>application.hostOptions.apply(value),
 cheatSnapshot:()=>application.cheatOptions.snapshot(),
 cheatApply:value=>application.cheatOptions.apply(value),
 // Rehoming (port addition, native-adoption-rehome.js): pet files cross as base64 text.
 rehomeSnapshot:()=>application.rehoming.snapshot(),
 rehomeFile:id=>application.rehoming.file(id),
 rehomeSurrender:id=>application.rehoming.surrender(id),
 rehomeVisit:text=>application.rehoming.visit(text),
 rehomeVisitor:()=>application.rehoming.visitor(),
 rehomeSendHome:()=>application.rehoming.sendHome(),
 rehomeForget:()=>application.rehoming.forget(),
 // Voice commands (port addition, off by default): one word per update, see native-voice-recognition.js.
 voiceEnable:value=>application.voiceOptions.enable(value),
 voiceDisable:()=>application.voiceOptions.disable(),
 voiceWords:value=>application.voiceOptions.words(value),
 voiceSnapshot:()=>application.voiceOptions.snapshot(),
 debug:name=>{if(!['status','pause','resume','step','diagnosticsText'].includes(name))throw Error('Unknown debug operation.');return application.debugOptions[name]();},
 close:async id=>{const request=id===null?null:closeRequests.get(id);try{return await application.close(request);}finally{closeRequests.delete(id);}},
 failCloseRequest:(id,error)=>{const request=closeRequests.get(id);closeRequests.delete(id);const failure=Object.assign(Error(error.m),{name:error.n});if(request)request.commands.fail(failure);else application.fail(failure);},
};

self.onmessage=async({data})=>{
 if(data.k==='pictureResult'||data.k==='openFileResult'||data.k==='rehomeConfirmResult'){const pending=pictureRequests.get(data.i);if(!pending)return;pictureRequests.delete(data.i);if(data.e)pending.reject(Object.assign(Error(data.e.m),{name:data.e.n}));else pending.resolve(data.v);return;}
 if(data.w!==undefined){bridge.dispatch(data);return;}
 if(data.k!=='command')return;
 try{const value=await commands[data.name](...data.args);bridge?.flush();publishSnapshot();post({k:'result',i:data.i,v:value===undefined?null:JSON.parse(JSON.stringify(value))});}
 catch(error){bridge?.flush();publishSnapshot();post({k:'result',i:data.i,e:failure(error)});}
};
self.addEventListener('error',event=>fatalRuntimeFailure(event.error??event.message));
self.addEventListener('unhandledrejection',event=>fatalRuntimeFailure(event.reason));
