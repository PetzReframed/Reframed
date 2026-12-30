import {createNativePaintCan} from './native-paint-can.js';
import {createNativeMarbleVase} from './native-marble-vase.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeXmasBox} from './native-xmas-box.js';
import {createNativeLegacyEasterBasket} from './native-legacy-easter-basket.js';
import {createNativeCircusCannon} from './native-circus-cannon.js';
import {createNativeCircusWagonShelves} from './native-circus-wagon-shelves.js';
import {createNativeCoalBag} from './native-coal-bag.js';
import {createNativeTreasureChest} from './native-treasure-chest.js';
import {createNativeSpriteBask} from './native-sprite-bask.js';
import {createNativeSurprise} from './native-surprise.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {nativeRuntimeMemoryFor,nativeByteDataView,canBorrowNativeSnapshot} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorPointers} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeCaseHostAdd} from './native-case-host-add.js';
import {createNativeKitchenCabinet,isNativeKitchenCabinetHostTable} from './native-kitchen-cabinet.js';
import {nativeKitchenPropHostKind} from './native-kitchen-prop-tables.js';
import {createNativeKitchenProp} from './native-kitchen-props.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';

// A right press over a pet lifts it, even when the Case or Vase behind it also gets the press.
export function nativePointerOverPet(world){
 const manager=world.global66a810,actors=manager.actors,s=world.getShlGlobals(),x=s.field2f8,y=s.field2fc;
 for(let i=0;i<manager.actorCount;i++){
  const e=actors[i]?.execution;
  if(!e||!(isNativeBreedVtable(e.field0)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(e.field0?.address)))continue;
  if(e.field3b64===world.global66a820&&x>=e.field140&&x<e.field148&&y>=e.field144&&y<e.field14c)return true;
 }
 return false;
}

// Alpo Host input4a7070..4a74fe,1166bytes SHA256
// a1f6cd9f6a386d0065fd6875a94d1f1b293d03441cc4fbb9199e593ac7536c25.
// Receiver is the actor whose embedded Host is +3430. This direct base-body API
// does not grant unknown vtables a phase. The caller owns captured-table screening.
const fail=name=>{throw Error(`Native Alpo input requires ${name}.`);};
const nil=value=>value===null||value===0;
const integer=value=>{if(!Number.isInteger(value))fail('integer native field');return value;};
const byte=value=>typeof value==='boolean'?Number(value):(integer(value)&255);
// +28/+228 may return a shared native RECT or the existing named live view.
// Keep every edge read lazy: x is captured before left/right, y only afterward.
const inside=(mouse,rect)=>{
 const x=integer(mouse.field2f8),first=rect.field0,native=first!==undefined;
 if(x<integer(native?first:rect.left)||x>=integer(native?rect.field8:rect.right))return false;
 const y=integer(mouse.field2fc);return y>=integer(native?rect.field4:rect.top)&&y<integer(native?rect.fieldc:rect.bottom);
};
const inputServicesByWorld=new WeakMap();
function inputServicesFor(world){
 if(!world||(typeof world!=='object'&&typeof world!=='function'))return{links:createNativeReferenceLink(world),output:null,membership:null,toyVirtuals:null};
 let svc=inputServicesByWorld.get(world);
 if(!svc){svc={links:createNativeReferenceLink(world),output:null,membership:null,toyVirtuals:null};inputServicesByWorld.set(world,svc);}
 return svc;
}
function callWorld(world,name,...args){if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;}
function dispatchVirtual(world,invokeVirtual,owner,table,slot,...args){if(invokeVirtual===undefined)return callWorld(world,'invokeNativeAlpoInputVirtual',owner,table,slot,...args);const result=invokeVirtual(owner,table,slot,...args);if(result?.then)fail('synchronous input virtual');return result;}
function globalValue(world,name){if(world[name]===undefined)fail(name);return world[name];}

function initInputStack(heap,world,stack){
 const data=nativeByteDataView(stack);
 heap.writePointer(stack,0,null);data.setInt32(4,0,true);data.setInt32(8,0,true);
 const raw=callWorld(world,'allocateNativePetConstruction',1);
 if(nil(raw)){const error=callWorld(world,'getRawMemoryErrorState');error.parameter='0';error.code=1;callWorld(world,'reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native PetzNew failure'),{nativeCode:error.code});}
 heap.bytes(raw).fill(0);heap.writePointer(stack,0,raw);
}

// World-cached stateless Alpo input phase 4a7070 without per-actor factory closures.
export function runNativeAlpoInputPhase(actor,world,updateScenePhase,invokeVirtual){
 const heap=nativeRuntimeMemoryFor(actor),s=actor.execution;
 if(!heap)fail('shared actor heap');
 const svc=inputServicesFor(world),links=svc.links;
 // All28 automatic bytes are initialized before use (vector12,predicate16).
 // The vector at +0 is stored as its record would store it (the pointer
 // slot through writePointer, the DWORDs +4 and +8 in place) and read back
 // through readPointer. The record projections are made only when releasing
 // from the cursor, the only path that uses them. Under Fast weather with
 // the stock private heap, the scratch frame and empty vector also wait for
 // that path.
 const deferStack=Boolean(world.nativeWeatherDormancy?.enabled&&canBorrowNativeSnapshot(heap,world));
 let stack=null,views=null,vector=null,predicate=null,allocated=false,predicateLive=false;
 try{
  if(!deferStack){
   stack=heap.registerStackStorage(heap.borrowStackBytes(28));
   initInputStack(heap,world,stack);allocated=true;
  }
  if(typeof updateScenePhase!=='function')fail('native child updateScenePhase');
  const base=updateScenePhase(s.field3430,0);if(base?.then)fail('synchronous child update');
  links.assign(s.field3c3c,s.field3c38);
  if(!nil(s.field3c58)){
   links.assign(s.field3c3c,s.field3c58);
   if(!nil(s.field3c58)){const ref=s.field3c4c;if(ref.field4!==ref)links.detach(ref);ref.fieldc=null;}
  }
  if(byte(s.flag3667)!==0&&actor?.babyzHiddenProxy!==true){
   if(nil(dispatchVirtual(world,invokeVirtual,actor,s.field0,0x21c))&&nil(globalValue(world,'global66a088').fieldc)&&nil(globalValue(world,'global66a098').fieldc)){
    let mouse=callWorld(world,'getShlGlobals'),rect=dispatchVirtual(world,invokeVirtual,actor,s.field0,0x28);
    if(inside(mouse,rect)){
     if(!nil(s.field3b64)&&!nil(castNativeStartupArea(s.field3b64,world)))links.assign(globalValue(world,'global66a098'),actor);
     if(byte(callWorld(world,'getShlGlobals').flag2d0)!==0&&byte(callWorld(world,'getShlGlobals').flag2d1)===0){dispatchVirtual(world,invokeVirtual,actor,s.field0,0x194);if(world.nativeSpriteRightClicked!==undefined)world.nativeSpriteRightClicked(actor);} //port addition (native-vase-send.js): the application is told which sprite got the right press, after its own +194
    }
    mouse=callWorld(world,'getShlGlobals');rect=dispatchVirtual(world,invokeVirtual,actor,s.field0,0x228);
    if(inside(mouse,rect)&&byte(callWorld(world,'getShlGlobals').flag2da)!==0&&byte(callWorld(world,'getShlGlobals').flag2db)===0){
     const table=s.field0,cursor=globalValue(world,'global66a338');
     dispatchVirtual(world,invokeVirtual,actor,table,0x220,cursor,0);
     callWorld(world,'resetNativeAlpoInputCursor',globalValue(world,'global663238'),0,0); //45f0f0
     const cursorType=dispatchVirtual(world,invokeVirtual,actor,s.field0,0x180);
     callWorld(world,'setNativeAlpoInputCursor',globalValue(world,'global663238'),cursorType); //45eb20
     const area=nil(s.field3b64)?null:castNativeStartupArea(s.field3b64,world);
     if(area!==globalValue(world,'global66a820')&&dispatchVirtual(world,invokeVirtual,actor,s.field0,0x18c,4)===-1)(svc.membership??=createNativeSceneMembership(world)).addToCurrent(globalValue(world,'global66a810'),actor,-1);
     callWorld(world,'getShlGlobals').field514=10;
    }
   }
   if(s.field3c38===globalValue(world,'global66a338')&&byte(callWorld(world,'getShlGlobals').flag2da)===0){
    if(stack===null){stack=heap.registerStackStorage(heap.borrowStackBytes(28));initInputStack(heap,world,stack);allocated=true;}
    views=createNativeHeapRecordViews(heap,stack);views.pointers.add(0);vector=views.record(0,12);predicate=views.record(12,16);
    dispatchVirtual(world,invokeVirtual,actor,s.field0,0x220,null,0);callWorld(world,'setNativeAlpoInputCursor',globalValue(world,'global663238'),0);
    const mouse=callWorld(world,'getShlGlobals'),old=callWorld(world,'getShlGlobals'),dy=(mouse.field2fc-old.field304)|0,dx=(mouse.field2f8-old.field300)|0;
    dispatchVirtual(world,invokeVirtual,actor,s.field0,0x298,views.record(12,16),dx,dy);
    const bytes=heap.bytes(actor),view=nativeByteDataView(bytes);
    let speed=view.getFloat64(0x3bd0,true);
    if(speed<0.5&&speed>-0.5){view.setFloat64(0x3bd0,0,true);speed=0;}
    if(speed>200){view.setFloat64(0x3bd0,200,true);speed=200;}
    if(speed<30){
     const scene=s.field3b64,output=svc.output??=createNativeWorldFrameOutput(world);
     for(const at of [12,16,20])views.pointers.add(at);
     output.constructPredicate(predicate);predicateLive=true;
     if(world.enumerateNativeAlpoInputDropTargets===undefined)createNativeSceneCandidateQuery(world).query(scene,vector,predicate,4,null,false,output.invokePredicate); //41b990
     else callWorld(world,'enumerateNativeAlpoInputDropTargets',scene,vector,predicate,4,0);
     predicateLive=false;output.destroyPredicate(predicate);
     for(let index=(vector.field4-1)|0;index>=0;index--){
      let target=nativeActorPointers(vector.field0)[index];
      if(target===actor)continue;
      if(byte(dispatchVirtual(world,invokeVirtual,target,target.execution.field0,0x1bc,actor))!==0)continue;
      target=nativeActorPointers(vector.field0)[index];const response=dispatchVirtual(world,invokeVirtual,target,target.execution.field0,0x1a4,actor);
      if(response===1)break;
      if(response===2){target=nativeActorPointers(vector.field0)[index];const host=target.execution.field3430,table=host.field0,cursor=globalValue(world,'global66a338');if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='paintcan')createNativePaintCan(world,svc.toyVirtuals??=createNativeToyUpdateVirtuals(world)).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='vase')createNativeMarbleVase(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='xmasbox')createNativeXmasBox(world,svc.toyVirtuals??=createNativeToyUpdateVirtuals(world)).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='easterbasket')createNativeLegacyEasterBasket(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='cannon')createNativeCircusCannon(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeKitchenPropHostKind(table)==='circuswagon')createNativeCircusWagonShelves(world).moveInside(host,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='chest')createNativeTreasureChest(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='coalbag')createNativeCoalBag(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='tbox')createNativeSpriteTreatBox(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='bask')createNativeSpriteBask(world).moveInside(target,actor,cursor); /*Sprite_Bask Host+14 493530*/else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='surprise')createNativeSurprise(world,svc.toyVirtuals??=createNativeToyUpdateVirtuals(world)).moveInside(target,actor,cursor); /*Sprite_Pres Host+14 4a1050*/else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='hole')(svc.membership??=createNativeSceneMembership(world)).moveToArea(globalValue(world,'global66a810'),actor,host,-1); /*Sprite_Hole Host+14 49bdd0: centre and clip (the membership add), then 4c1c60*/else if(world.invokeNativeAlpoInputHostVirtual===undefined&&table===NATIVE_CASE_TABLES.host)createNativeCaseHostAdd(world).add(host,actor,cursor); /*Case Host+14 4e2560*/else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeKitchenPropHostKind(table)==='salonclosetcase')createNativeKitchenProp(world,target.execution.field0).moveInside(target,actor,cursor); /*Sprite_CClo Host+14 4e6510*/else if(world.invokeNativeAlpoInputHostVirtual===undefined&&isNativeKitchenCabinetHostTable(table))createNativeKitchenCabinet(world).moveInside(host,actor,cursor); /*Sprite_Cabn Host+14 4dfc00*/else callWorld(world,'invokeNativeAlpoInputHostVirtual',host,table,0x14,actor,cursor);break;}
     }
    }
   }
   if(byte(dispatchVirtual(world,invokeVirtual,actor,s.field0,0x1d0))!==0&&!nil(s.field3b64)&&s.field3b64.field10c===3)dispatchVirtual(world,invokeVirtual,actor,s.field0,0x198,0);
   if(byte(dispatchVirtual(world,invokeVirtual,actor,s.field0,0x1d4))!==0&&!nil(s.field3b64)&&s.field3b64.field10c===3)dispatchVirtual(world,invokeVirtual,actor,s.field0,0x19c,0,0);
  }
  if(stack!==null){const ptr=allocated?heap.readPointer(stack,0):null;if(!nil(ptr))callWorld(world,'freeNativePetConstruction',ptr);heap.releaseStackStorage(stack);}
 }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicateLive)(svc.output??=createNativeWorldFrameOutput(world)).destroyPredicate(predicate);if(stack!==null){const ptr=allocated?heap.readPointer(stack,0):null;if(!nil(ptr))callWorld(world,'freeNativePetConstruction',ptr);heap.releaseStackStorage(stack);}}throw error;}
}
export function createNativeAlpoUpdatePhases(actor,world,updateScenePhase,invokeVirtual){
 return {runInputPhase:()=>runNativeAlpoInputPhase(actor,world,updateScenePhase,invokeVirtual)};
}
