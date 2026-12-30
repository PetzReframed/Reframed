import {nativeByteDataView,nativeRuntimeMemoryFor,nativeRuntimeOptionalOwner} from '../shared/native-runtime-memory.js';
import {createBrowserNativeApplication} from './browser-native-application.js';
import {drainTrialScene,removeTrialToy} from './browser-asset-trial-cleanup.js';
import {spawnTrialToy} from './browser-asset-trial-scene.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {surfaceMapHorizonAt} from './native-area-surface-map.js';
import {openBabyzYardScene} from './native-babyz-yard-area.js';
import {copyNativeLoadInfoBytes,createNativeBreedLoadInfo,nativeLoadInfoRows,nativeLoadInfoStorage} from './native-breed-load-info.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {runNativeTask} from './native-runtime-continuation.js';
import {createNativeWorldAdmissionRealization} from './native-world-admission-realization.js';
import {createNativeWorldSceneChanges} from './native-world-scene-changes.js';

const BALL_TOY_NAMES=Object.freeze({
 'beach-ball':'Beach Ball',
 'duo-ball':'Rubber Duo Ball',
 'rubber-duo-ball':'Rubber Duo Ball',
 'star-ball':'Rubber Star Ball',
 'rubber-star-ball':'Rubber Star Ball',
});

const DRINK_KINDS=new Set(['milk-bottle','bottle','juice','water','formula']);

function createMemoryOptionStorage(){
 const map=new Map();
 return {
  getItem:key=>map.has(key)?map.get(key):null,
  setItem:(key,value)=>{map.set(String(key),String(value));},
  removeItem:key=>{map.delete(String(key));},
 };
}

function createEphemeralPetStorage(){
 let nextId=1;
 return {
  loadFiles:async()=>[],
  commit:async request=>({
   id:nextId++,
   key:'ephemeral-rabbit.pet',
   path:'C:\\Petz\\Adopted Petz\\Ephemeral.pet',
   stat:request?.stat??{mtime:0,ctime:0},
  }),
 };
}

// Wrap a real Document so the embedded Petz runtime gets authentic Canvas2D,
// Image and URL constructors without attaching keyboard, mouse or stylesheet
// side effects to Babyz's live document.
export function createIsolatedRabbitContainer(realDoc,width=1024,height=768){
 const docEvents=new EventTarget(),winEvents=new EventTarget();
 const realWin=realDoc.defaultView??globalThis;
 let boxWidth=width,boxHeight=height,disposed=false;
 const forwardVisibility=()=>docEvents.dispatchEvent(new Event('visibilitychange'));
 const forwardPageHide=()=>winEvents.dispatchEvent(new Event('pagehide'));
 realDoc.addEventListener?.('visibilitychange',forwardVisibility);
 realWin.addEventListener?.('pagehide',forwardPageHide);

 const isolatedHead=realDoc.createElement('div');
 const isolatedBody=realDoc.createElement('div');
 let adoptedSheets=[];
 let isolatedDoc=null;

 const bindMember=(target,value)=>{
  if(typeof value!=='function')return value;
  const proto=Object.getOwnPropertyDescriptor(value,'prototype');
  if(proto&&proto.value!==undefined)return value;
  return value.bind(target);
 };

 const isolatedWin=new Proxy(realWin,{
  get(target,prop){
   if(prop==='document')return isolatedDoc;
   if(prop==='addEventListener')return winEvents.addEventListener.bind(winEvents);
   if(prop==='removeEventListener')return winEvents.removeEventListener.bind(winEvents);
   if(prop==='dispatchEvent')return winEvents.dispatchEvent.bind(winEvents);
   if(prop==='innerWidth')return boxWidth;
   if(prop==='innerHeight')return boxHeight;
   return bindMember(target,Reflect.get(target,prop,target));
  },
  set(target,prop,value){
   return Reflect.set(target,prop,value,target);
  },
 });

 isolatedDoc=new Proxy(realDoc,{
  get(target,prop){
   if(prop==='defaultView')return isolatedWin;
   if(prop==='head')return isolatedHead;
   if(prop==='body'||prop==='documentElement')return isolatedBody;
   if(prop==='activeElement')return container;
   if(prop==='adoptedStyleSheets')return adoptedSheets;
   if(prop==='addEventListener')return docEvents.addEventListener.bind(docEvents);
   if(prop==='removeEventListener')return docEvents.removeEventListener.bind(docEvents);
   if(prop==='dispatchEvent')return docEvents.dispatchEvent.bind(docEvents);
   if(prop==='hasFocus')return ()=>typeof target.hasFocus==='function'?target.hasFocus():true;
   if(prop==='elementFromPoint')return ()=>container;
   return bindMember(target,Reflect.get(target,prop,target));
  },
  set(target,prop,value){
   if(prop==='adoptedStyleSheets'){
    adoptedSheets=Array.isArray(value)?[...value]:[];
    return true;
   }
   return Reflect.set(target,prop,value,target);
  },
 });

 const container=realDoc.createElement('div');
 isolatedBody.append(container);
 Object.defineProperty(container,'ownerDocument',{configurable:true,get:()=>isolatedDoc});
 Object.defineProperty(container,'clientWidth',{configurable:true,get:()=>boxWidth});
 Object.defineProperty(container,'clientHeight',{configurable:true,get:()=>boxHeight});
 container.getBoundingClientRect=()=>({
  left:0,top:0,right:boxWidth,bottom:boxHeight,width:boxWidth,height:boxHeight,x:0,y:0,
 });

 return {
  container,
  resize(nextW,nextH){boxWidth=nextW;boxHeight=nextH;},
  dispose(){
   if(disposed)return;
   disposed=true;
   realDoc.removeEventListener?.('visibilitychange',forwardVisibility);
   realWin.removeEventListener?.('pagehide',forwardPageHide);
   container.replaceChildren();
  },
 };
}

function ansiText(bytes){
 const end=bytes.indexOf(0);
 return String.fromCharCode(...bytes.subarray(0,end<0?bytes.length:end));
}

function actorBounds(actor){
 const s=actor?.execution;
 if(!s)return null;
 const l=s.field140|0,t=s.field144|0,r=s.field148|0,b=s.field14c|0;
 return r>l&&b>t?[l,t,r,b]:null;
}

function actorCenter(actor){
 const rect=actorBounds(actor);
 return rect?[Math.trunc((rect[0]+rect[2])/2),Math.trunc((rect[1]+rect[3])/2)]:null;
}

function* discardWrites(task){
 let step=task.next();
 while(!step.done){
  const intent=step.value;
  step=task.next(intent?.kind==='write'?true:yield intent);
 }
 return step.value;
}

export async function createBabyzRabbitWorld({
 payload,
 payloadOwned=true,
 container:suppliedContainer=null,
 document:realDoc=globalThis.document,
 audioContext,
 delegatePresenter=null,
 geometry={},
 muted=false,
 onFrame=null,
 onState=null,
 onBallImpulse=null,
 onFoodConsumed=null,
 onFailure=null,
}={}){
 const width=Math.max(320,Math.trunc(Number(geometry.width)||1024));
 const height=Math.max(240,Math.trunc(Number(geometry.height)||768));
 const isolated=suppliedContainer?null:createIsolatedRabbitContainer(realDoc,width,height);
 const container=suppliedContainer??isolated.container;
 const optionStorage=createMemoryOptionStorage();
 const petStorage=createEphemeralPetStorage();
 const viewport=()=>({left:0,top:0,right:width,bottom:height});

 let yard=null,rabbit=null,closed=false,closingPromise=null,lastMealStamp=0,lastPourTick=-100,lastBabyDodgeTick=-100;
 const ballProxies=new Map(),foodProxies=new Map(),babyProxies=new Map();

 let runtime=null;
 const framePresenter={
  bind(backing,visible){delegatePresenter?.bind?.(backing,visible);},
  unbind(backing){delegatePresenter?.unbind?.(backing);},
  invalidate(sourceCanvas,blit){
   delegatePresenter?.invalidate?.(sourceCanvas,blit);
   if(closed||!runtime)return;
   publishFrame(sourceCanvas);
  },
  afterRoomFrame(backing,complete){
   if(delegatePresenter?.afterRoomFrame)delegatePresenter.afterRoomFrame(backing,complete);
   else complete?.();
  },
  overlay(backing,record){delegatePresenter?.overlay?.(backing,record);},
  markIdle(){delegatePresenter?.markIdle?.();},
  setPaused(value){delegatePresenter?.setPaused?.(value);},
  setFrameRate(value){delegatePresenter?.setFrameRate?.(value);},
  setPageHidden(value){delegatePresenter?.setPageHidden?.(value);},
  setGameSpeed(value){delegatePresenter?.setGameSpeed?.(value);},
  afterPresent(cb){
   if(delegatePresenter?.afterPresent)delegatePresenter.afterPresent(cb);
   else cb?.();
  },
  unshown:()=>delegatePresenter?.unshown?.()??false,
  dispose(){delegatePresenter?.dispose?.();},
 };

 runtime=await createBrowserNativeApplication({
  payload,
  payloadOwned,
  container,
  foregroundWindowIndex:()=>0,
  optionStorage,
  petStorage,
  audioContext,
  framePresenter,
  viewport,
  storageNamespace:'babyz-yard-rabbit.v1',
  pigsBunnies:{enabled:{pig:false,bunny:true},subscribe:()=>()=>{}},
  skipIntro:{enabled:true,subscribe:()=>()=>{}},
  widescreenPlayrooms:{enabled:false,subscribe:()=>()=>{}},
  neglectOffline:{enabled:true,subscribe:()=>()=>{}},
  neglectPutAway:{enabled:true,subscribe:()=>()=>{}},
  uiConfiguration:{skipPregame:true,frameInterpolation:'none'},
  onFailure:error=>{if(!closed)onFailure?.(error);},
 });

 const {world,heap,manager,windows,surface,input,messages,soundOutput}=runtime.owners;
 soundOutput.setMaster({muted:Boolean(muted)});

 const drive=async iterator=>{
  const result=runNativeTask(discardWrites(iterator));
  if(result&&typeof result.then==='function')return result;
  return result;
 };

 const ok=await runtime.initialize();
 if(ok!==true){
  isolated?.dispose();
  throw Error('Embedded Petz rabbit world failed to initialize.');
 }

 yard=openBabyzYardScene({...runtime.owners,drive},{...geometry,width,height});

 function liveRabbit(){
  if(!rabbit||!nativeRuntimeOptionalOwner(heap,rabbit)||rabbit.execution.flag1c8)return null;
  return rabbit;
 }

 function mainHwnd(){
  const hwnd=world.getShlGlobals()?.field540;
  return hwnd&&world.isWindow?.(hwnd)?hwnd:null;
 }

 function displayCanvas(){
  const hwnd=mainHwnd();
  return (hwnd&&windows.canvas(hwnd))??runtime.owners.desktopCanvas;
 }

 function computeState(){
  const pet=liveRabbit();
  if(!pet)return {present:false,visible:false,held:false,petting:false,cursor:'default',rect:null,fall:0,tick:world.getShlGlobals()?.field368??0};
  const rect=actorBounds(pet);
  const held=world.global66a088?.fieldc===pet;
  const stateId=pet.stateMachine?.field4??-1;
  const petting=stateId===34||stateId===37;
  const cursorFrame=world.global663238?.field120??-1;
  const cursor=held?'grabbing':petting?'grab':cursorFrame>=0?'pointer':'default';
  let fall=0;
  if(rect&&!held&&yard?.surfaceMap){
   const cx=Math.trunc((rect[0]+rect[2])/2);
   const floorY=surfaceMapHorizonAt(yard.surfaceMap,cx);
   if(Number.isFinite(floorY)&&rect[3]<floorY)fall=Math.max(0,floorY-rect[3]);
  }
  const visible=Boolean(rect&&rect[2]>0&&rect[0]<width&&rect[3]>0&&rect[1]<height);
  return {present:true,visible,held,petting,stateId,cursor,rect,fall,tick:world.getShlGlobals()?.field368??0};
 }

 function publishFrame(sourceCanvas=displayCanvas()){
  if(closed)return;
  const mainCanvas=displayCanvas();
  if(sourceCanvas&&mainCanvas&&sourceCanvas!==mainCanvas)return;
  checkProxyInteractions();
  const state=computeState();
  onState?.(state);
  if(mainCanvas&&typeof onFrame==='function')onFrame(mainCanvas,state);
 }

 function findBunnyCatalogIndex(){
  const rows=world.global66a598,count=world.global66a59c|0;
  if(!rows||count<=0)return -1;
  const table=nativeLoadInfoRows(rows);
  for(let i=0;i<count;i++){
   const row=table[i];
   const path=ansiText(row.field202).toLowerCase();
   if(path.endsWith('\\bunny.cat')||path.endsWith('/bunny.cat')||((row.field0<<16)>>16)===0x3fd)return i;
  }
  return -1;
 }

 function spawnRabbit({side=null}={}){
  if(closed)return null;
  const existing=liveRabbit();
  if(existing)return computeState();
  const index=findBunnyCatalogIndex();
  if(index<0)throw Error('Bunny.cat breed row is missing from the embedded Petz catalog.');
  const rows=world.global66a598;
  const raw=heap.registerStackStorage(new Uint8Array(0x430));
  const descriptor=nativeLoadInfoStorage(heap.bytes(raw,0,0x430));
  let pet=null;
  try{
   createNativeBreedLoadInfo(world).construct(descriptor,-1,null);
   copyNativeLoadInfoBytes(descriptor,nativeLoadInfoRows(rows)[index],0x430);
   descriptor.field0=createNativeAlpoIdAllocation(null,world).getUniqueId(3000);
   createNativeSavedGuid(world).initialize(heap.bytes(raw,0x320,16));
   const loaded=createNativeDownloadLoading(world,heap).load(0,descriptor.field202,descriptor.field308);
   pet=loaded&&(isNativeBreedVtable(loaded.execution?.field0)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(loaded.execution?.field0?.address))
    ?loaded:world.castNativeAdoptionInsertionPet?.(loaded)??null;
   if(!pet)throw Error('Could not construct native Bunny.cat PetSprite.');
   const init=()=>world.initializeNativeBreedNormal(pet,descriptor,1);
   if(world.nativeBunnyLooks?.withAdoption)world.nativeBunnyLooks.withAdoption(init);
   else init();
   pet.execution.field39a8|=0x200;
   pet.execution.flag3e14=1;
  }finally{
   heap.releaseStackStorage(raw);
  }

  // Tune biorhythms so the visiting rabbit starts lively, friendly and receptive to treats.
  const info=pet.execution.field4b64;
  if(info?.field9b0?.field0){
   const traits=nativePetzInfoTraits(info.field9b0.field0);
   const bio=createNativePetBiorhythmUpdate(world);
   const setTrait=(row,val)=>{const t=traits[row];if(t)bio.traitVirtual(t,t.field0,0x10,val);};
   setTrait(0,85); // energy
   setTrait(1,45); // fullness (hungry enough to accept snacks/milk)
   setTrait(2,45); // fatness/water balance
   setTrait(7,65); // affection / playfulness
   setTrait(8,100); // adult scale/maturity
   lastMealStamp=info.field38|0;
  }

  createNativeSceneMembership(world).addToCurrent(manager,pet,-1);
  createNativeWorldAdmissionRealization(world).restore(pet);
  pet.execution.field4928=0;

  // Allow arriving from either the left or right edge of the Back Yard along the grass horizon.
  const enterRight=side==='right'||(side===null&&((world.nextRandom()>>2)%2)===1);
  const entryX=enterRight?width-72:72;
  const targetX=enterRight?Math.trunc(width*0.66):Math.trunc(width*0.34);
  const horizon=yard.surfaceMap?surfaceMapHorizonAt(yard.surfaceMap,targetX):Math.trunc(height*0.62);
  const entryY=Math.min(height-36,Math.max(horizon+28,Math.trunc((horizon+height)*0.52)));
  pet.execution.field4904=targetX;
  pet.execution.field4908=entryY;
  createNativeAlpoDrawPoint(pet,world).setDrawPoint({},entryX,entryY);
  try{createNativePetState(pet,world).newState(1);}catch{}

  rabbit=pet;
  yard.repaintBackdrop();
  runtime.start();
  return computeState();
 }

 async function despawnRabbit(){
  const pet=liveRabbit();
  rabbit=null;
  if(!pet)return;
  const held=world.global66a088;
  if(held?.fieldc===pet){
   setNativeAlpoHolder(pet,world,0,0);
   if(held.fieldc)createNativeReferenceLink(world).assign(held,null);
  }
  pet.execution.field39a8|=0x200;
  createNativeActorRemoval(world).invoke(pet,pet.execution.field0,0x6c,1);
  await drive(createNativeWorldSceneChanges(world).resolveWorldSceneChangesTask(manager));
  yard?.repaintBackdrop();
 }

 function hitTest(x,y){
  const pet=liveRabbit();
  if(!pet)return false;
  if(world.global66a088?.fieldc===pet)return true;
  const rect=actorBounds(pet);
  if(!rect||x<rect[0]||x>=rect[2]||y<rect[1]||y>=rect[3])return false;
  try{
   const resources=pet.execution.field3080;
   if(resources){
    const ball=createNativePettingContact(pet,world).pickCartesianBall(
     resources,{x:rect[0],y:rect[1]},{x:x|0,y:y|0});
    if(ball>=0)return true;
   }
  }catch{}
  const canvas=displayCanvas();
  if(canvas){
   const ctx=canvas.getContext('2d');
   const pixel=ctx.getImageData(Math.trunc(x),Math.trunc(y),1,1).data;
   return pixel[3]>8;
  }
  return false;
 }

 function pointer({type,x,y,button=0,buttons=0,altKey=false,pointerType='mouse'}={}){
  if(closed)return false;
  const hwnd=mainHwnd();
  if(!hwnd)return false;
  const px=Math.max(0,Math.min(width-1,Math.trunc(Number(x)||0)));
  const py=Math.max(0,Math.min(height-1,Math.trunc(Number(y)||0)));
  input.observePointer({clientX:px,clientY:py,pointerType});
  // Alt + Left acts as secondary press (right-drag pickup) for single-button mice/trackpads.
  const effectiveButton=altKey&&button===0?2:button;
  const effectiveButtons=altKey&&(buttons&1)?(buttons&~1)|2:buttons;
  const lp=((py&65535)<<16)|(px&65535);
  const mask=(effectiveButtons&1?1:0)|(effectiveButtons&2?2:0)|(effectiveButtons&4?16:0);
  if(type==='move'){
   messages.hostServices.postMessageA(hwnd,0x200,mask,lp);
   return true;
  }
  const base={0:0x201,1:0x207,2:0x204}[effectiveButton];
  if(base===undefined)return false;
  const down=type==='down';
  input.observeButton(effectiveButton,down);
  messages.hostServices.postMessageA(hwnd,down?base:base+1,mask,lp);
  return true;
 }

 function releasePointerCapture(){
  if(closed)return;
  const hwnd=mainHwnd();
  input.observeButton(0,false);
  input.observeButton(2,false);
  if(hwnd){
   messages.hostServices.postMessageA(hwnd,0x202,0,0);
   messages.hostServices.postMessageA(hwnd,0x205,0,0);
  }
 }

 function pushGoal(pet,goalId,firstTarget=null,secondTarget=null,priority=100,a28=0,a2c=0,a30=0){
  const m=pet.execution.field3d50;
  if(!m||m.field0?.address!==0x5bf1ec)return false;
  const notifications=createNativePetGoalNotification(world);
  const links=createNativeReferenceLink(world);
  const empty=world.getNativeNullSprite();
  const raw=heap.registerStackStorage(new Uint8Array(0x180));
  const views=createNativeHeapRecordViews(heap,raw);
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
  const token=notifications.projectGoal(views,0);
  const second=constructNativeSpriteReference(views.record(0x150,16));
  const first=constructNativeSpriteReference(views.record(0x140,16));
  let argsLive=true,built=false;
  try{
   links.assign(second,secondTarget??empty);
   links.assign(first,firstTarget??empty);
   createNativeGoalTokens(pet,world).constructParameterizedGoal(token,goalId,priority,first,second,a28,a2c,a30);
   argsLive=false;built=true;
   runNativeTask(createNativeGoalInsertion(pet,world).addGoalTask(m,token));
   return true;
  }finally{
   if(built)notifications.destroyGoal(token);
   if(argsLive){links.destroy(first,0);links.destroy(second,0);}
   heap.releaseStackStorage(raw);
  }
 }

 function callRabbit({x=Math.trunc(width/2),y=Math.trunc(height*0.65)}={}){
  if(closed)return null;
  let pet=liveRabbit();
  if(!pet){
   spawnRabbit({side:x<width/2?'left':'right'});
   pet=liveRabbit();
  }
  if(!pet)return null;
  const px=Math.max(24,Math.min(width-24,Math.trunc(x)));
  const horizon=yard?.surfaceMap?surfaceMapHorizonAt(yard.surfaceMap,px):Math.trunc(height*0.5);
  const py=Math.max(horizon+12,Math.min(height-20,Math.trunc(y)));
  input.observePointer({clientX:px,clientY:py,pointerType:'mouse'});
  const cursor=world.global66a338;
  if(cursor){
   createNativeAlpoDrawPoint(cursor,world).setDrawPoint({},px,py);
   // Queue native reactToSound (goal 75) with plan affectionToCursor (2), matching ReactToVoiceInterpretation case 7.
   const halfScale=Math.trunc((pet.execution.field3e04|0)/2);
   try{pushGoal(pet,75,cursor,cursor,100,2,halfScale,1);}catch{}
  }
  return computeState();
 }

 function ensureProxyToy(map,id,toyName,x,y){
  let entry=map.get(id);
  if(entry&&(!nativeRuntimeOptionalOwner(heap,entry.actor)||entry.actor.execution.flag1c8||entry.toyName!==toyName)){
   removeTrialToy({world,heap},entry.actor);
   map.delete(id);
   entry=null;
  }
  if(!entry){
   const actor=spawnTrialToy(world,toyName,{field0:x|0,field4:y|0});
   actor.babyzHiddenProxy=true;
   entry={id,toyName,actor,lastX:x|0,lastY:y|0,syncedX:x|0,syncedY:y|0,heldByBabyz:false};
   map.set(id,entry);
  }
  return entry;
 }

 function retireMissingProxies(map,seenIds,pending){
  for(const [id,entry] of map){
   if(seenIds.has(id))continue;
   pending.push(...removeTrialToy({world,heap},entry.actor));
   map.delete(id);
  }
 }

 function setActorVelocityZero(actor){
  const mem=nativeRuntimeMemoryFor(actor);
  if(!mem)return;
  const d=nativeByteDataView(mem.bytes(actor));
  d.setFloat64(0x3bd0,0,true);
 }

 function readActorVelocity(actor){
  const mem=nativeRuntimeMemoryFor(actor);
  if(!mem)return {speed:0,angle:0};
  const d=nativeByteDataView(mem.bytes(actor));
  return {speed:d.getFloat64(0x3bd0,true),angle:d.getFloat64(0x3bd8,true)};
 }

 function syncProxies({babies=[],balls=[],foods=[],wateringCan=null}={}){
  if(closed||!yard||world.global66a820!==yard.area)return;
  const pendingRemovals=[];
  const pet=liveRabbit();
  const tick=world.getShlGlobals()?.field368??0;

  // 1. Sync Back Yard balls.
  const seenBalls=new Set();
  for(const ball of balls){
   const toyName=BALL_TOY_NAMES[ball?.kind];
   if(!toyName||!Array.isArray(ball.rect))continue;
   seenBalls.add(ball.id);
   const cx=Math.trunc((ball.rect[0]+ball.rect[2])/2);
   const cy=Math.trunc((ball.rect[1]+ball.rect[3])/2);
   const entry=ensureProxyToy(ballProxies,ball.id,toyName,cx,cy);
   entry.heldByBabyz=Boolean(ball.held);
   // When Babyz moved or holds the ball, sync its authoritative position into Petz.
   const movedInBabyz=ball.held||Math.hypot(cx-entry.lastX,cy-entry.lastY)>1.5;
   if(movedInBabyz){
    createNativeAlpoDrawPoint(entry.actor,world).setDrawPoint({},cx,cy);
    if(ball.held)setActorVelocityZero(entry.actor);
    entry.syncedX=cx;entry.syncedY=cy;
    if(pet&&ball.fromHand){
     try{
      createNativePetEventInsertion(world).invoke(
       pet,pet.execution.field0,0x790,20,entry.actor,world.global66a338??world.getNativeNullSprite());
     }catch{}
    }
   }else{
    // Keep resting proxy aligned with Babyz floor spot unless Petz just batted it.
    const center=actorCenter(entry.actor);
    if(center&&Math.hypot(center[0]-cx,center[1]-cy)>64){
     createNativeAlpoDrawPoint(entry.actor,world).setDrawPoint({},cx,cy);
     entry.syncedX=cx;entry.syncedY=cy;
    }
   }
   entry.lastX=cx;entry.lastY=cy;
  }
  retireMissingProxies(ballProxies,seenBalls,pendingRemovals);

  // 2. Sync offered snacks, treats and milk bottles.
  const seenFoods=new Set();
  for(const item of foods){
   if(!item?.id||!Array.isArray(item.rect))continue;
   seenFoods.add(item.id);
   const toyName=DRINK_KINDS.has(item.kind)?'Milk Bottle':'Cheese';
   const cx=Math.trunc((item.rect[0]+item.rect[2])/2);
   const cy=Math.trunc((item.rect[1]+item.rect[3])/2);
   const entry=ensureProxyToy(foodProxies,item.id,toyName,cx,cy);
   if(Math.hypot(cx-entry.lastX,cy-entry.lastY)>1){
    createNativeAlpoDrawPoint(entry.actor,world).setDrawPoint({},cx,cy);
    entry.lastX=cx;entry.lastY=cy;
   }
   if(pet&&item.held){
    const pRect=actorBounds(pet);
    if(pRect&&Math.hypot(cx-(pRect[0]+pRect[2])/2,cy-(pRect[1]+pRect[3])/2)<180){
     try{
      createNativePetEventInsertion(world).invoke(
       pet,pet.execution.field0,0x790,20,entry.actor,world.global66a338??world.getNativeNullSprite());
     }catch{}
    }
   }
  }
  retireMissingProxies(foodProxies,seenFoods,pendingRemovals);

  // 3. Sync babies as friendly plush/character proxies and handle playful dodge when a baby rushes close.
  const seenBabies=new Set();
  for(const baby of babies){
   if(!baby?.id||!Array.isArray(baby.rect))continue;
   seenBabies.add(baby.id);
   const cx=Math.trunc((baby.rect[0]+baby.rect[2])/2);
   const cy=Math.trunc((baby.rect[1]+baby.rect[3])/2);
   const entry=ensureProxyToy(babyProxies,baby.id,'Catz Plush',cx,cy);
   const speed=Math.hypot(cx-entry.lastX,cy-entry.lastY);
   if(speed>1){
    createNativeAlpoDrawPoint(entry.actor,world).setDrawPoint({},cx,cy);
    setActorVelocityZero(entry.actor);
   }
   if(pet&&world.global66a088?.fieldc!==pet&&tick-lastBabyDodgeTick>18){
    const pCenter=actorCenter(pet);
    if(pCenter){
     const dist=Math.hypot(cx-pCenter[0],cy-pCenter[1]);
     if(dist<95&&speed>4){
      lastBabyDodgeTick=tick;
      const awayX=Math.max(48,Math.min(width-48,pCenter[0]+(pCenter[0]>=cx?130:-130)));
      const horizon=yard.surfaceMap?surfaceMapHorizonAt(yard.surfaceMap,awayX):pCenter[1];
      pet.execution.field4904=awayX;
      pet.execution.field4908=Math.max(horizon+16,Math.min(height-24,pCenter[1]));
      try{createNativePetState(pet,world).newState(1);}catch{}
     }
    }
   }
   entry.lastX=cx;entry.lastY=cy;
  }
  retireMissingProxies(babyProxies,seenBabies,pendingRemovals);

  // 4. Watering Can spray reaction (playful shake/hop aside instead of deleting).
  if(pet&&wateringCan?.pouring&&Array.isArray(wateringCan.rect)&&world.global66a088?.fieldc!==pet&&tick-lastPourTick>16){
   const pRect=actorBounds(pet);
   if(pRect){
    const pourX=Math.trunc((wateringCan.rect[0]+wateringCan.rect[2])/2);
    const pourY=wateringCan.rect[3];
    if(pourX>=pRect[0]-45&&pourX<=pRect[2]+45&&pourY>=pRect[1]-90&&pourY<=pRect[3]+45){
     lastPourTick=tick;
     const pCenter=actorCenter(pet)??[Math.trunc(width/2),Math.trunc(height*0.65)];
     const hopX=Math.max(50,Math.min(width-50,pCenter[0]+(pCenter[0]>=pourX?145:-145)));
     const horizon=yard.surfaceMap?surfaceMapHorizonAt(yard.surfaceMap,hopX):pCenter[1];
     pet.execution.field4904=hopX;
     pet.execution.field4908=Math.max(horizon+16,Math.min(height-24,pCenter[1]));
     try{createNativePetState(pet,world).newState(1);}catch{}
    }
   }
  }

  if(pendingRemovals.length){
   void drive(createNativeWorldSceneChanges(world).resolveWorldSceneChangesTask(manager)).catch(()=>{});
  }
 }

 function checkProxyInteractions(){
  const pet=liveRabbit();
  if(!pet)return;
  // Detect native ball kicks/bats by the rabbit and forward velocity impulses to Babyz.
  for(const entry of ballProxies.values()){
   if(entry.heldByBabyz||!nativeRuntimeOptionalOwner(heap,entry.actor)||entry.actor.execution.flag1c8)continue;
   const center=actorCenter(entry.actor);
   if(!center)continue;
   const dx=center[0]-entry.syncedX,dy=center[1]-entry.syncedY;
   const {speed}=readActorVelocity(entry.actor);
   if((Math.hypot(dx,dy)>=3||Math.abs(speed)>=2)&&world.global66a088?.fieldc!==entry.actor){
    const pCenter=actorCenter(pet);
    if(pCenter&&Math.hypot(pCenter[0]-center[0],pCenter[1]-center[1])<150){
     entry.syncedX=center[0];
     entry.syncedY=center[1];
     const vx=Math.max(-18,Math.min(18,dx||Math.sign(center[0]-pCenter[0])*6));
     const vy=Math.max(-14,Math.min(14,dy));
     onBallImpulse?.({id:entry.id,vx,vy});
    }
   }
  }

  // Detect native feeding stamp updates when the rabbit eats from a food/drink proxy.
  const info=pet.execution.field4b64;
  const stamp=info?.field38|0;
  if(stamp&&stamp!==lastMealStamp){
   lastMealStamp=stamp;
   const pCenter=actorCenter(pet);
   if(pCenter){
    let closest=null,best=Infinity;
    for(const entry of foodProxies.values()){
     const c=actorCenter(entry.actor);
     if(!c)continue;
     const d=Math.hypot(c[0]-pCenter[0],c[1]-pCenter[1]);
     if(d<best){best=d;closest=entry;}
    }
    if(closest&&best<160)onFoodConsumed?.({id:closest.id});
   }
  }
 }

 function setMuted(value){
  if(closed)return;
  soundOutput.setMaster({muted:Boolean(value)});
 }

 async function close(){
  if(closingPromise)return closingPromise;
  closed=true;
  closingPromise=(async()=>{
   try{
    runtime.stop();
    releasePointerCapture();
    const pending=[];
    for(const map of [ballProxies,foodProxies,babyProxies]){
     for(const entry of map.values())pending.push(...removeTrialToy({world,heap},entry.actor));
     map.clear();
    }
    await despawnRabbit().catch(()=>{});
    if(pending.length&&yard)await drainTrialScene({world,heap,drive},yard.area,pending).catch(()=>{});
    await yard?.close();
    yard=null;
    await runtime.close(null,{skipConfirmation:true});
   }finally{
    isolated?.dispose();
   }
  })();
  return closingPromise;
 }

 return Object.freeze({
  width,
  height,
  spawnRabbit,
  despawnRabbit,
  callRabbit,
  hitTest,
  pointer,
  releasePointerCapture,
  syncProxies,
  setMuted,
  getState:computeState,
  canvas:displayCanvas,
  owners:runtime.owners,
  close,
 });
}
