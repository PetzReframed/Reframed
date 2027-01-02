import {nativeRuntimeOptionalOwner} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeWorldAdmissionRealization} from './native-world-admission-realization.js';
import {isNativeSeedFileName,nativeFamilyRoomToyFileKind} from './native-family-room-toy-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from './native-garment-resource-inventory.js';
import {caseTextRgb} from './browser-case-text-color.js';
import {drainTrialScene,removeTrialToy} from './browser-asset-trial-cleanup.js';
import {prepareDesktopAssetTrial,prepareDraftBreed} from './browser-asset-trial-files.js';
import { createNativePetAlertActions } from './native-pet-alert-actions.js';
import { createNativeSoundPlayback } from './native-sound-playback.js';
import {captureTrialFrame,openTrialScene,spawnTrialToy} from './browser-asset-trial-scene.js';

// These primary sprites can be placed on the floor and removed with their
// actor. Fixtures and toys with their own room state need separate setup.
const floorToys=new Set(['pillow','post','brush','shel','wwfind','wcan']);
export function trialToy(name){
 if(typeof name!=='string')return;
 const file=name.startsWith('Toyz/')?name.slice(5):name;
 // The Hermit Crab has no away strip and cannot go back into the Case.
 if(floorToys.has(nativeFamilyRoomToyFileKind(file))||isNativeSeedFileName(file)||file!=='Hermit Crab.toy'&&
    NATIVE_TOY_RESOURCE_INVENTORY.some(({container})=>container==='Toyz/'+file))return file.slice(0,-4);
}

// Connect the desktop-only room to input capture, the live breed inventory and
// the same save boundary used by the pet editor.
export function createDesktopAssetTrial(context){
 const {world,manager,stage,clientInput,windows,fs,registry,trialOverrides,prepareLocalResource}=context;
 return createBrowserAssetTrial({
  ...context,
  cancelInput(){
   const captured=clientInput.hostServices.getCapture();
   if(captured!==null)windows.sendMessage(captured,0x1f,0,0);
  },
  mount(trial){
   const customBreeds=context.currentBreeds(trial.breedPath);
   return trial.mount({world,fs,registry,trialOverrides,prepareLocalResource,customBreeds,bindPalettes:context.bindPalettes});
  },
  canStart:()=>context.running()&&!world.holdWideRoomFrame?.()&&['room','playpen'].includes(stage.snapshot().mode)&&
   world.global66a820&&(!manager.field14.fieldc||manager.field14.fieldc===world.global66a820)&&
   !world.global66a088?.fieldc&&!world.global66a338?.execution.field3430.field114
 });
}

// Change the current Area and its resources at the game's normal task
// boundary. Wait for fresh frames only after the update timer has resumed.
export function createBrowserAssetTrial(context){
 const {world,snapshot,trialOverrides,atRest,canStart,openPet,mount}=context;
 // The room belongs to the editor. Draft actors and file overrides belong to
 // one run and are gone before the next draft can enter that same room.
 let pen=null,session=null;
 async function open(background){
  if(pen)throw Error('The Test Pen is already open.');
  const fill=background==='transparent'?'transparent':caseTextRgb(background);
  if(!fill)throw Error('Expected "transparent" or a six-digit Test Pen background color.');
  if(!canStart())throw Error('Return to a running room before opening the Test Pen.');
  const p=pen={};
  try{
   p.opening=atRest(async()=>{
    p.scene=openTrialScene(context);
    try{paintBackground(context,fill);}
    catch(error){await p.scene.close();throw error;}
   });
   await p.opening;
  }catch(error){pen=null;throw error;}
 }
 // Reserve the empty pen until the entire editor operation has released
 // its save boundary. Closing sooner could restore the room mid-generation.
 async function makeTemplate({draftFiles,age,sex},runExclusive,make){
  const p=pen;
  if(!p?.scene||p.closing||p.creating||session||world.global66a820!==p.scene.area)
   throw Error('Open an empty Test Pen before creating a pet from a breed draft.');
  const prepare=prepareDraftBreed(draftFiles);
  p.creating=runExclusive(async()=>{
   const draft=await prepare(),unmount=await mount(draft);
   try{return await make({breedPath:draft.breedPath,age,sex});}
   finally{await unmount();}
  });
  try{return await p.creating;}finally{delete p.creating;}
 }
 function close(){
  const p=pen;
  if(!p)return Promise.resolve();
  return p.closing??=(async()=>{
   await p.opening;
   // The template caller receives any error. Closing still restores the room.
   await p.creating?.catch(()=>{});
   try{await stop();}
   finally{
    try{await atRest(()=>p.scene.close());}
    finally{pen=null;}
   }
  })();
 }
 async function enter(s,configuration){
  const draft=await prepareDesktopAssetTrial(configuration,context.prepareItem),toy=trialToy(draft.toy);
  if(draft.toy!==undefined&&!toy)throw Error('Choose a toy that supports live trials in the Test Pen.');
  if(s.stopping)return;
  await atRest(async()=>{
   if(s.stopping)return;
   s.scene=pen.scene;
   // Empty edits select the shipped resources even if the player installed
   // a replacement. A pet can wear stock garments without staging a draft.
   if(toy)trialOverrides.set('Toyz/'+toy+'.toy',[]);
   if(draft.pet)for(const {container} of NATIVE_GARMENT_RESOURCE_INVENTORY)trialOverrides.set(container,[]);
   for(const [name,rows] of draft.assetOverrides??[])trialOverrides.set(name,rows);
   s.unmount=await mount(draft);
   if(s.stopping)return;
   if(draft.pet){
    s.pet=await openPet(draft.pet.bytes,draft.breedPaths);
    if(s.stopping)return;
    const {actor}=s.pet;
    createNativeWorldAdmissionRealization(world).restore(actor);
    // A lone draft needs no staggered admission. Draw its first pose immediately.
    actor.execution.field4928=0;
   }
   s.toy=prepareTrialPlaypen(context,{actor:s.pet?.actor,toy},draft.background);
  });
  const tick=snapshot().tick,deadline=performance.now()+10000;
  while(!s.stopping&&performance.now()<deadline){
   await new Promise(resolve=>setTimeout(resolve,50));
   const state=snapshot();
   if(state.state!=='initialized'||state.loop?.faulted||state.messages?.faulted||world.global66a820!==s.scene.area)break;
   if(s.stopping)return;
   if(!s.pet&&!nativeRuntimeOptionalOwner(context.heap,s.toy))break;
   const sprite=(s.pet?.actor??s.toy).execution;
   if(state.tick>=tick+4&&sprite.field148>sprite.field140&&sprite.field14c>sprite.field144){s.ready=true;return;}
  }
 }
 async function setPaused(value){
  const s=session;
  if(!s?.ready||s.stopping)throw Error('Start a live trial first.');
  if(s.changing)throw Error('Wait for the current pause or resume to finish.');
  if(s.paused===value)return;
  s.changing=value?context.debugOptions.pause():context.debugOptions.resume();
  try{await s.changing;s.paused=value;}
  finally{s.changing=null;}
 }
 async function leave(s){
  try{
   // A close or timeout can arrive while the timer is still changing state.
   // The caller receives any failure. Only release a pause this trial took.
   await s.changing?.catch(()=>{});
   if(!s.scene)return;
   await atRest(async()=>{
    let pending;
    try{
     try{
      // A client or the timeout can end a trial in the middle of a drag.
      context.cancelInput();
      const held=world.global66a088;
      if(held?.fieldc){
       setNativeAlpoHolder(held.fieldc,world,0,0);
       if(held.fieldc)createNativeReferenceLink(world).assign(held,null);
      }
      pending=removeTrialToy(context,s.toy);
     }
     finally{await s.pet?.close();}
    }finally{
     try{await drainTrialScene(context,s.scene.area,pending);world.global668e30.flag10=1;}
     finally{trialOverrides.clear();await s.unmount?.();}
    }
   });
  }finally{
   try{if(s.paused)await context.debugOptions.resume();}
   finally{session=null;}
  }
 }
 function stop(){
  const s=session;
  if(!s)return Promise.resolve();
  s.ready=false;
  return s.stopping??=s.entering.then(()=>leave(s),()=>leave(s));
 }
 async function run(configuration){
  if(session||pen?.creating)throw Error('A Test Pen trial is already running.');
  if(!pen?.scene||pen.closing||world.global66a820!==pen.scene.area)throw Error('Open the Test Pen first.');
  const s=session={ready:false,paused:false};
  s.entering=enter(s,configuration);
  try{await s.entering;}
  catch(error){await stop();throw error;}
  if(!s.ready){await stop();throw Error('The Test Pen trial was interrupted.');}
 }
 async function capture(){
  const s=session;
  if(!s?.ready||s.stopping||world.global66a820!==s.scene.area)throw Error('The live Playpen is no longer available.');
  return atRest(()=>{
   if(session!==s||!s.ready||s.stopping||world.global66a820!==s.scene.area)throw Error('The live Playpen is no longer available.');
   return captureTrialFrame(context);
  });
 }
 async function playSound({row,event,volume=100,pan=0}={}){
  const s=session;
  if(!s?.ready||s.stopping||world.global66a820!==s.scene.area)throw Error('Start a live Test Pen trial first.');
  if(!s.pet?.actor)throw Error('Live sound playback requires a pet in the Test Pen.');
  if((row===undefined)===(event===undefined))throw Error('Supply either row (0 to 1023) or event (1 to 57).');
  if(row!==undefined&&(!Number.isInteger(row)||row<0||row>1023))throw Error('Sound row must be an integer from 0 to 1023.');
  if(event!==undefined&&(!Number.isInteger(event)||event<1||event>57))throw Error('Vocal event must be an integer from 1 to 57.');
  if(!Number.isInteger(volume)||volume<0||volume>100)throw Error('Volume must be an integer from 0 to 100.');
  if(!Number.isInteger(pan)||pan<-100||pan>100)throw Error('Pan must be an integer from -100 to 100.');
  return atRest(()=>{
   if(session!==s||!s.ready||s.stopping||world.global66a820!==s.scene.area||!s.pet?.actor)
    throw Error('The live Playpen is no longer available.');
   const {actor}=s.pet,tick=snapshot().tick;
   if(event!==undefined){
    createNativePetAlertActions(world).alert(actor,event);
    return {played:true,event,tick};
   }
   const resolved=world.nativePetSounds?.resolve?.(actor,'',row);
   const handle=[0,0,0,0,0];
   createNativeSoundPlayback(actor,world).play(handle,row,{field8:volume,fieldc:pan,field10:0,flag14:0},0);
   return {played:(handle[2]&255)!==0,row,volume,pan,tick,...(resolved?.name?.value?{resolvedFile:resolved.name.value.split(/[\\/]/).pop()}:{})};
  });
 }
 // In a main-thread game the window owns the latest drawing directly.
 function frameSource(){return context.windows.canvas(world.getShlGlobals().field540);}
 return {open,close,run,stop,setPaused,capture,playSound,makeTemplate,frameSource,get active(){return !!pen;},get ready(){return session?.ready===true&&session.scene.area===world.global66a820;}};
}

export function prepareTrialPlaypen(context,{actor,toy},background){
 const {world}=context;
 // Keep the Playpen's resize clip on during the trial for every
 // step so sprites stay inside the client instead of the 200px outer margin.
 world.nativePlaypenResize=true;
 const {left,top,right,bottom}=world.getShlGlobals().field2ac;
 const x=Math.trunc((left+right)/2),y=Math.trunc((top+bottom)/2);
 if(actor)createNativeAlpoDrawPoint(actor,world).setDrawPoint({},x,y);
 if(background)paintBackground(context,background);
 if(toy)return spawnTrialToy(world,toy,actor?{field0:actor.execution.field148+44,field4:actor.execution.field14c-5}:{field0:x,field4:y});
}

// Both the empty room and the live draft use the Playpen's private 24-bit tile.
function paintBackground({world,heap},background){
 const stage=world.global668e30,surface=stage.field4,pixels=heap.bytes(surface.field94);
 const width=surface.field14,height=surface.field18,stride=surface.field1c;
 if(background==='transparent'){
  // Paint an 8px checkerboard (#d8d8d8 and #ffffff) matching the preview backdrop.
  for(let y=0;y<height;y++){
   const row=y*stride,band=(y>>3)&1;
   for(let x=0,i=row;x<width;x++,i+=3){
    const shade=((x>>3)&1)^band?216:255;
    pixels[i]=shade;pixels[i+1]=shade;pixels[i+2]=shade;
   }
  }
 }else{
  const [red,green,blue]=background;
  for(let y=0;y<height;y++){
   for(let i=y*stride,end=i+width*3;i<end;i+=3){
    pixels[i]=blue;pixels[i+1]=green;pixels[i+2]=red;
   }
  }
 }
 stage.flag10=1;
}