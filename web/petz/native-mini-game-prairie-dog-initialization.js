import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMiniGameInitialization} from './native-mini-game-initialization.js';
import {createNativePrairieDogConstruction} from './native-mini-game-prairie-dog-construction.js';
import {createNativePrairieDogChildren} from './native-mini-game-prairie-dog-children.js';
import {createNativePrairieDogChildBehavior} from './native-mini-game-prairie-dog-child-behavior.js';
import {NATIVE_PRAIRIE_DOG_CHILD_TABLES as C} from './native-mini-game-prairie-dog-children-storage.js';
import {nativePrairieDogView,isNativePrairieDogTable} from './native-mini-game-prairie-dog-storage.js';
import {createNativePrairieDogGameplay} from './native-prairie-dog-gameplay.js';
import {createNativeMiniGameSound} from './native-mini-game-sound.js';
import {createNativeMiniGamePrize} from './native-mini-game-prize.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {registerNativeScenePropModule} from './native-kitchen-prop-tables.js';

// MG_PrarieDog590d70 children,590f90 Init and591090 Initialize. Each published
// child remains owned by the game after later initialization failure.
export function createNativePrairieDogInitialization(world){
 const fail=x=>{throw Error('Native Prairie Dog initialization requires '+x+'.');},nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then||r?.next)fail('synchronous '+n);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),children=createNativePrairieDogChildren(world),common=createNativeMiniGameInitialization(world);
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Prairie Dog child allocation failed.'),{nativeCode:state.code});}
 function initializeChildren(raw){const actor=nativePrairieDogView(raw),s=actor.execution,h=nativeRuntimeMemoryFor(actor),bytes=call('getNativePrairieDogStackBytes',actor,4);if(!(bytes instanceof Uint8Array)||bytes.length!==4)fail('four automatic bytes');const frame=h.registerStackStorage(bytes);let pending=null;
  function one(kind,index,offset){pending=allocate(C[kind].size);h.writePointer(frame,0,pending);const child=use('constructNativePrairieDogChild',(k,r,value)=>children.construct(k,r,value,1),kind,pending,kind==='grid'?actor:index),key='field'+offset.toString(16);let area;if(kind==='gopher'||kind==='grid')area=s.field3c64;s[key]=child;if(kind!=='gopher'&&kind!=='grid')area=s.field3c64;const captured=kind==='gopher'?(child.execution??child).field0:null;pending=null;const library=common.areaLibrary(area),id=call('mapNativeLoadInfoId',4000),live=s[key];if(kind==='gopher')use('initializeNativePrairieDogChildVirtual',(a,t,i,l)=>children.invoke(a,t,0x2d8,i,l),live,captured,id,library);else use('initializeNativePrairieDogChild',(k,a,i,l)=>children.initialize(a,i,l,k),kind,live,id,library);}
  try{for(const[kind,count,start]of[['tile',9,0x4284],['competitor',9,0x42a8],['away',18,0x42cc]])for(let i=0;i<count;i++)one(kind,i,start+i*4);one('gopher',0,0x4280);one('grid',0,0x4314);h.releaseStackStorage(frame);}catch(e){if(Number.isInteger(e?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);h.releaseStackStorage(frame);}throw e;}
 }
 function initialize(raw,value){const actor=nativePrairieDogView(raw);use('initializeNativePrairieDogCommon',(a,v)=>common.initialize(a,v),actor,value);invoke(actor,actor.execution.field0,0x320);return 1;}
 function start(raw){const actor=nativePrairieDogView(raw),s=actor.execution,table=s.field0;s.flag4482=0;s.flag4481=0;s.flag4480=0;s.flag3c69=1;s.field3c6c=0;invoke(actor,table,0x30c,0);use('invokeNativePrairieDogChildMethod',(a,address)=>createNativePrairieDogChildBehavior(world,children.invoke).call(a,address),s.field4280,0x58a010);}
 function invoke(raw,table,slot,...args){if(world.invokeNativePrairieDogInitializationVirtual!==undefined)return call('invokeNativePrairieDogInitializationVirtual',raw,table,slot,...args);if(!isNativePrairieDogTable(table))return call('invokeUnknownNativePrairieDogInitializationVirtual',raw,table,slot,...args);const actor=nativePrairieDogView(raw),s=actor.execution;if(slot===0)return createNativePrairieDogConstruction(world).deleteActor(actor,args[0]);if(slot===0x318)return start(actor);if(slot===0x30c)return initialize(actor,args[0]);if(slot===0x320)return initializeChildren(actor);if([0x300,0x31c,0x324,0x2d8].includes(slot))return createNativePrairieDogGameplay(world).invoke(actor,table,slot,...args);if(slot===0x2a4)return createNativeMiniGameSound(world).play(...args);if(slot===0x304)return createNativeMiniGameSound(world).load();if(slot===0x308)return createNativeMiniGamePrize(world).give(actor);if(slot===0x188)return 209;if(slot===0x278||slot===0x1ac)return;if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);if(slot===0x74)return createNativeToyDrawing(world).drawAlpo(actor,...args);if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}return call('invokeUnknownNativePrairieDogInitializationVirtual',actor,table,slot,...args);}
 return{initializeChildren,initialize,start,invoke,construct:(...a)=>createNativePrairieDogConstruction(world).construct(...a),deleteActor:(...a)=>createNativePrairieDogConstruction(world).deleteActor(...a)};
}
registerNativeScenePropModule('prairiedoggame',{view:nativePrairieDogView,factory:createNativePrairieDogInitialization});
