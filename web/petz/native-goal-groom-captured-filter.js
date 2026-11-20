import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from './native-reference-link.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';

// GroomCapturedSprite53f930..53fba4. Registry count and pointer are captured
// separately; a matching WORD ID reloads that same pointer slot. The source
// requires the captured actor to exist and faults on a missing partner.
export function createNativeGoalGroomCapturedFilter(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native captured grooming requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native captured grooming requires synchronous ${name}.`);return value;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const inherited=createNativeGoalChaseFilter(world).child,v=(a,s,...args)=>inherited(a,a.execution.field0,s,...args),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function filter(descriptor,owner,mode,_priority,priorityOut,first,second,_value28,_value2c,_value30){
  const actor=known(owner?.execution?.field0)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x649510,0x6477a0,1),allowChild=descriptor.flag1b,allowInfant=descriptor.flag1a,allowAttached=descriptor.flag19;
  if((actor.execution.field4900&65535)!==65535&&!low(allowAttached))return 0;
  if(low(v(actor,0x47c))&&!low(allowInfant))return 0;
  if(low(v(actor,0x480))&&!low(allowChild))return 0;
  if(mode!==3||nil(call('getShell').field30)||(actor.execution.field4900&65535)===65535)return 0;
  if(!nil(first.fieldc)){const target=empty();if(first.fieldc!==target)return 0;}
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native captured grooming requires shared actor.');const bytes=call('getNativeGoalGroomCapturedFilterStackBytes',32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native captured grooming requires exact32-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const offset of[0,4,8,12,16,20,24,28])views.pointers.add(offset);let active=null;
  const ref=(offset,target)=>{active=constructNativeSpriteReference(views.record(offset,16));links.assign(active,target);return active;},finish=value=>{heap.releaseStackStorage(raw);return value;};
  const retire=(inline=false)=>{const r=active;active=null;if(inline){const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}else links.destroy(r,0);};
  try{
   const blank=ref(16,empty());links.assign(first,blank.fieldc);retire();
   let count=world.global66a860,registry,embedded=false;
   if(count===undefined){registry=world.global66a85c;if(registry!==null&&typeof registry==='object'){const captured=registry.field4;embedded=Number.isInteger(captured);if(embedded)count=captured;}}
   const id=actor.execution.field4900&65535;
   if(!Number.isInteger(count))throw Error('Native captured grooming requires global66a860.');let target=null;
   if(count>0){const storage=embedded?registry.field0:world.global66a85c,rows=nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage;for(let i=0;i<count;i++)if((rows[i].execution.field3694&65535)===id){target=rows[i];break;}}
   const selected=ref(0,target);
   if(!low(v(selected.fieldc,0x47c))){retire();return finish(0);}
   const peer=second.fieldc;
   if(nil(peer)||peer===empty())links.assign(second,selected.fieldc);
   else if(peer!==selected.fieldc){retire(true);return finish(0);}
   priorityOut.field0=98;retire(true);return finish(100);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{filter};
}
