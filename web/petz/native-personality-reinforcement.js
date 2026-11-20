import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {getNativeGoalRegistry} from './native-behavior-registry.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {copyNativePersonalityDataValue} from './native-personality-startup.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativeRelationshipManager} from './native-relationship-manager.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
// Personality::ReinforceAssociation530560..530865. Both target axes update
// the same original relationship matrix; the local token owns copied links.
export function nativeReinforcementGoalDescriptor(world,id){
 const v=world.getNativeGoalRegistry===undefined?getNativeGoalRegistry(world):world.getNativeGoalRegistry();const descriptor=id>=0&&id<v.field4?v.field0[id]:null;if(descriptor===null||descriptor===undefined)throw Object.assign(Error('Native reinforcement goal descriptor access violation.'),{nativeCode:0xc0000005});return descriptor;
}
// Copy constructors51a740 and519c60. In particular c0/d0 are copied references,
// unlike PlanToken assignment, and Cartesian vector words copy in address order.
export function copyNativeReinforcementGoal(destination,source,world){
 const links=createNativeReferenceLink(world),owned=[];
 const ref=(to,from,table)=>{constructNativeSpriteReference(to);if(table)to.field0={address:table};owned.push(to);if(table===0x5b5a3c){const target=from.fieldc;if(target!==null&&target!==0){to.fieldc=target;links.link(to,target);}}else links.assign(to,from.fieldc);};
 const prefix=(to,from)=>{to.field4=from.field4;ref(to.field8,from.field8);ref(to.field18,from.field18);to.field0={address:0x5b87c8};for(const n of [0x28,0x2c,0x30])to['field'+n.toString(16)]=from['field'+n.toString(16)];to.field0={address:0x5b883c};};
 try{
  prefix(destination,source);for(const n of [0x34,0x38,0x3c])destination['field'+n.toString(16)]=source['field'+n.toString(16)];
  const p=destination.field40,s=source.field40;prefix(p,s);
  for(let n=0x34;n<=0x68;n+=4)p['field'+n.toString(16)]=s['field'+n.toString(16)];
  for(const n of ['flag6c','flag6d','flag6e'])p[n]=s[n];
  for(let n=0x70;n<=0xbc;n+=4)p['field'+n.toString(16)]=s['field'+n.toString(16)];
  ref(p.fieldc0,s.fieldc0,0x5b5a3c);ref(p.fieldd0,s.fieldd0,0x5b5a3c);p.fielde0=s.fielde0;ref(p.fielde4,s.fielde4);p.field0={address:0x5b8824};
  destination.field134=source.field134;destination.flag138=source.flag138;destination.field0={address:0x5b8830};destination.field13c=source.field13c;return destination;
 }catch(error){if(Number.isInteger(error?.nativeCode))for(const r of owned.reverse())links.destroy(r,0);throw error;}
}
export function createNativePersonalityReinforcement(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native personality reinforcement requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native personality reinforcement requires synchronous ${name}.`);return r;};
 const pointer=(o,n)=>nativeRuntimeMemoryFor(o).readPointer(o,n),nil=x=>x===null||x===0;
 function reinforce(personality,source,positive,gated){
  const heap=nativeRuntimeMemoryFor(personality),bytes=call('getNativePersonalityReinforcementStackBytes',0x164);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0x164)throw Error('Native personality reinforcement requires exact scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),cleanup=createNativePetGoalNotification(world),token=cleanup.projectGoal(views,0x24),links=createNativeReferenceLink(world);
  let active=false,local=null,outgoing=null,argumentRaw=null;
  const owner=()=>pointer(personality,20),empty=()=>world.global66acf8===undefined?call('getNativeNullSprite'):world.global66acf8;
  const virtual=(target,slot,...args)=>world.invokeNativePersonalityGoalTargetVirtual===undefined?createNativeGoalTargetTypes(world).invoke(target,target.execution.field0,slot,...args):call('invokeNativePersonalityGoalTargetVirtual',target,target.execution.field0,slot,...args);
  const dispatch={isPet:t=>(Number(virtual(t,0x26c,t))&255)!==0,identifier:t=>virtual(t,0x188),guid:t=>heap.bytes(t).subarray(0x39b4,0x39c4),equal:(a,b)=>call('uuidEqual',a,b,{})!==0};
  try{
   copyNativeReinforcementGoal(token,source,world);active=true;
   for(const key of ['field8','field18']){
    const r=token[key],target=r.fieldc;
    if(!nil(target)&&(target===empty()||(target.execution.field3694&65535)===(owner().execution.field3694&65535)))links.assign(r,null);
    const id=token.field4,category=id===-1?20000:nativeReinforcementGoalDescriptor(world,id).field28;
    const info=owner().execution.field4b64,attitudes=info.field5bb84,values=pointer(attitudes,4);
    const value=createNativeHeapRecordViews(heap,values).record(0x140,32,{unsigned:[0x1c]});
    local=copyNativePersonalityDataValue(views.record(4,32,{unsigned:[0x1c]}),value);
    let strength=1;if(!(gated&255)){createNativeTraitMapping(null,world).decay(local);strength=(Math.trunc(((local.field4+local.field14)|0)/25)+1)|0;}
    if(!(positive&255))strength=(-strength)|0;local.field0=0x5b6888;local=null;
    // By-value smart pointer is separately owned by AssociationMatrix.
    argumentRaw=heap.registerStackStorage(new Uint8Array(16));const argumentViews=createNativeHeapRecordViews(heap,argumentRaw);for(const n of [0,4,8,12])argumentViews.pointers.add(n);
    outgoing=constructNativeSpriteReference(argumentViews.record(0,16));links.assign(outgoing,r.fieldc);const arg=outgoing;outgoing=null;
    createNativeRelationshipManager(world).add(owner().execution.field4b64.field5bb7c,arg,category,strength,dispatch);heap.releaseStackStorage(argumentRaw);argumentRaw=null;
   }
   active=false;cleanup.destroyGoal(token);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(outgoing)links.destroy(outgoing,0);if(argumentRaw)heap.releaseStackStorage(argumentRaw);if(local)local.field0=0x5b6888;if(active)cleanup.destroyGoal(token);heap.releaseStackStorage(raw);}throw error;}
 }
 return{reinforce};
}
