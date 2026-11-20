import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {randomSample} from './goal-selection.js';
// MusicBox descriptor+14:2c50..3446, all38 unwind states. The public call
// includes caller4190's single by-value reference copy; callers pass a borrowed
// source reference, not a second already-copied/owned argument.
const tables=new WeakMap();
// Reference tables: Enchanted Box 6924/6938, Music Box 68e8/68fc (the same body, shifted).
export function nativeMusicBoxReferenceTables(module){const music=module?.container==='Toyz/Music Box.toy';if(!tables.has(module))tables.set(module,{sprite:Object.freeze({module,rva:music?0x68e8:0x6924}),other:Object.freeze({module,rva:music?0x68fc:0x6938})});return tables.get(module);}
export function createNativeEnchantedBoxMusicAction(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{const f=world[n];if(typeof f!=='function')throw Error(`Native MusicBox action requires ${n}.`);const r=f.call(world,...a);if(r?.then)throw Error(`Native MusicBox action requires synchronous ${n}.`);return r;},links=createNativeReferenceLink(world);
 const child=(actor,slot,...a)=>{const t=actor.execution.field0;return world.invokeNativeMusicBoxActionVirtual===undefined?(slot===0x18c?createNativePetSocialObjects(world).actorVirtual(actor,t,slot,...a):createNativePetStateVirtuals(world).invoke(actor,t,slot,...a)):call('invokeNativeMusicBoxActionVirtual',actor,t,slot,...a);};
 const base=NATIVE_REFERENCE_LINK_BASE_VTABLE,T=a=>({address:a});
 function splice(r,next){if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}}
 function retire(r){const next=r.field4;r.field0=base;splice(r,next);}
 function typed(r,t){r.field0=t;r.field0=base;splice(r,r.field4);}
 function interaction(t){t.field0=T(0x5b87c8);retire(t.field18);retire(t.field8);}
 function goalException(t){t.field0=T(0x5b8830);const p=t.field40;p.field0=T(0x5b8824);p.fielde4.field0=T(0x5b57ec);retire(p.fielde4);const r=p.fieldd0,next=r.field4;r.field0=base;if(next!==r)links.detach(r);p.fieldc0.field0=T(0x5b5a3c);retire(p.fieldc0);p.field0=T(0x5b87c8);p.field18.field0=T(0x5b57ec);retire(p.field18);p.field8.field0=T(0x5b57ec);retire(p.field8);interaction(t);}
 function* executeTask(descriptor,actor,sourceReference,priority){
  const h=nativeRuntimeMemoryFor(actor),input=world.getNativeMusicBoxActionStackBytes===undefined?new Uint8Array(372):call('getNativeMusicBoxActionStackBytes',actor,372);if(!h||!(input instanceof Uint8Array)||input.length!==372)throw Error('Native MusicBox action requires372 frame bytes.');
  const raw=h.registerStackStorage(input),v=createNativeHeapRecordViews(h,raw),s=actor.execution,rt=nativeMusicBoxReferenceTables(descriptor.field0.module),d=new DataView(input.buffer,input.byteOffset,input.byteLength),scratch=v.record(0,12),args=v.record(348,24),notifications=createNativePetGoalNotification(world),token=notifications.projectGoal(v,12);
  for(const o of[0,8,348,352,356,360,364])v.pointers.add(o);
  const incoming=v.record(352,16);h.writePointer(raw,348,actor);args.field14=priority;let stage=-1,argRaw=null;
  function copy(ref,source,direct=false){let armed=false;ref.field8=ref;ref.field4=ref;try{let target;if(direct){target=source;armed=true;ref.fieldc=null;ref.field0=rt.sprite;}else{ref.fieldc=null;ref.field0=rt.sprite;target=source.fieldc;armed=true;}if(!nil(target)){ref.fieldc=target;const displacement=target.field130.field4+0x130;links.link(ref,call('resolveReferenceLinkHead',target,displacement));}return ref;}catch(e){if(armed&&Number.isInteger(e?.nativeCode))retire(ref);throw e;}}
  const at=o=>v.record(o,16),typedSprite=r=>typed(r,rt.sprite),typedOther=r=>typed(r,rt.other);
  // EH follows the live saved address, which may name another allocation.
  function savedReference(slot,delta){const pointer=h.readPointer(raw,slot),owner=h.owner(pointer),offset=h.bytes(pointer).byteOffset-h.bytes(owner).byteOffset+delta;if(owner===raw)return at(offset);const views=createNativeHeapRecordViews(h,owner);for(let i=0;i<16;i+=4)views.pointers.add(offset+i);const ref=views.record(offset,16),canonical=h.resolvePointer(h.token(ref));return canonical?.backing?canonical:ref;}
  const parents=[-1,0,0,0,3,0,0,0,7,0,0,0,11,0,0,0,15,0,0,0,19,20,21,0,0,0,25,26,27,0,0,0,0,32,33,34,32,0];
  function unwind(n){
   if(n===0)return typedSprite(incoming);
   if([1].includes(n))return typedSprite(h.readPointer(raw,8));
   if([5,9,13,17,23,30].includes(n))return typedSprite(h.readPointer(raw,0));
   if([2,6,10,14,18,24,31].includes(n))return goalException(token);
   if([3,7,11,15,19,25,32].includes(n))return interaction(token);
   if([4,8,12,16,20,26,33].includes(n))return interaction(h.readPointer(raw,0));
   if([21,27,34].includes(n))return typedOther(savedReference(8,0x70));
   if([22,28,35].includes(n))return typedOther(savedReference(8,0x80));
   if([29,37].includes(n))return typedSprite(token.field18);
   if(n===36)return typedSprite(savedReference(0,8));
  }
  function destroyNormal(id,start){
   token.field0=T(0x5b8830);const p=token.field40;h.writePointer(raw,0,p);p.field0=T(0x5b8824);
   if([81,24,91,96].includes(id)){
    stage=start+2;typedSprite(p.fielde4);typedOther(p.fieldd0);typedOther(p.fieldc0);
    stage=start+1;interaction(p);if(id!==81)token.field0=T(0x5b883c);stage=0;interaction(token);return;
   }
   h.writePointer(raw,8,v.record(156,168));
   stage=start+4;if(id===70){p.fielde4.field0=rt.sprite;retire(p.fielde4);}else typedSprite(p.fielde4);
   stage=start+3;typedOther(p.fieldd0);stage=start+2;typedOther(p.fieldc0);
   if(id===70){p.field0=T(0x5b87c8);stage=36;typedSprite(p.field18);stage=32;typedSprite(p.field8);}
   else{stage=start+1;interaction(p);}
   if(id===9){token.field0=T(0x5b883c);stage=0;interaction(token);}
   else{token.field0=T(0x5b87c8);stage=id===14?29:37;if(id===70){token.field18.field0=rt.sprite;retire(token.field18);token.field8.field0=base;const next=token.field8.field4;stage=0;if(next!==token.field8)links.detach(token.field8);}else{typedSprite(token.field18);stage=0;typedSprite(token.field8);}}
  }
  function* insert(id,values,start){
   const empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
   argRaw=h.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(h,argRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);const second=av.record(16,16),first=av.record(0,16);
   h.writePointer(raw,id===81?8:0,second);copy(second,empty,true);
   h.writePointer(raw,id===81?0:8,first);stage=start-1;copy(first,incoming);
   stage=0;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,id,args.field14,first,second,...values);h.releaseStackStorage(argRaw);argRaw=null;
   const manager=s.field3d50;stage=start;const table=manager.field0;
   if(world.invokeNativeMusicBoxActionManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeMusicBoxActionManagerVirtual',actor,manager,table,0x10,token));
   else if(table?.address===0x5bf1ec)yield* createNativeGoalInsertion(actor,world).addGoalTask(manager,token);
   else yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x10,token));
   destroyNormal(id,start);
  }
  try{
   copy(incoming,sourceReference);stage=0;
   const first=child(actor,0x414,actor,2),rng=world.nextRandom;if(typeof rng!=='function')throw Error('Native MusicBox action requires nextRandom.');const percent=()=>((randomSample(()=>rng.call(world))>>2)%100);
   if(first>=50){const sample=percent();d.setUint8(7,1);if(sample>=90)d.setUint8(7,0);}else d.setUint8(7,0);
   const second=child(actor,0x414,actor,3),prefer=second<50&&percent()<90;
   const third=child(actor,0x414,actor,9);if(third>50){const sample=percent();d.setUint8(6,1);if(sample>=90)d.setUint8(6,0);}else d.setUint8(6,0);
   if(prefer)yield* insert(81,[0,-1,-1],2);
   else if(d.getUint8(7)){
    const cat=child(actor,0x18c,1)===1,sample=percent();
    if(sample<(cat?30:10))yield* insert(24,[497,1,-1],6);
    else if(child(actor,0x18c,1)===0){if(d.getUint8(6))yield* insert(91,[-1,-1,-1],10);else yield* insert(96,[-1,-1,-1],14);}
    else if(percent()<20)yield* insert(9,[-1,-1,-1],18);else yield* insert(14,[-1,-1,-1],24);
   }else yield* insert(70,[-1,-1,-1],31);
   const next=incoming.field4;if(next!==incoming){next.field8=incoming.field8;incoming.field8.field4=incoming.field4;}
   stage=-1;h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){while(stage>=0){const current=stage;stage=parents[current];unwind(current);}if(argRaw)h.releaseStackStorage(argRaw);h.releaseStackStorage(raw);}throw e;}
 }
 return{executeTask,execute:(...args)=>runNativeSynchronousTask(executeTask(...args))};
}
