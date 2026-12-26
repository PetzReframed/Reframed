import {nativeRuntimeMemoryFor,nativeRuntimeAttachments,NativeRuntimeView} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativePersonalityWillingness} from './native-personality-willingness.js';
import {createNativeGoalCandidateFilters} from './native-goal-candidate-filters.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeGoalVetoed} from './native-behavior-options.js';

export const NATIVE_GOAL_REQUEST_ROW_TABLE=Object.freeze({address:0x5bf1b4});
const isBasePetAddress=address=>address===0x5b7e28||address===0x5b88c0||address===0x5b92d8;
const OUTPUT_VALUE_DESCRIPTOR={configurable:true,get(){return this.field0;},set(v){this.field0=v;}};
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
function projectRequestRowAt(views,at){
 views.pointers.add(at);
 const row=views.record(at,0x3c);
 views.embed(row,'field8',reference(views,at+8));
 views.embed(row,'field18',reference(views,at+0x18));
 return row;
}
const REQUEST_ROWS=Symbol('native goal request rows');
const fallbackRowCaches=new WeakMap();
function rowCacheOf(owner){
 const attached=nativeRuntimeAttachments(owner);
 return attached!==null?attached[REQUEST_ROWS]:fallbackRowCaches.get(owner);
}
function setRowCacheOf(owner,cache){
 const attached=nativeRuntimeAttachments(owner);
 if(attached!==null)attached[REQUEST_ROWS]=cache;
 else fallbackRowCaches.set(owner,cache);
}
function validPlainLink(ref,backing,proto){
 if(Object.getPrototypeOf(ref)!==proto||!Object.isExtensible(ref)||Reflect.ownKeys(ref).length!==2)return false;
 const b=Object.getOwnPropertyDescriptor(ref,'backing');
 return Boolean(b)&&b.value===backing&&b.writable&&b.enumerable&&b.configurable;
}
function validCachedRow(cache,at,entry){
 const {row,ref8,ref18,backing,b8,b18,proto}=entry,p=cache.pointers;
 if(Object.getPrototypeOf(row)!==proto||!Object.isExtensible(row)||Reflect.ownKeys(row).length!==4)return false;
 const b=Object.getOwnPropertyDescriptor(row,'backing'),d8=Object.getOwnPropertyDescriptor(row,'field8'),d18=Object.getOwnPropertyDescriptor(row,'field18');
 return Boolean(b)&&b.value===backing&&b.writable&&b.enumerable&&b.configurable&&
  Boolean(d8)&&d8.value===ref8&&d8.writable&&d8.enumerable&&d8.configurable&&
  Boolean(d18)&&d18.value===ref18&&d18.writable&&d18.enumerable&&d18.configurable&&
  validPlainLink(ref8,b8,proto)&&validPlainLink(ref18,b18,proto)&&
  p.has(at)&&p.has(at+8)&&p.has(at+12)&&p.has(at+16)&&p.has(at+20)&&
  p.has(at+24)&&p.has(at+28)&&p.has(at+32)&&p.has(at+36);
}
export function nativeGoalRequestRow(storage,index=0){
 const heap=nativeRuntimeMemoryFor(storage);if(!heap)throw Error('Native goal request row requires shared storage.');
 const owner=heap.owner(storage),storageBytes=heap.bytes(storage),at=storageBytes.byteOffset-owner.byteOffset+Math.imul(index,0x3c);
 const base=NativeRuntimeView.base(heap,owner);
 if(base!==null&&base.fixed&&heap.bindView===base.bindView&&heap.readPointer===base.readPointer&&heap.writePointer===base.writePointer){
  let cache=rowCacheOf(owner),entry;
  if(!cache||cache.heap!==heap||cache.base!==base){
   const views=createNativeHeapRecordViews(heap,owner,base);
   cache={heap,base,views,pointers:views.pointers,rows:new Map()};
   setRowCacheOf(owner,cache);
  }else{
   entry=cache.rows.get(at);
   if(entry!==undefined&&validCachedRow(cache,at,entry))return entry.row;
  }
  if(entry===undefined){
   const row=projectRequestRowAt(cache.views,at),ref8=row.field8,ref18=row.field18;
   if(ref8===cache.views.record(at+8,16)&&ref18===cache.views.record(at+0x18,16)){
    cache.rows.set(at,{row,ref8,ref18,backing:row.backing,b8:ref8.backing,b18:ref18.backing,proto:Object.getPrototypeOf(row)});
   }
   return row;
  }
 }
 const views=createNativeHeapRecordViews(heap,owner);
 return projectRequestRowAt(views,at);
}
function copySpriteRef(links,active,source,destination){
 destination.field8=destination;destination.field4=destination;
 const target=source.fieldc;
 destination.fieldc=null;destination.field0={address:0x5b57ec};
 active.push(destination);links.assign(destination,target);
 return destination;
}
function retireSpriteRef(active,ref){
 const next=ref.field4;
 if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}
 const index=active.indexOf(ref);if(index>=0)active.splice(index,1);
}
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
 const goalTokensByActor=new WeakMap();
 let filters,willingnessService;
 function goalTokensFor(actor){
  if(actor&&(typeof actor==='object'||typeof actor==='function')){
   let tokens=goalTokensByActor.get(actor);
   if(!tokens){tokens=createNativeGoalTokens(actor,world);goalTokensByActor.set(actor,tokens);}
   return tokens;
  }
  return createNativeGoalTokens(actor,world);
 }
 function retire(ref){ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(ref);}
 function destroyRow(row,table=row.field0,flags=0){if(table?.address!==0x5bf1b4)return call('invokeUnknownNativeGoalRequestRowDestructor',row,table,0,flags);row.field0={address:0x5b87c8};retire(row.field18);retire(row.field8);if(flags&1)call('freeNativePetConstruction',row);return row;}
 function constructRows(raw,start,count){nativeRuntimeMemoryFor(raw).bytes(raw,Math.imul(start,0x3c),Math.imul(count,0x3c)).fill(0);for(let i=0;i<count;i++){const r=nativeGoalRequestRow(raw,start+i);constructNativeSpriteReference(r.field8);constructNativeSpriteReference(r.field18);r.field0={address:0x5b87c8};r.field4=-1;links.assign(r.field8,null);links.assign(r.field18,null);r.field28=-1;r.field2c=-1;r.field30=-1;r.field0=NATIVE_GOAL_REQUEST_ROW_TABLE;r.field38=0;r.field34=-1;}}
 function copyRow(to,from){to.field4=from.field4;links.assign(to.field8,from.field8.fieldc);links.assign(to.field18,from.field18.fieldc);to.field28=from.field28;to.field2c=from.field2c;to.field30=from.field30;to.field38=from.field38;to.field34=from.field34;return to;}
 function reserve(manager,needed){if(needed<=manager.fieldc)return;const capacity=Math.max(1,(manager.fieldc*2)|0,needed),old=manager.field4;manager.fieldc=capacity;const size=Math.imul(capacity,0x3c)>>>0,raw=call('allocateNativePetConstruction',Math.max(size,1));if(nil(raw)){const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native request allocation failed'),{nativeCode:state.code,parameter:state.parameter});}const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared request allocation');heap.bytes(raw).fill(0);manager.field4=raw;constructRows(raw,0,manager.field8);const count=manager.field8,destination=manager.field4;for(let i=0;i<count;i++)copyRow(nativeGoalRequestRow(destination,i),nativeGoalRequestRow(old,i));const retired=manager.field8;for(let i=0;i<retired;i++){const row=nativeGoalRequestRow(old,i);destroyRow(row,row.field0,0);}if(!nil(old))call('freeNativePetConstruction',old);}
 function parameterizedRow(row,weight,id,priority,first,second,val28,val2c,val30){
  const heap=nativeRuntimeMemoryFor(row),raw=heap.registerStackStorage(heap.borrowStackBytes?heap.borrowStackBytes(64):new Uint8Array(64)),views=createNativeHeapRecordViews(heap,raw),active=[];
  try{
   const outerSecond=copySpriteRef(links,active,second,reference(views,0)),outerFirst=copySpriteRef(links,active,first,reference(views,16));
   const innerSecond=copySpriteRef(links,active,outerSecond,reference(views,32)),innerFirst=copySpriteRef(links,active,outerFirst,reference(views,48));
   row.field4=id;copySpriteRef(links,active,innerFirst,row.field8);copySpriteRef(links,active,innerSecond,row.field18);row.field0={address:0x5b87c8};retireSpriteRef(active,innerFirst);retireSpriteRef(active,innerSecond);
   row.field28=val28;row.field2c=val2c;row.field0={address:0x5b883c};row.field30=val30;retireSpriteRef(active,outerFirst);retireSpriteRef(active,outerSecond);
   row.field38=priority;row.field0=NATIVE_GOAL_REQUEST_ROW_TABLE;row.field34=weight;retireSpriteRef(active,first);retireSpriteRef(active,second);heap.releaseStackStorage(raw);return row;
  }catch(error){if(Number.isInteger(error?.nativeCode)){for(let i=active.length-1;i>=0;i--)links.destroy(active[i],0);heap.releaseStackStorage(raw);}throw error;}
 }
 function ownerPersonality(actor){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,0x2ec);if(isNativeBreedVtable(table)||isBasePetAddress(table?.address))return actor.execution.field3d44;return call('invokeUnknownNativeGoalCandidateOwnerVirtual',actor,table,0x2ec);}
 function enumerate(manager,mode,priority,firstTarget,secondTarget){
  const heap=nativeRuntimeMemoryFor(manager)||nativeRuntimeMemoryFor(manager.field10);if(!heap)fail('shared manager');
  const nullSprite=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
  if(firstTarget===manager.field10)firstTarget=nullSprite();if(secondTarget===manager.field10)secondTarget=nullSprite();
  const input=call('getNativeGoalManagerCandidatesStackBytes',0x1c0);if(!(input instanceof Uint8Array)||input.length!==0x1c0)fail('actual448-byte automatic storage');
  const raw=heap.registerStackStorage(input),views=createNativeHeapRecordViews(heap,raw),first=constructNativeSpriteReference(reference(views,4)),second=constructNativeSpriteReference(reference(views,0x14)),token=cleanup.projectGoal(views,0x80),temporary=projectRequestRowAt(views,0x44);
  const v30=Object.defineProperty(views.record(0x28,4),'value',OUTPUT_VALUE_DESCRIPTOR);
  const v28=Object.defineProperty(views.record(0x2c,4),'value',OUTPUT_VALUE_DESCRIPTOR);
  const priorityOut=Object.defineProperty(views.record(0x30,4),'value',OUTPUT_VALUE_DESCRIPTOR);
  const v2c=Object.defineProperty(views.record(0x34,4),'value',OUTPUT_VALUE_DESCRIPTOR);
  let goalActive=false,rowActive=false,argumentsRaw=null,argFirst=null,argSecond=null;
  const argumentsActive=[];
  function args(){
   argumentsRaw=heap.registerStackStorage(heap.borrowStackBytes?heap.borrowStackBytes(32):new Uint8Array(32));
   const argViews=createNativeHeapRecordViews(heap,argumentsRaw);
   argSecond=constructNativeSpriteReference(reference(argViews,16));argumentsActive.push(argSecond);links.assign(argSecond,second.fieldc);
   argFirst=constructNativeSpriteReference(reference(argViews,0));argumentsActive.push(argFirst);links.assign(argFirst,first.fieldc);
  }
  function releaseArgs(){argumentsActive.length=0;argFirst=null;argSecond=null;heap.releaseStackStorage(argumentsRaw);argumentsRaw=null;}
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
    const val28=v28.value,val2c=v2c.value,val30=v30.value;args();const goalPriority=priorityOut.value,goalId=descriptor.field20;
    goalTokensFor(manager.field10).constructParameterizedGoal(token,goalId,goalPriority,argFirst,argSecond,val28,val2c,val30);releaseArgs();goalActive=true;
    const personality=ownerPersonality(manager.field10),willingness=world.evaluateNativePersonalityGoalWillingness52fcd0===undefined?(willingnessService??=createNativePersonalityWillingness(world)).evaluate(personality,token):call('evaluateNativePersonalityGoalWillingness52fcd0',personality,token);
    goalActive=false;cleanup.destroyGoal(token);
    const multiplier=Math.trunc((((willingness-50)|0)*0.02)+1)|0,adjusted=Math.imul(multiplier,weight);
    // The diagnostic4098f0 is RET, but its argument reads remain observable.
    const name=descriptor.field1c,currentCount=manager.field8;void name;void currentCount;
    const nextVal28=v28.value,nextVal2c=v2c.value,nextVal30=v30.value;args();const rowPriority=priorityOut.value,id=descriptor.field20;
    parameterizedRow(temporary,adjusted,id,rowPriority,argFirst,argSecond,nextVal28,nextVal2c,nextVal30);releaseArgs();rowActive=true;
    reserve(manager,(manager.field8+1)|0);const next=(manager.field8+1)|0;manager.field8=next;const storage=manager.field4;constructRows(storage,next-1,1);copyRow(nativeGoalRequestRow(storage,next-1),temporary);rowActive=false;destroyRow(temporary,temporary.field0,0);
   }
   retire(second);const next=first.field4;if(next!==first){next.field8=first.field8;first.field8.field4=first.field4;}heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){for(let i=argumentsActive.length-1;i>=0;i--)links.destroy(argumentsActive[i],0);if(argumentsRaw)heap.releaseStackStorage(argumentsRaw);if(goalActive)cleanup.destroyGoal(token);if(rowActive)destroyRow(temporary,temporary.field0,0);retire(second);retire(first);heap.releaseStackStorage(raw);}throw error;}
 }
 const api={enumerate,reserve,constructRows,copyRow,destroyRow,hostServices:{enumerateNativeGoalManagerCandidates:enumerate,invokeNativeGoalRequestRowDestructor:(row,table,slot,flags)=>slot===0?destroyRow(row,table,flags):call('invokeUnknownNativeGoalRequestRowDestructor',row,table,slot,flags)}};
 if(world&&(typeof world==='object'||typeof world==='function'))candidatesByWorld.set(world,api);
 return api;
}
