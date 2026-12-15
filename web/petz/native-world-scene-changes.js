import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {isNativeFootprintTable,createNativeFootprint} from './native-footprint.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {isNativeFamilyRoomModuleToyRoot,nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import { createNativeReferenceLink, NATIVE_SPRITE_REFERENCE_LINK_VTABLE, NATIVE_REFERENCE_LINK_BASE_VTABLE } from './native-reference-link.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { nativeRuntimeMemoryFor, nativeRuntimePointerSlots } from '../shared/native-runtime-memory.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { createNativeModuleUnloading } from './native-module-unloading.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';

// Original PE SHA256 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Complete bodies and five native unwind entries pinned by Python evidence.
// 4ce070..4ce29c: collect doomed actors into owning reference records before
// invoking any deleting destructor. 4b9330/4b9460 grow/construct that vector.
// The manager/global actor lists remain live during collection. A missing pet
// WORD4900 partner faults, rather than silently skipping the native null call.
// Unknown virtuals and actor deleting destructors require the explicit host
// invokeNativeWorldSceneChangeVirtual(actor,capturedTable,slot,...arguments).
// Module unloading uses the actual shared getNativeResourceLibraryModuleQueue.
export function createNativeWorldSceneChanges(world) {
  const fail = name => { throw new Error(`Native scene changes requires ${name}.`); };
  const call = (name,...args) => {
    if(typeof world[name] !== 'function')fail(name);
    const result=world[name](...args);
    if(result?.then)fail(`synchronous ${name}`);
    return result;
  };
  const integer = n => { if(!Number.isInteger(n))fail('signed DWORD');return n|0; };
  const state = actor => actor?.execution ?? fail('nonnull actor execution');
  // An in-range slot of a live base allocation reads through the heap's
  // pointer slots: pointerWords(raw)[index] is readPointer(raw, index * 4).
  const at = (raw,index) => {
    const slots = nativeRuntimePointerSlots(raw);
    if (slots !== null && Number.isInteger(index) && index >= 0 && index < slots.count) return slots.read(index * 4);
    return (nativeRuntimeMemoryFor(raw)?.pointerWords(raw) ?? raw)[index];
  };
  const links=createNativeReferenceLink(world);
  function invoke(actor,slot,...args) {
    const s=state(actor),table=s.field0;
    // The registry scans every loaded toy and weather particle each tick.
    // These canonical tables answer +68 from the live deletion byte.
    if(slot===0x68&&(nativeWeatherParticleKind(table)||isNativeFamilyRoomModuleToyRoot(table)))
      return integer(s.flag1c8)&255;
    const pet=isNativeBreedVtable(table)||table?.address===0x5b7e28;
    const known=nativeEditorOutlineKind(table)||(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table))||isNativeEnchantedBoxTable(table)||isNativeFootprintTable(table)||table===NATIVE_MOUSE_SPRITE_TABLES.root||table===NATIVE_BANNER_SPRITE_TABLES.root||pet||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||nativeAdoptionBackgroundKind(table)||nativeWeatherSpriteKind(table)||nativeWeatherParticleKind(table)||table===NATIVE_HART_TABLES.root||table===NATIVE_DOOR_TABLES.root||isNativeAdoptionSpriteTable(table)||isNativeCaseTable(table)||isNativeLairTable(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeFamilyRoomBackgroundKind(table)||([0x5b5510,0x5b7648,0x5bbe20,0x5b64c8,0x5bad18].includes(table?.address)||isNativeUtilitySpriteSubclass(table));
    if(isNativeFootprintTable(table)&&slot===0)return createNativeFootprint(world).destroy(actor,...args);
    if(slot===0&&world.invokeNativeWorldSceneChangeVirtual===undefined)return createNativeActorDeletion(world).invoke(actor,table,slot,...args);
    if(known&&slot===0x68)return integer(s.flag1c8)&255;
    if(known&&slot===0x10)return Number(pet);
    return call('invokeNativeWorldSceneChangeVirtual',actor,table,slot,...args);
  }
  function reference() {
    const r={field0:NATIVE_SPRITE_REFERENCE_LINK_VTABLE,fieldc:null};r.field4=r;r.field8=r;return r;
  }
  function retire(r) {
    const next=r.field4;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;
    if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}
  }
  function* resolveWorldSceneChangesTask(manager) {
    let raw=call('allocateNativePetConstruction',0),records=[],count=0,capacity=0,active=null;
    const allocate=n=>{
      const memoryRaw=call('allocateNativePetConstruction',(n*16)>>>0),heap=nativeRuntimeMemoryFor(memoryRaw);
      if(!heap)fail('shared reference vector allocation');
      const views=createNativeHeapRecordViews(heap,memoryRaw),rows=[];
      for(let i=0;i<n;i++){for(let j=0;j<16;j+=4)views.pointers.add(i*16+j);rows.push(views.record(i*16,16));}
      return {raw:memoryRaw,records:rows};
    };
    const construct=(rows,start,n)=>{
      for(let i=start;i<start+n;i++)for(const key of ['field0','field4','field8','fieldc'])rows[i][key]=0;
      for(let i=start;i<start+n;i++){const r=rows[i];r.field8=r;r.field4=r;r.fieldc=null;r.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;}
    };
    function append(target) {
      active=reference();links.assign(active,target);
      if(count+1>capacity){
        capacity=Math.max(1,(capacity*2)|0,(count+1)|0);
        const oldRaw=raw,old=records,next=allocate(capacity);raw=next.raw;records=next.records;
        construct(records,0,count);
        for(let i=0;i<count;i++)links.assign(records[i],old[i].fieldc);
        for(let i=0;i<count;i++)links.destroy(old[i],0);
        if(oldRaw!==null)call('freeNativePetConstruction',oldRaw);
      }
      const index=count++;construct(records,index,1);
      links.assign(records[index],active.fieldc);retire(active);active=null;
    }
    const cleanup=()=>{for(let i=0;i<count;i++)links.destroy(records[i],0);if(raw!==null)call('freeNativePetConstruction',raw);};
    try {
      for(let i=0;i<integer(manager.field50);i++){
        if(!(invoke(at(manager.field4c,i),0x68)&255))continue;
        if(invoke(at(manager.field4c,i),0x10)&255){
          const id=integer(state(at(manager.field4c,i)).field4900)&65535;
          if(id!==65535){
            let partner=null;const n=integer(world.global66a860);
            for(let j=0;j<n;j++){const candidate=at(world.global66a85c,j);if((integer(state(candidate).field3694)&65535)===id){partner=at(world.global66a85c,j);break;}}
            if(!(invoke(partner,0x68)&255))append(partner);
          }
        }
        append(at(manager.field4c,i));
      }
      for(let i=0;i<count;i++){const target=records[i].fieldc;if(target!==null){if(isNativeFootprintTable(state(target).field0))createNativeFootprint(world).destroy(target,1);else if(world.invokeNativeWorldSceneChangeVirtual===undefined)yield* createNativeActorDeletion(world).invokeTask(target,state(target).field0,0,1);else{const operation=invoke(target,0,1);if(operation?.next)yield* operation;}}}
      const queue=call('getNativeResourceLibraryModuleQueue');
      if(integer(queue.field4)>0)createNativeModuleUnloading(world,{queue}).flush();
    } catch(error) {
      if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);cleanup();}
      throw error;
    }
    cleanup();
  }
  function resolveWorldSceneChanges(manager){return runNativeSynchronousTask(resolveWorldSceneChangesTask(manager));}
  return {resolveWorldSceneChanges,resolveWorldSceneChangesTask,hostServices:{resolveWorldSceneChanges}};
}

