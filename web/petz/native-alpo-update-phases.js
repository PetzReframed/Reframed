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
import {nativeRuntimeMemoryFor,nativeByteDataView} from '../shared/native-runtime-memory.js';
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
export function createNativeAlpoUpdatePhases(actor,world,updateScenePhase,invokeVirtual){
 const fail=name=>{throw Error(`Native Alpo input requires ${name}.`);};
 const heap=nativeRuntimeMemoryFor(actor),s=actor.execution,links=createNativeReferenceLink(world);
 const nil=value=>value===null||value===0;
 const integer=value=>{if(!Number.isInteger(value))fail('integer native field');return value;};
 const byte=value=>typeof value==='boolean'?Number(value):(integer(value)&255);
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const dispatch=(owner,table,slot,...args)=>{if(invokeVirtual===undefined)return call('invokeNativeAlpoInputVirtual',owner,table,slot,...args);const result=invokeVirtual(owner,table,slot,...args);if(result?.then)fail('synchronous input virtual');return result;};
 const virtual=(owner,slot,...args)=>dispatch(owner,owner.execution.field0,slot,...args);
 const shell=()=>call('getShlGlobals');
 const global=name=>{if(world[name]===undefined)fail(name);return world[name];};
 // +28/+228 may return a shared native RECT or the existing named live view.
 // Keep every edge read lazy: x is captured before left/right, y only afterward.
 const inside=(mouse,rect)=>{
  const x=integer(mouse.field2f8),first=rect.field0,native=first!==undefined;
  if(x<integer(native?first:rect.left)||x>=integer(native?rect.field8:rect.right))return false;
  const y=integer(mouse.field2fc);return y>=integer(native?rect.field4:rect.top)&&y<integer(native?rect.fieldc:rect.bottom);
 };
 function runInputPhase(){
  if(!heap)fail('shared actor heap');
  // All28 automatic bytes are initialized before use (vector12,predicate16).
  // The vector at +0 is stored as its record would store it (the pointer
  // slot through writePointer, the DWORDs +4 and +8 in place) and read back
  // through readPointer; the record projections are made only for an input
  // actor (+3667), the only path that uses them.
  const stack=heap.registerStackStorage(new Uint8Array(28));
  let views=null,vector=null,predicate=null;
  const project=()=>{views=createNativeHeapRecordViews(heap,stack);views.pointers.add(0);vector=views.record(0,12);predicate=views.record(12,16);};
  let allocated=false,predicateLive=false;
  const cleanup=()=>{if(allocated&&!nil(heap.readPointer(stack,0)))call('freeNativePetConstruction',heap.readPointer(stack,0));heap.releaseStackStorage(stack);};
  try{
   const data=nativeByteDataView(stack);
   heap.writePointer(stack,0,null);data.setInt32(4,0,true);data.setInt32(8,0,true);
   const raw=call('allocateNativePetConstruction',1);
   if(nil(raw)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native PetzNew failure'),{nativeCode:error.code});}
   heap.bytes(raw).fill(0);heap.writePointer(stack,0,raw);allocated=true;
   if(typeof updateScenePhase!=='function')fail('native child updateScenePhase');
   const base=updateScenePhase(s.field3430,0);if(base?.then)fail('synchronous child update');
   links.assign(s.field3c3c,s.field3c38);
   if(!nil(s.field3c58)){
    links.assign(s.field3c3c,s.field3c58);
    if(!nil(s.field3c58)){const ref=s.field3c4c;if(ref.field4!==ref)links.detach(ref);ref.fieldc=null;}
   }
   if(byte(s.flag3667)!==0){
    project();
    if(nil(virtual(actor,0x21c))&&nil(global('global66a088').fieldc)&&nil(global('global66a098').fieldc)){
     let mouse=shell(),rect=virtual(actor,0x28);
     if(inside(mouse,rect)){
      if(!nil(s.field3b64)&&!nil(castNativeStartupArea(s.field3b64,world)))links.assign(global('global66a098'),actor);
      if(byte(shell().flag2d0)!==0&&byte(shell().flag2d1)===0){virtual(actor,0x194);if(world.nativeSpriteRightClicked!==undefined)world.nativeSpriteRightClicked(actor);} //port addition (native-vase-send.js): the application is told which sprite got the right press, after its own +194
     }
     mouse=shell();rect=virtual(actor,0x228);
     if(inside(mouse,rect)&&byte(shell().flag2da)!==0&&byte(shell().flag2db)===0){
      const table=s.field0,cursor=global('global66a338');
      dispatch(actor,table,0x220,cursor,0);
      call('resetNativeAlpoInputCursor',global('global663238'),0,0); //45f0f0
      const cursorType=virtual(actor,0x180);
      call('setNativeAlpoInputCursor',global('global663238'),cursorType); //45eb20
      const area=nil(s.field3b64)?null:castNativeStartupArea(s.field3b64,world);
      if(area!==global('global66a820')&&virtual(actor,0x18c,4)===-1)createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1);
      shell().field514=10;
     }
    }
    if(s.field3c38===global('global66a338')&&byte(shell().flag2da)===0){
     virtual(actor,0x220,null,0);call('setNativeAlpoInputCursor',global('global663238'),0);
     const mouse=shell(),old=shell(),dy=(mouse.field2fc-old.field304)|0,dx=(mouse.field2f8-old.field300)|0;
     virtual(actor,0x298,views.record(12,16),dx,dy);
     const bytes=heap.bytes(actor),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
     const speed=()=>view.getFloat64(0x3bd0,true),setSpeed=value=>view.setFloat64(0x3bd0,value,true);
     if(speed()<0.5&&speed()>-0.5)setSpeed(0);
     if(speed()>200)setSpeed(200);
     if(speed()<30){
      const scene=s.field3b64,output=createNativeWorldFrameOutput(world);
      for(const at of [12,16,20])views.pointers.add(at);
      output.constructPredicate(predicate);predicateLive=true;
      if(world.enumerateNativeAlpoInputDropTargets===undefined)createNativeSceneCandidateQuery(new Proxy(world,{get(target,name){if(name==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const value=Reflect.get(target,name,target);return typeof value==='function'?value.bind(world):value;}})).query(scene,vector,predicate,4); //41b990
      else call('enumerateNativeAlpoInputDropTargets',scene,vector,predicate,4,0);
      predicateLive=false;output.destroyPredicate(predicate);
      for(let index=(vector.field4-1)|0;index>=0;index--){
       let target=nativeActorPointers(vector.field0)[index];
       if(target===actor)continue;
       if(byte(virtual(target,0x1bc,actor))!==0)continue;
       target=nativeActorPointers(vector.field0)[index];const response=virtual(target,0x1a4,actor);
       if(response===1)break;
       if(response===2){target=nativeActorPointers(vector.field0)[index];const host=target.execution.field3430,table=host.field0,cursor=global('global66a338');if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='paintcan')createNativePaintCan(world,createNativeToyUpdateVirtuals(world)).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='vase')createNativeMarbleVase(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='xmasbox')createNativeXmasBox(world,createNativeToyUpdateVirtuals(world)).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='easterbasket')createNativeLegacyEasterBasket(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='cannon')createNativeCircusCannon(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeKitchenPropHostKind(table)==='circuswagon')createNativeCircusWagonShelves(world).moveInside(host,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='chest')createNativeTreasureChest(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='coalbag')createNativeCoalBag(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='tbox')createNativeSpriteTreatBox(world).moveInside(target,actor,cursor);else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='bask')createNativeSpriteBask(world).moveInside(target,actor,cursor); /*Sprite_Bask Host+14 493530*/else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='surprise')createNativeSurprise(world,createNativeToyUpdateVirtuals(world)).moveInside(target,actor,cursor); /*Sprite_Pres Host+14 4a1050*/else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeFamilyRoomToyHostKind(table)==='hole')createNativeSceneMembership(world).moveToArea(global('global66a810'),actor,host,-1); /*Sprite_Hole Host+14 49bdd0: centre and clip (the membership add), then 4c1c60*/else if(world.invokeNativeAlpoInputHostVirtual===undefined&&table===NATIVE_CASE_TABLES.host)createNativeCaseHostAdd(world).add(host,actor,cursor); /*Case Host+14 4e2560*/else if(world.invokeNativeAlpoInputHostVirtual===undefined&&nativeKitchenPropHostKind(table)==='salonclosetcase')createNativeKitchenProp(world,target.execution.field0).moveInside(target,actor,cursor); /*Sprite_CClo Host+14 4e6510*/else if(world.invokeNativeAlpoInputHostVirtual===undefined&&isNativeKitchenCabinetHostTable(table))createNativeKitchenCabinet(world).moveInside(host,actor,cursor); /*Sprite_Cabn Host+14 4dfc00*/else call('invokeNativeAlpoInputHostVirtual',host,table,0x14,actor,cursor);break;}
      }
     }
    }
    if(byte(virtual(actor,0x1d0))!==0&&!nil(s.field3b64)&&s.field3b64.field10c===3)virtual(actor,0x198,0);
    if(byte(virtual(actor,0x1d4))!==0&&!nil(s.field3b64)&&s.field3b64.field10c===3)virtual(actor,0x19c,0,0);
   }
   cleanup();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicateLive)createNativeWorldFrameOutput(world).destroyPredicate(predicate);cleanup();}throw error;}
 }
 return {runInputPhase};
}
