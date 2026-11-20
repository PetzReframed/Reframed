import {nativeBackYardTables,isNativeBackYardAreaTable} from './native-back-yard-construction.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeBehaviorRegistration} from './native-behavior-registration.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePersonalityTraitScoring} from './native-personality-trait-scoring.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {nativeSceneAreaOverrides} from './native-scene-area-virtuals.js';
// Back Yard.env GoalDistantDogBarking (class 0x4e91, "backyard_distantDogBarking",
// library 0x44454620), table 665c: +0 deleting destructor 100011a0, +4 Execute
// 10001520, +8 Clone 10001140, +c Filter 100011f0. RealInitArea registers it
// (100029e0 tail) with byte +18 set; the registry keeps the clone.
const owners=new WeakMap(),tables=new WeakSet(),base=Object.freeze({address:0x5b9cc0}),goalBase=Object.freeze({address:0x5bf1c0});
export const NATIVE_BACK_YARD_SCRIPT='\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp';
export const isNativeBackYardBehaviorTable=table=>tables.has(table);
export function nativeBackYardBehaviorTable(module){const table=nativeBackYardTables(module).goal;if(!owners.has(module)){owners.set(module,{heaps:new WeakMap()});tables.add(table);}return table;}
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export function createNativeBackYardBehavior(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Back Yard behavior requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Back Yard behavior requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),fallback=createNativeGoalGiftFilter(world).child,v=(a,s,...args)=>s===0x410&&world.invokeNativeGoalCandidateOwnerVirtual===undefined&&known(a.execution.field0)?createNativeTraitMapping(a,world).map(...args):fallback(a,a.execution.field0,s,...args); //Pet +410 MapTraitToRange 4b8b40 (100013d6)
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function project(raw){const h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native Back Yard behavior requires shared descriptor.');const owner=h.owner(raw),offset=h.bytes(raw).byteOffset-h.bytes(owner).byteOffset,views=createNativeHeapRecordViews(h,owner);for(const n of[0,4,0x1c])views.pointers.add(offset+n);return views.record(offset,0x2c,{bytes:[0x14,0x15,0x16,0x17,0x18,0x19,0x1a,0x1b],words:[0x28]});}
 // 10009144: the module's pointer to its goal name.
 function name(module,heap){nativeBackYardBehaviorTable(module);const entry=owners.get(module);if(!entry.heaps.has(heap))entry.heaps.set(heap,heap.registerStaticStorage(cstring('backyard_distantDogBarking')));return entry.heaps.get(heap);}
 // Goal::Goal 51ae60(0x4e91, name, 1, 0x44454620).
 function construct(target,goalName){target.field4=null;for(const n of[0x14,0x15,0x17,0x18,0x19,0x1a,0x1b])target[`field${n.toString(16)}`]=0;target.field16=1;target.field1c=goalName;for(const n of[8,12,16,32])target[`field${n.toString(16)}`]=-1;target.field24=0x44454620;target.field28=0x4e91;target.field0=goalBase;return target;}
 function destroy(target){target.field0=base;const library=target.field4;if(!nil(library)){call('deleteRawMemoryLibrary',library,1);target.field4=null;}} //Goal::~Goal 51af50
 // +0 100011a0 and +8 Clone 10001140 (PetzNew(0x2c), Goal copy constructor 51aec0, the module table).
 function invoke(source,slot,...args){const table=source.field0;if(!tables.has(table))return call('callNativeBehaviorDescriptorVirtual',source,slot,...args);if(slot===0){destroy(source);if(args[0]&1)call('freeNativePetConstruction',source);return source;}if(slot!==8)return call('callNativeBehaviorDescriptorVirtual',source,slot,...args);
  const raw=call('allocateNativePetConstruction',0x2c);if(nil(raw))return null;const target=project(raw);nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);
  try{const library=source.field4;target.field4=nil(library)?null:call('getRawMemoryLibrary',library);target.field0=base;for(const n of[8,12,16,0x14,0x15,0x16,0x17,0x18,0x19,0x1a,0x1b,0x1c,0x20,0x24,0x28])target[`field${n.toString(16)}`]=source[`field${n.toString(16)}`];target.field0=goalBase;target.field0=table;return target;}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
 }
 // RealInitArea 10002e9c..10002ef3: construct on the stack, byte +18 = 1, RegisterGoal 50be90, destroy.
 function register(module,library,stackGoal){const table=nativeBackYardBehaviorTable(module),heap=nativeRuntimeMemoryFor(stackGoal),target=project(stackGoal);construct(target,name(module,heap));target.field18=1;target.field0=table;let result;try{result=createNativeBehaviorRegistration(world,invoke).registerGoal(target,library);}catch(error){if(Number.isInteger(error?.nativeCode)){target.field0=table;destroy(target);}throw error;}target.field0=table;destroy(target);return result;}
 function string(actor){const h=nativeRuntimeMemoryFor(actor),b=h?h.bytes(actor,0x3696):actor.execution.field3696;let r='';for(const c of b){if(!c)break;r+=String.fromCharCode(c);}return r;}
 // Filter 100011f0(owner, context, event, priorityOut, first, second, ...): ret 0x24.
 function filter(descriptor,owner,context,event,priorityOut,first,second){
  const pet=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x10009510,0x10009530,1),s=pet.execution;
  if((s.field4900&65535)!==65535&&!low(descriptor.flag19))return 0;
  if(low(v(pet,0x47c))&&!low(descriptor.flag1a))return 0;
  if(low(v(pet,0x480))&&!low(descriptor.flag1b))return 0;
  if(context!==0||v(pet,0x18c,1)!==1)return 0;
  const shell=()=>call('getShlGlobals');if(!nil(shell())&&low(shell().flag2b))return 0;if(nil(shell().field30))return 0;
  if(!low(v(pet,0x7e8))||low(v(pet,0x47c))||event!==13)return 0;
  if(string(first.fieldc)!=='DistantDog')return 0;
  const links=createNativeReferenceLink(world);links.assign(first,empty());links.assign(second,empty());priorityOut.field0=0x62;
  if(v(pet,0x414,pet,3)<=75)return 0;
  const mapped=v(pet,0x410,3,0,100);if((call('nextRandom')>>2)%100>=mapped)return 0;
  const heap=nativeRuntimeMemoryFor(pet),raw=heap.registerStackStorage(new Uint8Array(32)),value=createNativeHeapRecordViews(heap,raw).record(0,32);
  try{value.fieldc=100;value.flag10=1;value.flag11=0;value.flag12=0;value.field4=100;value.field8=75;value.field14=0;value.field18=60;value.field1c=0;value.field0=0x5b68a0; //DataValue(100,75) 4be0f0
   const personality=v(pet,0x2ec),result=world.evaluateNativeSocialGoalTrait530a80===undefined?createNativePersonalityTraitScoring(world).trait(personality,value,3):call('evaluateNativeSocialGoalTrait530a80',personality,value,3);
   value.field0=0x5b6888;return result;}finally{heap.releaseStackStorage(raw);}
 }
 // Execute 10001520: the current Area's +11c PatchDownloadedScripts(pet, script, 0), then plan 53.
 function executeGoal(descriptor,owner,token,routes){
  const pet=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x10009510,0x10009530,1),s=pet.execution,status=token.field34;
  if(status!==0){if(status>2&&status<=4)token.field34=5;return;}
  if(s.field338c>0){token.field34=5;return;}
  const area=world.global66a820,script=v(pet,0x18c,1)===1?NATIVE_BACK_YARD_SCRIPT:'none';
  let patched;if(isNativeBackYardAreaTable(area.field0))patched=routes.patchBackYard(area,pet,script,0);
  else if(!nativeSceneAreaOverrides(area.field0,0x11c))patched=0; //inherited AlpoSprite::PatchDownloadedScripts 4207a0: false
  else return call('invokeUnknownNativeAreaPatchDownloadedScripts',area,pet,script,0);
  if(!low(patched)){token.field34=5;return;}
  s.field3ce0=routes.managerVirtual(pet,0xc).field4;routes.ownerVirtual(pet,s.field0,0x3a0,-1,0x29a);
  token.flag138=1;token.field44=0x35;token.field68=100000;token.field6c=0;token.field70=0;
 }
 return{register,invoke,project,destroy,filter,executeGoal};
}
