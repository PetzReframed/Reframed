import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetState13} from './native-pet-state13.js';
import {createNativePetStateLedgeJump} from './native-pet-state-ledge-jump.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
// Pet/Cat/Dog +614=579d10..579f2a and +618=579f30..57a03b.
export function createNativePetSwattingSelection(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native swatting selection requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native swatting selection requires synchronous ${name}.`);return r;};
 const low=x=>(Number(x)&255)!==0,links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world);
 function child(actor,table,slot,...args){if(world.invokeNativePetSwattingSelectionVirtual!==undefined)return call('invokeNativePetSwattingSelectionVirtual',actor,table,slot,...args);if(slot===0x3d4)return createNativePetStateLedgeJump(world).invoke(actor,table,slot,...args);if(slot===0x1b8)return createNativePetLocomotionCase(world).invoke(actor,table,slot,...args);return createNativePetState13(world).invoke(actor,table,slot,...args);}
 function invoke(actor,table,slot,...args){
  if(slot!==0x614&&slot!==0x618)return child(actor,table,slot,...args);
  const pig=slot===0x614&&getNativeBreedVtableEvidence(table)?.name==='Pig.dog'; //Pig.dog's own +614 10005300..100054ee
  const heap=nativeRuntimeMemoryFor(actor),size=pig?0x44:slot===0x614?52:28,bytes=call('getNativePetSwattingSelectionStackBytes',actor,size);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native swatting selection requires shared actor and automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,v=(slot,...a)=>child(actor,s.field0,slot,...a);let retained=null;
  const view=(at,size,pointers=[])=>{for(let i=at;i<at+size;i+=4)views.pointers.delete(i);for(const i of pointers)views.pointers.add(at+i);return views.record(at,size);};
  const inside=(p,r)=>p.field0>=r.field0&&p.field0<r.field8&&p.field4>=r.field4&&p.field4<r.fieldc;
  function caseCheck(at,fn){retained=refs.caseReference(view(at,16,[0,4,8,12]));const result=fn(retained.fieldc);const ref=retained;retained=null;links.destroy(ref,0);return result;}
  function distance(){
   const first=v(0xe8,6),second=v(0xe8,7),point=view(4,8),target=view(12,8);v(0xf8,point,s.field4940===0?first:second);v(0x318,target,s.field4b1c);
   let result=nativeRoundedPointDistance({x:target.field0,y:target.field4},{x:point.field0,y:point.field4});
   if(inside(point,v(0x328,view(20,16),s.field4b1c)))result=0;
   if(low(v(0x350))&&caseCheck(20,a=>low(v(0x1b8,a,1)))&&caseCheck(36,a=>inside(point,child(a,a.execution.field0,0x28))))return 1000;
   return result;
  }
  function selection(){
   const [target,ball]=args;heap.writePointer(raw,24,target);
   v(0x3d4,ball,view(16,8),target,view(8,8),view(24,4),view(0,8));
   const height=s.field3e04,y=(-view(4,4).field0)|0,cut=f=>Math.trunc(height*f)|0;
   if(y>cut(.8))return 8;if(y>cut(.45))return 7;if(y>cut(.3))return 6;
   if(y>cut(.2)){const x=view(0,4).field0,mode=view(24,4).field0;if(x>0&&mode===1)return 4;if(x< -40&&mode===1)return 5;return 3;}
   return y>cut(-.2)?2:1;
  }
  // Pig: ball 10 (+e8(0xa)) whatever +4940 says; its own x87 rounding of the
  // distance (a NaN gives the _ftol indefinite 0x80000000); no +350 gate before
  // the Case test, and the first Get_g_Case reference (frame +24) stays linked
  // until the second (frame +14) has been tested and released.
  function pigDistance(){
   const point=view(4,8),target=view(12,8);v(0xf8,point,v(0xe8,0xa));v(0x318,target,s.field4b1c);
   const dx=(target.field0-point.field0)|0,dy=(target.field4-point.field4)|0,d=Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
   let result;
   if(d>0){const c=Math.trunc(d)|0;result=d-c<.5?c:(c+1)|0;}
   else if(d===0)result=0;
   else if(Number.isNaN(d))result=-0x80000000;
   else{const c=Math.trunc(d)|0;result=c-d<.5?c:(c-1)|0;}
   if(inside(point,v(0x328,view(0x34,16),s.field4b1c)))result=0;
   const first=refs.caseReference(view(0x24,16,[0,4,8,12]));retained=first;let hit=false;
   if(low(v(0x1b8,first.fieldc,1))){const second=refs.caseReference(view(0x14,16,[0,4,8,12]));hit=inside(point,child(second.fieldc,second.fieldc.execution.field0,0x28));links.destroy(second,0);}
   retained=null;links.destroy(first,0);
   return hit?1000:result;
  }
  try{const result=pig?pigDistance():slot===0x614?distance():selection();heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode)){if(retained)links.destroy(retained,0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{invoke};
}
