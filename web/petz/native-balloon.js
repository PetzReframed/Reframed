import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeToyResourceInitialization} from './native-toy-resource-initialization.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToyUse} from './native-toy-use.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';
import {invokeNativeCircusPumpInterface} from './native-circus-pump.js';

// Original Sprite_Balloon493d90..49442e, plus the three color-module overrides.
// BalloonInterface is actor+3c68; the Pump interface at+3c70 is borrowed.
const interfaceBase=Object.freeze({address:0x5ac350});
const definitions=Object.freeze({
 'Toyz/Red Balloon.toy':{sha:'c44cf9c1906271b067ceebe42b38528718e13b86f85b0321a6685ab215ba9cb1',interface:0x244c,color:2},
 'Toyz/Green Balloon.toy':{sha:'b340a81ff828dd497e375a88b834c48666cece94b1726d0255de76809aa35460',interface:0x244c,color:3},
 'Toyz/Blue Balloon.toy':{sha:'555319a1bde9447792386dcfe781e62642684ab85ff7a2154a831c80691368c4',interface:0x243c,color:5},
}),tables=new WeakMap();
export const NATIVE_BALLOON_BASE_TABLES=Object.freeze([0x5ac060,0x5ac02c,0x5ac01c,0x5abffc].map(address=>Object.freeze({address})));
export const NATIVE_BALLOON_BASE_INTERFACE=Object.freeze({address:0x5ac00c});
export const NATIVE_BALLOON_SLOTS=Object.freeze([0x198,0x19c,0x1ac,0x204,0x274,0x2a8,0x2e0,0x2e4]);
function definition(module){const d=definitions[module?.container];if(!d||module.sha256!==d.sha)throw Error('Native Balloon requires verified original color module.');return d;}
export function nativeBalloonInterfaceTable(module){const d=definition(module);if(!tables.has(module))tables.set(module,Object.freeze({module,rva:d.interface}));return tables.get(module);}
export const isNativeBalloonTable=table=>nativeFamilyRoomToyKind(table)==='balloon';
export function nativeBalloonInterface(actor){const h=nativeRuntimeMemoryFor(actor);if(!h||h.bytes(h.owner(actor)).length!==0x3c84)throw Error('Native Balloon interface requires exact3c84 owner.');const views=createNativeHeapRecordViews(h,h.owner(actor));views.pointers.add(0x3c68);views.pointers.add(0x3c70);views.pointers.delete(0x3c6c);return views.record(0x3c68,12);}
function owner(member){const h=nativeRuntimeMemoryFor(member),raw=h?.owner(member);if(!raw||h.bytes(member).byteOffset-h.bytes(raw).byteOffset!==0x3c68)throw Error('Native Balloon interface requires actor+3c68.');return createNativeActorStorage(h,raw,'alpo');}
export function createNativeBalloon(world,dispatch){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Balloon requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Balloon requires synchronous ${n}.`);return r;},use=(n,fn,...a)=>world[n]===undefined?fn(...a):call(n,...a);
 const virtual=(...a)=>(dispatch??createNativeToyUpdateVirtuals(world))(...a),v=(a,s,...x)=>virtual(a,a.execution.field0,s,...x),playback=createNativeFilmstripPlayback(world),pickups=createNativeToyPickup(world,virtual);
 const reset=(film,n)=>use('resetNativeBalloonFilmstrip',(f,x)=>playback.reset(f,x),film,n),group=(film,n)=>use('selectNativeBalloonFilmstrip',(f,x)=>playback.selectNamed(f,x),film,n);
 function automatic(actor,n){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeBalloonStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native Balloon requires exact automatic bytes.');const raw=heap.registerStackStorage(bytes);return{heap,raw,views:createNativeHeapRecordViews(heap,raw),release:()=>heap.releaseStackStorage(raw)};}
 function frame(actor,n,body){const f=automatic(actor,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 const random=(fn=world.nextRandom)=>{if(typeof fn!=='function')throw Error('Native Balloon requires CRT rand.');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Balloon requires CRT rand result.');return n>>2;};
 const machine=(member,...args)=>use('invokeNativeBalloonMachineInterface',invokeNativeCircusPumpInterface,member,member.field0,0,...args);
 function constructTail(actor){const s=actor.execution,m=nativeBalloonInterface(actor),t=NATIVE_BALLOON_BASE_TABLES;m.field0=interfaceBase;const vb=s.field130;s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];m.field0=NATIVE_BALLOON_BASE_INTERFACE;s['field'+(vb.field4+0x130).toString(16)].field0=t[3];for(const o of[0x365d,0x365c,0x365e,0x3660,0x366a,0x3667])s['flag'+o.toString(16)]=0;s.field366c=5;m.field4=1;m.field8=null;}
 function properties(actor,first,module=actor.execution.field0.module){if(!(Number(first)&255))return;const color=definition(module).color;for(const[i,n]of[[2,60],[6,color],[7,8]])v(actor,0x190,i,n);const draw=world.nextRandom;let table=actor.execution.field0;virtual(actor,table,0x190,21,3+random(draw)%3);v(actor,0x190,8,100);for(const[i,min,mod]of[[9,40,11],[10,28,5]]){table=actor.execution.field0;virtual(actor,table,0x190,i,min+random(draw)%mod);}}
 //4942a0 suppresses event4; the DLL adds the three color-independent sounds.
 function baseFoley(actor,event,flavor){if(event!==4)return createNativeAlpoEventSound(world,virtual).handle(actor,event,flavor);}
 function foley(actor,event,flavor){return frame(actor,60,({views})=>{if(![0,22,23].includes(event))return baseFoley(actor,event,flavor);const table=actor.execution.field0,index=event===23?6:random()%3+(event===0?3:0),out=views.record(event===23?0:event===22?20:40,20);return virtual(actor,table,0x2a4,out,index,0,100,0,0);});}
 function used(actor,target){return frame(actor,20,({views})=>{createNativeToyUse(world,virtual).use(actor,target);const table=actor.execution.field0,index=random()%3+3;return virtual(actor,table,0x2a4,views.record(0,20),index,0,100,0,0);});}
 function hold(actor,out,module=actor.execution.field0.module){const blue=definition(module).color===5;out.field0=blue?64:128;out.field4=blue?164:172;return out;}
 function fixRectsBlue(actor){const s=actor.execution,r=v(actor,0x28);s.field3bb0=r.field0;s.field3bb8=r.field8;s.field3bb4=r.field4;s.field3bbc=r.fieldc;s.field3bb8=Math.trunc(((s.field3bb0+s.field3bb8)|0)/2);}
 function floor(actor,out){const r=v(actor,0x28),left=r.field0;out.field4=r.field4;const right=r.field8,bottom=r.fieldc,area=world.global66a820,table=area.field0;return{bottom,floor:use('getNativeBalloonFloor',(a,t,l,r)=>createNativeAlpoPhysicsArea(world).invoke(a,t,0xc0,l,r),area,table,left,right)};}
 function* runUpdateTask(actor,runToy){const f=automatic(actor,16),s=actor.execution;try{yield*resolveNativeTaskResultTask(runToy(actor));const film=s.field3c24,q=film.field114;if((q.field90|0)<=(q.field98|0)){const m=nativeBalloonInterface(actor),state=m.field4;if(state===2){m.field4=3;s.flag3667=1;}else if(state===5)v(actor,0x6c,1);else if(state===4){const r=floor(actor,f.views.record(0,16));if(r.bottom>=r.floor){group(s.field3c24,'DroppedA');group(s.field3c24,'RestingA');m.field4=6;}else group(s.field3c24,'FloatA');}}f.release();}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function dropped(actor,droppedName,restingName){return frame(actor,16,({views})=>{const r=floor(actor,views.record(0,16));if(r.bottom>=r.floor)return pickups.release(actor,droppedName,restingName);reset(actor.execution.field3c24,0);group(actor.execution.field3c24,'FloatA');nativeBalloonInterface(actor).field4=4;});}
 function grabbed(actor,name){const s=actor.execution,m=nativeBalloonInterface(actor);if(m.field4===3&&!nil(m.field8)){s.flag3669=1;machine(m.field8,m,3);m.field8=null;return pickups.pickup(actor,'GrabbedB');}return pickups.pickup(actor,name);}
 function inflate(actor){const s=actor.execution,m=nativeBalloonInterface(actor);if(m.field4===2)return;if(m.field4===1){group(s.field3c24,'InflateA');m.field4=2;v(actor,0x2a8,22,-1);return;}if(m.field4!==3)return;m.field4=5;machine(m.field8,m,2);group(s.field3c24,'BurstA');v(actor,0x2a8,23,-1);const empty=world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');use('notifyNativeBalloonEvent',(e,a,b,c)=>createNativeAlpoDestruction(world).notify(e,a,b,c),9,actor,empty,0);}
 function attach(actor,point,pump){return frame(actor,8,({views})=>{const s=actor.execution,m=nativeBalloonInterface(actor);m.field8=pump;m.field4=1;s.flag3669=0;reset(s.field3c24,0);group(s.field3c24,'RestingB');const table=s.field0,y=point.field4,x=point.field0;return virtual(actor,table,0x40,views.record(0,8),x,y);});}
 function detach(actor){nativeBalloonInterface(actor).field8=null;actor.execution.flag3669=1;}
 function interfaceInvoke(member,table,slot,...args){if(table!==NATIVE_BALLOON_BASE_INTERFACE&&(!table?.module||tables.get(table.module)!==table))throw Error('Native Balloon requires canonical interface table.');const actor=owner(member);if(slot===0)return inflate(actor);if(slot===4)return attach(actor,...args);if(slot===8)return detach(actor);throw Error('Native Balloon requires implemented interface slot.');}
 // The body installs EXE Balloon tables before notifying a still-attached
 // machine. Its typed unwind runs ToySprite exactly once if that callback fails.
 function destroy(actor,runToyDestructor){return frame(actor,4,({heap,raw})=>{heap.writePointer(raw,0,actor);const s=actor.execution,t=NATIVE_BALLOON_BASE_TABLES,vb=s.field130;s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];const m=nativeBalloonInterface(actor);m.field0=NATIVE_BALLOON_BASE_INTERFACE;s['field'+(vb.field4+0x130).toString(16)].field0=t[3];try{if(!nil(m.field8))machine(m.field8,m,4);}catch(e){if(Number.isInteger(e?.nativeCode))runToyDestructor(actor);throw e;}return runToyDestructor(actor);});}
 function invoke(actor,table,slot,...args){if(slot===0x2e0)return createNativeToyResourceInitialization(world).withoutAway(actor);if(slot===0x2e4)return properties(actor,args[0],table.module);if(slot===0x198)return grabbed(actor,...args);if(slot===0x19c)return dropped(actor,...args);if(slot===0x204)return hold(actor,args[0],table.module);if(slot===0x1ac){if(definition(table.module).color===5)return fixRectsBlue(actor);return;}if(slot===0x274)return used(actor,...args);if(slot===0x2a8)return foley(actor,...args);throw Error('Native Balloon requires implemented actor slot.');}
 return{constructTail,properties,foley,used,hold,fixRectsBlue,runUpdateTask,runUpdate:(...args)=>runNativeSynchronousTask(runUpdateTask(...args)),dropped,grabbed,inflate,attach,detach,interfaceInvoke,destroy,resources:actor=>createNativeToyResourceInitialization(world).withoutAway(actor),invoke};
}
