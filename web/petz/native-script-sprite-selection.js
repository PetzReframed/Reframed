import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeDialogCoordination} from './native-dialog-coordination.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';

//4b6950 selector and4b8f80 suitable peer, with reached4b8d30(-1)
// candidate collection. Generic Reference5b63b4 and every candidate row own
// actual intrusive links. No string-key registry or detached reference views.
export function createNativeScriptSpriteSelection(world){
 const fail=n=>{throw Error(`Native script sprite selection requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const v=world[n].call(world,...a);if(v?.then)fail(`synchronous ${n}`);return v;};
 const nil=v=>v===null||v===0;
 const heapFor=v=>nativeRuntimeMemoryFor(v)??fail('shared heap receiver');
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const links=createNativeReferenceLink(world),predicates=createNativeWorldFrameOutput(world);
 const allocate=n=>{const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native selector allocation failure'),{nativeCode:e.code});}heapFor(p).bytes(p).fill(0);return p;};
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 const cache=new WeakMap();
 function row(raw,index){const heap=heapFor(raw);let views=cache.get(raw);if(!views){views=createNativeHeapRecordViews(heap,raw);cache.set(raw,views);}const offset=index*16;for(const at of [0,4,8,12])views.pointers.add(offset+at);const projection=views.record(offset,16),canonical=heap.resolvePointer(heap.token(projection));if(canonical!==projection)for(const at of [0,4,8,12])Object.defineProperty(canonical,`field${at.toString(16)}`,{configurable:true,enumerable:true,get:()=>heap.readPointer(raw,offset+at),set:v=>heap.writePointer(raw,offset+at,v)});return canonical;}
 const construct=ref=>{ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;return ref;};
 function scratch(actor){const heap=heapFor(actor),raw=heap.registerStackStorage(new Uint8Array(16)),reference=construct(row(raw,0));return {reference,release(destroy=true){if(destroy)links.destroy(reference,0);heap.releaseStackStorage(raw);}};}
 function destroyRows(vector,clear=false){const raw=vector.field0,count=vector.field4;for(let i=0;i<count;i++){const ref=row(raw,i),table=ref.field0;if(table===NATIVE_CHARACTER_REFERENCE_LINK_VTABLE)links.destroy(ref,0);else call('invokeNativeScriptSelectionReference',ref,table,8,0);}free(vector.field0);if(clear)vector.field0=null;}
 function append(vector,target){const needed=(vector.field4+1)|0;if(needed>vector.field8){const old=vector.field0;vector.field8=Math.max(1,(vector.field8*2)|0,needed);vector.field0=allocate(vector.field8*16);for(let i=0;i<vector.field4;i++)construct(row(vector.field0,i));for(let i=0;i<vector.field4;i++)links.assign(row(vector.field0,i),row(old,i).fieldc);for(let i=0;i<vector.field4;i++)links.destroy(row(old,i),0);free(old);}const index=vector.field4,raw=vector.field0;vector.field4=(index+1)|0;construct(row(raw,index));links.assign(row(raw,index),target());}
 function invoke(actor,table,slot,...args){
  const mouse=table===NATIVE_MOUSE_SPRITE_TABLES.root;
  if(known(table)||mouse){
   if(slot===0x118)return resolve(actor,args[0]);
   if(slot===0x420)return enumerate(actor,...args);
   if(slot===0x424)return suitable(actor,...args);
   if(slot===0x10)return Number(!mouse);
   if(slot===0x138)return mouse?0:actor.execution.field4b64.flag5bbb2;
   if(slot===0xa0)return createNativeDialogCoordination(actor,world).stopWaitingForOtherPet(...args);
  }
  if(slot===0x118&&nativeStarterToyKind(table)==='dirt')return null; //Sprite_Dirt 5aeec0+118 keeps AlpoSprite 4a5b50 (xor eax,eax; ret 4)
  return call('invokeNativeScriptSelectionVirtual',actor,table,slot,...args);
 }
 const virtual=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function enumerate(actor,output,character){
  const temporary={field0:allocate(0),field4:0,field8:0};
  if(character!==-1)fail('character-filtered4b8d30 predicate');
  const local=scratch(actor),filter=local.reference;let active=true,predicateActive=false;
  try{
   //40d1b0 initializes these same local bytes before the predicate table store.
   predicates.constructPredicate(filter,0);predicateActive=true;filter.field0={address:0x5a76e0};filter.fieldc=0;
   createNativeSceneCandidateQuery(world).query(world.global66a820??fail('global66a820'),temporary,filter,2);
   predicates.destroyPredicate(filter);active=false;predicateActive=false;
   for(let i=0;i<temporary.field4;i++){
    const target=heapFor(temporary.field0).pointerWords(temporary.field0)[i];if(target===actor)continue;
    construct(filter);active=true;links.assign(filter,target);append(output,()=>filter.fieldc);links.destroy(filter,0);active=false;
   }
   const result=Number(output.field4!==0);free(temporary.field0);local.release(false);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active){if(predicateActive)predicates.destroyPredicate(filter);else links.destroy(filter,0);}free(temporary.field0);local.release(false);}throw error;}
 }
 function suitable(actor,output,_ignoredCharacter){
  const candidates={field0:allocate(0),field4:0,field8:0};
  try{
   if(Number(virtual(actor,0x420,candidates,-1))&255){
    const preferred=actor.execution.field3cdc;
    if(!nil(preferred)&&(Number(virtual(preferred,0x10))&255)){links.assign(output,actor.execution.field3cdc);destroyRows(candidates,true);return 1;}
    for(let i=0;i<candidates.field4;i++)if(!(Number(virtual(row(candidates.field0,i).fieldc,0x138))&255)){links.assign(output,row(candidates.field0,i).fieldc);destroyRows(candidates);return 1;}
   }
   const empty=scratch(actor);links.assign(empty.reference,null);links.assign(output,empty.reference.fieldc);empty.release();destroyRows(candidates);return 0;
  }catch(error){if(Number.isInteger(error?.nativeCode))destroyRows(candidates);throw error;}
 }
 function resolve(actor,token){
  const local=scratch(actor);let destroy=false;
  try{
   let result=null;
   if(token>99){const registry=world.global66a85c,embedded=world.global66a860===undefined&&registry!==null&&typeof registry==='object'&&Number.isInteger(registry.field4);const count=embedded?registry.field4:world.global66a860===undefined?world.global66a810?.field50:world.global66a860;if(!Number.isInteger(count))fail('global66a860');if(count>0){const raw=embedded?registry.field0:world.global66a85c===undefined?world.global66a810?.field4c:world.global66a85c,array=heapFor(raw).pointerWords(raw);for(let i=0;i<count;i++)if((array[i].execution.field3694<<16>>16)===(token<<16>>16)){result=array[i];break;}}}
   else if(token===1){destroy=true;if(world.global66a338===undefined)fail('global66a338');result=world.global66a338;}
   else if(token===2){destroy=true;const ref=createNativePetStartupWorldReferences(world).caseReference();result=ref.fieldc;links.destroy(ref,0);}
   else if(token===3){destroy=true;if(Number(virtual(actor,0x424,local.reference,-1))&255)result=local.reference.fieldc;}
   local.release(destroy);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))local.release();throw error;}
 }
 const getOther=actor=>virtual(actor,0x118,3);
 const notify=(actor,other)=>virtual(other,0xa0,actor);
 return {invoke,resolve,enumerate,suitable,getOther,notify,hostServices:{getStackPlaybackOtherPet:getOther,notifyStackPlaybackOtherPet:notify}};
}
