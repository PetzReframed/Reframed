import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyTables,nativeFamilyRoomToyKind,createNativeFamilyRoomToyConstruction} from './native-family-room-toy-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeSpriteBoundary} from './native-sprite-boundary.js';
import {createNativeLedgeDestruction} from './native-ledge-destruction.js';
import {createNativeAreaLedgeRegistration} from './native-area-ledge-registration.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAlpoPhysics} from './native-alpo-physics.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';

// Sprite_Stol: 4a4150/4270 admission/removal; 4310/4420 borrowed rider
// queries; Host update4a45b0. Short Stool adds properties12a0 and rect1330.
export const NATIVE_STOOL_SLOTS=Object.freeze([0x1fc,0x200,0x2e4,0x2ec]);
const BASE_TABLES=Object.freeze([0x5b3fd8,0x5b3fa4,0x5b3f94,0x5b3f84].map(address=>Object.freeze({address})));
const nil=x=>x===null||x===0,keys=['field0','field4','field8','fieldc'];
export function createNativeSpriteStool(world,dispatch){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Stool requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Stool requires synchronous ${name}.`);return r;};
 const use=(name,fn,...args)=>world[name]===undefined?fn(...args):call(name,...args),links=createNativeReferenceLink(world),boundaries=createNativeSpriteBoundary(world),ledges=createNativeAreaLedgeRegistration(world);
 const virtual=(a,t,slot,...args)=>world.invokeNativeStoolVirtual!==undefined?call('invokeNativeStoolVirtual',a,t,slot,...args):slot===0x2c0?createNativeAlpoPhysics(world).run(a,...args):slot===0x2ec?computeRectangle(...args):(dispatch??createNativeToyUpdateVirtuals(world))(a,t,slot,...args);
 const v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 function automatic(actor,n){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeStoolStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native Stool requires exact automatic bytes.');const raw=heap.registerStackStorage(bytes);return{heap,raw,bytes,views:createNativeHeapRecordViews(heap,raw),release:()=>heap.releaseStackStorage(raw)};}
 function frame(actor,n,body){const f=automatic(actor,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 // Both original module1110 bodies nest Sprite_Stol4a3fa0 with its
 // virtual-base flag zero. Each owns eight bytes: construction flag/this.
 function construct(raw,module){const heap=nativeRuntimeMemoryFor(raw),tables=nativeFamilyRoomToyTables(module);
  if(nativeFamilyRoomToyKind(tables.root)!=='stol'||heap?.bytes(raw).length!==0x3c84)throw Error('Native Stool requires exact canonical module allocation.');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,heap.owner(raw));
  for(const o of[0x3c60,0x3c68,0x3c6c,0x3c78,0x3c7c,0x3c80])views.pointers.add(o);
  const tail=views.record(0x3c60,24),head=views.record(0x3c78,12);
  for(let o=0;o<24;o+=4){const key=`field${o.toString(16)}`;Object.defineProperty(s,`field${(o+0x3c60).toString(16)}`,{configurable:true,get:()=>tail[key],set:x=>{tail[key]=x;}});}
  Object.defineProperty(s,'flag3c70',{configurable:true,get:()=>tail.flag10,set:x=>{tail.flag10=x;}});Object.defineProperty(s,'field3c78',{configurable:true,value:head});
  const publish=t=>{const vb=s.field130;s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];s[`field${(vb.field4+0x130).toString(16)}`].field0=t[3];};
  return frame(actor,8,outer=>{outer.views.pointers.add(4);outer.views.record(0,4).field0=0;heap.writePointer(outer.raw,4,actor);
   s.field130=tables.vb;s.field3434=tables.hostVb;outer.views.record(0,4).field0=1;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=Object.freeze({address:0x5a76d0});
   try{frame(actor,8,base=>{base.views.pointers.add(4);base.views.record(0,4).field0=0;heap.writePointer(base.raw,4,actor);
    createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);publish(BASE_TABLES);s.flag365d=1;for(const o of[0x365c,0x365e,0x3660])s[`flag${o.toString(16)}`]=0;s.flag366a=1;s.field366c=5;s.field3c68=null;s.field3c6c=null;s.flag3c70=0;
   });}catch(e){if(Number.isInteger(e?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
   publish([tables.root,tables.host,tables.member,tables.head]);return actor;
  });
 }
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(n);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Stool allocation failed.'),{nativeCode:e.code});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}
 const cast=(actor,host)=>use('castNativeStoolHost',(a,h)=>call('castNativeHost',a,h,'Area'),actor,host);
 function screen(out){const s=call('getShlGlobals');out.field0=s.field2ac;out.field4=s.field2b0;out.field8=s.field2b4;out.fieldc=s.field2b8;out.field0=(out.field8-1)|0;out.field4=(out.fieldc-1)|0;return out;}
 function properties(actor,first){if(!(Number(first)&255))return;for(const[i,n]of[[2,40],[6,4],[7,12],[8,100]])v(actor,0x190,i,n);const rand=world.nextRandom;if(typeof rand!=='function')throw Error('Native Stool requires rand.');for(const[i,min,mod]of[[9,40,11],[10,28,5]]){const t=actor.execution.field0,r=rand.call(world);if(!Number.isInteger(r)||r<0||r>32767)throw Error('Native Stool requires CRT rand.');virtual(actor,t,0x190,i,min+((r>>2)%mod));}}
 function computeRectangle(out,input){const top=input.field4,left=(input.field0+5)|0,right=(input.field8-5)|0;out.field0=left;out.field4=top;out.field8=right;out.fieldc=(top+12)|0;return out;}
 function added(actor,host){return frame(actor,16,({views})=>{use('addNativeStoolBase',(a,h)=>createNativeToySceneMembership(world).added(a,h),actor,host);const area=cast(actor,host);if(nil(area))return;const rect=screen(views.record(0,16));for(const[offset,flag]of[[0x3c68,0],[0x3c6c,1]]){const p=allocate(48);let pending=true;try{const b=boundaries.construct(p,rect,0,flag);pending=false;actor.execution['field'+offset.toString(16)]=b;ledges.add(area,b);}catch(e){if(Number.isInteger(e?.nativeCode)&&pending)call('freeNativePetConstruction',p);throw e;}}});}
 function removed(actor,host,first,second){use('removeNativeStoolBase',(a,h,x,y)=>createNativeToySceneMembership(world).removed(a,h,x,y),actor,host,first,second);const area=cast(actor,host),s=actor.execution;if(nil(s.field3c68)||nil(area))return;for(const key of['field3c68','field3c6c']){ledges.remove(area,s[key]);const b=s[key];if(!nil(b)){const t=b.field0;if(world.invokeNativeStoolLedgeVirtual!==undefined)call('invokeNativeStoolLedgeVirtual',b,t,8,1);else createNativeLedgeDestruction(world).invoke(b,t,8,1);}s[key]=null;}}
 // Original Stool destructors publish ToySprite before removal, leaking ledges
 // after a shelf child moves to Crib. Retire only entries still registered in
 // the actual parent Area: DownloadArea may already have deleted its entries.
 function destroy(actor,destroyBase){const s=actor.execution,parent=s.field3b64,area=nil(parent)?null:cast(actor,parent);
  if(!nil(area)&&!nil(area.field658)){const heap=nativeRuntimeMemoryFor(area);
   for(const offset of [0x3c68,0x3c6c]){const bytes=heap.bytes(actor,offset,4),token=new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true);if(!token)continue;let boundary=null;
    // Read the stored token without resolving a possibly already-retired owner.
    for(let i=0;i<area.field65c;i++){const entry=heap.readPointer(area.field658,i*4);if(!nil(entry)&&heap.token(entry)===token){boundary=entry;break;}}
    if(!nil(boundary)){ledges.remove(area,boundary);const table=boundary.field0;if(world.invokeNativeStoolLedgeVirtual!==undefined)call('invokeNativeStoolLedgeVirtual',boundary,table,8,1);else createNativeLedgeDestruction(world).invoke(boundary,table,8,1);s['field'+offset.toString(16)]=null;}
   }
  }
  return destroyBase();
 }
 function queryRiders(actor,wake){return frame(actor,wake?28:32,({heap,raw,views})=>{const base=wake?0:4;for(const o of[base,base+12,base+16,base+20,base+24])views.pointers.add(o);const vector=views.record(base,12),predicate=views.record(base+12,16),output=createNativeWorldFrameOutput(world),head=createNativeReferenceHeadDestruction(world);let stage=-1;
  try{vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate(0);stage=0;output.constructPredicate(predicate,0);stage=1;
   const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const r=o[k];return typeof r==='function'?r.bind(world):r;}});
   use('queryNativeStoolRiders',(scene,out,p,flags)=>createNativeSceneCandidateQuery(adapter).query(scene,out,p,flags),world.global66a820,vector,predicate,8,0);
   stage=0;head.destroy(predicate);
   const counter=wake?null:views.record(0,4);if(counter)counter.field0=0;
   for(let i=0;i<vector.field4;i=wake?i+1:(counter.field0=(counter.field0+1)|0)){const target=heap.readPointer(vector.field0,i*4),s=target.execution,ledge=s.field367c,holder=s.field3b88,on=ledge===actor.execution.field3c68||ledge===actor.execution.field3c6c;
    if(wake){if(on)v(target,0x2c0,1);continue;}
    if(on){if(!nil(holder)&&holder===actor)continue;const ref=s.field3b7c;if(ref.fieldc!==actor){if(ref.field4!==ref)links.detach(ref);ref.fieldc=actor;const offset=actor.execution.field130.field4+0x130;if(world.linkNativeStoolRider!==undefined)call('linkNativeStoolRider',ref,ref.field0,4,actor,offset);else links.link(ref,call('resolveReferenceLinkHead',actor,offset));}s.field3b8c=3;s.flag3b78=1;}
    else if(holder===actor){const ref=s.field3b7c;if(!nil(ref.fieldc)){if(ref.field4!==ref)links.detach(ref);ref.fieldc=null;}s.field3b8c=-1;s.flag3b78=1;}
   }
   stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)head.destroy(predicate);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 });}
 const wakeRiders=actor=>queryRiders(actor,true),updateRiders=actor=>queryRiders(actor,false);
 function* runUpdateTask(actor,runToy){const f=automatic(actor,0x120),s=actor.execution;try{yield* resolveNativeTaskResultTask(runToy(actor));const source=nativeRuntimeMemoryFor(s.field3c24).bytes(s.field3c24,16);let n=0;while(n<source.length&&source[n])n++;if(n===source.length||n>=256)throw Error('Native Stool current group exceeds represented automatic string.');f.bytes.set(source.subarray(0,n+1),32);const resting=n===8&&[82,101,115,116,105,110,103,65].every((x,i)=>f.bytes[32+i]===x),rect=f.views.record(0,16);
   if(resting){const b=s.field3c6c,available=Number(nil(b)||nil(b.field2c));s.flag3667=available;s.flag365d=available;updateRiders(actor);const table=s.field0,input=virtual(actor,table,0x28),arg=automatic(actor,16);let result;try{const copy=arg.views.record(0,16);for(const k of keys)copy[k]=input[k];result=virtual(actor,table,0x2ec,f.views.record(16,16),copy);arg.release();}catch(e){if(Number.isInteger(e?.nativeCode))arg.release();throw e;}rect.field0=result.field0;rect.field8=result.field8;rect.field4=result.field4;rect.fieldc=result.fieldc;boundaries.setRectangle(s.field3c68,rect);rect.field0=(rect.field0+15)|0;rect.field8=(rect.field8-15)|0;boundaries.setRectangle(s.field3c6c,rect);s.flag3c70=1;}
   else{screen(rect);boundaries.setRectangle(s.field3c68,rect);boundaries.setRectangle(s.field3c6c,rect);if(s.flag3c70){wakeRiders(actor);s.flag3c70=0;}}
   f.release();
  }catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function invoke(actor,table,slot,...args){if(slot===0x1fc)return added(actor,...args);if(slot===0x200)return removed(actor,...args);if(slot===0x2e4)return properties(actor,args[0]);if(slot===0x2ec)return computeRectangle(...args);throw Error('Native Stool requires recovered slot.');}
 return{construct,properties,computeRectangle,added,removed,destroy,wakeRiders,updateRiders,runUpdateTask,runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a)),invoke};
}
