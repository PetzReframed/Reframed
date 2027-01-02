// Page side of the worker-hosted native Application (see
// browser-native-application-worker.js). The page keeps the real DOM, audio
// output and option storage; the worker reaches them through synchronous
// remote calls. Canvas pixels arrive as bitmaps and are shown by the frame
// presenter at the next animation frame. snapshot() returns the worker's most
// recent published snapshot (at most about one update old).
import {createBrowserRemoteChannelBuffer,createBrowserRemotePageChannel,browserRemoteChannelAvailable,createBrowserRemoteSharedWord,BROWSER_REMOTE_FOCUS_WORD} from './browser-remote-channel.js';
import {createBrowserRemotePageObjects} from './browser-remote-objects.js';
import {createBrowserFrameDisplay} from './browser-frame-display.js';
import {applyBrowserFrameWrites} from './browser-frame-writes.js';
import {createBallzScenePoseReceiver} from './browser-scene-display-list.js';
import {createBrowserPageSound,mirrorBrowserAudioState} from './browser-remote-audio.js';
import {createBrowserBallzPoseWorker} from './browser-ballz-pose-link.js';
import {browserPictureKeepSlots} from '../shared/browser-picture-codec-slots.js';
import {browserGameplayValues} from './browser-general-options-extension.js';

export const browserNativeApplicationWorkerAvailable=view=>browserRemoteChannelAvailable(view)&&typeof view.Worker==='function'&&typeof view.OffscreenCanvas==='function';

// Called once on the page for each native foreground query. Window order comes
// from its worker owner and activeElement is sampled after prior bridge writes.
export function browserForegroundWindowIndex(container,elements){
 const active=container.ownerDocument.activeElement;
 return elements.findIndex(element=>element===active||element.contains?.(active));
}

// Counts the changes of the document's focused element in a shared word, so the worker asks which window is in
// front only after a change (browser-worker-bridge.js). An element removed while it has the focus loses it without
// an event, so the returned refresh also runs whenever the page hears from the worker.
export function mirrorBrowserFocus(document,word){
 let active=document.activeElement;
 const refresh=()=>{if(document.activeElement!==active){active=document.activeElement;word.write(word.read()+1);}};
 document.addEventListener('focusin',refresh,true);document.addEventListener('focusout',refresh,true);
 return Object.assign(refresh,{stop(){document.removeEventListener('focusin',refresh,true);document.removeEventListener('focusout',refresh,true);}});
}

// Serves a worker's page calls and presents its canvases. roots maps names to
// page objects the worker receives as proxies (connectBrowserWorkerPage);
// onMessage receives the worker's other messages. gpuDrawing: the presenter's Use GPU drawing setting; the
// worker's General Options gets whether a GPU was detected and the stored choice, and sends back each new choice.
// poses: whether the game shows in-between poses; the pose drawing worker (browser-ballz-pose-link.js) is then
// started, where the page allows it, when the game worker asks for it ({k:'poseWorker'}): the game worker gets one
// port of a channel to it, the pose worker the other, and the poses it draws come to this page's presenter.
export function connectBrowserPageWorker({view,worker,roots,onMessage=()=>{},gpuDrawing=null,poses=false}){
 const buffer=createBrowserRemoteChannelBuffer(),presenter=createBrowserFrameDisplay(view,{gpuDrawing}),publications=new Map(),copies=new Map(),unpackScenePose=typeof createBallzScenePoseReceiver==='function'?createBallzScenePoseReceiver():p=>p;let channel=null,refreshAudioState=null,refreshFocus=null;
 let poseWorker=null,poseAsked=false,disposed=false;
 function endPoseWorker(){const owned=poseWorker;poseWorker=null;owned?.terminate();}
 function dispose(){
  if(disposed)return;disposed=true;worker.onmessage=null;publications.clear();copies.clear();
  try{refreshFocus?.stop();refreshFocus=null;if(refreshAudioState!==null){roots.audioContext.removeEventListener('statechange',refreshAudioState);refreshAudioState=null;}}
  finally{try{endPoseWorker();}finally{presenter.dispose?.();}}
 }
 try{
 function startPoseWorker(){
  if(disposed||poseAsked||!poses)return;poseAsked=true;
  poseWorker=createBrowserBallzPoseWorker(view);if(!poseWorker)return;
  const pair=new view.MessageChannel();
  poseWorker.addEventListener('message',event=>{if(!disposed&&event.data?.k==='pose')presenter.submitPose(event.data);});
  poseWorker.postMessage({k:'port',port:pair.port2},[pair.port2]);worker.postMessage({k:'posePort',port:pair.port1},[pair.port1]);
 }
 const objects=createBrowserRemotePageObjects({view,nested:message=>channel.nested(message),isServing:()=>channel.serving,post:message=>worker.postMessage(message),awaitEvent:(sequence,timeout)=>channel.awaitEvent(sequence,timeout)});
 // The worker's releases of page objects share the frame FIFO (k:'release', browser-worker-bridge.js), after every
 // frame, poses and retire event that named the handle. A retire resolves only the received publication owner;
 // normal publications require a live remote handle.
 function publication(id){const visible=objects.object(id);publications.set(id,visible);return visible;}
 const emptyStyles=Object.freeze([]);
 // A frame of a worker canvas whose writes are recorded (browser-frame-writes.js, data.w): the page keeps that
 // canvas's pixels on a canvas of its own. A snapshot replaces them, a frame's writes are repeated on them, and
 // the frame presenter shows that canvas. Any other frame is shown from its own bitmap: every frame of a canvas
 // without a record, and the frames of a canvas whose updates rewrite most of it.
 function frameSource(visible,data){
  if(data.w===undefined)return data.b;
  let entry=copies.get(visible);
  if(data.b){
   const bitmap=data.b;
   try{
    if(!entry){
     const canvas=view.document.createElement('canvas');
     entry={canvas,context:canvas.getContext('2d')};
     copies.set(visible,entry);
    }
    const {canvas,context}=entry;
    if(canvas.width!==bitmap.width)canvas.width=bitmap.width;if(canvas.height!==bitmap.height)canvas.height=bitmap.height;
    context.globalCompositeOperation='copy';context.drawImage(bitmap,0,0);context.globalCompositeOperation='source-over';
   }finally{bitmap.close();}
  }else{
   if(!entry)throw Error('A frame came as its writes before a snapshot of its canvas.');
   applyBrowserFrameWrites(entry.context,data.w,view.ImageData);
  }
  return entry.canvas;
 }
 function overlay(record){
  const element=objects.object(record.element),styles=record.styles;
  return {...record,element,styles:styles===undefined||styles.length===0?emptyStyles:styles.map(([e,k,v])=>[objects.object(e),k,v])};
 }
 // The worker reads the AudioContext state from shared memory; it is refreshed
 // on statechange and whenever the page serves the worker.
 channel=createBrowserRemotePageChannel(buffer,{handle:(message,posted)=>{refreshAudioState?.();refreshFocus?.();return objects.handle(message,posted);}});
 worker.onmessage=({data,isTrusted})=>{
  if(disposed){if(data.k==='frame')data.b?.close?.();return;}
  if(data.k==='poke'){channel.serve();return;}
  refreshFocus?.();
  // A message the worker posted after leaving a posted slot message follows it.
  channel.drain();
  if(data.k==='frame'){const visible=publication(data.i);presenter.submit(visible,frameSource(visible,data),data.m,data.f,data.o?data.o.map(overlay):null,data.expectsPoses,isTrusted===true);}
  else if(data.k==='poses'){
   let hdr=data.p;
   const pets=hdr?.pets;
   if(Array.isArray(pets)){
    for(let i=0;i<pets.length;i++){
     const pet=pets[i];
     if(pet?.scenePose&&!pet.scenePose.luts){
      const unpacked=unpackScenePose(pet.scenePose);
      if(Object.isFrozen(pet)){
       if(hdr===data.p)hdr={...hdr,pets:pets.slice()};
       hdr.pets[i]={...pet,scenePose:unpacked};
      }else{
       pet.scenePose=unpacked;
      }
     }
    }
   }
   presenter.submitPoses(publication(data.i),hdr,true);
  }
  else if(data.k==='frameRetired'){const visible=publications.get(data.i);publications.delete(data.i);if(visible){copies.delete(visible);presenter.retire(visible);}}
  else if(data.k==='pose')presenter.submitPose(data.p);
  else if(data.k==='poseWorker')startPoseWorker();
  else if(data.k==='release')objects.handle({o:data.o},true);
  else onMessage(data);
 };
 const ids={};for(const [name,value] of Object.entries(roots))if(value!==undefined)ids[name]=objects.register(value);
 // Sound playback helpers for the worker's AudioContext (browser-remote-audio.js).
 if(ids.audioContext!==undefined&&ids.audioSound===undefined)ids.audioSound=objects.register(createBrowserPageSound());
 if(ids.audioContext!==undefined)refreshAudioState=mirrorBrowserAudioState(roots.audioContext,createBrowserRemoteSharedWord(buffer));
 if(ids.foregroundWindowIndex!==undefined)refreshFocus=mirrorBrowserFocus(roots.container.ownerDocument,createBrowserRemoteSharedWord(buffer,BROWSER_REMOTE_FOCUS_WORD));
 return {buffer,roots:ids,presenter,endPoseWorker,dispose};
 }catch(error){try{dispose();}catch{}throw error;}
}

export async function createBrowserNativeApplicationWorker({container,optionStorage,audioContext,onCloseRequest,onFailure,onRecoveredError=null,language=null,photoFormat=null,petLimit,petAutosave=null,onAutosaveStatus=()=>{},onProgress=()=>{},onAssetStatus=()=>{},onSceneLoad=()=>{},onImportRequest=null,onPlayerFilesRequest=null,onPictureRequest=null,onOpenFileRequest=null,onFileDownload=null,onHelpRequest=null,onOptionsRequest=null,onHelpMenuRequest=null,onJukeboxRequest=null,onRehomeRequest=null,onRehomeConfirm=null,onVaseSendRequest=null,helpMenu=null,viewport,frameRate=null,rateOverlay=null,gpuDrawing=null,voiceFeedback=null,backupReminders=null,pigsBunnies=null,horses=null,neglectOffline=null,neglectPutAway=null,catsEatMice=null,catsEatFish=null,growWhileAway=null,nameTags=null,skipIntro=null,widescreenPlayrooms=null,gameplay=null,rehome=null,uiConfiguration={},storageNamespace='petz-native.application.v1',signal,workerUrl=new URL('./browser-native-application-worker.js',import.meta.url)}={}){
 const view=container?.ownerDocument?.defaultView;
 if(!view||!browserNativeApplicationWorkerAvailable(view))throw Error('Worker Application requires a cross-origin isolated page with module workers and OffscreenCanvas.');
 if(!optionStorage?.getItem||!audioContext||typeof viewport!=='function')throw Error('Worker Application requires option storage, a caller-owned AudioContext and a viewport.');
 signal?.throwIfAborted();
 const worker=new view.Worker(workerUrl,{type:'module'});
 let latest={state:'prepared'},nextCommand=1,terminated=false;const results=new Map();
 // said: the record of a Cheat Options refusal's sentence (browser-native-application-worker.js failure), which the
 // Cheat Options window says in its own words.
 const error=e=>Object.assign(Error(e.m),{name:e.n,stack:e.s||undefined},Number.isInteger(e.nativeCode)?{nativeCode:e.nativeCode}:{},e.said?{said:e.said}:{});
 function fail(reason){if(terminated)return;latest={...latest,state:'failed'};for(const {reject}of results.values())reject(reason);results.clear();if(typeof onFailure==='function')onFailure(reason);else view.reportError(reason);}
 let bridge=null,unsubscribeFrameRate=null,unsubscribeReminders=null,unsubscribeRehome=null,unsubscribeRehomeServer=null,remindersFromWorker=false;
 const abort=()=>release(signal.reason);
 signal?.addEventListener('abort',abort,{once:true});
 function release(reason=Error('Worker Application has ended.')){
  signal?.removeEventListener('abort',abort);
  if(terminated)return;terminated=true;worker.onerror=null;worker.onmessage=null;
  for(const {reject}of results.values())reject(reason);results.clear();
  try{unsubscribeFrameRate?.();unsubscribeFrameRate=null;unsubscribeReminders?.();unsubscribeReminders=null;unsubscribeRehome?.();unsubscribeRehome=null;unsubscribeRehomeServer?.();unsubscribeRehomeServer=null;}
  finally{try{if(bridge?.dispose)bridge.dispose();else bridge?.endPoseWorker();}finally{worker.terminate();}}
 }
 try{
 bridge=connectBrowserPageWorker({view,worker,gpuDrawing,poses:(uiConfiguration?.frameInterpolation??'pose')==='pose',roots:{container,optionStorage,petLimit,viewport,audioContext,view,foregroundWindowIndex:elements=>browserForegroundWindowIndex(container,elements)},onMessage:data=>{if(terminated)return;
  switch(data.k){
   case 'snapshot':latest=data.v;break;
   case 'result':{const pending=results.get(data.i);results.delete(data.i);if(!pending)break;if(data.e)pending.reject(error(data.e));else pending.resolve(data.v);break;}
   case 'failure':fail(error(data.e));break;
   // An error the game worker caught while the game goes on (its recovered()): the page's calm report window.
   case 'recovered':onRecoveredError?.(error(data.e),data.w);break;
   case 'frameRate':frameRate?.set(data.v);break;
   case 'gameSpeed':bridge.presenter.setGameSpeed(data.v);break;
   case 'rateOverlay':rateOverlay?.set(data.v);break;
   case 'gpuDrawing':gpuDrawing?.choose(data.v);break;
   case 'language':language?.set(data.v);break;
   case 'photoFormat':photoFormat?.store(data.key,data.v);break;
   case 'backupReminders':remindersFromWorker=true;try{backupReminders?.set(data.v);}finally{remindersFromWorker=false;}break;
   case 'voiceFeedback':voiceFeedback?.set(data.v);break;
   case 'pigsBunnies':for(const which of ['pig','bunny'])pigsBunnies?.set(which,data.v?.[which]===true);break;
   case 'horses':horses?.set(data.v===true);break;
   case 'neglectOffline':neglectOffline?.set(data.v);break;
   case 'neglectPutAway':neglectPutAway?.set(data.v);break;
   case 'catsEatMice':catsEatMice?.set(data.v);break;
   case 'catsEatFish':catsEatFish?.set(data.v);break;
   case 'growWhileAway':growWhileAway?.set(data.v);break;
   case 'nameTags':nameTags?.set(data.v);break;
   case 'widescreenPlayrooms':widescreenPlayrooms?.set(data.v);break;
   case 'skipIntro':skipIntro?.set(data.v);break;
   case 'gameplay':gameplay?.[data.v?.key]?.set(data.v.value===true);break; // General Options > Gameplay: a toggle the game's window changed
   case 'petAutosave':petAutosave?.update(data.v);break;
   case 'autosaveStatus':onAutosaveStatus(data.v);break;
   case 'progress':onProgress(data.v);break;
   case 'assetStatus':onAssetStatus(data.v);break;
   case 'sceneLoad':
    if(data.v.roomFrame?.presented)bridge.presenter.afterPresent(()=>{if(!terminated)onSceneLoad(data.v);});
    else onSceneLoad(data.v);
    break;
   case 'importPet':onImportRequest?.();break;
   case 'playerFiles':onPlayerFilesRequest?.(data.v);break;
   case 'pictureRequest':{void Promise.resolve().then(()=>terminated?null:onPictureRequest(data.v)).then(bytes=>{if(!terminated)worker.postMessage({k:'pictureResult',i:data.i,v:bytes});},reason=>{if(!terminated)worker.postMessage({k:'pictureResult',i:data.i,e:{m:String(reason?.message??reason),n:reason?.name??'Error'}});});break;}
   case 'openFileRequest':{void Promise.resolve().then(()=>terminated?null:onOpenFileRequest(data.v)).then(file=>{if(!terminated)worker.postMessage({k:'openFileResult',i:data.i,v:file});},reason=>{if(!terminated)worker.postMessage({k:'openFileResult',i:data.i,e:{m:String(reason?.message??reason),n:reason?.name??'Error'}});});break;}
   case 'fileDownload':onFileDownload?.(data.v);break;
   case 'help':onHelpRequest?.(data.v);break;
   case 'options':onOptionsRequest?.(data.v);break;
   case 'helpMenu':onHelpMenuRequest?.(data.v);break;
   case 'jukebox':onJukeboxRequest?.(data.v);break;
   case 'rehome':onRehomeRequest?.(data.v);break;
   case 'vaseSend':onVaseSendRequest?.(data.v);break;
   case 'rehomeConfirm':{void Promise.resolve().then(()=>terminated?false:onRehomeConfirm?.()).then(value=>{if(!terminated)worker.postMessage({k:'rehomeConfirmResult',i:data.i,v:value===true});},()=>{if(!terminated)worker.postMessage({k:'rehomeConfirmResult',i:data.i,v:false});});break;}
   case 'closeRequest':{const id=data.i;void onCloseRequest?.({id,commands:{fail:reason=>command('failCloseRequest',id,{m:String(reason?.message??reason),n:reason?.name??'Error'})}});break;}
  }
 }});
 if(frameRate){bridge.presenter.setFrameRate(frameRate.fps);unsubscribeFrameRate=frameRate.subscribe(fps=>{bridge.presenter.setFrameRate(fps);if(!terminated)void command('setFrameRate',fps).catch(fail);});}
 // Backup reminders turned off on the page (the reminder's "Don't show this again"): General Options, in the worker, is
 // told, so its box shows it. A change that came from the worker is not sent back.
 unsubscribeReminders=backupReminders?.subscribe(value=>{if(!remindersFromWorker&&!terminated)void command('setBackupReminders',value).catch(fail);})??null;
 worker.onerror=event=>{event.preventDefault();fail(event.error??Error(event.message||'Worker Application failed to load.'));};
 function postCommand(name,args,transfer){
  if(terminated)return Promise.reject(Error('Worker Application has ended.'));
  const i=nextCommand++;return new Promise((resolve,reject)=>{results.set(i,{resolve,reject});worker.postMessage({k:'command',i,name,args},transfer);});
 }
 const command=(name,...args)=>postCommand(name,args);
 let workerHasRooms=Boolean(uiConfiguration?.restoredRoomSet);
 const pictureSlots=view.navigator?browserPictureKeepSlots(view.navigator):undefined;
 await command('create',{pictureSlots,saveData:view.navigator?.connection?.saveData===true,buffer:bridge.buffer,roots:bridge.roots,locale:language?.locale??'en',photoFormat:photoFormat?.format??'png',photoOptions:photoFormat?.snapshot?.()??null,petAutosave:petAutosave?.snapshot(),uiConfiguration,storageNamespace,helpMenu,frameRate:frameRate?.fps??uiConfiguration.fps??60,rateOverlay:rateOverlay?.enabled===true,gpuDrawing:gpuDrawing?{available:gpuDrawing.available===true,chosen:gpuDrawing.chosen??null}:null,voiceFeedback:voiceFeedback?.enabled!==false,backupReminders:backupReminders?.enabled!==false,pigsBunnies:pigsBunnies?pigsBunnies.enabled:uiConfiguration?.pigsBunnies===true,horses:horses?horses.enabled!==false:uiConfiguration?.horses!==false,neglectOffline:neglectOffline?neglectOffline.enabled===true:uiConfiguration.preventOfflineNeglect!==false,neglectPutAway:neglectPutAway?neglectPutAway.enabled===true:uiConfiguration.preventPutAwayNeglect!==false,catsEatMice:catsEatMice?.enabled===true,catsEatFish:catsEatFish?catsEatFish.enabled===true:uiConfiguration.catsEatFish===true,growWhileAway:growWhileAway?growWhileAway.enabled===true:uiConfiguration.growWhileAway===true,skipIntro:skipIntro?.enabled===true,widescreenPlayrooms:widescreenPlayrooms?.enabled!==false,rehomeEnabled:rehome?.enabled!==false,rehomeDefault:rehome?.defaultServer,rehomeServer:rehome?.serverUrl,nameTags:nameTags?nameTags.enabled===true:uiConfiguration.nameTags===true,gameplay:gameplay?browserGameplayValues(gameplay):null});
 unsubscribeRehome=rehome?.subscribe(value=>{if(!terminated)void command('setRehomeEnabled',value).catch(fail);});
 unsubscribeRehomeServer=rehome?.subscribeServer(value=>{if(!terminated)void command('setRehomeServer',value).catch(fail);});
 if(rehome){await command('setRehomeEnabled',rehome.enabled);await command('setRehomeServer',rehome.serverUrl);}
 const sharedControl=typeof SharedArrayBuffer==='function'&&bridge.buffer instanceof SharedArrayBuffer&&bridge.buffer.byteLength>=64?new Int32Array(bridge.buffer,0,16):null;
 const liveSnapshot=()=>{
  if(terminated||!sharedControl||Atomics.load(sharedControl,7)!==1||latest?.state!=='initialized')return latest;
  const tick=Atomics.load(sharedControl,8),redToyCar=Atomics.load(sharedControl,9)===1;
  return latest.tick===tick&&latest.redToyCar===redToyCar?latest:(latest={...latest,tick,redToyCar});
 };
 return Object.freeze({
  runtime:'worker',
  initialize:()=>command('initialize'),
  start:()=>{void command('start').catch(fail);},
  startupIntro:()=>command('startupIntro'),
  assetTrial:uiConfiguration.desktopBuild&&uiConfiguration.desktopAssetEditor?{
   open:background=>command('assetTrialOpen',background),close:()=>command('assetTrialClose'),
   frameSource:bridge.presenter.frameSource,
   capture:()=>command('assetTrialCapture'),
   setPaused:value=>command('assetTrialPaused',value),
   run:value=>command('assetTrialRun',value),stop:()=>command('assetTrialStop')
  }:null,
  stop:()=>command('stop').catch(fail),
  savePets:()=>command('savePets'),
  // Leave save: the page was hidden (true) or is shown again (false). Nothing waits for the answer; a worker that has ended is not asked.
  saveOnLeave:(hidden=true)=>{if(!terminated)void command('saveOnLeave',hidden===true).catch(()=>{});},
  setWideRoom:(key,rgba,revision,windowPixels)=>postCommand('setWideRoom',[key,rgba,revision,windowPixels],
   windowPixels?[rgba.buffer,windowPixels.buffer]:rgba?[rgba.buffer]:[]),
  setTouchArrow:(code,held)=>command('setTouchArrow',code,held),
  // The page's space for the Playpen may have changed: the worker's game applies it at its next update. Nothing waits.
  async switchRoomSet(mode,data){
   const applied=await command('switchRoomSet',mode,workerHasRooms?null:data);
   if(applied&&mode==='restored')workerHasRooms=true;
   return applied;
  },
  stageChanged:()=>{if(!terminated)void command('stageChanged').catch(()=>{});},
  jukebox:{snapshot:id=>command('jukeboxSnapshot',id),command:(id,action,index)=>command('jukeboxCommand',id,action,index)},
  soundOptions:{snapshot:()=>command('soundSnapshot'),apply:value=>command('soundApply',value)},
  keybindOptions:{snapshot:()=>command('keybindSnapshot'),apply:value=>command('keybindApply',value)},
  hostOptions:{snapshot:()=>command('hostSnapshot'),apply:value=>command('hostApply',value)},
  behaviorOptions:{snapshot:()=>command('behaviorSnapshot'),apply:value=>command('behaviorApply',value)},
  hexOptions:{snapshot:()=>command('hexSnapshot'),apply:value=>command('hexApply',value)},
  mutationOptions:{snapshot:()=>command('mutationSnapshot'),apply:value=>command('mutationApply',value)},
  cheatOptions:{snapshot:()=>command('cheatSnapshot'),apply:value=>command('cheatApply',value),hostStatus:()=>command('cheatHostStatus')},
  breedOptions:{snapshot:()=>command('breedSnapshot'),apply:value=>command('breedApply',value)},
  petEditor:{snapshot:()=>command('petEditorSnapshot'),template:value=>command('petEditorTemplate',value),preview:value=>command('petEditorPreview',value),adopt:value=>command('petEditorAdopt',value),replace:value=>command('petEditorReplace',value)},
  rehoming:{snapshot:()=>command('rehomeSnapshot'),file:id=>command('rehomeFile',id),describe:pet=>command('rehomeDescribe',pet),surrender:id=>command('rehomeSurrender',id),visit:text=>command('rehomeVisit',text),visitor:()=>command('rehomeVisitor'),sendHome:()=>command('rehomeSendHome'),forget:()=>command('rehomeForget')},
  vaseSend:{move:(token,name)=>command('vaseSendMove',token,name)},
  pictureGallery:{frames:()=>command('pictureGalleryFrames'),references:()=>command('pictureGalleryReferences'),put:request=>command('pictureGalleryPut',request),removePicture:request=>command('pictureGalleryRemovePicture',request),removePhoto:request=>command('pictureGalleryRemovePhoto',request)},
  localFiles:{snapshot:()=>command('localFilesSnapshot'),petSounds:()=>command('localFilesPetSounds'),previewSound:(id,name)=>command('localFilesPreviewSound',id,name),setPetSounds:value=>command('localFilesSetPetSounds',value),itemPalette:(folder,file,name,added=false)=>command('localFilesItemPalette',folder,file,name,added),hexApply:(name,value,key)=>command('localFilesHexApply',name,value,key),sync:entry=>command('localFilesSync',entry),skin:request=>command('localFilesSkin',request),buttonColors:colors=>command('localFilesButtonColors',colors),switch:request=>command('localFilesSwitch',request),
   breedModule:parentName=>command('localFilesBreedModule',parentName),
   rehomeAppearance:value=>command('localFilesRehomeAppearance',value),
   playscene:(action,request)=>command('localFilesPlayscene',action,request),pets:(action,request)=>command('localFilesPets',action,request)},
  voiceOptions:{enable:value=>command('voiceEnable',value),disable:()=>command('voiceDisable'),words:value=>command('voiceWords',value),snapshot:()=>command('voiceSnapshot')},
  debugOptions:Object.fromEntries(['status','pause','resume','step','diagnosticsText','setGeometry'].map(name=>[name,(...args)=>command('debug',name,...args)])),
  close:async(request=null,options=null)=>{const closed=await (options?.skipConfirmation===true?command('close',request?.id??null,true):command('close',request?.id??null));if(closed===true)release();return closed;},
  currentTick:()=>terminated?null:(sharedControl&&Atomics.load(sharedControl,7)===1?Atomics.load(sharedControl,8):latest?.state==='initialized'?(latest.tick??null):null),
  redToyCarOut:()=>!terminated&&(sharedControl&&Atomics.load(sharedControl,7)===1?Atomics.load(sharedControl,9)===1:latest?.state==='initialized'&&latest.redToyCar===true),
  snapshot:liveSnapshot,
  presentation:diagnostics=>bridge.presenter.stats(diagnostics),
  // FPS / TPS overlay: presented frames here, native updates from the atomic tick word.
  rateCounters:()=>({frames:bridge.presenter.frames(),ticks:!terminated&&sharedControl&&Atomics.load(sharedControl,7)===1?Atomics.load(sharedControl,8):(latest.tick??null),drawing:bridge.presenter.drawing()}),
 });
 }catch(reason){try{release(reason);}catch{}throw reason;}
}
