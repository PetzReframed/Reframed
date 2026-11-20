import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind,nativeFamilyRoomToyTables,createNativeFamilyRoomToyConstruction} from './native-family-room-toy-construction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

// Art Deco/School: complete 1210 properties,12d0 Host update,1360 foley.
// Their 3c8c allocation contains only the base clock face and last minute.
const COLORS=Object.freeze({'Toyz/Art Deco Clock.toy':9,'Toyz/School Clock.toy':8});
export const isNativeSimpleClockTable=t=>nativeFamilyRoomToyKind(t)==='clock'&&Object.hasOwn(COLORS,t.module.container);
export const isNativeSimpleClockHostTable=t=>nativeFamilyRoomToyHostKind(t)==='clock'&&Object.hasOwn(COLORS,t.module.container);
export const NATIVE_SIMPLE_CLOCK_SLOTS=Object.freeze([0x74,0x19c,0x2a8,0x2ec]);
const BASE_TABLES=Object.freeze([0x5ad5ac,0x5ad578,0x5ad568,0x5ad558].map(address=>Object.freeze({address})));
const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
export function createNativeSimpleClock(world,virtual){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native simple clock requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native simple clock requires synchronous ${name}.`);return r;};
 const use=(name,body,...args)=>world[name]===undefined?body(...args):call(name,...args);
 const dispatch=(actor,table,slot,...args)=>virtual?virtual(actor,table,slot,...args):createNativeFamilyRoomToyPhases(world).virtual(actor,table,slot,...args);
 const v=(a,slot,...args)=>dispatch(a,a.execution.field0,slot,...args);
 function frame(actor,n){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSimpleClockStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native simple clock requires exact automatic bytes.');const raw=h.registerStackStorage(bytes);return{h,raw,bytes,views:createNativeHeapRecordViews(h,raw),done:()=>h.releaseStackStorage(raw)};}
 function automatic(actor,n,body){const f=frame(actor,n);try{const r=body(f);f.done();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.done();throw e;}}
 function rand(callback){const n=callback.call(world);if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native simple clock requires CRT rand.');return n>>2;}
 // 1110's 8-byte automatic scope nests the base495be0 8-byte scope.
 // The base virtual-base flag is zero: the module's head3c80 remains its owner.
 function construct(raw,module){const heap=nativeRuntimeMemoryFor(raw),tables=nativeFamilyRoomToyTables(module);
  if(!isNativeSimpleClockTable(tables.root)||heap?.bytes(raw).length!==0x3c8c)throw Error('Native simple clock requires exact module allocation.');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,heap.owner(raw));
  for(const o of[0x3c60,0x3c80,0x3c84,0x3c88])views.pointers.add(o);
  const tail=views.record(0x3c60,32),head=views.record(0x3c80,12);
  for(let o=0;o<32;o+=4){const key=`field${o.toString(16)}`;Object.defineProperty(s,`field${(o+0x3c60).toString(16)}`,{configurable:true,get:()=>tail[key],set:x=>{tail[key]=x;}});}
  Object.defineProperty(s,'field3c80',{configurable:true,value:head});
  const publish=t=>{const vb=s.field130;s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];s[`field${(vb.field4+0x130).toString(16)}`].field0=t[3];};
  return automatic(actor,8,outer=>{
   outer.views.pointers.add(4);outer.views.record(0,4).field0=0;outer.h.writePointer(outer.raw,4,actor);
   s.field130=tables.vb;s.field3434=tables.hostVb;outer.views.record(0,4).field0=1;head.field8=head;head.field4=head;head.field0=Object.freeze({address:0x5a76d0});
   try{automatic(actor,8,base=>{
    base.views.pointers.add(4);base.views.record(0,4).field0=0;base.h.writePointer(base.raw,4,actor);
    createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);publish(BASE_TABLES);
    for(const o of[0x365c,0x365d,0x365e,0x3660])s[`flag${o.toString(16)}`]=1;
    s.field366c=5;s.flag3669=0;for(const o of[0x3c68,0x3c6c,0x3c70,0x3c74])s[`field${o.toString(16)}`]=0;
   });}catch(e){if(Number.isInteger(e?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
   publish([tables.root,tables.host,tables.member,tables.head]);s.field3c78=-1;return actor;
  });
 }
 function properties(actor,first,host,table=actor.execution.field0){
  if(!isNativeSimpleClockTable(table))throw Error('Native simple clock requires canonical captured properties table.');
  if(low(first)){
   for(const[i,n]of[[2,8],[6,COLORS[table.module.container]],[7,12],[8,100]])v(actor,0x190,i,n);
   const random=world.nextRandom;if(typeof random!=='function')throw Error('Native simple clock requires rand.');
   for(const[i,base,mod]of[[9,90,11],[10,28,5],[26,15,11]]){const captured=actor.execution.field0,n=rand(random);dispatch(actor,captured,0x190,i,base+n%mod);}
  }
  return use('initializeNativeSimpleClockBase',(a,f,h)=>createNativeFamilyRoomToyInitialization(world).clockProperties(a,f,h),actor,first,host);
 }
 function* runUpdateTask(actor,runAlpo){const f=frame(actor,40),s=actor.execution;
  try{
   yield*resolveNativeTaskResultTask(runAlpo(actor));
   v(actor,0x48,createNativeHeapRecordViews(f.h,f.h.owner(actor)).record(0x3c68,16),1);v(actor,0x1f8);
   if(nil(v(actor,0x21c))){
    f.views.record(0,4).field0=call('nextUnixTime',null);
    const tm=call('localtime',f.h.bytes(f.raw,0,4)),memory=nativeRuntimeMemoryFor(tm),bytes=memory?.bytes(tm),data=bytes&&new DataView(bytes.buffer,bytes.byteOffset,bytes.length),copy=f.views.record(4,36);
    // REP MOVSD copies nine individual DWORDs before evaluating second/minute.
    for(let i=0;i<36;i+=4)copy[`field${i.toString(16)}`]=data?data.getInt32(i,true):tm[`field${i.toString(16)}`];
    if(copy.field0===0&&copy.field4!==s.field3c78){s.field3c78=copy.field4;v(actor,0x2a4,f.views.record(4,20),3,0,100,0,0);}
   }
   f.done();
  }catch(e){if(Number.isInteger(e?.nativeCode))f.done();throw e;}
 }
 const runUpdate=(actor,runAlpo)=>runNativeTask(runUpdateTask(actor,runAlpo));
 function foley(actor,event,flavor){return automatic(actor,20,f=>{
  if(event!==5)return use('playNativeSimpleClockBaseFoley',(a,e,k)=>createNativeAlpoEventSound(world,dispatch).handle(a,e,k),actor,event,flavor);
  const table=actor.execution.field0,n=rand(world.nextRandom);
  return dispatch(actor,table,0x2a4,f.views.record(0,20),n%3,0,100,0,0);
 });}
 // EXE496660 has no Cuckoo TimeA overlay. Its face dispatch reloads the root.
 function draw(actor,clip,bounds,destination,flags){use('drawNativeSimpleClockBase',(a,...args)=>createNativeToyDrawing(world).drawAlpo(a,...args),actor,clip,bounds,destination,flags);return v(actor,0x2ec,destination);}
 const hands=(actor,destination)=>createNativeFamilyRoomToyPhases(world).clockHands(actor,destination);
 // Complete EXE495f40..4961c4. The query owns only its pointer vector; actors
 // are borrowed. Match lives at+18, vector at+c, and intersection aliases+18.
 function dropped(actor,first,second){const f=frame(actor,40),s=actor.execution,predicates=createNativeWorldFrameOutput(world);
  for(const o of[12,24,28,32])f.views.pointers.add(o);
  const vector=f.views.record(12,12),match=f.views.record(24,16);let vectorReady=false,predicateReady=false;
  const free=(clear=false)=>{if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);if(clear)vector.field0=null;}};
  try{
   vector.field0=null;vector.field4=0;vector.field8=0;
   const raw=call('allocateNativePetConstruction',1);
   if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native clock drop allocation failed.'),{nativeCode:e.code});}
   f.h.bytes(raw).fill(0);vector.field0=raw;vectorReady=true;
   predicates.constructPredicate(match,0);predicateReady=true;
   const scoped=Object.create(world);scoped.invokeNativeSceneCandidatePredicate=(...args)=>predicates.invokePredicate(...args);
   use('enumerateNativeSimpleClockDrop',(area,out,p,flags)=>createNativeSceneCandidateQuery(scoped).query(area,out,p,flags),world.global66a820,vector,match,0,0);
   predicateReady=false;predicates.destroyPredicate(match);
   let mounted=true;
   for(let i=0;i<vector.field4;i++){
    const candidate=f.h.readPointer(vector.field0,i*4);if(f.h.token(candidate)===f.h.token(actor))continue;
    const cursor=world.getCursorSprite===undefined?world.global66a338:call('getCursorSprite');
    if(f.h.token(candidate)===f.h.token(cursor)||!low(v(candidate,0x214)))continue;
    const capturedRows=vector.field0,own=v(actor,0x28),other=f.h.readPointer(capturedRows,i*4),r=v(other,0x28);
    if(r.field0<own.field8&&r.field4<own.fieldc&&r.field8>own.field0&&r.fieldc>own.field4){mounted=false;break;}
   }
   const b=f.h.bytes(actor),data=new DataView(b.buffer,b.byteOffset,b.length);
   // FCOMP's unordered outcome follows the original <= branch as well.
   if(mounted&&data.getFloat64(0x3bd0,true)>1)mounted=false;
   if(mounted){
    const host=s.field3b64,area=nil(host)?null:use('castNativeSimpleClockArea',(h)=>castNativeStartupArea(h,world),host),rect=v(actor,0x28);
    if(nil(area))throw Error('Native clock drop requires original nonnull Area cast.');
    const region=use('getNativeSimpleClockRegion',(a,t,n)=>createNativeAreaPermissions(world).invoke(a,t,0xb0,n),area,area.field0,3);
    if(!nil(region.field2c)){const predicate=region.field2c,table=predicate.field0;mounted=low(use('invokeNativeSimpleClockRegionPredicate',(p,t,slot,...args)=>createNativeAreaPermissions(world).modifier(p,t,slot,...args),predicate,table,0,region.field30,rect));}
    else{
     mounted=rect.field0>=region.field1c&&rect.field0<=region.field24&&rect.field8>=region.field1c&&rect.field8<=region.field24&&rect.field4>=region.field20&&rect.field4<=region.field28&&rect.fieldc>=region.field20&&rect.fieldc<=region.field28;
     if(mounted){const need=Math.imul((rect.fieldc-rect.field4)|0,(rect.field8-rect.field0)|0);let total=0;mounted=false;
      for(let i=0;i<region.field4;i++){
       const rows=nativeRuntimeMemoryFor(region.field0).bytes(region.field0,i*16,16),r=new DataView(rows.buffer,rows.byteOffset,16),l=Math.max(rect.field0,r.getInt32(0,true)),t=Math.max(rect.field4,r.getInt32(4,true)),right=Math.min(rect.field8,r.getInt32(8,true)),bottom=Math.min(rect.fieldc,r.getInt32(12,true));
       const a=l<right&&t<bottom?[l,t,right,bottom]:[0,0,0,0];
       // The original intersection writes four raw integers over the retired predicate.
       const d=new DataView(f.bytes.buffer,f.bytes.byteOffset,f.bytes.length);a.forEach((n,j)=>d.setInt32(24+j*4,n,true));
       total=(total+Math.imul((a[3]-a[1])|0,(a[2]-a[0])|0))|0;if(total>=need){mounted=true;break;}
      }
     }
    }
   }
   if(mounted){v(actor,0x174,0);const table=s.field0;s.field3b6c=-50000;s.flag3b78=1;dispatch(actor,table,0x2a8,5,-1);first='MountedA';second='HangingA';}
   else{v(actor,0x174,1);s.field3b6c=0;}
   use('releaseNativeSimpleClock',(a,x,y)=>createNativeToyPickup(world,dispatch).release(a,x,y),actor,first,second);
   vectorReady=false;free();f.done();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(predicateReady)predicates.destroyPredicate(match);if(vectorReady)free(true);f.done();}throw e;}
 }
 function invoke(actor,table,slot,...args){if(!isNativeSimpleClockTable(table))throw Error('Native simple clock requires canonical captured table.');if(slot===0x74)return draw(actor,...args);if(slot===0x19c)return dropped(actor,...args);if(slot===0x2a8)return foley(actor,...args);if(slot===0x2ec)return hands(actor,...args);throw Error(`Native simple clock has no slot ${slot.toString(16)}.`);}
 return{construct,properties,runUpdateTask,runUpdate,foley,draw,hands,dropped,invoke};
}
