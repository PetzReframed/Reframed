import {NATIVE_LEGACY_EASTER} from './native-legacy-easter-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';

// Complete P4 Basket methods, translated by named imports into the P5 ABI.
// Original custom RECT3c70 becomes3c68; P4 virtuals after194 become slot-4.
export function createNativeLegacyEasterBasket(world,dispatch){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Legacy Easter Basket requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const invoke=(...a)=>(dispatch??createNativeToyUpdateVirtuals(world))(...a),v=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
 const output=createNativeWorldFrameOutput(world),head=createNativeReferenceHeadDestruction(world);
 function frame(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),b=call('getNativeEasterBasketStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(b),views=createNativeHeapRecordViews(heap,raw);try{const r=body(heap,raw,views);heap.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function allocate(heap,n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.code=1;e.parameter=String(n|0);call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Legacy Easter Basket allocation failed.'),{nativeCode:e.code});}
 const inner=a=>nativeActorRecordViews(nativeRuntimeMemoryFor(a),a).record(0x3c68,16),half=n=>Math.trunc((n|0)/2);
 function withConstructionFrame(raw,body){return frame(raw,8,(heap,stack,views)=>{views.record(0,4).field0=0;heap.writePointer(stack,4,raw);return body(()=>{views.record(0,4).field0=1;});});}
 function tail(actor){const s=actor.execution,views=nativeActorRecordViews(nativeRuntimeMemoryFor(actor),actor);for(const o of[0x3c68,0x3c6c,0x3c70,0x3c74])views.pointers.delete(o);for(const k of['flag365c','flag365d','flag365e','flag3660'])s[k]=1;for(const k of['field0','field4','field8','fieldc'])inner(actor)[k]=0;return actor;}
 function properties(actor,first,module=actor.execution.field0.module){const d=NATIVE_LEGACY_EASTER.basket;if(module?.container!==d.container||module.sha256!==d.sha256)fail('verified original module');if(!(Number(first)&255))return;for(const[i,n]of[[2,87],[6,0],[7,8],[8,100]])v(actor,0x190,i,n);const rand=world.nextRandom;if(typeof rand!=='function')fail('rand');for(const[i,base,mod]of[[9,60,11],[10,60,5],[19,30,11],[23,15,11],[24,20,11],[26,10,11]]){const table=actor.execution.field0,n=rand.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');invoke(actor,table,0x190,i,base+((n>>2)%mod));}}
 // Saved rows keep bounds but no animation frame. Interpret restored bounds
 // against the resting artwork before the queued refill frames advance.
 function restoreRestingFrame(actor){
  const film=actor.execution.field3c24,index=createNativeFilmstripFrames(world).find(film,'RestingA');
  if(index<0)fail('RestingA frame for restored Basket');
  film.field112=index;
 }
 function hold(_actor,out){out.field0=300;out.field4=300;return out;}
 function newEgg(actor,host=actor.execution.field3430){const heap=nativeRuntimeMemoryFor(actor),value=use('loadNativeEasterEgg',(t,p,s)=>createNativeDownloadLoading(world,heap).load(t,p,s),2,'\\Resource\\Toyz\\Easter Egg.toy',0);let egg;
  if(nil(value))egg=null;else if(world.castNativeHostToyDownload!==undefined)egg=call('castNativeHostToyDownload',value,'XDownload','ToySprite');else egg=nativeFamilyRoomToyKind(value?.execution?.field0)?value:null;
  if(nil(egg))return;v(egg,0x2d8,1,0);const captured=host.field0;use('invokeNativeEasterBasketHost',(a,t,slot,child,from)=>moveInside(a,child,from),actor,captured,0x14,egg,0);
  const shell=call('getShlGlobals'),rect=v(actor,0x28);if(rect.fieldc<shell.field2b8)v(actor,0x274,actor);return egg;
 }
 function hostStuff(actor){const host=actor.execution.field3430;use('initializeNativeEasterBasketHost',(a,h)=>createNativeHostInitialization(a,world).init(h,1,0,0),actor,host);return newEgg(actor,host);}
 function accepts(actor,target){return frame(actor,16,(_heap,_raw,views)=>{const r=v(actor,0x28),left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc;views.record(0xc,4).field0=bottom;if(v(target,0x18c,2)!==88)return 0;const t=v(target,0x28);return left<t.field8&&top<t.fieldc&&right>t.field0&&views.record(0xc,4).field0>t.field4?2:0;});}
 function moveInside(actor,child,from){return frame(actor,8,(_heap,_raw,views)=>{if(!nil(from)){v(child,0x6c,1);return 1;}const r=inner(actor),x=half((r.field0+r.field8)|0),y=half((r.field4+r.fieldc)|0);v(child,0x38,views.record(0,8),x,y);v(child,0x22c,r);return use('moveNativeEasterEggInside',(a,c)=>{createNativeSceneMembership(world).moveToArea(world.global66a810,c,a.execution.field3430,-1);return 1;},actor,child);});}
 function count(actor){return frame(actor,16,(_heap,_raw,views)=>{for(const n of[0,4,8])views.pointers.add(n);const p=views.record(0,16);output.constructPredicate(p,0);let stage=0;try{const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const r=o[k];return typeof r==='function'?r.bind(world):r;}}),n=use('countNativeEasterBasketChildren',(host,p)=>createNativeSceneCandidateQuery(adapter).count(host,p,0),actor.execution.field3430,p);stage=1;head.retire(p);return n;}catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===0)head.destroy(p);else createNativeReferenceLink(world).destroy(p,0);}throw e;}});}
 // Imported P4 Alpo::RemAlpoExtraCode4a37e0 is RET4 after the refill prefix.
 function removed(actor,_child){if(count(actor)===0)newEgg(actor);}
 function fixRects(actor,force){return frame(actor,36,(heap,raw,views)=>{for(const n of[8,20,24,28])views.pointers.add(n);const list=views.record(8,12),p=views.record(20,16);list.field0=null;list.field4=0;list.field8=0;let stage=-1;try{list.field0=allocate(heap,0);stage=0;output.constructPredicate(p,0);stage=1;use('queryNativeEasterBasketChildren',(host,out,p)=>output.enumerate(host,out,p,0),actor.execution.field3430,list,p);stage=0;head.destroy(p);for(const n of[20,24,28])views.pointers.delete(n);
  if((Number(v(actor,0x238))&255)||(Number(force)&255)){v(actor,0x23c,0);const r=v(actor,0x28),inside=inner(actor);inside.field0=r.field0;inside.field8=r.field8;inside.field4=r.field4;inside.fieldc=r.fieldc;inside.field4=(inside.field4+35)|0;const live=v(actor,0x28),clip=views.record(20,16);for(const k of['field0','field4','field8','fieldc'])clip[k]=live[k];clip.fieldc=(clip.field4+35)|0;v(actor,0x22c,clip);
   for(let i=0;i<list.field4;i++){const r=inner(actor),y=half((r.fieldc+r.field4)|0),x=half((r.field8+r.field0)|0),child=heap.readPointer(list.field0,i*4);v(child,0x38,views.record(0,8),x,y);}}
  if(list.field4!==0){const child=heap.readPointer(list.field0,(list.field4-1)*4);v(child,0x22c,inner(actor));}stage=-1;if(!nil(list.field0))call('freeNativePetConstruction',list.field0);
 }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)head.destroy(p);if(stage>=0&&!nil(list.field0)){call('freeNativePetConstruction',list.field0);list.field0=null;}}throw e;}});}
 function destroy(actor,base){return frame(actor,4,(heap,raw)=>{heap.writePointer(raw,0,actor);return base(actor,true);});}
 return{withConstructionFrame,tail,properties,restoreRestingFrame,hold,newEgg,hostStuff,accepts,moveInside,count,removed,fixRects,destroy};
}
