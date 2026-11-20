import {createNativeMouseObjectCollision} from './native-mouse-object-collision.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMouseIdleState} from './native-mouse-idle-state.js';
import {createNativeMouseStateActivation} from './native-mouse-state-activation.js';
import {createNativeMouseStateMachine} from './native-mouse-state-machine.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeFrameUpdate} from './native-frame-update.js';
import {createNativeStackScheduling} from './native-stack-scheduling.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
// Complete embedded Mouse state2,52b770..52bbba. This state keeps following
// the host target even on leave; entry can also transition the outer machine.
export function createNativeMouseStateActive(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse active state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Mouse active state requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,state=a=>a.execution??a,shell=()=>call('getShlGlobals');
 const links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world);
 function invoke(a,t,slot,...args){if(world.invokeNativeMouseActivationVirtual!==undefined)return call('invokeNativeMouseActivationVirtual',a,t,slot,...args);if(t===NATIVE_MOUSE_SPRITE_TABLES.root){if(slot===0x4a8)return createNativeMouseObjectCollision(world).run(a);if(slot===0x350)return refs.shelfHere();if(slot===0x94)return createNativeStackScheduling(a,world).getLayeredFramesRemaining(...args);if(slot===0xb8)return createNativeLayeredActions(a,world).pushLayeredAction(...args);}if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,slot,...args);return createNativeMouseIdleState(world).invoke(a,t,slot,...args);}
 function execute(actor,enter,leave){const s=state(actor),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMouseActiveStackBytes',actor,24);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==24)throw Error('Native Mouse active state requires shared actor and24 automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8);for(const o of[8,12,16,20])views.pointers.add(o);let temporary=null;
  const v=(slot,...args)=>invoke(actor,s.field0,slot,...args),pop=()=>world.popNativeMouseActiveScript===undefined?createNativeFrameUpdate(actor,world).popScript():call('popNativeMouseActiveScript',actor),outer=id=>{const m=s.field3d48;return createNativeMouseStateMachine(world).invoke(m,m.field0,0x20,id);};
  const trait=(index,slot,...args)=>{const backing=heap.readPointer(actor,0x3d4c),tv=createNativeHeapRecordViews(heap,backing);tv.pointers.add(index*44);const t=tv.record(index*44,44);return createNativePetBiorhythmUpdate(world).traitVirtual(t,t.field0,slot,...args);};
  function run(){const target=v(0x4a4),targetTable=state(target).field0,table=s.field0,result=invoke(target,targetTable,0x34,point),y=result.field4,x=result.field0;invoke(actor,table,0x38,point,x,y);
   if(low(enter)){const special=s.flag3d5c;s.field3d68=0;s.field3d6c=20;s.flag3d64=0;
    if(special&&(!s.flag3da2||low(v(0x2b8,10)))){const banner=world.global66a240,source=heap.bytes(state(banner).field3650,0x2d00,576),refsCaptured=world.global66a7c0,destination=heap.bytes(world.global647d28,0,576),a=new DataView(source.buffer,source.byteOffset,576),b=new DataView(destination.buffer,destination.byteOffset,576);for(let i=0;i<576;i+=4)b.setUint32(i,a.getUint32(i,true),true);state(heap.readPointer(refsCaptured,44)).flag3da2=1;state(heap.readPointer(world.global66a7c0,60)).flag3da2=1;state(heap.readPointer(world.global66a7c0,76)).flag3da2=1;}
    s.flag3da3=1;if(world.moveNativeMouseActiveToCurrent===undefined)createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1);else call('moveNativeMouseActiveToCurrent',world.global66a810,actor,-1);
    if(!s.flag3d5c&&low(v(0x350))){temporary=refs.caseReference(views.record(8,16));const owner=temporary.fieldc;links.assign(s.field3b7c,owner);s.field3b8c=nil(owner)?-1:0;const r=temporary;temporary=null;links.destroy(r,0);s.flag3b78=1;}
    const ref=s.field3d90;if(!nil(ref.fieldc)){if(ref.field4!==ref)links.detach(ref);ref.fieldc=null;}
    const gaze=s.field3d7c;if(!nil(gaze))v(0xdc,1,gaze,0,2500,0);
    if(s.flag3d5c||shell().field30===0||(!nil(shell())&&shell().flag2b)){outer(2);return;}
    v(0xac,22,-1,0);
   }
   if(low(leave))return;
   const mask=pop();if(!low(v(0x4a0))){v(0x84,2,5);createNativeMouseStateActivation(world).change(actor,1);return;}
   if(s.field3d68===10)v(0x4a8);
   if(s.field3d68>=s.field3d6c){const held=world.global66a094,food=!nil(held)&&invoke(held,state(held).field0,0x18c,7)===7;
    let blocked=low(v(0x48c))||low(v(0x484,0));if(!blocked){const table=s.field0,cursor=refs.cursor();blocked=low(invoke(actor,table,0x484,cursor))&&!food;}
    if(blocked){v(0x84,1,5);createNativeMouseStateActivation(world).change(actor,1);return;}
    if(low(v(0x2b8,80))&&s.flag3d64){v(0x84,1,5);outer(2);return;}
    const backing=heap.readPointer(actor,0x3d4c);s.field3d68=0;const tv=createNativeHeapRecordViews(heap,backing);tv.pointers.add(44);const row=tv.record(44,44),divisor=(createNativePetBiorhythmUpdate(world).traitVirtual(row,row.field0,0xc)+10)|0,sample=call('nextRandom');if(divisor===0)throw Error('Native Mouse active state divides by zero.');const duration=(sample>>2)%divisor,nextBacking=heap.readPointer(actor,0x3d4c),captured=s.field0,nv=createNativeHeapRecordViews(heap,nextBacking);nv.pointers.add(132);const next=nv.record(132,44);s.field3d6c=duration;const value=createNativePetBiorhythmUpdate(world).traitVirtual(next,next.field0,0xc);if(low(invoke(actor,captured,0x2b8,value))&&v(0x94,0)===0)v(0xb8,21,-1,1,0,-1);
   }else s.field3d68=(s.field3d68+1)|0;
   if(mask&1){const table=s.field0;s.flag3d64=1;invoke(actor,table,0xac,22,-1,0);pop();}
  }
  try{run();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){if(temporary)links.destroy(temporary,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{execute,invoke};
}
