import {createBrowserRehomeSetting} from '../shared/browser-online-options.js';
import {createBrowserPhotoFormatSettings} from './browser-photo-format-settings.js';
// Dedicated worker that owns one native Application, its message queue, timers
// and native drawing. Page objects (the game container, its document and
// window, option storage, the viewport) are synchronous remote proxies; the page
// presents canvases and forwards events. See browser-native-application-host.js.
import {connectBrowserWorkerPage} from './browser-worker-bridge.js';
import {limitBrowserPictureCodecSlots} from '../shared/browser-picture-codec-slots.js';
import {createBrowserBallzPoseLink} from './browser-ballz-pose-link.js';
import {openBrowserNativePetStorage} from './browser-native-pet-storage.js';
import {withNativeApplicationAssets} from './native-asset-store.js';
import {createBrowserFrameRateSetting} from './browser-frame-rate-setting.js';
import {createBrowserLanguageSettings} from './browser-language-settings.js';
import {createBrowserPetAutosaveSettings} from './browser-pet-autosave-settings.js';
import {createBrowserRateOverlaySetting} from '../shared/browser-rate-overlay.js';
import {createBrowserGpuDrawingSetting,createBrowserVoiceFeedbackSetting,createBrowserBackupReminderSetting,createBrowserPigsBunniesSetting,createBrowserNeglectOfflineSetting,createBrowserNeglectPutAwaySetting,createBrowserCatsEatMiceSetting,createBrowserCatsEatFishSetting,createBrowserGrowWhileAwaySetting,createBrowserNameTagsSetting,createBrowserWidescreenPlayroomsSetting,createBrowserSkipIntroSetting} from './browser-general-options-extension.js';
import {createBrowserGameplaySettings} from './browser-general-options-extension.js';
import {showcaseOptions,showcasePetStore} from './desktop-showcase-storage.js';
import {caseTextRgb} from './browser-case-text-color.js';
import {readLocalSavedPet} from './browser-rehoming-pet-file.js';
import {browserStorageName} from '../shared/browser-storage-filename.js';
import {nativeUnixTime} from '../shared/browser-system-time.js';
import {PET_INSPECTION_MAX_BYTES} from './pet-save.js';

// File Manager verifies names and bytes. The trial's reader can only answer
// requests for loose textures explicitly included in this run.
async function prepareTrialFiles(files=[]){
 if(!Array.isArray(files)||files.length>32)throw Error('Invalid Playpen file list.');
 const breeds=[],textures=[],seen=new Set();
 if(files.length){
  const {checkLocalFile,loadLocalBreedTools}=await import('./browser-local-files-types.js');
  const {localFileKey}=await import('../shared/browser-local-files-store-core.js');
  await loadLocalBreedTools();
  let total=0;
  for(const file of files){
   const {folder,name,bytes}=file??{};
   if(!['catz','dogz','palettes','textures'].includes(folder)||typeof name!=='string'||
      !(bytes instanceof Uint8Array)||(total+=bytes.length)>32*1024*1024)throw Error('Invalid Playpen support file.');
   const key=localFileKey(folder,name);
   if(seen.has(key))throw Error('Duplicate Playpen file: '+name);
   seen.add(key);
   const copy=new Uint8Array(bytes);
   checkLocalFile(folder,name,copy);
   if(folder==='textures')textures.push({folder,name,key,size:copy.length,bytes:copy});
   else breeds.push({fileName:name,bytes:copy});
  }
 }
 return {
  open:()=>({read:key=>textures.find(file=>file.key===key)}),
  async catalog(payload){
   if(!breeds.length)return null;
   const {prepareNativeCustomBreeds}=await import('./native-custom-breeds.js');
   return prepareNativeCustomBreeds({payload,files:breeds});
  },
  async mount(catalog,runtime){
   const failed=catalog?.snapshot().failed[0];
   if(failed)throw Error('Could not load '+failed.fileName+' in the Playpen: '+failed.code);
   for(const file of textures){
    if(!(await (await runtime()).sync(file)).applied)throw Error('Could not mount '+file.name+' in the Playpen.');
   }
  }
 };
}

// The desktop workbench gives a separate worker one staged pet. Start from
// empty options and a private copy of that file, never the player's stores.
export async function prepareDesktopAssetTrial({desktopBuild,desktopAssetEditor,assetTrial,assetOverrides}){
 const pet=assetTrial?.pet;
 if(desktopBuild!==true||desktopAssetEditor!==true||!(pet?.bytes instanceof Uint8Array)||pet.bytes.length>PET_INSPECTION_MAX_BYTES)
  throw Error('An editor trial requires a staged desktop pet.');
 const bytes=new Uint8Array(pet.bytes),name=readLocalSavedPet(bytes).name+'.pet';
 if(pet.name!==name&&pet.name!==browserStorageName(name))throw Error('The staged filename does not match the pet.');
 const background=caseTextRgb(assetTrial.background);
 if(assetTrial.background!==undefined&&!background)throw Error('Expected a six-digit Test Pen background color.');
 const trialFiles=await prepareTrialFiles(assetTrial.files);
 const now=nativeUnixTime(Date.now());
 const petStorage=await showcasePetStore({loadFiles:()=>[{path:'C:\\Petz\\Adopted Petz\\'+name,bytes,id:'trial',stat:{ctime:now,mtime:now}}]});
 const optionStorage=showcaseOptions({length:0,getItem:()=>null});
 // Keep the allowlist small. In particular, desktop resources, mods, local
 // files and custom breeds would open additional stores at startup.
 return {petStorage,optionStorage,trialFiles,uiConfiguration:{desktopBuild,desktopAssetEditor,assetTrial:{pet,toy:assetTrial.toy,background},assetOverrides,
  skipPregame:true,assetDelivery:'rooms',assetBackground:false,frameInterpolation:'off',pigsBunnies:true,fps:20}};
}

let bridge=null,application=null,snapshotTimer=0,frameRate=null,backupReminders=null;
const closeRequests=new Map();let nextCloseRequest=1;
const pictureRequests=new Map();let nextPictureRequest=1;
const post=(message,transfer=[])=>self.postMessage(message,transfer);
// The pose drawing worker: the page starts it when asked and sends the port of the channel to it
// (browser-native-application-host.js). Its own report of an exception while drawing goes to the page (recovered).
const poseLink=createBrowserBallzPoseLink({request:()=>post({k:'poseWorker'}),onRecoveredError:recovered});
function spawnBallzDrawWorker(){
 return new Worker(new URL('./browser-ballz-draw-worker.js',import.meta.url),{type:'module'});
}
// A refusal of Cheat Options keeps the record of its sentence (said, browser-cheat-options.js), so that the page says it
// in its own words.
const failure=error=>({m:String(error?.message??error),n:error?.name??'Error',s:String(error?.stack??''),...(Number.isInteger(error?.nativeCode)?{nativeCode:error.nativeCode}:{}),...(error?.said?{said:JSON.parse(JSON.stringify(error.said))}:{})});
// An error the game recovered from (port addition), caught here while the game goes on: General Options > Game Speed's pause
// or resume refused, the pose drawing worker's own report, an asset deferral plan that failed. The page shows it in its
// calm report window (browser-native-application-host.js, onRecoveredError); the message carries the error's message,
// name and stack and where it was caught, no game state.
function recovered(error,where){post({k:'recovered',e:failure(error),w:String(where)});}
function publishSnapshot(){
 if(!application)return;
 const value=application.snapshot();
 // Healthy runtime diagnostics contain plain data. postMessage copies them to the page.
 const healthy=value.state==='initialized'&&value.loop?.fault===null&&value.loop.faulted===false&&value.messages?.faulted===false;
 post({k:'snapshot',v:healthy?value:JSON.parse(JSON.stringify(value))});
}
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


const importNativeApplication=()=>import('./browser-native-application.js');
async function create({pictureSlots,buffer,roots,locale='en',saveData,photoFormat:photoPreference='png',photoOptions:photoStored=null,petAutosave:autosavePreferences,uiConfiguration,storageNamespace,helpMenu,frameRate:fps=60,rateOverlay:overlay=false,gpuDrawing:gpu=null,voiceFeedback:feedback=true,backupReminders:reminders=true,pigsBunnies:pigs=false,neglectOffline:protect=true,neglectPutAway:protectPutAway=true,catsEatMice:mice=false,catsEatFish:fish=false,growWhileAway:growAway=false,nameTags:tagsOn=false,skipIntro:skip=false,widescreenPlayrooms:wide=true,gameplay:gameplayValues=null,rehomeEnabled=true,rehomeDefault,rehomeServer}){
 const trial=uiConfiguration?.assetTrial===undefined?null:await prepareDesktopAssetTrial(uiConfiguration);
 if(trial){
  uiConfiguration=trial.uiConfiguration;
  trialSession={uiConfiguration,started:false};
  skip=true;wide=false;pigs=true;fps=20;rehomeEnabled=false;rehomeServer=null;
 }
 if(uiConfiguration?.desktopResources===true){globalThis.__REFRAMED_DESKTOP_RESOURCES__=true;globalThis.__REFRAMED_DESKTOP__=true;}
 if(pictureSlots!==undefined)limitBrowserPictureCodecSlots(pictureSlots);
 bridge=connectBrowserWorkerPage({buffer,roots,post,packFrameTransfers:true});
 const {container,audioContext,viewport}=bridge,optionStorage=trial?.optionStorage??bridge.optionStorage;
 // General Options' Presentation FPS changes the frame rate here; the page persists it and presents with it.
 frameRate=createBrowserFrameRateSetting({defaultFps:fps});frameRate.subscribe(value=>post({k:'frameRate',v:value}));
 // General Options' FPS / TPS overlay switch (port setting): the page persists it and shows the overlay.
 const rateOverlay=createBrowserRateOverlaySetting({storage:{getItem:()=>String(overlay===true),setItem(){}}});rateOverlay.subscribe(value=>post({k:'rateOverlay',v:value}));
 // Its Use GPU drawing switch (port setting): the page detects the GPU, persists the choice (true, false or null for
 // never chosen) and its presenter applies it.
 const gpuDrawing=createBrowserGpuDrawingSetting({detect:()=>gpu?.available===true,storage:{getItem:()=>typeof gpu?.chosen==='boolean'?String(gpu.chosen):null,setItem:(_key,value)=>post({k:'gpuDrawing',v:value==='true'}),removeItem:()=>post({k:'gpuDrawing',v:null})}});
 // Its Backup reminders switch (port setting, on by default): the page persists it and shows the reminder, whose "Don't show this again" turns it off from there (setBackupReminders).
 backupReminders=createBrowserBackupReminderSetting({fallback:reminders});backupReminders.subscribe(v=>post({k:'backupReminders',v}));
 // Its voice command feedback switch (port setting, on by default): the page persists it and shows the feedback.
 const voiceFeedback=createBrowserVoiceFeedbackSetting({storage:{getItem:()=>String(feedback!==false),setItem(){}}});voiceFeedback.subscribe(value=>post({k:'voiceFeedback',v:value}));
 const pigsBunnies=createBrowserPigsBunniesSetting({initial:pigs});pigsBunnies.subscribe(value=>post({k:'pigsBunnies',v:value})); // {pig, bunny} (a boolean is both), as the page holds it
 const neglectOffline=createBrowserNeglectOfflineSetting({storage:{getItem:()=>String(protect===true),setItem(){}}});neglectOffline.subscribe(value=>post({k:'neglectOffline',v:value}));
 const neglectPutAway=createBrowserNeglectPutAwaySetting({storage:{getItem:()=>String(protectPutAway===true),setItem(){}}});neglectPutAway.subscribe(value=>post({k:'neglectPutAway',v:value}));
 // Behavior Options' switches (port settings, off by default; they and the two neglect ones above were General Options' in earlier builds):
 // Cats hunt and eat mice: the page persists it; the game here applies it.
 const catsEatMice=createBrowserCatsEatMiceSetting({storage:{getItem:()=>String(mice===true),setItem(){}}});catsEatMice.subscribe(value=>post({k:'catsEatMice',v:value}));
 const catsEatFish=createBrowserCatsEatFishSetting({storage:{getItem:()=>String(fish===true),setItem(){}}});catsEatFish.subscribe(value=>post({k:'catsEatFish',v:value}));
 // Petz grow up while game is closed: the page persists it; the game here read it when it started.
 const growWhileAway=createBrowserGrowWhileAwaySetting({storage:{getItem:()=>String(growAway===true),setItem(){}}});growWhileAway.subscribe(value=>post({k:'growWhileAway',v:value}));
 // General Options' Draw name tags on petz (port setting, off by default): the page persists it; the game here gives each frame its tags.
 const nameTags=createBrowserNameTagsSetting({storage:{getItem:()=>String(tagsOn===true),setItem(){}}});nameTags.subscribe(value=>post({k:'nameTags',v:value}));
 // General Options' Skip the intro (port setting, off by default): the page persists it; the game here reads it when it starts.
 const rehome=createBrowserRehomeSetting({fallback:rehomeEnabled,defaultServer:rehomeDefault,desktop:true});if(rehomeServer)rehome.setServerUrl(rehomeServer);workerRehomeSetting=rehome;
 const widescreenPlayrooms=createBrowserWidescreenPlayroomsSetting({fallback:wide});widescreenPlayrooms.subscribe(value=>post({k:'widescreenPlayrooms',v:value}));
 const skipIntro=createBrowserSkipIntroSetting({storage:{getItem:()=>String(skip===true),setItem(){}}});skipIntro.subscribe(value=>post({k:'skipIntro',v:value}));
 // General Options' Gameplay toggles (port settings): the page persists them; the game here reads them.
 const gameplay=createBrowserGameplaySettings({...(gameplayValues?{initial:gameplayValues}:{uiConfiguration}),onChange:(key,value)=>post({k:'gameplay',v:{key,value}})});
 // Cached local preference; only explicit writes cross to the page's persistent owner.
 const photoFormat=createBrowserPhotoFormatSettings({storage:{getItem:key=>photoStored?.[key]??photoPreference,setItem:(key,value)=>post({k:'photoFormat',v:value,key})}}); // the Toyz and Transparent boxes by their keys (photoStored), else the format
 const language=createBrowserLanguageSettings({storage:{getItem:()=>locale,setItem:(_key,value)=>post({k:'language',v:value})}});
 const petAutosave=createBrowserPetAutosaveSettings();if(autosavePreferences)petAutosave.update(autosavePreferences);petAutosave.subscribe(value=>post({k:'petAutosave',v:value}));
 application=await withNativeApplicationAssets({delivery:uiConfiguration?.assetDelivery,onProgress:progress=>post({k:'progress',v:progress}),onStatus:status=>post({k:'assetStatus',v:{state:status.state,room:status.room,percent:status.percent}}),onRecoveredError:recovered},async loading=>{
 const [{createBrowserNativeApplication},{payload,assets},petStorage,playsceneStorage,photoStorage,uploadStorage]=await Promise.all([
  importNativeApplication(),loading,...(trial?[trial.petStorage]:[openBrowserNativePetStorage(),
   import('./browser-native-playscene-storage.js').then(m=>m.openBrowserNativePlaysceneStorage()),
   import('../shared/browser-native-photo-storage.js').then(m=>m.openBrowserNativePhotoStorage()),
   import('./browser-native-upload-storage.js').then(m=>m.openBrowserNativeUploadStorage())])]);
 post({k:'progress',v:{stage:'prepare'}});
 const drawWorker=!trial&&typeof Worker==='function'&&typeof SharedArrayBuffer==='function'&&globalThis.navigator?.hardwareConcurrency>=4
  ?spawnBallzDrawWorker:null;
 return createBrowserNativeApplication({drawWorker,trialFiles:trial?.trialFiles,saveData,language,photoFormat,petAutosave,onAutosaveStatus:status=>post({k:'autosaveStatus',v:status}),uiConfiguration,helpMenu,payload,payloadOwned:true,assets,container,optionStorage,audioContext,petStorage,playsceneStorage,photoStorage,uploadStorage,storageNamespace,frameRate,rateOverlay,gpuDrawing,voiceFeedback,backupReminders,pigsBunnies,neglectOffline,neglectPutAway,skipIntro,widescreenPlayrooms,gameplay,rehome,catsEatMice,catsEatFish,growWhileAway,nameTags,framePresenter:bridge.presenter({interpolation:uiConfiguration?.frameInterpolation,poseWorker:poseLink}),
  foregroundWindowIndex:bridge.foregroundWindowIndex,
  viewport:mode=>mode===undefined?viewport():viewport(mode),
  onFailure:reportRuntimeFailure,
  onRecoveredError:recovered,
  onCloseRequest:request=>{const id=nextCloseRequest++;closeRequests.set(id,request);post({k:'closeRequest',i:id});},
  onSceneLoad:load=>post({k:'sceneLoad',v:load}),
  // Supplying onPictureRequest also mounts the player's picture library.
  ...(trial?{}:{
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
  onVaseSendRequest:value=>post({k:'vaseSend',v:value}),
  onRehomeConfirm:()=>new Promise((resolve,reject)=>{const id=nextPictureRequest++;pictureRequests.set(id,{resolve,reject});post({k:'rehomeConfirm',i:id});}),
  // WinHelpA (Help > Help...): the page owns the help viewer window.
  onHelpRequest:request=>post({k:'help',v:request})})});
 });
 // Same inspection surface as the page's applicationSession.runtime (owners).
 self.nativeApplicationRuntime=application;
 // General Options runs in the game worker. Send speed changes to the page presenter for its in-between frames.
 application.gameSpeed.subscribe(value=>post({k:'gameSpeed',v:value}));
 snapshotTimer=setInterval(publishSnapshot,50);
}

let workerRehomeSetting;
const commands={
 // Probe the same dynamic import as create(), before requesting assets, opening stores or starting timers.
 checkImports:async()=>({nativeApplication:typeof (await importNativeApplication()).createBrowserNativeApplication,
  constructed:application!==null}),
 setRehomeEnabled:value=>workerRehomeSetting.set(value),
 setRehomeServer:value=>workerRehomeSetting.setServerUrl(value),
 create,
 setFrameRate:fps=>frameRate.set(fps),
 setBackupReminders:value=>backupReminders.set(value===true),
 initialize:()=>application.initialize(),
 start:async()=>{
  application.start();
  if(!trialSession||trialSession.started)return;
  trialSession.started=true;
  const {setupAssetTrial}=await import('./browser-asset-trial.js');
  await setupAssetTrial(application,trialSession.uiConfiguration);
  return {ready:true};
 },
 stop:()=>application.stop(),
 savePets:()=>application.savePets(),
 saveOnLeave:hidden=>application.saveOnLeave(hidden),
 setWideRoom:(key,wings,revision,windowPixels)=>application.setWideRoom(key,wings,revision,windowPixels),
 setTouchArrow:(code,held)=>application.setTouchArrow(code,held),
 // The page's space for the Playpen may have changed (browser-native-stage.js): applied at the next update.
 stageChanged:()=>application.stageChanged(),
 switchRoomSet:(mode,data)=>application.switchRoomSet(mode,data),
 jukeboxSnapshot:id=>application.jukebox.snapshot(id),
 jukeboxCommand:(id,action,index)=>application.jukebox.command(id,action,index),
 soundSnapshot:()=>application.soundOptions.snapshot(),
 soundApply:value=>application.soundOptions.apply(value),
 keybindSnapshot:()=>application.keybindOptions.snapshot(),
 keybindApply:value=>application.keybindOptions.apply(value),
 hostSnapshot:()=>application.hostOptions.snapshot(),
 hostApply:value=>application.hostOptions.apply(value),
 behaviorSnapshot:()=>application.behaviorOptions.snapshot(),
 behaviorApply:value=>application.behaviorOptions.apply(value),
 hexSnapshot:()=>application.hexOptions.snapshot(),
 hexApply:value=>application.hexOptions.apply(value),
 mutationSnapshot:()=>application.mutationOptions.snapshot(),
 mutationApply:value=>application.mutationOptions.apply(value),
 cheatSnapshot:()=>application.cheatOptions.snapshot(),
 cheatApply:value=>application.cheatOptions.apply(value),
 cheatHostStatus:()=>application.cheatOptions.hostStatus(),
 breedSnapshot:()=>application.breedOptions.snapshot(),
 breedApply:value=>application.breedOptions.apply(value),
 // Tools > Editor (port addition, browser-pet-editor-options.js): a template pet's file, the preview's resources and the
 // bytes Put back into the game answers cross as transferred bytes.
 petEditorSnapshot:()=>application.petEditor.snapshot(),
 petEditorTemplate:value=>application.petEditor.template(value),
 petEditorPreview:value=>application.petEditor.preview(value),
 petEditorAdopt:value=>application.petEditor.adopt(value),
 petEditorReplace:value=>application.petEditor.replace(value),
 // Rehoming (port addition, native-adoption-rehome.js): pet files cross as base64 text.
 rehomeSnapshot:()=>application.rehoming.snapshot(),
 rehomeFile:id=>application.rehoming.file(id),
 rehomeDescribe:pet=>application.rehoming.describe(pet),
 rehomeSurrender:id=>application.rehoming.surrender(id),
 rehomeVisit:text=>application.rehoming.visit(text),
 rehomeVisitor:()=>application.rehoming.visitor(),
 rehomeSendHome:()=>application.rehoming.sendHome(),
 rehomeForget:()=>application.rehoming.forget(),
 // Vase send (port addition, native-vase-send.js): the page's room list answers with the chosen room.
 vaseSendMove:(token,name)=>application.vaseSend.move(token,name),
 // Local Files (port addition, browser-local-files-runtime.js): the page's window asks what the game holds.
 localFilesSnapshot:()=>application.localFiles.snapshot(),
 localFilesPetSounds:()=>application.localFiles.petSounds(),
 localFilesPreviewSound:(id,name)=>application.localFiles.previewSound(id,name),
 localFilesSetPetSounds:value=>application.localFiles.setPetSounds(value),
 localFilesRehomeAppearance:value=>application.localFiles.rehomeAppearance(value),
 localFilesItemPalette:(folder,file,name,added)=>application.localFiles.itemPalette(folder,file,name,added),
 localFilesHexApply:(name,value,key)=>application.localFiles.hexApply(name,value,key),
 pictureGalleryFrames:()=>application.pictureGallery.frames(),
 pictureGalleryReferences:()=>application.pictureGallery.references(),
 pictureGalleryPut:request=>application.pictureGallery.put(request),
 pictureGalleryRemovePicture:request=>application.pictureGallery.removePicture(request),
 pictureGalleryRemovePhoto:request=>application.pictureGallery.removePhoto(request),
 localFilesSync:entry=>application.localFiles.sync(entry),
 // Its Skinz folder's check box (the Case's skin): Select Skinz's own command, answered with the ticked skin.
 localFilesButtonColors:colors=>application.localFiles.buttonColors(colors),
 localFilesSkin:request=>application.localFiles.skin(request),
 localFilesSwitch:request=>application.localFiles.switch(request),
 localFilesPlayscene:(action,request)=>application.localFiles.playscene(action,request),
 localFilesPets:(action,request)=>application.localFiles.pets(action,request),
 // Voice commands (port addition, off by default): one word per update, see native-voice-recognition.js.
 voiceEnable:value=>application.voiceOptions.enable(value),
 voiceDisable:()=>application.voiceOptions.disable(),
 voiceWords:value=>application.voiceOptions.words(value),
 voiceSnapshot:()=>application.voiceOptions.snapshot(),
 debug:(name,...args)=>{if(!['status','pause','resume','step','diagnosticsText','setGeometry'].includes(name))throw Error('Unknown debug operation.');return application.debugOptions[name](...args);},
 close:async id=>{const request=id===null?null:closeRequests.get(id);try{return await application.close(request);}finally{closeRequests.delete(id);}},
 failCloseRequest:(id,error)=>{const request=closeRequests.get(id);closeRequests.delete(id);const failure=Object.assign(Error(error.m),{name:error.n});if(request)request.commands.fail(failure);else application.fail(failure);},
};

let trialSession=null;
const trialCommands=new Set(['initialize','start','stop','close','failCloseRequest','stageChanged','setTouchArrow']);
self.onmessage=async({data})=>{
 if(data.k==='posePort'){poseLink.attach(data.port);return;}
 if(data.k==='pictureResult'||data.k==='openFileResult'||data.k==='rehomeConfirmResult'){const pending=pictureRequests.get(data.i);if(!pending)return;pictureRequests.delete(data.i);if(data.e)pending.reject(Object.assign(Error(data.e.m),{name:data.e.n}));else pending.resolve(data.v);return;}
 if(data.w!==undefined){bridge.dispatch(data);return;}
 if(data.k!=='command')return;
 try{
  if(trialSession&&!trialCommands.has(data.name))throw Error('Unavailable in the editor test pen.');
  const value=await commands[data.name](...data.args);bridge?.flush();publishSnapshot();
  if((data.name==='localFilesPlayscene'||data.name==='localFilesPets')&&data.args[0]==='read'&&value?.ok===true&&value.bytes instanceof Uint8Array){
   // Both file readers return a private fileBytes() snapshot. If a provider
   // returns a window or shared storage, give the page only that byte range.
   const {bytes,...metadata}=value,buffer=bytes.buffer;
   const file=buffer instanceof ArrayBuffer&&!buffer.resizable&&bytes.byteOffset===0&&bytes.byteLength===buffer.byteLength?bytes:new Uint8Array(bytes);
   post({k:'result',i:data.i,v:{...JSON.parse(JSON.stringify(metadata)),bytes:file}},[file.buffer]);
  }else if(data.name==='localFilesPreviewSound'&&value instanceof Uint8Array){
   // cleanLocalWave builds a fresh WAV. JSON would turn its bytes into numbered properties.
   post({k:'result',i:data.i,v:value},[value.buffer]);
  }else if(data.name==='petEditorTemplate'&&value?.made?.bytes instanceof Uint8Array){
   const {made:{bytes,...made},...rest}=value,file=new Uint8Array(bytes);
   post({k:'result',i:data.i,v:{...JSON.parse(JSON.stringify(rest)),made:{...JSON.parse(JSON.stringify(made)),bytes:file}}},[file.buffer]);
  }else if(data.name==='petEditorReplace'&&value?.replaced?.bytes instanceof Uint8Array){
   const {replaced:{bytes},...rest}=value,file=new Uint8Array(bytes);
   post({k:'result',i:data.i,v:{...JSON.parse(JSON.stringify(rest)),replaced:{bytes:file}}},[file.buffer]);
  }else if(data.name==='petEditorPreview'&&Array.isArray(value?.resources)){
   // Each array is a copy made for this answer (browser-pet-editor-tool.js), so its buffer can move; a view of a
   // larger buffer is copied first, as the file readers' answers are above.
   const own=bytes=>!(bytes instanceof Uint8Array)?null:bytes.buffer instanceof ArrayBuffer&&!bytes.buffer.resizable&&
    bytes.byteOffset===0&&bytes.byteLength===bytes.buffer.byteLength?bytes:new Uint8Array(bytes),buffers=new Set();
   const answer={...JSON.parse(JSON.stringify({...value,module:null,resources:[]})),module:own(value.module),
    resources:value.resources.map(({type,name,bytes})=>({type,name,bytes:bytes.map(own)}))};
   for(const bytes of [answer.module,...answer.resources.flatMap(row=>row.bytes)])if(bytes)buffers.add(bytes.buffer);
   post({k:'result',i:data.i,v:answer},[...buffers]);
  }else post({k:'result',i:data.i,v:value===undefined?null:JSON.parse(JSON.stringify(value))});
 }
 catch(error){bridge?.flush();publishSnapshot();post({k:'result',i:data.i,e:failure(error)});}
};
self.addEventListener('error',event=>fatalRuntimeFailure(event.error??event.message));
self.addEventListener('unhandledrejection',event=>fatalRuntimeFailure(event.reason));
