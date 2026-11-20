import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {registerNativeScenePropTables,registerNativeScenePropModule} from './native-kitchen-prop-tables.js';

// Sprite_ToyPuffSmoke593ef0,593fc0,593ff0,594030; inherited visible draw
// 5882b0 and Host588d10. Used by MiniGame+4278, not a separate game.
const t=address=>Object.freeze({address});
export const NATIVE_MINI_GAME_SMOKE_TABLES=Object.freeze({root:t(0x5c8be8),host:t(0x5c8bb4),member:t(0x5c8ba4),head:t(0x5c8b94),vb:Object.freeze({address:0x5c8ed0,field0:-0x130,field4:0x3b38}),hostVb:Object.freeze({address:0x5c8ec8,field0:-4,field4:0x834})});
registerNativeScenePropTables('minigamesmoke',NATIVE_MINI_GAME_SMOKE_TABLES.root,NATIVE_MINI_GAME_SMOKE_TABLES.host);
const projected=new WeakSet();
export function nativeMiniGameSmokeView(raw){const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(h.owner(raw)).length!==0x3c74)throw Error('Native MiniGame smoke requires its complete allocation.');const actor=createNativeActorStorage(h,h.owner(raw),'alpo');if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),tail=v.record(0x3c60,8);for(const o of[0x3c68,0x3c6c,0x3c70])v.pointers.add(o);Object.defineProperty(actor.execution,'flag3c60',{configurable:true,get:()=>tail.flag0,set:x=>{tail.flag0=x;}});v.embed(actor.execution,'field3c68',v.record(0x3c68,12));projected.add(actor);}if(raw instanceof Uint8Array&&!raw.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,k,Object.getOwnPropertyDescriptor(actor,k));return actor;}
export function createNativeMiniGameSmoke(world){
 const fail=x=>{throw Error('Native MiniGame smoke requires '+x+'.');},nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail('synchronous '+n);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 function frame(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeMiniGameSmokeStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function publish(s){const vb=s.field130,t=NATIVE_MINI_GAME_SMOKE_TABLES;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;}
 function construct(raw,virtualBase=1){const actor=nativeMiniGameSmokeView(raw),s=actor.execution,f=frame(actor,8),local=f.v.record(0,8);f.h.writePointer(f.raw,4,actor);local.field0=0;try{if(virtualBase!==0){s.field130=NATIVE_MINI_GAME_SMOKE_TABLES.vb;s.field3434=NATIVE_MINI_GAME_SMOKE_TABLES.hostVb;local.field0=1;const head=s.field3c68;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}createNativeAlpoConstruction(actor,world).construct(0);publish(s);for(const o of[0x3665,0x3667,0x3668,0x3669,0x3c60])s['flag'+o.toString(16)]=0;f.release();return actor;}catch(e){if(Number.isInteger(e?.nativeCode)){if(local.field0&1)createNativeReferenceHeadDestruction(world).destroy(s.field3c68);f.release();}throw e;}}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native MiniGame smoke allocation failed.'),{nativeCode:state.code});}
 function initialize(raw,id,library){const actor=nativeMiniGameSmokeView(raw),s=actor.execution,f=frame(actor,0x434);let pending=null;try{const cloned=nil(library)?null:use('cloneNativeMiniGameSmokeLibrary',x=>createNativeResourceLibrary(world).clone(x),library),table=s.field0;s.field4=cloned;const info=createNativeBreedLoadInfo(world).construct(f.h.bytes(f.raw,4,0x430),id,'ToyPuffSmoke');invoke(actor,table,0x1f4,info,4);pending=allocate(0x150);f.h.writePointer(f.raw,0,pending);const film=use('constructNativeMiniGameSmokeFilm',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),pending,s.field4);pending=null;s.field3c24=film;use('loadNativeMiniGameSmokeFilm',(v,p)=>createNativeFilmstripLoading(world).load(v,p),film,'\\Art\\Sprites\\MiniGames\\ScarbSmoke.spr');use('registerNativeMiniGameSmoke',a=>createNativePetUtilitySprites(a,world).register(a),actor);use('moveNativeMiniGameSmokeHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);s.field3b6c=20000;s.flag3b78=1;use('resetNativeMiniGameSmokeFilm',v=>createNativeFilmstripPlayback(world).reset(v,0),s.field3c24);use('selectNativeMiniGameSmokeGroup',(v,n)=>createNativeFilmstripPlayback(world).selectNamed(v,n),s.field3c24,'smokeanim');f.release();}catch(e){if(Number.isInteger(e?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);f.release();}throw e;}}
 function setVisible(actor,value){nativeMiniGameSmokeView(actor).execution.flag3c60=Number(value)&255;}
 function* hostUpdateTask(actor,base){actor=nativeMiniGameSmokeView(actor);yield*base(actor);if(actor.execution.flag3c60)invoke(actor,actor.execution.field0,0x1f8);}
 function invoke(raw,table,slot,...args){if(world.invokeNativeMiniGameSmokeVirtual!==undefined)return call('invokeNativeMiniGameSmokeVirtual',raw,table,slot,...args);if(table!==NATIVE_MINI_GAME_SMOKE_TABLES.root)return call('invokeUnknownNativeMiniGameSmokeVirtual',raw,table,slot,...args);const actor=nativeMiniGameSmokeView(raw),s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);if(slot===0x188)return 209;if(slot===0x2d8)return initialize(actor,...args);if(slot===0x2dc||slot===0x278||slot===0x1ac)return;if(slot===0x74){if(s.flag3c60)return createNativeToyDrawing(world).drawAlpo(actor,...args);return;}if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}return call('invokeUnknownNativeMiniGameSmokeVirtual',actor,table,slot,...args);
 }
 function destroy(raw){const actor=nativeMiniGameSmokeView(raw);publish(actor.execution);createNativeAlpoDestruction(world).destroy(actor);}
 function deleteActor(raw,flags=1){const actor=nativeMiniGameSmokeView(raw);destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field3c68);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,initialize,invoke,setVisible,hostUpdateTask,hostUpdate:(...a)=>runNativeSynchronousTask(hostUpdateTask(...a)),destroy,deleteActor};
}
registerNativeScenePropModule('minigamesmoke',{view:nativeMiniGameSmokeView,factory:createNativeMiniGameSmoke});
