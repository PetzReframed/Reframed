import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativePersonalityWillingness} from './native-personality-willingness.js';
import {createNativeGoalCandidateFilters} from './native-goal-candidate-filters.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeGoalVetoed} from './native-behavior-options.js';

export const NATIVE_GOAL_REQUEST_ROW_TABLE=Object.freeze({address:0x5bf1b4});
// These31 actual descriptor slots all contain53ccf0 (xor eax,eax;ret24).
const zeroFilters=new Set([0x5be448,0x5be434,0x5be3bc,0x5be3a8,0x5be380,0x5be2e0,0x5be268,0x5be254,0x5be240,0x5be1dc,0x5be45c,0x5be484,0x5be4ac,0x5be524,0x5be574,0x5be588,0x5be5c4,0x5be5d8,0x5be650,0x5be68c,0x5be6f0,0x5be718,0x5be72c,0x5be768,0x5be7b8,0x5be7cc,0x5be8bc,0x5be90c,0x5be934,0x5be948,0x5be9d4]);
function reference(views,offset){
 for(let n=0;n<16;n+=4)views.pointers.add(offset+n);
 const projected=views.record(offset,16),heap=nativeRuntimeMemoryFor(projected),canonical=heap.resolvePointer(heap.token(projected));
 // A prior view can already own this token. Forward each named link to
 // the new projection without rebuilding its field name on every access.
 if(canonical!==projected){
  Object.defineProperty(canonical,'field0',{configurable:true,get:()=>projected.field0,set:v=>{projected.field0=v;}});
  Object.defineProperty(canonical,'field4',{configurable:true,get:()=>projected.field4,set:v=>{projected.field4=v;}});
  Object.defineProperty(canonical,'field8',{configurable:true,get:()=>projected.field8,set:v=>{projected.field8=v;}});
  Object.defineProperty(canonical,'fieldc',{configurable:true,get:()=>projected.fieldc,set:v=>{projected.fieldc=v;}});
 }
 return canonical;
}
export function nativeGoalRequestRow(storage,index=0){const heap=nativeRuntimeMemoryFor(storage);if(!heap)throw Error('Native goal request row requires shared storage.');const owner=heap.owner(storage),views=createNativeHeapRecordViews(heap,owner),at=heap.bytes(storage).byteOffset-owner.byteOffset+Math.imul(index,0x3c);views.pointers.add(at);const row=views.record(at,0x3c);views.embed(row,'field8',reference(views,at+8));views.embed(row,'field18',reference(views,at+0x18));return row;}
//51c450 enumeration,51ce60 growth,51cfc0 zero/default construction and51ad30
//assignment. Original registry count is captured once; lookup bounds and data
//are reloaded at each iteration. Unknown descriptor gates remain explicit.
const candidatesByWorld=new WeakMap();
export function createNativeGoalManagerCandidates(world){
 if(world&&(typeof world==='object'||typeof world==='function')){
  const existing=candidatesByWorld.get(world);
  if(existing)return existing;
 }
 const fail=n=>{throw Error(`Native goal manager candidates requires ${n}.`);},nil=x=>x===0||x===null;
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const links=createNativeReferenceLink(world),cleanup=createNativePetGoalNotification(world);
 let filters,willingnessService;
 function retire(ref){ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(ref);}
 function destroyRow(row,table=row.field0,flags=0){if(table?.address!==0x5bf1b4)return call('invokeUnknownNativeGoalRequestRowDestructor',row,table,0,flags);row.field0={address:0x5b87c8};retire(row.field18);retire(row.field8);if(flags&1)call('freeNativePetConstruction',row);return row;}
 function constructRows(raw,start,count){nativeRuntimeMemoryFor(raw).bytes(raw,Math.imul(start,0x3c),Math.imul(count,0x3c)).fill(0);for(let i=0;i<count;i++){const r=nativeGoalRequestRow(raw,start+i);constructNativeSpriteReference(r.field8);constructNativeSpriteReference(r.field18);r.field0={address:0x5b87c8};r.field4=-1;links.assign(r.field8,null);links.assign(r.field18,null);r.field28=-1;r.field2c=-1;r.field30=-1;r.field0=NATIVE_GOAL_REQUEST_ROW_TABLE;r.field38=0;r.field34=-1;}}
 function copyRow(to,from){to.field4=from.field4;links.assign(to.field8,from.field8.fieldc);links.assign(to.field18,from.field18.fieldc);to.field28=from.field28;to.field2c=from.field2c;to.field30=from.field30;to.field38=from.field38;to.field34=from.field34;return to;}
 function reserve(manager,needed){if(needed<=manager.fieldc)return;const capacity=Math.max(1,(manager.fieldc*2)|0,needed),old=manager.field4;manager.fieldc=capacity;const size=Math.imul(capacity,0x3c)>>>0,raw=call('allocateNativePetConstruction',Math.max(size,1));if(nil(raw)){const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native request allocation failed'),{nativeCode:state.code,parameter:state.parameter});}const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared request allocation');heap.bytes(raw).fill(0);manager.field4=raw;constructRows(raw,0,manager.field8);const count=manager.field8,destination=manager.field4;for(let i=0;i<count;i++)copyRow(nativeGoalRequestRow(destination,i),nativeGoalRequestRow(old,i));const retired=manager.field8;for(let i=0;i<retired;i++){const row=nativeGoalRequestRow(old,i);destroyRow(row,row.field0,0);}if(!nil(old))call('freeNativePetConstruction',old);}
 function parameterizedRow(row,weight,id,priority,first,second,values){
  const heap=nativeRuntimeMemoryFor(row),raw=heap.registerStackStorage(new Uint8Array(64)),views=createNativeHeapRecordViews(heap,raw),active=[];
  const copy=(source,destination)=>{destination.field8=destination;destination.field4=destination;const target=source.fieldc;destination.fieldc=null;destination.field0={address:0x5b57ec};active.push(destination);links.assign(destination,target);return destination;};
  const retireArgument=ref=>{const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}const index=active.indexOf(ref);if(index>=0)active.splice(index,1);};
  try{
   const outerSecond=copy(second,reference(views,0)),outerFirst=copy(first,reference(views,16));
   const innerSecond=copy(outerSecond,reference(views,32)),innerFirst=copy(outerFirst,reference(views,48));
   row.field4=id;copy(innerFirst,row.field8);copy(innerSecond,row.field18);row.field0={address:0x5b87c8};retireArgument(innerFirst);retireArgument(innerSecond);
   row.field28=values[0];row.field2c=values[1];row.field0={address:0x5b883c};row.field30=values[2];retireArgument(outerFirst);retireArgument(outerSecond);
   row.field38=priority;row.field0=NATIVE_GOAL_REQUEST_ROW_TABLE;row.field34=weight;retireArgument(first);retireArgument(second);heap.releaseStackStorage(raw);return row;
  }catch(error){if(Number.isInteger(error?.nativeCode)){for(const ref of active.reverse())links.destroy(ref,0);heap.releaseStackStorage(raw);}throw error;}
 }
 function ownerPersonality(actor){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,0x2ec);if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))return actor.execution.field3d44;return call('invokeUnknownNativeGoalCandidateOwnerVirtual',actor,table,0x2ec);}
 function enumerate(manager,mode,priority,firstTarget,secondTarget){
  const heap=nativeRuntimeMemoryFor(manager)||nativeRuntimeMemoryFor(manager.field10);if(!heap)fail('shared manager');
  const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
  if(firstTarget===manager.field10)firstTarget=nullSprite();if(secondTarget===manager.field10)secondTarget=nullSprite();
  const input=call('getNativeGoalManagerCandidatesStackBytes',0x1c0);if(!(input instanceof Uint8Array)||input.length!==0x1c0)fail('actual448-byte automatic storage');
  const raw=heap.registerStackStorage(input),views=createNativeHeapRecordViews(heap,raw),first=constructNativeSpriteReference(reference(views,4)),second=constructNativeSpriteReference(reference(views,0x14)),token=cleanup.projectGoal(views,0x80),temporary=nativeGoalRequestRow(heap.bytes(raw,0x44,0x3c));
  const output=at=>{const r=views.record(at,4);return Object.defineProperty(r,'value',{configurable:true,get:()=>r.field0,set:v=>{r.field0=v;}});},v30=output(0x28),v28=output(0x2c),priorityOut=output(0x30),v2c=output(0x34);
  let goalActive=false,rowActive=false,argumentsRaw=null,argumentsActive=[];
  function args(){argumentsRaw=heap.registerStackStorage(new Uint8Array(32));const argViews=createNativeHeapRecordViews(heap,argumentsRaw);const secondCopy=constructNativeSpriteReference(reference(argViews,16));argumentsActive.push(secondCopy);links.assign(secondCopy,second.fieldc);const firstCopy=constructNativeSpriteReference(reference(argViews,0));argumentsActive.push(firstCopy);links.assign(firstCopy,first.fieldc);return[firstCopy,secondCopy];}
  function releaseArgs(){argumentsActive=[];heap.releaseStackStorage(argumentsRaw);argumentsRaw=null;}
  try{
   const count=world.global66b0c4;if(!Number.isInteger(count))fail('initialized global66b0c4');
   for(let index=0;index<count;index++){
    const descriptor=index>=0&&index<world.global66b0c4?world.global66b0c0[index]:null;
    links.assign(first,nil(firstTarget)?null:firstTarget);links.assign(second,nil(secondTarget)?null:secondTarget);
    priorityOut.value=0;v28.value=-1;v2c.value=-1;v30.value=-1;
    const owner=manager.field10;if(nil(descriptor)||nil(owner))continue;
    // Port addition (Behavior Options, native-behavior-options.js): a goal the player cleared for this kind of pet is passed over as a weight-0 one is, before its Filter is called. null (nothing cleared) is the original path.
    const veto=world.nativeBehaviorVeto;if(veto&&nativeGoalVetoed(veto,owner,descriptor))continue;
    const table=descriptor.field0,weight=world.invokeNativeGoalCandidateDescriptorVirtual===undefined?(zeroFilters.has(table?.address)?0:(filters??=createNativeGoalCandidateFilters(world)).invoke(descriptor,table,0xc,owner,mode,priority,priorityOut,first,second,v28,v2c,v30)):call('invokeNativeGoalCandidateDescriptorVirtual',descriptor,table,0xc,owner,mode,priority,priorityOut,first,second,v28,v2c,v30);
    if(!weight)continue;
    const values=[v28.value,v2c.value,v30.value],copies=args(),goalPriority=priorityOut.value,goalId=descriptor.field20;
    createNativeGoalTokens(manager.field10,world).constructParameterizedGoal(token,goalId,goalPriority,copies[0],copies[1],...values);releaseArgs();goalActive=true;
    const personality=ownerPersonality(manager.field10),willingness=world.evaluateNativePersonalityGoalWillingness52fcd0===undefined?(willingnessService??=createNativePersonalityWillingness(world)).evaluate(personality,token):call('evaluateNativePersonalityGoalWillingness52fcd0',personality,token);
    goalActive=false;cleanup.destroyGoal(token);
    const multiplier=Math.trunc((((willingness-50)|0)*0.02)+1)|0,adjusted=Math.imul(multiplier,weight);
    // The diagnostic4098f0 is RET, but its argument reads remain observable.
    const name=descriptor.field1c,currentCount=manager.field8;void name;void currentCount;
    const nextValues=[v28.value,v2c.value,v30.value],nextCopies=args(),rowPriority=priorityOut.value,id=descriptor.field20;
    parameterizedRow(temporary,adjusted,id,rowPriority,nextCopies[0],nextCopies[1],nextValues);releaseArgs();rowActive=true;
    reserve(manager,(manager.field8+1)|0);const next=(manager.field8+1)|0;manager.field8=next;const storage=manager.field4;constructRows(storage,next-1,1);copyRow(nativeGoalRequestRow(storage,next-1),temporary);rowActive=false;destroyRow(temporary,temporary.field0,0);
   }
   retire(second);const next=first.field4;if(next!==first){next.field8=first.field8;first.field8.field4=first.field4;}heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){for(const ref of argumentsActive.reverse())links.destroy(ref,0);if(argumentsRaw)heap.releaseStackStorage(argumentsRaw);if(goalActive)cleanup.destroyGoal(token);if(rowActive)destroyRow(temporary,temporary.field0,0);retire(second);retire(first);heap.releaseStackStorage(raw);}throw error;}
 }
 const api={enumerate,reserve,constructRows,copyRow,destroyRow,hostServices:{enumerateNativeGoalManagerCandidates:enumerate,invokeNativeGoalRequestRowDestructor:(row,table,slot,flags)=>slot===0?destroyRow(row,table,flags):call('invokeUnknownNativeGoalRequestRowDestructor',row,table,slot,flags)}};
 if(world&&(typeof world==='object'||typeof world==='function'))candidatesByWorld.set(world,api);
 return api;
}
