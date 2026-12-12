import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeFrameGeometry} from './native-frame-geometry.js';
import {createNativeMouseTarget} from './native-mouse-target.js';
import {nativeAngleTrig} from '../shared/texture-orientation.js';
import {nativeSignedRound} from './color-state.js';
// Mouse+49052cfe0..52d07a, +49852d1a0..52d347 and vector length490910.
// DWORD subtraction/multiplication wrap before signed division. Focus geometry
// observes actual Cartesian ball9 even on the special one-pixel overlap path.
export function createNativeMouseNavigationGeometry(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse navigation requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Mouse navigation requires synchronous ${n}.`);return r;},state=a=>a.execution??a;
 function invoke(a,t,slot,...args){if(world.invokeNativeMouseNavigationVirtual!==undefined)return call('invokeNativeMouseNavigationVirtual',a,t,slot,...args);if(slot===0x28)return createNativeFramePointVirtuals(world).invoke(a,t,slot);if(slot===0x34){const p=createNativeFramePointVirtuals(world).invoke(a,t,slot);args[0].field0=p.x;args[0].field4=p.y;return args[0];}if(t===NATIVE_MOUSE_SPRITE_TABLES.root){if(slot===0x318)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x4a4)return createNativeMouseTarget(world).target(a);if(slot===0xcc){const rect=createNativeFrameGeometry(a,world).makeFocusRect(a,{x:args[1].field0,y:args[1].field4},...args.slice(2));for(const [key,name]of[['field0','left'],['field4','top'],['field8','right'],['fieldc','bottom']])args[0][key]=rect[name];return args[0];}}return call('invokeUnknownNativeMouseNavigationVirtual',a,t,slot,...args);}
 function automatic(actor,size,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMouseNavigationStackBytes',actor,size);if(!heap||state(actor).field0!==NATIVE_MOUSE_SPRITE_TABLES.root||!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native Mouse navigation requires canonical actor and exact stack bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);try{const result=body(heap,views);heap.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function steer(actor,out,target,toward,length){return automatic(actor,24,(_heap,views)=>{const s=state(actor),delta=views.record(0,8),origin=views.record(8,8),point=views.record(16,8);invoke(actor,s.field0,0x318,point,target);invoke(actor,s.field0,0x34,origin);delta.field0=toward===1?(point.field0-origin.field0)|0:(origin.field0-point.field0)|0;delta.field4=toward===1?(point.field4-origin.field4)|0:(origin.field4-point.field4)|0;
   const x=delta.field0,y=delta.field4;if(x!==0||y!==0){const tau=world.global6696a0===undefined?2*Math.PI:world.global6696a0,angle=nativeSignedRound(Math.atan2(y,x)*256/tau),[cos,sin]=nativeAngleTrig(angle),divide=value=>((value+((value>>31)&255))|0)>>8;delta.field0=divide(Math.imul(cos,length));delta.field4=divide(Math.imul(sin,length));}const dx=delta.field0,dy=delta.field4,oldX=out.field0,oldY=out.field4;out.field0=(oldX+dx)|0;out.field4=(oldY+dy)|0;return out;});}
 function arrived(actor,target){return automatic(actor,64,(_heap,views)=>{const s=state(actor),point=views.record(0,8),ball=views.record(8,8),rect=views.record(16,16),focus=views.record(32,16),source=invoke(actor,s.field0,0x28);rect.field0=source.left;rect.field4=source.top;rect.field8=source.right;rect.fieldc=source.bottom;
   const offset=createNativeFrameGeometry(actor,world).getGazeBallOffset(actor,s.field3080,0x31b8,{left:rect.field0,top:rect.field4,right:rect.field8,bottom:rect.fieldc},9);ball.field0=offset.x;ball.field4=offset.y;invoke(actor,s.field0,0xcc,focus,ball,40,40,4);
   const cursor=()=>{if(!('global66a338'in world))throw Error('Native Mouse navigation requires global66a338.');return world.global66a338;};let left,top,right,bottom;
   if(target===cursor()){const current=cursor();invoke(current,state(current).field0,0x34,point);const x=point.field0,y=point.field4;left=(x-15)|0;right=(x+15)|0;top=(y-15)|0;bottom=(y+15)|0;}
   else if(target===invoke(actor,s.field0,0x4a4)){const current=invoke(actor,s.field0,0x4a4);invoke(current,state(current).field0,0x34,point);const x=point.field0,y=point.field4;left=(x-5)|0;right=(x+5)|0;top=(y-5)|0;bottom=(y+5)|0;}
   else if(s.flag3d5c){invoke(actor,s.field0,0x318,point,target);const x=point.field0,table=s.field0,y=point.field4;left=(x-1)|0;right=(x+1)|0;top=(y-1)|0;bottom=(y+1)|0;const own=invoke(actor,table,0x28);return Number(own.left<right&&own.top<bottom&&own.right>left&&own.bottom>top);}
   else{const other=invoke(target,state(target).field0,0x28);left=other.left;right=other.right;top=other.top;bottom=other.bottom;}
   return Number(focus.field0<right&&focus.field4<bottom&&focus.field8>left&&focus.fieldc>top);
  });}
 return{steer,arrived,invoke};
}
