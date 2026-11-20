import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {NATIVE_MINI_GAME_TABLES} from './native-mini-game-tables.js';
export {NATIVE_MINI_GAME_TABLES} from './native-mini-game-tables.js';

// MiniGame5935a0..59374b; deleting wrapper593750..593778;
// destructor593780..593843. The borrowed Area/controller are never deleted.
// Derived constructors retain their own displaced virtual head when vb=0.
const projected=new WeakMap(),key=o=>'field'+o.toString(16);
export function nativeMiniGameView(raw){
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(h.owner(raw)).length<0x428c)throw Error('Native MiniGame requires its complete allocation.');
 const actor=createNativeActorStorage(h,h.owner(raw),'alpo');
 if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),tail=v.record(0x3c60,0x620);for(const o of[0x3c60,0x3c64,0x426c,0x4278])v.pointers.add(o);
  for(const o of[0x3c60,0x3c64,0x3c68,0x3c6c,0x426c,0x4270,0x4274,0x4278])Object.defineProperty(actor.execution,key(o),{configurable:true,get:()=>tail[key(o-0x3c60)],set:x=>{tail[key(o-0x3c60)]=x;}});
  for(const o of[0x3c68,0x3c69,0x427c])Object.defineProperty(actor.execution,'flag'+o.toString(16),{configurable:true,get:()=>tail['flag'+(o-0x3c60).toString(16)],set:x=>{tail['flag'+(o-0x3c60).toString(16)]=x;}});
  for(const o of[0x3c70,0x3d6f,0x3e6e,0x3f6d,0x406c,0x416b])v.embed(actor.execution,key(o),h.bytes(actor,o,255));projected.set(actor,v);
 }
 if(raw instanceof Uint8Array&&!raw.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,k,Object.getOwnPropertyDescriptor(actor,k));return actor;
}
function headAt(actor,offset){const v=projected.get(actor),s=actor.execution,k=key(offset);if(!Object.hasOwn(s,k)){for(const o of[offset,offset+4,offset+8])v.pointers.add(o);v.embed(s,k,v.record(offset,12));}return s[k];}
export function createNativeMiniGameBase(world){
 const nil=x=>x===0||x===null,fail=x=>{throw Error('Native MiniGame base requires '+x+'.');};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail('synchronous '+n);return r;};
 function frame(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeMiniGameBaseStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b),v=createNativeHeapRecordViews(h,raw);return{h,raw,v,bytes:b,release:()=>h.releaseStackStorage(raw)};}
 function publish(actor){const s=actor.execution,vb=s.field130,t=NATIVE_MINI_GAME_TABLES;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;headAt(actor,vb.field4+0x130).field0=t.head;}
 function vectorDestroy(s){const raw=s.field426c;if(!nil(raw)){call('freeNativePetConstruction',raw);s.field426c=null;}}
 function allocateEmpty(){const raw=call('allocateNativePetConstruction',1);if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native MiniGame vector allocation failed.'),{nativeCode:state.code});}
 function construct(raw,controller,virtualBase=1){const actor=nativeMiniGameView(raw),s=actor.execution,f=frame(actor,24),locals=f.v.record(0,24);let stage=-1;
  f.h.writePointer(f.raw,4,actor);locals.field0=0;
  try{if(virtualBase!==0){s.field130=NATIVE_MINI_GAME_TABLES.vb;s.field3434=NATIVE_MINI_GAME_TABLES.hostVb;locals.field0=1;const head=headAt(actor,0x4280);head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;stage=0;}else headAt(actor,s.field130.field4+0x130);
   createNativeAlpoConstruction(actor,world).construct(0);stage=1;s.field426c=null;s.field4270=0;s.field4274=0;s.field426c=allocateEmpty();
   const vb=s.field130,t=NATIVE_MINI_GAME_TABLES;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;stage=2;headAt(actor,vb.field4+0x130).field0=t.head;
   locals.field10=1;locals.field14=1;s.field3c60=controller;s.flag3c68=0;s.flag3c69=0;s.field3c64=null;s.field3c6c=0;world.global66c0a8=0;s.field4278=null;s.flag427c=0;locals.field8=0;s.field3c70.fill(0);locals.fieldc=0;for(const o of[0x3d6f,0x3e6e,0x3f6d,0x406c,0x416b])s[key(o)].fill(0);for(const o of[0x3665,0x3667,0x3668,0x3669])s['flag'+o.toString(16)]=0;
   createNativeAlpoDrawPoint(actor,world).setDrawRect(f.v.record(8,16));f.release();return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=2)vectorDestroy(s);if(stage>=1)createNativeAlpoDestruction(world).destroy(actor);if(locals.field0&1)createNativeReferenceHeadDestruction(world).destroy(headAt(actor,0x4280));f.release();}throw e;}
 }
 function destroy(raw){const actor=nativeMiniGameView(raw),s=actor.execution,f=frame(actor,4);f.h.writePointer(f.raw,0,actor);publish(actor);let stage=1;
  try{const child=s.field4278;if(!nil(child)){const table=(child.execution??child).field0;if(world.invokeNativeMiniGameOwnedVirtual!==undefined)call('invokeNativeMiniGameOwnedVirtual',child,table,0,1);else createNativeActorDeletion(world).invoke(child,table,0,1);}const borrowed=s.field3c64;s.field4278=null;if(!nil(borrowed))s.field3c64=null;
   createNativeAlpoDestruction(world).unregister(actor);stage=0;vectorDestroy(s);stage=-1;createNativeAlpoDestruction(world).destroy(actor);f.release();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=1)vectorDestroy(s);if(stage>=0)createNativeAlpoDestruction(world).destroy(actor);f.release();}throw e;}
 }
 function deleteActor(raw,flags=1){const actor=nativeMiniGameView(raw);destroy(actor);createNativeReferenceHeadDestruction(world).destroy(headAt(actor,0x4280));if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,destroy,deleteActor,view:nativeMiniGameView};
}
