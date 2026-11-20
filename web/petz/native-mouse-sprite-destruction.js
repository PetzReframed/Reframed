import {NATIVE_MOUSE_SPRITE_TABLES as tables} from './native-mouse-sprite-construction.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES as character} from './native-pet-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeCharacterDestruction} from './native-character-destruction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeStateMachineDestruction} from './native-state-machine-destruction.js';
import {createNativeLnzDestruction} from './native-lnz-destruction.js';
import {NATIVE_LNZ_VTABLES} from './native-lnz-construction.js';
import {NATIVE_MOUSE_STATE_MACHINE_TABLE} from './native-mouse-state-machine.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeOptionWriting} from './native-option-writing.js';
const traitTable=Object.freeze({address:0x5a95bc});
// Complete Mouse scalar4caee0/body4caf10..4cb108; nine-state EH5de4d8.
// Body-owned LnZ, state machine, sliders and two utility sprites are not retried on unwind.
export function createNativeMouseSpriteDestruction(world){
 const nil=x=>x===null||x===0,call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse destruction requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Mouse destruction requires synchronous ${n}.`);return r;};
 function sliders(owner){
  const heap=nativeRuntimeMemoryFor(owner);if(!heap)throw Error('Native Mouse sliders require shared receiver.');
  const bytes=call('getNativeMouseSliderDestructionStackBytes',48);if(!(bytes instanceof Uint8Array)||bytes.length!==48)throw Error('Native Mouse sliders require 48 automatic bytes.');const raw=heap.registerStackStorage(bytes),data=new DataView(bytes.buffer,bytes.byteOffset,48);
  const window=heap.readPointer(owner,4);if(nil(window)){heap.releaseStackStorage(raw);return;}
  data.setInt32(0,Number(call('isIconic',window))|0,true);data.setInt32(4,44,true);call('getWindowPlacement',heap.readPointer(owner,4),heap.bytes(raw,4,44));
  const write=(key,value,size)=>world.writeNativeMouseSliderOption===undefined?createNativeOptionWriting(world).write(world.global6658d0,key,value,size,3):call('writeNativeMouseSliderOption',key,value,size,3);
  write(heap.bytes(owner,0x19c,0x100),heap.bytes(raw,32,16),16);write(heap.bytes(owner,0x29c,0x100),heap.bytes(raw,0,4),4);
  call('destroyWindow',heap.readPointer(owner,4));if(!Number.isInteger(world.global66aa80))throw Error('Native Mouse sliders require global66aa80.');world.global66aa80=(world.global66aa80-1)|0;heap.releaseStackStorage(raw);
 }
 function destroy(actor){
  const s=actor.execution,vb=s.field130,links=createNativeReferenceLink(world),heap=nativeRuntimeMemoryFor(actor);
  s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s.field3d00.field0=tables.state;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;
  const base=()=>world.destroyNativeMouseCharacter===undefined?createNativeCharacterDestruction(world).destroy(actor):call('destroyNativeMouseCharacter',actor);
  const alpo=()=>world.destroyNativeMouseAlpo===undefined?createNativeAlpoDestruction(world).destroy(actor):call('destroyNativeMouseAlpo',actor);
  const refs=offset=>links.destroy(s['field'+offset.toString(16)],0);
  function traits(){const vector=s.field3d4c,count=vector.field4>>>0,raw=vector.field0;if(count){const owner=heap.owner(raw),offset=heap.bytes(raw).byteOffset-heap.bytes(owner).byteOffset,views=createNativeHeapRecordViews(heap,owner);for(let i=0;i<count;i++){const at=offset+i*44;views.pointers.add(at);const row=views.record(at,44),table=row.field0;if((table?.address??table)===0x5a95bc)row.field0=traitTable;else call('invokeNativeMouseDestructionVirtual',row,table,0,0);}}
   const live=vector.field0;if(!nil(live)){call('freeNativePetConstruction',live);vector.field0=null;}
  }
  const steps=[base,()=>createNativeStateMachineDestruction(world).destroy(s.field3d00),traits,...[0x3d70,0x3d80,0x3d90,0x3da8,0x3db8].map(offset=>()=>refs(offset))];
  const owned=child=>{const table=(child.execution??child).field0;if(world.invokeNativeMouseDestructionVirtual!==undefined)return call('invokeNativeMouseDestructionVirtual',child,table,0,1);if(table===NATIVE_LNZ_VTABLES.root){createNativeLnzDestruction(world).destroy(child);call('freeNativePetConstruction',child);return child;}if(table===NATIVE_MOUSE_STATE_MACHINE_TABLE)return createNativeStateMachineDestruction(world).deleteMachine(child,1);return createNativeActorDeletion(world).invoke(child,table,0,1);};
  let state=7;
  try{
   let child=s.field3d44;if(!nil(child)){owned(child);s.field3d44=null;}
   child=s.field3d58;if(!nil(child)){if(world.destroyNativeMouseSliders4dcb70===undefined)sliders(child);else call('destroyNativeMouseSliders4dcb70',child);call('freeNativePetConstruction',child);s.field3d58=null;}
   child=s.field3d48;if(!nil(child)){owned(child);s.field3d48=null;}
   child=s.field3da8.fieldc;if(!nil(child))owned(child);child=s.field3db8.fieldc;if(!nil(child))owned(child);
   for(let i=7;i>=3;i--)steps[i]();state=1;traits();state=0;steps[1]();
   const captured=s.field130;s.field0=character.intermediateRoot;s.field3430.field0=character.intermediateUpdate;s.field364c.field0=character.intermediate364c;s['field'+(captured.field4+0x130).toString(16)].field0=character.intermediateHead;
   state=8;refs(0x3cd0);state=-1;alpo();
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(state===8)alpo();else while(state>=0){const current=state--;steps[current]();}}throw error;}
 }
 function invoke(actor,table,slot,flags){if(table!==tables.root||slot!==0)throw Error('Native Mouse destruction requires canonical captured root slot0.');destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field3dc8);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{destroy,invoke,sliders};
}
