import {nativeByteDataView,nativeRuntimeMemoryFor,nativeRuntimeOptionalOwner} from '../shared/native-runtime-memory.js';
import {BROWSER_HEX_OPTIONS_KEY} from './browser-hex-options.js';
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
import {nativeBallScreenPoint} from './eyelids.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativePetLnzGeometry} from './native-pet-lnz-geometry.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {runNativeTask} from './native-runtime-continuation.js';
import {createNativeWorldSceneChanges} from './native-world-scene-changes.js';

const BALL_TOY_NAMES=Object.freeze({
 'beach-ball':'Beach Ball',
 'duo-ball':'Rubber Duo Ball',
 'rubber-duo-ball':'Rubber Duo Ball',
 'star-ball':'Rubber Star Ball',
 'rubber-star-ball':'Rubber Star Ball',
});

const SHARED_ITEM_TOY_NAMES=Object.freeze({
 'catz-plush':'Catz Plush',
 'dogz-plush':'Dogz Plush',
 'blue-brush':'Blue Dog Brush',
 'rattle':'Jingle Ball',
 'sponge':'Sponge',
 'rag':'Sponge',
 'towel':'Towel',
 'flowers':'Flowers',
 'yellow-flowers-plant':'Flowers',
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
 container.setAttribute?.('data-petz-desktop-layer','');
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
 frameRate=null,
 gpuDrawing=null,
 frameInterpolation='pose',
 hexOptions=null,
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
 if(typeof hexOptions==='string'&&hexOptions.length>0)optionStorage.setItem(BROWSER_HEX_OPTIONS_KEY,hexOptions);
 const petStorage=createEphemeralPetStorage();
 const viewport=()=>({left:0,top:0,right:width,bottom:height});

 let yard=null,rabbit=null,closed=false,closingPromise=null,lastMealStamp=0,lastPourTick=-100,lastBabyDodgeTick=-100;
 let pendingSecondaryGrab=false,deferredSecondaryMove=null,solidObstacles=[];
 const ballProxies=new Map(),itemProxies=new Map(),foodProxies=new Map(),babyProxies=new Map();

 let runtime=null;
 const framePresenter={
  bind(backing,visible){delegatePresenter?.bind?.(backing,visible);},
  unbind(backing){delegatePresenter?.unbind?.(backing);},
  retire(visible){delegatePresenter?.retire?.(visible);},
  invalidate(sourceCanvas,blit){
   delegatePresenter?.invalidate?.(sourceCanvas,blit);
   if(closed||!runtime)return;
   publishFrame(sourceCanvas);
  },
  afterRoomFrame(backing,complete){
   if(delegatePresenter?.afterRoomFrame)delegatePresenter.afterRoomFrame(backing,complete);
   else complete?.();
  },
  motion(surfaceArg){return delegatePresenter?.motion?.(surfaceArg);},
  poses(ownersArg){return delegatePresenter?.poses?.(ownersArg);},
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
  frameSource:visible=>delegatePresenter?.frameSource?.(visible)??visible,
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
  frameRate,
  gpuDrawing,
  viewport,
  storageNamespace:'babyz-yard-rabbit.v1',
  pigsBunnies:{enabled:{pig:false,bunny:true},subscribe:()=>()=>{}},
  skipIntro:{enabled:true,subscribe:()=>()=>{}},
  widescreenPlayrooms:{enabled:false,subscribe:()=>()=>{}},
  neglectOffline:{enabled:true,subscribe:()=>()=>{}},
  neglectPutAway:{enabled:true,subscribe:()=>()=>{}},
  uiConfiguration:{skipPregame:true,frameInterpolation},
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

 function isOnLedge(pet){
  const stateId=pet?.stateMachine?.field4??-1;
  return Boolean(pet?.execution?.field367c)||(stateId>=43&&stateId<=49);
 }

 function clampOutsideObstacles(px,py){
  let x=px,y=py;
  for(const [l,t,r,b] of solidObstacles){
   const padX=22,padTop=14,padBottom=10;
   const ol=l-padX,ot=Math.max(t,b-90)-padTop,or=r+padX,ob=b+padBottom;
   if(x<=ol||x>=or||y<=ot||y>=ob)continue;
   const dl=x-ol,dr=or-x,dt=y-ot,db=ob-y;
   const best=Math.min(dl,dr,dt,db);
   if(best===dl)x=ol;
   else if(best===dr)x=or;
   else if(best===dt)y=ot;
   else y=ob;
  }
  const clampedX=Math.max(28,Math.min(width-28,Math.trunc(x)));
  const horizon=yard?.surfaceMap?surfaceMapHorizonAt(yard.surfaceMap,clampedX):0;
  const clampedY=Math.max(horizon+8,Math.min(height-16,Math.trunc(y)));
  return [clampedX,clampedY];
 }

 function computeState(){
  const pet=liveRabbit();
  if(!pet)return {present:false,visible:false,held:false,onLedge:false,petting:false,cursor:'default',rect:null,fall:0,carriedBall:null,carriedItem:null,tick:world.getShlGlobals()?.field368??0};
  const rect=actorBounds(pet);
  const held=world.global66a088?.fieldc===pet;
  const stateId=pet.stateMachine?.field4??-1;
  const onLedge=isOnLedge(pet);
  const petting=stateId===34||stateId===37;
  const cursorFrame=world.global663238?.field120??-1;
  const cursor=held?'grabbing':petting?'grab':cursorFrame>=0?'pointer':'default';
  let fall=0;
  if(rect&&!held&&!onLedge&&yard?.surfaceMap){
   const cx=Math.trunc((rect[0]+rect[2])/2);
   const floorY=surfaceMapHorizonAt(yard.surfaceMap,cx);
   if(Number.isFinite(floorY)&&rect[3]<floorY)fall=Math.max(0,floorY-rect[3]);
  }
  let carriedBall=null,carriedItem=null;
  const mouthTarget=pet.execution.field32fc;
  if(mouthTarget){
   for(const [group,map] of [['ball',ballProxies],['item',itemProxies],['food',foodProxies]]){
    for(const entry of map.values()){
     if(!entry.heldByBabyz&&entry.actor===mouthTarget&&nativeRuntimeOptionalOwner(heap,entry.actor)&&!entry.actor.execution.flag1c8){
      const center=actorCenter(entry.actor);
      if(center){
       carriedItem={id:entry.id,group,x:center[0],y:center[1]};
       if(group==='ball')carriedBall={id:entry.id,x:center[0],y:center[1]};
      }
      break;
     }
    }
    if(carriedItem)break;
   }
  }
  const visible=Boolean(rect&&rect[2]>0&&rect[0]<width&&rect[3]>0&&rect[1]<height);
  return {present:true,visible,held,onLedge,petting,stateId,cursor,rect,fall,carriedBall,carriedItem,tick:world.getShlGlobals()?.field368??0};
 }

 function flushDeferredSecondaryMove(){
  if(!pendingSecondaryGrab)return;
  pendingSecondaryGrab=false;
  const move=deferredSecondaryMove;
  deferredSecondaryMove=null;
  const hwnd=mainHwnd();
  if(move&&hwnd){
   input.observePointer({clientX:move.x,clientY:move.y,pointerType:move.pointerType});
   const lp=((move.y&65535)<<16)|(move.x&65535);
   messages.hostServices.postMessageA(hwnd,0x200,move.mask,lp);
  }
 }

 function publishFrame(sourceCanvas=displayCanvas()){
  if(closed)return;
  const mainCanvas=displayCanvas();
  if(sourceCanvas&&mainCanvas&&sourceCanvas!==mainCanvas)return;
  flushDeferredSecondaryMove();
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
   if(path.endsWith('\\bunny.bunny')||path.endsWith('/bunny.bunny')||path.endsWith('\\bunny.cat')||path.endsWith('/bunny.cat')||((row.field0<<16)>>16)===0x3fd)return i;
  }
  return -1;
 }

 function spawnRabbit({side=null}={}){
  if(closed)return null;
  const existing=liveRabbit();
  if(existing)return computeState();
  const index=findBunnyCatalogIndex();
  if(index<0)throw Error('Bunnyz/Bunny.bunny breed row is missing from the embedded Petz catalog.');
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
   if(!pet)throw Error('Could not construct native Bunnyz/Bunny.bunny PetSprite.');
   const s=pet.execution;
   const preInfo=s.field4b64;
   if(preInfo?.field9b0?.field0){
    const ageTrait=nativePetzInfoTraits(preInfo.field9b0.field0)?.[8];
    if(ageTrait)createNativePetBiorhythmUpdate(world).traitVirtual(ageTrait,ageTrait.field0,0x10,100);
   }
   s.field3e10=0;
   s.flag3e14=1;
   const init=()=>world.initializeNativeBreedNormal(pet,descriptor,1);
   if(world.nativeBunnyLooks?.withAdoption)world.nativeBunnyLooks.withAdoption(init);
   else init();
   if(s.field3d50)createNativePetEndFloorPlay(world).enable(s.field3d50,0,pet);
   s.flag3e0c=0;
   s.flag32a0=0;
   s.field39a8|=0x200;
   s.flag490f=1;
   const fudgers=createNativeFudgerControls(pet,world);
   s.flage4c=1;fudgers.setFudgerNow(0xe18,0);
   s.flagf04=1;fudgers.setFudgerNow(0xed0,0);
  }finally{
   heap.releaseStackStorage(raw);
  }

  // Tune biorhythms and rebuild adult LnZ geometry so the visiting rabbit renders
  // at full adult Petz Reframed proportions and coat fur from its first frame.
  const s=pet.execution,info=s.field4b64;
  if(info?.field9b0?.field0){
   const traits=nativePetzInfoTraits(info.field9b0.field0);
   const bio=createNativePetBiorhythmUpdate(world);
   const setTrait=(row,val)=>{const t=traits[row];if(t)bio.traitVirtual(t,t.field0,0x10,val);};
   setTrait(0,85); // energy
   setTrait(1,45); // fullness (hungry enough to accept snacks/milk)
   setTrait(2,45); // fatness/water balance
   setTrait(7,65); // affection / playfulness
   setTrait(8,100); // adult scale/maturity
   s.field3e44=100;
   createNativePetLnzGeometry(pet,world).reload();
   lastMealStamp=info.field38|0;
  }

  createNativeSceneMembership(world).addToCurrent(manager,pet,-1);
  createNativePetRestoredAdmission(world).invoke(pet,s.field0,0x91c);
  if(s.field3d50)s.field3d50.flag20=1;
  s.field4928=0;
  try{createNativePetState(pet,world).newState(1);}catch{}

  // Spawn outside the left or right edge of the Back Yard and run/hop onto the grass lawn,
  // matching Babyz's offscreen visitor arrival while using Petz 5's native fullscreen entry goal (31).
  const enterRight=side==='right'||(side===null&&((world.nextRandom()>>2)%2)===1);
  const entryX=enterRight?width+120:-120;
  const jitter=((world.nextRandom()>>2)%101)-50;
  const targetX=enterRight
   ?Math.max(Math.trunc(width*0.44),Math.min(width-140,Math.trunc(width*0.58)+jitter))
   :Math.max(140,Math.min(Math.trunc(width*0.56),Math.trunc(width*0.42)+jitter));
  const horizon=yard.surfaceMap?surfaceMapHorizonAt(yard.surfaceMap,targetX):Math.trunc(height*0.52);
  const baseY=Math.max(470,Math.min(height-72,height-200));
  const entryY=Math.min(height-56,Math.max(horizon+36,baseY));
  const targetY=Math.min(height-48,entryY+((world.nextRandom()>>2)%21));
  s.field4904=targetX;
  s.field4908=targetY;
  s.flag3d70=1;
  createNativeAlpoDrawPoint(pet,world).setDrawPoint({},entryX,entryY);
  const empty=world.getNativeNullSprite();
  pushGoal(pet,31,empty,empty,100,targetX,targetY,0);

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

 function rabbitPickupPoint(pet){
  const bounds=actorBounds(pet),resources=pet?.execution?.field3080;
  if(!bounds||!resources)return null;
  const origin={x:bounds[0]|0,y:bounds[1]|0};
  try{
   const contact=createNativePettingContact(pet,world);
   const ball=contact.getModelBall(2);
   const frame=world.getPettingCartesianPose?.(pet,resources,0x31b8);
   const point=frame?.field544?.points?.[ball];
   if(point){
    const screen=nativeBallScreenPoint(
     {x:point[0]|0,y:point[1]|0},
     {x:frame.field0|0,y:frame.field2|0},
     origin,
    );
    const sx=Math.max(0,Math.min(width-1,screen.x));
    const sy=Math.max(0,Math.min(height-1,screen.y));
    if(contact.pickCartesianBall(resources,origin,{x:sx,y:sy})>=0)return [sx,sy];
   }
   const center=actorCenter(pet);
   if(center&&contact.pickCartesianBall(resources,origin,{x:center[0]|0,y:center[1]|0})>=0)return center;
   return null;
  }catch{}
  return actorCenter(pet);
 }

 function pointer({type,x,y,button=0,buttons=0,altKey=false,pointerType='mouse'}={}){
  if(closed)return false;
  const hwnd=mainHwnd();
  if(!hwnd)return false;
  const px=Math.max(0,Math.min(width-1,Math.trunc(Number(x)||0)));
  const py=Math.max(0,Math.min(height-1,Math.trunc(Number(y)||0)));
  // Alt + Left acts as secondary press (right-drag pickup) for single-button mice/trackpads.
  const effectiveButton=altKey&&button===0?2:button;
  const effectiveButtons=altKey&&(buttons&1)?(buttons&~1)|2:buttons;
  const mask=(effectiveButtons&1?1:0)|(effectiveButtons&2?2:0)|(effectiveButtons&4?16:0);
  if(type==='move'){
   if(pendingSecondaryGrab&&(effectiveButtons&2)){
    deferredSecondaryMove={x:px,y:py,mask,pointerType};
    return true;
   }
   pendingSecondaryGrab=false;
   deferredSecondaryMove=null;
   input.observePointer({clientX:px,clientY:py,pointerType});
   const lp=((py&65535)<<16)|(px&65535);
   messages.hostServices.postMessageA(hwnd,0x200,mask,lp);
   return true;
  }
  const base={0:0x201,1:0x207,2:0x204}[effectiveButton];
  if(base===undefined)return false;
  const down=type==='down';
  let targetX=px,targetY=py;
  if(down&&effectiveButton===2){
   const pet=liveRabbit();
   if(pet&&!world.global66a088?.fieldc){
    const grab=rabbitPickupPoint(pet);
    if(grab){
     targetX=grab[0];
     targetY=grab[1];
     pendingSecondaryGrab=true;
     deferredSecondaryMove={x:px,y:py,mask,pointerType};
    }
   }
  }else if(!down&&effectiveButton===2){
   pendingSecondaryGrab=false;
   deferredSecondaryMove=null;
  }
  const lp=((targetY&65535)<<16)|(targetX&65535);
  input.observePointer({clientX:targetX,clientY:targetY,pointerType});
  input.observeButton(effectiveButton,down);
  messages.hostServices.postMessageA(hwnd,down?base:base+1,mask,lp);
  return true;
 }

 function releasePointerCapture(){
  if(closed)return;
  pendingSecondaryGrab=false;
  deferredSecondaryMove=null;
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
  const rawPx=Math.max(24,Math.min(width-24,Math.trunc(x)));
  const horizon=yard?.surfaceMap?surfaceMapHorizonAt(yard.surfaceMap,rawPx):Math.trunc(height*0.5);
  const rawPy=Math.max(horizon+12,Math.min(height-20,Math.trunc(y)));
  const [px,py]=clampOutsideObstacles(rawPx,rawPy);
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
   entry={
    id,
    toyName,
    actor,
    lastX:x|0,
    lastY:y|0,
    syncedX:x|0,
    syncedY:y|0,
    heldByBabyz:false,
    movingInBabyz:false,
    wasCarried:false,
    carryVx:0,
    carryVy:0,
    lastImpulseTick:-100,
   };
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

 function syncProxyRecord(map,spec,toyName,pet,{grabbableWhenFree=true,notifyOnHandRelease=false,notifyWhenHeldNear=false}={}){
  const cx=Math.trunc((spec.rect[0]+spec.rect[2])/2);
  const cy=Math.trunc((spec.rect[1]+spec.rect[3])/2);
  const entry=ensureProxyToy(map,spec.id,toyName,cx,cy);
  const held=Boolean(spec.held);
  const moving=Boolean(spec.moving);
  entry.heldByBabyz=held;
  entry.movingInBabyz=moving;
  if(held){
   if(pet&&pet.execution.field32fc===entry.actor){
    try{createNativeScriptSpriteAttachment(world).drop(pet,-1,666);}catch{}
   }
   entry.actor.execution.flag3667=0;
   entry.wasCarried=false;
   entry.carryVx=0;
   entry.carryVy=0;
   createNativeAlpoDrawPoint(entry.actor,world).setDrawPoint({},cx,cy);
   setActorVelocityZero(entry.actor);
   entry.syncedX=cx;entry.syncedY=cy;
   entry.lastX=cx;entry.lastY=cy;
   if(notifyWhenHeldNear&&pet){
    const tick=world.getShlGlobals()?.field368??0;
    const pRect=actorBounds(pet);
    if(pRect&&tick-(entry.lastHoverTick??-100)>=30&&Math.hypot(cx-(pRect[0]+pRect[2])/2,cy-(pRect[1]+pRect[3])/2)<180){
     entry.lastHoverTick=tick;
     try{
      createNativePetEventInsertion(world).invoke(
       pet,pet.execution.field0,0x790,20,entry.actor,world.global66a338??world.getNativeNullSprite());
     }catch{}
    }
   }
   return entry;
  }
  entry.actor.execution.flag3667=grabbableWhenFree?1:0;
  // While attached to the rabbit's mouth (field32fc), let Petz own UpdateAttachedSprites
  // and DrawStacked (slot 0x70) identically to Petz Reframed's bunny.
  if(pet&&pet.execution.field32fc===entry.actor){
   const center=actorCenter(entry.actor);
   if(center){
    entry.syncedX=entry.lastX=center[0];
    entry.syncedY=entry.lastY=center[1];
   }
   return entry;
  }
  const movedInBabyz=moving||Boolean(spec.fromHand)||Math.hypot(cx-entry.lastX,cy-entry.lastY)>1.5;
  if(movedInBabyz){
   createNativeAlpoDrawPoint(entry.actor,world).setDrawPoint({},cx,cy);
   setActorVelocityZero(entry.actor);
   entry.syncedX=cx;entry.syncedY=cy;
   if(notifyOnHandRelease&&pet&&spec.fromHand){
    try{
     createNativePetEventInsertion(world).invoke(
      pet,pet.execution.field0,0x790,21,entry.actor,world.getNativeNullSprite());
    }catch{}
   }
  }else{
   const center=actorCenter(entry.actor);
   if(center&&Math.hypot(center[0]-cx,center[1]-cy)>48){
    createNativeAlpoDrawPoint(entry.actor,world).setDrawPoint({},cx,cy);
    setActorVelocityZero(entry.actor);
    entry.syncedX=cx;entry.syncedY=cy;
   }
  }
  entry.lastX=cx;entry.lastY=cy;
  return entry;
 }

 function syncProxies({babies=[],balls=[],items=[],foods=[],obstacles=[],wateringCan=null}={}){
  if(closed||!yard||world.global66a820!==yard.area)return;
  const pendingRemovals=[];
  const pet=liveRabbit();
  const tick=world.getShlGlobals()?.field368??0;

  solidObstacles=Array.isArray(obstacles)
   ?obstacles.filter(box=>Array.isArray(box)&&box.length>=4&&box.every(Number.isFinite)).map(box=>box.slice(0,4).map(n=>Math.trunc(n)))
   :[];

  // 1. Sync Back Yard balls.
  const seenBalls=new Set();
  for(const ball of balls){
   const toyName=BALL_TOY_NAMES[ball?.kind];
   if(!toyName||!ball?.id||!Array.isArray(ball.rect))continue;
   seenBalls.add(ball.id);
   syncProxyRecord(ballProxies,ball,toyName,pet,{grabbableWhenFree:true,notifyOnHandRelease:true,notifyWhenHeldNear:true});
  }
  retireMissingProxies(ballProxies,seenBalls,pendingRemovals);

  // 2. Sync shared Petz-compatible yard toys (plushies, brush, rattle, sponge, towel, flowers).
  const seenItems=new Set();
  for(const item of items){
   const toyName=SHARED_ITEM_TOY_NAMES[item?.kind];
   if(!toyName||!item?.id||!Array.isArray(item.rect))continue;
   seenItems.add(item.id);
   syncProxyRecord(itemProxies,item,toyName,pet,{grabbableWhenFree:true,notifyOnHandRelease:true,notifyWhenHeldNear:true});
  }
  retireMissingProxies(itemProxies,seenItems,pendingRemovals);

  // 3. Sync offered snacks, treats and milk bottles.
  const seenFoods=new Set();
  for(const item of foods){
   if(!item?.id||!Array.isArray(item.rect))continue;
   seenFoods.add(item.id);
   const isDrink=DRINK_KINDS.has(item.kind);
   const toyName=isDrink?'Milk Bottle':'Cheese';
   syncProxyRecord(foodProxies,item,toyName,pet,{grabbableWhenFree:true,notifyWhenHeldNear:true});
  }
  retireMissingProxies(foodProxies,seenFoods,pendingRemovals);

  // 4. Keep ground locomotion clear of solid room furniture such as the Toy Chest.
  if(pet&&solidObstacles.length&&world.global66a088?.fieldc!==pet&&!isOnLedge(pet)){
   const stateId=pet.stateMachine?.field4??-1;
   if(stateId!==10&&stateId!==9){
    const rect=actorBounds(pet);
    if(rect){
     const footX=Math.trunc((rect[0]+rect[2])/2),footY=rect[3];
     const [safeX,safeY]=clampOutsideObstacles(footX,footY);
     if(safeX!==footX||safeY!==footY){
      const center=actorCenter(pet)??[footX,footY];
      createNativeAlpoDrawPoint(pet,world).setDrawPoint({},center[0]+(safeX-footX),center[1]+(safeY-footY));
     }
    }
   }
  }

  // 3. Track baby positions for playful dodge when a baby rushes close (no grabbable plush proxy).
  const seenBabies=new Set();
  for(const baby of babies){
   if(!baby?.id||!Array.isArray(baby.rect))continue;
   seenBabies.add(baby.id);
   const cx=Math.trunc((baby.rect[0]+baby.rect[2])/2);
   const cy=Math.trunc((baby.rect[1]+baby.rect[3])/2);
   let entry=babyProxies.get(baby.id);
   if(!entry){
    entry={id:baby.id,lastX:cx,lastY:cy};
    babyProxies.set(baby.id,entry);
   }
   const speed=Math.hypot(cx-entry.lastX,cy-entry.lastY);
   if(pet&&world.global66a088?.fieldc!==pet&&tick-lastBabyDodgeTick>24){
    const pCenter=actorCenter(pet);
    if(pCenter){
     const dist=Math.hypot(cx-pCenter[0],cy-pCenter[1]);
     if(dist<95&&speed>4&&!isOnLedge(pet)){
      lastBabyDodgeTick=tick;
      const rawAwayX=Math.max(56,Math.min(width-56,pCenter[0]+(pCenter[0]>=cx?140:-140)));
      const horizon=yard.surfaceMap?surfaceMapHorizonAt(yard.surfaceMap,rawAwayX):pCenter[1];
      const rawAwayY=Math.max(horizon+20,Math.min(height-32,pCenter[1]));
      const [awayX,awayY]=clampOutsideObstacles(rawAwayX,rawAwayY);
      const empty=world.getNativeNullSprite();
      pushGoal(pet,31,empty,empty,99,awayX,awayY,0);
     }
    }
   }
   entry.lastX=cx;entry.lastY=cy;
  }
  for(const id of [...babyProxies.keys()]){
   if(!seenBabies.has(id))babyProxies.delete(id);
  }

  // 4. Watering Can spray reaction (playful hop aside instead of deleting).
  if(pet&&wateringCan?.pouring&&Array.isArray(wateringCan.rect)&&world.global66a088?.fieldc!==pet&&tick-lastPourTick>20){
   const pRect=actorBounds(pet);
   if(pRect){
    const pourX=Math.trunc((wateringCan.rect[0]+wateringCan.rect[2])/2);
    const pourY=wateringCan.rect[3];
     if(pourX>=pRect[0]-45&&pourX<=pRect[2]+45&&pourY>=pRect[1]-90&&pourY<=pRect[3]+45&&!isOnLedge(pet)){
     lastPourTick=tick;
     const pCenter=actorCenter(pet)??[Math.trunc(width/2),Math.trunc(height*0.65)];
     const rawHopX=Math.max(56,Math.min(width-56,pCenter[0]+(pCenter[0]>=pourX?150:-150)));
     const horizon=yard.surfaceMap?surfaceMapHorizonAt(yard.surfaceMap,rawHopX):pCenter[1];
     const rawHopY=Math.max(horizon+20,Math.min(height-32,pCenter[1]));
     const [hopX,hopY]=clampOutsideObstacles(rawHopX,rawHopY);
     const empty=world.getNativeNullSprite();
     pushGoal(pet,31,empty,empty,99,hopX,hopY,0);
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
  const tick=world.getShlGlobals()?.field368??0;
  // Detect native carries, drops/tosses, and kicks/bats by the rabbit across all proxy items.
  for(const [allowKick,map] of [[true,ballProxies],[true,itemProxies],[false,foodProxies]]){
   for(const entry of map.values()){
    if(entry.heldByBabyz||!nativeRuntimeOptionalOwner(heap,entry.actor)||entry.actor.execution.flag1c8)continue;
    const center=actorCenter(entry.actor);
    if(!center)continue;
    if(pet.execution.field32fc===entry.actor){
     entry.carryVx=center[0]-entry.syncedX;
     entry.carryVy=center[1]-entry.syncedY;
     entry.syncedX=entry.lastX=center[0];
     entry.syncedY=entry.lastY=center[1];
     entry.wasCarried=true;
     continue;
    }
    if(entry.wasCarried){
     entry.wasCarried=false;
     entry.lastImpulseTick=tick;
     const {speed,angle}=readActorVelocity(entry.actor);
     const rad=angle*(Math.PI/128);
     const rawVx=Math.abs(speed)>=1?-Math.sin(rad)*speed*0.35:entry.carryVx;
     const rawVy=Math.abs(speed)>=1?Math.cos(rad)*speed*0.35:entry.carryVy;
     entry.carryVx=0;entry.carryVy=0;
     entry.syncedX=entry.lastX=center[0];
     entry.syncedY=entry.lastY=center[1];
     setActorVelocityZero(entry.actor);
     onBallImpulse?.({
      id:entry.id,
      vx:Math.max(-16,Math.min(16,Math.round(rawVx))),
      vy:Math.max(-12,Math.min(12,Math.round(rawVy))),
     });
     continue;
    }
    if(!allowKick||entry.movingInBabyz||tick-entry.lastImpulseTick<10)continue;
    const dx=center[0]-entry.syncedX,dy=center[1]-entry.syncedY;
    const {speed}=readActorVelocity(entry.actor);
    if((Math.hypot(dx,dy)>=4||Math.abs(speed)>=2.5)&&world.global66a088?.fieldc!==entry.actor){
     const pCenter=actorCenter(pet);
     if(pCenter&&Math.hypot(pCenter[0]-center[0],pCenter[1]-center[1])<110){
      entry.lastImpulseTick=tick;
      entry.syncedX=center[0];
      entry.syncedY=center[1];
      setActorVelocityZero(entry.actor);
      const vx=Math.max(-16,Math.min(16,dx||Math.sign(center[0]-pCenter[0])*6));
      const vy=Math.max(-12,Math.min(12,dy));
      onBallImpulse?.({id:entry.id,vx,vy});
     }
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
    for(const map of [ballProxies,itemProxies,foodProxies]){
     for(const entry of map.values())pending.push(...removeTrialToy({world,heap},entry.actor));
     map.clear();
    }
    babyProxies.clear();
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
