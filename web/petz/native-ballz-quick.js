import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeBallzDestruction} from './native-ballz-destruction.js';
import {NATIVE_BALLZ_VTABLES} from './native-ballz-initialization.js';
import {createNativeBallzHeader} from './native-ballz-header.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeLnzCopy} from './native-lnz-copy.js';
import {createNativeBaseBallSizes} from './native-base-ball-sizes.js';
import * as referenceTables from './native-reference-link.js';
import {NATIVE_REFERENCE_HEAD_VTABLE} from './native-reference-head-destruction.js';
import {createNativeRawFrameHost} from './native-raw-frame-groups.js';
import {createNativeResourceLibrary,NATIVE_RESOURCE_LIBRARY_BASE_VTABLE,NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE,NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE} from './native-resource-library.js';
// Complete XBallzQuick4535a0..4536f7 with XBallzData452af0..452bd0.
// The2440-byte receiver may occupy an enclosing native automatic frame.
export function createNativeBallzQuick(world){
 const nil=p=>p===null||p===0,native=e=>Number.isInteger(e?.nativeCode),contexts=new WeakMap(),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native BallzQuick requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native BallzQuick requires synchronous ${n}.`);return r;},links=createNativeReferenceLink(world);
 function view(raw){const h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native BallzQuick requires shared receiver.');const base=h.owner(raw),offset=h.bytes(raw).byteOffset-base.byteOffset;let c=contexts.get(base);if(!c){c=createNativeHeapRecordViews(h,base);contexts.set(base,c);}for(const o of[0,4,8,12,16,0x138,0x144,0x164,0x168,0x16c,0x170,0x178,0x17c,0x180,0x184])c.pointers.add(offset+o);const out=c.record(offset,0x988);c.embed(out,'field14',h.bytes(raw,0x14,260));c.embed(out,'field118',h.bytes(raw,0x118,32));c.embed(out,'field168',c.record(offset+0x168,16));const b=h.bytes(raw,0x188,2048);c.embed(out,'field188',new Int32Array(b.buffer,b.byteOffset,512));return out;}
 function baseConstruct(node,source){node.field0=NATIVE_BALLZ_VTABLES.linkBase;node.field8=node;node.field4=node;let stage=0;const release=k=>{const p=node[k];if(!nil(p)){call('freeNativePetConstruction',p);node[k]=null;}};try{node.field138=null;node.field13c=0;node.field140=0;node.field138=call('allocateNativePetConstruction',0);stage=1;node.field144=null;node.field148=0;node.field14c=0;node.field144=call('allocateNativePetConstruction',0);stage=2;node.field0=NATIVE_BALLZ_VTABLES.frameData;node.fieldc=node;node.field10=nil(source)?null:call('getRawMemoryLibrary',source);node.field14[0]=0;node.field118[0]=0;node.field150=0;node.field158=0;node.field154=0;node.field15c=0;node.field160=-1;node.field164=null;}catch(e){if(native(e)){if(stage>=2)release('field144');if(stage>=1)release('field138');links.destroy(node,0);}throw e;}}
 function terminated(bytes){const n=bytes.indexOf(0);if(n<0)throw Error('Native BallzQuick requires terminated filename.');return n+1;}
 function copy(to,from,length){if(length>to.length)throw Error('Native BallzQuick filename exceeds receiver.');let i=0;for(;i+4<=length;i+=4){const a=from[i],b=from[i+1],c=from[i+2],d=from[i+3];to[i]=a;to[i+1]=b;to[i+2]=c;to[i+3]=d;}for(;i<length;i++)to[i]=from[i];}
 function construct(raw,source){const node=view(raw),library=source.field10;let active=false;try{baseConstruct(node,library);const head=node.field168;head.field8=head;head.field4=head;head.fieldc=0;head.field0=NATIVE_BALLZ_VTABLES.countedHead;node.field178=null;node.field17c=null;node.field180=null;node.field184=null;head.field0={address:0x5a9520};const owner=node.fieldc;node.field0={address:0x5a950c};owner.field184=null;const first=source.field14,length=terminated(first);active=true;copy(node.field14,first,length);const second=source.field118;copy(node.field118,second,terminated(second));
   if(world.loadNativeBallzHeader===undefined)createNativeBallzHeader(null,world).load(node);else call('loadNativeBallzHeader',null,node);const parameters=node.field184;if(!nil(parameters)){createNativeLnzCopy(world).assignBallz(parameters.field8bc,node);parameters.field8=node.field150;}const memory=createNativeRawMemory(world),bytes=world.lockNativeBallzHeader===undefined?memory.lock(node.field164,0,0):call('lockNativeBallzHeader',null,node.field164,0,0),data=bytes instanceof DataView?bytes:new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(let i=0;i<node.field150;i++)node.field188[i]=data.getInt16(0x26+i*2,true);if(world.unlockNativeBallzHeader===undefined)memory.unlock(node.field164);else call('unlockNativeBallzHeader',null,node.field164);node.field180=call('getGlobalBallGroupMaster',null);const adapter=Object.create(world);adapter.getRawFrameNode=(_actor,value)=>value;createNativeBaseBallSizes(null,adapter).initialize(node);return node;
  }catch(e){if(native(e)&&active)createNativeBallzDestruction(world).dataBase(node);throw e;}
 }
 function destroy(raw){return createNativeBallzDestruction(world).dataBase(view(raw));}
 //453740..4538f2 is the exception-only Quick variant. Its inline final
 // condition precedes the base table store, then4032e0 reloads both links.
 function destroyQuick(raw){const node=view(raw),head=node.field168,base=createNativeBallzDestruction(world),memory=createNativeRawMemory(world),host=createNativeRawFrameHost(world),libraries=createNativeResourceLibrary(world);let stage=-1;
  const release=key=>{const p=node[key];if(!nil(p)){call('freeNativePetConstruction',p);node[key]=null;}},address=t=>t?.address??t;
  const typed=new Set(['NATIVE_ADOPTION_REFERENCE_TABLE','NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE','NATIVE_CASE_REFERENCE_TABLE','NATIVE_REFERENCE_LINK_VTABLE','NATIVE_SCRIPT_REFERENCE_LINK_VTABLE','NATIVE_CHARACTER_REFERENCE_LINK_VTABLE','NATIVE_SPRITE_REFERENCE_LINK_VTABLE','NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE','NATIVE_TEXTURE_REFERENCE_LINK_VTABLE','NATIVE_TEXTURE_CACHE_LINK_VTABLE','NATIVE_UTILITY_REFERENCE_LINK_VTABLE','NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE'].map(k=>referenceTables[k]));
  const unlink=ref=>{const table=ref.field0;if(typed.has(table)||table?.address===0x5aa4ac)links.unlink(ref);else if(table===referenceTables.NATIVE_REFERENCE_LINK_BASE_VTABLE)links.detach(ref);else call('unlinkReferenceLink',ref,table);};
  function countBase(){head.field0=NATIVE_REFERENCE_HEAD_VTABLE;let ref=head.field4;try{while(ref!==head){unlink(ref);ref=head.field4;}links.destroy(head,0);}catch(e){if(native(e))links.destroy(head,0);throw e;}}
  function child(key,value){if(!nil(value)){const table=value.field0;if(address(table)===0x5a94d4){base.frameBase(value);call('freeNativePetConstruction',value);}else if(table===NATIVE_BALLZ_VTABLES.ballz)base.deleteBallz(value,1);else call('invokeNativeBallzDestructionVirtual',value,table,8,1);node[key]=null;}}
  function deleteMemory(value){const table=value.field0;if([NATIVE_RESOURCE_LIBRARY_BASE_VTABLE,NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE,NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE].includes(table))libraries.deleteLibrary(value,1);else host.memoryHostServices.destroyRawMemory(value,1);}
  try{node.field0=NATIVE_BALLZ_VTABLES.dataBase;head.field0=NATIVE_BALLZ_VTABLES.dataHead;const first=node.field178;stage=1;child('field178',first);child('field17c',node.field17c);
   head.field0=NATIVE_REFERENCE_HEAD_VTABLE;let ref=head.field4;stage=2;while(ref!==head){unlink(ref);ref=head.field4;}head.field0=referenceTables.NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);
   node.field0=NATIVE_BALLZ_VTABLES.frameData;const header=node.field164;stage=5;if(!nil(header)){const data=host.hostServices.lockRawFrameMemory(null,header,true,false);if(!nil(data)){const slots=data.field496;for(let i=0;i<node.field15c;i++){const value=slots[i];if(!nil(value)){deleteMemory(value);slots[i]=null;}}memory.unlock(node.field164);}const live=node.field164;if(!nil(live)){deleteMemory(live);node.field164=null;}}
   const library=node.field10;if(!nil(library)){deleteMemory(library);node.field10=null;}
   void node.field148;void node.field144;stage=4;release('field144');void node.field13c;void node.field138;stage=3;release('field138');const next=node.field4;node.field0=referenceTables.NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==node)links.detach(node);
  }catch(e){if(native(e)){if(stage===1){countBase();base.frameBase(node);}else if(stage===2){links.destroy(head,0);base.frameBase(node);}else if(stage===0)base.frameBase(node);else if(stage>=3){if(stage>=5)release('field144');if(stage>=4)release('field138');links.destroy(node,0);}}throw e;}
 }
 return{construct,destroy,destroyQuick,view};
}
