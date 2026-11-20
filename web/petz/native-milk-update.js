import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';
import {createNativeLightFrameUpdate} from './native-light-frame-update.js';
import {createNativeEdibleToyClicks} from './native-edible-toy-clicks.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
// Milk4a5b30 calls Edible4ec570 on its embedded Host, then reloads root2ec.
export function createNativeMilkUpdate(world,updateScenePhase){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Milk update requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Milk update requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeMilkUpdateVirtual!==undefined)return call('invokeNativeMilkUpdateVirtual',actor,table,slot,...args);
  if(nativeStarterToyKind(table)){
   const s=actor.execution;
   if(slot===0x27c){const raw=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(raw.buffer,raw.byteOffset,raw.length).getFloat64(0x3bd0,true);}
   if(slot===0x1d8)return s.flag3b9c;
   if(slot===0x18c)return s[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`];
   if([0x190,0x330,0x32c,0x328,0x110,0x1ac].includes(slot))return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);
   if(slot===0x21c)return s.field3c38;
   if(slot===0x2ec){
    //4ec930's unheld branch exits before any material interaction or allocation.
    if(nil(invoke(actor,s.field0,0x21c)))return;
    return createNativeEdibleToyClicks(world,createNativeToyUpdateVirtuals(world)).heldUpdate(actor);
   }
  }
  return call('invokeUnknownNativeMilkUpdateVirtual',actor,table,slot,...args);
 }
 function runEdible(actor){
  if(world.runNativeEdibleAlpoUpdate===undefined)createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();else call('runNativeEdibleAlpoUpdate',actor);
  const s=actor.execution,controls=createNativeFudgerControls(actor,world),speed=invoke(actor,s.field0,0x27c),table=s.field0;
  if(speed>30){
   if(Number(invoke(actor,table,0x1d8))&255){invoke(actor,s.field0,0x190,10,3);const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Milk update requires nextRandom.');const first=random.call(world)|0,second=random.call(world)|0,sign=((first>>2)%2)!==0?1:-1;controls.setDriftTarget(0x298,Math.imul(((second>>2)%16)+16,sign));}
  }else if(invoke(actor,table,0x18c,10)===3){
   invoke(actor,s.field0,0x190,10,40);const captured=s.field0,z=invoke(actor,captured,0x330,0),y=invoke(actor,s.field0,0x32c,0),x=invoke(actor,s.field0,0x328,0);invoke(actor,captured,0x110,x,y,z,0);
   for(const offset of [0x1f58,0x1de8,0x1ea0])controls.setAimTarget(offset,0);
  }
  s.flag384=0;s.flag214=0;s.flag2cc=0;
  if(world.popNativeEdibleScriptOnHoldPoint===undefined)createNativeLightFrameUpdate(actor,Object.assign(Object.create(world),createNativeLightFrameHost(world).hostServices)).popScriptOnHoldPoint();else call('popNativeEdibleScriptOnHoldPoint',actor);
  invoke(actor,s.field0,0x1ac,0);
 }
 function run(actor){runEdible(actor);return invoke(actor,actor.execution.field0,0x2ec);}
 return{run,runEdible,invoke};
}
