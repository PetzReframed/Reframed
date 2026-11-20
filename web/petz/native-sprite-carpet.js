import {nativePersistentRetirement} from './native-persistent-retirement.js';
import {nativeSavedToyReadIdentity} from './native-saved-toy-read-identity.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeCarpetSceneQuery} from './native-carpet-scene-query.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeToyGenieLamp} from './native-toy-genie-lamp.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables,nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

// Sprite_Crpt498340..498d6f. Blue/Green supply properties and a copy of holdPoint;
// CFloatCarpet lives at3c68, state at3c6c and saved rolled value at3c70.
const projected=new WeakSet(),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
const BASE_TABLES=Object.freeze([0x5ae428,0x5ae3f4,0x5ae3e4,0x5ae3cc,0x5ae3dc].map(address=>Object.freeze({address})));
const floatTables=new WeakMap();
export function nativeCarpetFloatTable(module){if(!floatTables.has(module))floatTables.set(module,Object.freeze({module,rva:0x2448}));return floatTables.get(module);}
export function nativeSpriteCarpetView(raw){
 const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw),actor=createNativeActorStorage(heap,owner,'alpo');
 if(projected.has(actor))return actor;
 if(owner instanceof Uint8Array&&!owner.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(owner,k,Object.getOwnPropertyDescriptor(actor,k));
 const views=createNativeHeapRecordViews(heap,owner),tail=views.record(0x3c68,12);views.pointers.add(0x3c68);
 for(const offset of[0,4,8])Object.defineProperty(actor.execution,'field'+(0x3c68+offset).toString(16),{configurable:true,get:()=>tail['field'+offset.toString(16)],set:x=>{tail['field'+offset.toString(16)]=x;}});
 projected.add(actor);return actor;
}
export function createNativeSpriteCarpet(world,dispatch){
 const fail=n=>{throw Error(`Native carpet requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,fn,...a)=>world[n]===undefined?fn(...a):call(n,...a);
 const v=(a,slot,...args)=>(dispatch??createNativeToyUpdateVirtuals(world))(a,a.execution.field0,slot,...args),films=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),predicates=createNativeWorldFrameOutput(world);
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCarpetStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const push=(actor,name)=>use('selectNativeCarpetGroup',(film,n)=>playback.selectNamed(film,n),actor.execution.field3c24,name);
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function publish(actor,t){const s=actor.execution,vb=s.field130;s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];s.field3c68=t[4];s['field'+(vb.field4+0x130).toString(16)].field0=t[3];}
 // GetSprite11e0 builds the virtual head inline, then calls base498340(0).
 // The base's own8-byte frame owns no virtual head when that flag is zero.
 function construct(raw,module){const actor=nativeSpriteCarpetView(raw),heap=nativeRuntimeMemoryFor(actor),s=actor.execution,t=nativeFamilyRoomToyTables(module),views=createNativeHeapRecordViews(heap,heap.owner(actor));
  if(nativeFamilyRoomToyKind(t.root)!=='carpet'||heap.bytes(actor).length!==0x3c84)fail('canonical carpet allocation');
  for(const o of[0x3c60,0x3c78,0x3c7c,0x3c80])views.pointers.add(o);const film=views.record(0x3c60,4),head=views.record(0x3c78,12);Object.defineProperty(s,'field3c60',{configurable:true,get:()=>film.field0,set:x=>{film.field0=x;}});Object.defineProperty(s,'field3c78',{configurable:true,value:head});
  s.field130=t.vb;s.field3434=t.hostVb;head.field0=Object.freeze({address:0x5a76d0});head.field8=head;head.field4=head;
  frame(actor,8,(h,stack,v)=>{v.record(0,4).field0=0;h.writePointer(stack,4,actor);createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);s.field3c68=Object.freeze({address:0x5ae718});s.field3c6c=5;s.field3c70=0;publish(actor,BASE_TABLES);for(const o of[0x3669,0x365d,0x366a,0x3667])s['flag'+o.toString(16)]=1;for(const o of[0x365c,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.field366c=4;});
  publish(actor,[t.root,t.host,t.member,t.head,nativeCarpetFloatTable(module)]);return actor;
 }
 const factoryFrame=(info,body)=>frame(info,4,(_heap,_raw,views)=>{views.record(0,4).field0=0;return body();});
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native carpet allocation failed.'),{nativeCode:e.code});}
 const copy=(to,from)=>{for(const k of['field0','field4','field8','fieldc'])to[k]=from[k];return to;};
 const overlaps=(a,b)=>a.field0<b.field8&&a.field4<b.fieldc&&a.field8>b.field0&&a.fieldc>b.field4;
 function initVector(vector){vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate(0);}
 function enumerate(vector,predicate){predicates.constructPredicate(predicate,0);let ready=true;try{const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return predicates.invokePredicate;const x=Reflect.get(o,k);return typeof x==='function'?x.bind(world):x;}});use('enumerateNativeCarpetActors',(scene,out,filter)=>createNativeCarpetSceneQuery(adapter).query(scene,out,filter,0),world.global66a820,vector,predicate);ready=false;predicates.destroyPredicate(predicate);}catch(e){if(ready&&Number.isInteger(e?.nativeCode))predicates.destroyPredicate(predicate);throw e;}}
 //48fae0 keeps its12-byte automatic scope alive through vector reallocation.
 function append(actor,vector,target){return frame(actor,12,(heap,_raw,views)=>{const needed=(vector.field4+1)|0;if(needed>vector.field8){views.record(0,4).field0=1;views.record(4,4).field0=(vector.field8*2)|0;views.record(8,4).field0=needed;const old=vector.field0,capacity=Math.max(needed,views.record(4,4).field0,1);vector.field8=capacity;const raw=allocate(capacity*4);vector.field0=raw;heap.bytes(raw,0,vector.field4*4).fill(0);for(let i=0;i<vector.field4;i++)heap.writePointer(raw,i*4,heap.readPointer(old,i*4));free(old);}const count=(vector.field4+1)|0,raw=vector.field0;vector.field4=count;heap.writePointer(raw,(count-1)*4,null);heap.writePointer(raw,(count-1)*4,target);});}
 //498650 reads its four-byte option even when InitToy(first) is false.
 function baseProperties(actor){return frame(actor,256,(heap,raw)=>{const s=actor.execution,key=heap.bytes(raw),saved=nativeSavedToyReadIdentity(actor);call('sprintf',key,"%s %d's rolled",saved?Uint8Array.from(saved.name+'\0',c=>c.charCodeAt(0)):heap.bytes(actor,0x3696,256),saved?.id??((s.field3694<<16)>>16));use('readNativeCarpetOption',(...args)=>createNativeOptionStorage(world).read(...args),world.global6658d0,key,heap.bytes(actor,0x3c70,4),4,3,0);if(s.field3c70===2){s.field3b6c=-50000;s.flag3b78=1;s.field3c6c=1;}else s.field3c6c=5;});}
 function properties(actor,first,host){baseProperties(actor);if(!low(first))return;
  // Green copied Blue's descriptor; original CRPT_G1 art and Green Flying
  // Disk establish green3. Restored descriptors and rolled options stay intact.
  const color=actor.execution.field0?.module?.container==='Toyz/Green Carpet.toy'?3:5;
  for(const[i,n]of[[2,68],[6,color],[24,50],[8,100]])v(actor,0x190,i,n);const rng=world.nextRandom;if(typeof rng!=='function')fail('nextRandom');for(const[i,base,mod]of[[9,50,11],[10,90,5]]){const table=actor.execution.field0,n=rng.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');dispatch(actor,table,0x190,i,base+(n>>2)%mod);}}
 //4984a0 saves before Toy/Alpo destruction, with the same base cleanup on
 // native exceptions. Reset-without-saving removes the original option key.
 function destroy(actor,base){return frame(actor,0x104,(heap,raw)=>{heap.writePointer(raw,0,actor);publish(actor,BASE_TABLES);const s=actor.execution,shell=()=>call('getShlGlobals');try{
   if(!nil(shell())&&shell().flag2c&&(nil(shell())||shell().field30!==0)&&!call('getNativeShellGlobalStorage').global668a84.flag10&&low(use('invokeNativeCarpetDestructionVirtual',(a,t,slot)=>t===BASE_TABLES[0]?a.execution.flag366a:(dispatch??createNativeToyUpdateVirtuals(world))(a,t,slot),actor,s.field0,0x178))&&!(s.field39a8&0x200)){
    const key=heap.bytes(raw,4,256);call('sprintf',key,"%s %d's rolled",heap.bytes(actor,0x3696,256),(s.field3694<<16)>>16);
    if(shell().flag2d||nativePersistentRetirement(actor)){s.field3c70=s.field3c6c===5?1:2;use('writeNativeCarpetOption',(...a)=>createNativeOptionWriting(world).write(...a),world.global6658d0,key,heap.bytes(actor,0x3c70,4),4,3);}
    else use('removeNativeCarpetOption',(...a)=>createNativeCaseOptions(world).removeOption(...a),world.global6658d0,key);
   }
  }catch(e){if(Number.isInteger(e?.nativeCode))base(actor);throw e;}return base(actor);});}
 //4986e0's16-byte borrowed Case reference is unlinked before state changes.
 function added(actor,scene){return frame(actor,16,(_heap,_raw,views)=>{for(const o of[0,4,8,12])views.pointers.add(o);const ref=use('getPetStartupCaseReference',out=>createNativePetStartupWorldReferences(world).caseReference(out),views.record(0,16)),target=ref.fieldc,match=scene===(nil(target)?null:target.execution.field3430),next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=next;}if(match){actor.execution.flag3667=1;actor.execution.field3c6c=5;}return use('addNativeCarpetBase',(a,h)=>createNativeToySceneMembership(world).added(a,h),actor,scene);});}
 function removed(actor,scene,first,second){return use('removeNativeCarpetBase',(...a)=>createNativeToySceneMembership(world).removed(...a),actor,scene,first,actor.execution.field3c6c===1?'RestingB':second);}
 function holdPoint(_actor,out){out.field0=151;out.field4=93;return out;}
 function dropped(actor){push(actor,'DroppedA');actor.execution.field3c6c=0;actor.execution.flag3667=0;}
 function runClicks(actor,base){if(actor.execution.field3c6c!==1)return base(actor);if(low(use('wasNativeCarpetClicked',a=>createNativeToyGenieLamp(world,dispatch).wasClicked(a),actor))){push(actor,'Roll');actor.execution.field3c6c=2;}}
 //4987f0 snapshots overlapping toys before invoking any SetUsed callback.
 function affectOverlapping(actor,rectangle){return frame(actor,40,(heap,_raw,views)=>{for(const o of[0,12,24,28,32])views.pointers.add(o);const found=views.record(0,12),selected=views.record(12,12),predicate=views.record(24,16);let stage=0;
  try{initVector(selected);stage=1;initVector(found);stage=2;enumerate(found,predicate);
   for(let i=0;i<found.field4;i++){const target=heap.readPointer(found.field0,i*4);if(heap.token(target)===heap.token(actor)||!low(v(target,0x20)))continue;const r=v(target,0x28),bytes=heap.bytes(_raw),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),keys=['field0','field4','field8','fieldc'];keys.forEach((k,j)=>data.setInt32(24+j*4,r[k],true));const copied=Object.fromEntries(keys.map((k,j)=>[k,data.getInt32(24+j*4,true)]));if(overlaps(copied,rectangle))append(actor,selected,target);}
   stage=1;free(found.field0);found.field0=null;for(let i=0;i<selected.field4;i++)v(heap.readPointer(selected.field0,i*4),0x274,0);stage=0;free(selected.field0);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=2){free(found.field0);found.field0=null;}if(stage>=1){free(selected.field0);selected.field0=null;}}throw e;}
 });}
 //498950 derives the expanded rectangle from the last Unroll frame, keeping
 // the current drawing origin. Only its two upper surface pixels are queried.
 function unroll(actor){return frame(actor,88,(_heap,_raw,views)=>{const s=actor.execution,firstFilm=s.field3c24,first=films.find(firstFilm,'Unroll'),count=films.count(firstFilm,first),again=films.find(s.field3c24,'Unroll'),own=copy(views.record(56,16),v(actor,0x28)),current=films.rectangle(s.field3c24,views.record(72,16),(s.field3c24.field112<<16)>>16),last=films.rectangle(s.field3c24,views.record(40,16),(count+again-1)|0),dx=(own.field0-current.field0)|0,dy=(own.field4-current.field4)|0;
  last.field0=(last.field0+dx)|0;last.field4=(last.field4+dy)|0;last.field8=(last.field8+dx)|0;last.fieldc=(last.fieldc+dy)|0;const rectangle=copy(views.record(24,16),last),host=s.field3b64,area=nil(host)?null:use('castNativeCarpetArea',h=>castNativeStartupArea(h,world),host);if(nil(area))fail('original nonnull Area cast');
  const point=views.record(0,8),surface=()=>use('getNativeCarpetSurface',(a,t,p)=>createNativeAlpoEventSound(world).areaVirtual(a,t,0xb4,p),area,area.field0,point);point.field0=rectangle.field0;point.field4=rectangle.field4;let type=surface(),allowed=type!==13&&type!==14;
  if(allowed){point.field0=rectangle.field8;point.field4=rectangle.field4;type=surface();allowed=type!==13&&type!==14;}
  if(!allowed){push(actor,'RestingA');s.field3c6c=5;s.flag3667=1;return;}
  push(actor,'Unroll');s.field3c6c=1;affectOverlapping(actor,rectangle);v(actor,0x190,2,68);s.field3b6c=-50000;s.flag3b78=1;
 });}
 function* runUpdateTask(actor,base){yield*resolveNativeTaskResultTask(base(actor));const s=actor.execution,q=s.field3c24.field114;if(q.field90<=q.field98){if(s.field3c6c===0)unroll(actor);else if(s.field3c6c===2){s.flag3667=1;s.field3b6c=0;s.flag3b78=1;v(actor,0x4c,1);s.field3c6c=5;}else if(s.field3c6c===4){push(actor,'Float');s.field3c6c=1;}}return v(actor,0x1f8);}
 //498bf0: only an unrolled, unobstructed carpet floats. Edge contact is not
 // overlap; enumeration borrows actors and owns only its pointer vector.
 function floatCarpet(actor){return frame(actor,44,(heap,_raw,views)=>{const s=actor.execution;if(s.field3c6c!==1)return 0;for(const o of[0,12,16,20])views.pointers.add(o);const rectangle=copy(views.record(28,16),v(actor,0x28)),vector=views.record(0,12),predicate=views.record(12,16);initVector(vector);let ready=true;
  try{enumerate(vector,predicate);let allowed=true;for(let i=0;i<vector.field4&&allowed;i++){const target=heap.readPointer(vector.field0,i*4);if(heap.token(target)!==heap.token(actor)&&overlaps(v(target,0x28),rectangle))allowed=false;}if(allowed)s.field3c6c=4;ready=false;free(vector.field0);return+allowed;}catch(e){if(ready&&Number.isInteger(e?.nativeCode)){free(vector.field0);vector.field0=null;}throw e;}
 });}
 return{factoryFrame,construct,destroy,properties,baseProperties,added,removed,holdPoint,dropped,runClicks,affectOverlapping,unroll,runUpdateTask,runUpdate:(actor,base)=>runNativeTask(runUpdateTask(actor,base)),floatCarpet};
}
