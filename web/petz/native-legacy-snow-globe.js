import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeSceneAreaVirtuals,nativeSceneAreaOverrides} from './native-scene-area-virtuals.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables,nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyDestruction} from './native-family-room-toy-destruction.js';
import {createNativeReferenceHeadDestruction,NATIVE_REFERENCE_HEAD_VTABLE} from './native-reference-head-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeLegacySnowflake} from './native-legacy-snowflake.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';

// Explicit P4-to-P5 Snow Globe owner and weather adapter. The private
// candidate supplies the original FLH/FLM plus lossless derived SPR artwork;
// publication is gated on actual player input and complete native teardown.
export const NATIVE_LEGACY_SNOW_GLOBE=Object.freeze({container:'Toyz/Snow Globe.toy',sha256:'a1237fc2ce9ff472d21d91585208c2011d2a4ae966a547ac5b0dc0f645de6284',prefix:'Sprite_Snow_Globe_X1',sourceId:10177,id:14003,sourceSize:0x3d04,sourceHead:0x3cf8,size:0x3cfc,head:0x3cf0,root:0x4874,host:0x4840,member:0x4830,headTable:0x4820,vb:0x4ecc,hostVb:0x4ec4,auxiliary:0x4ed8});
export const NATIVE_LEGACY_SNOW_GLOBE_SLOTS=Object.freeze([0x198,0x19c,0x1ac,0x1b0,0x1fc,0x200,0x204,0x2a8,0x2e4,0x2ec,0x2f0,0x2f4]);
export const isNativeLegacySnowGlobeTable=t=>nativeFamilyRoomToyKind(t)==='legacyglobe';
const projected=new WeakSet();
export function nativeLegacySnowGlobeView(raw){const h=nativeRuntimeMemoryFor(raw),owner=h.owner(raw),a=createNativeActorStorage(h,owner,'alpo');if(!projected.has(owner)){const v=createNativeHeapRecordViews(h,owner),tail=v.record(0x3c68,0x88);for(let o=0;o<0x88;o+=4){v.pointers.delete(0x3c68+o);Object.defineProperty(a.execution,'field'+(0x3c68+o).toString(16),{configurable:true,get:()=>tail['field'+o.toString(16)],set:x=>tail['field'+o.toString(16)]=x});}for(const o of[4,0x68])Object.defineProperty(a.execution,'flag'+(0x3c68+o).toString(16),{configurable:true,get:()=>tail['flag'+o.toString(16)],set:x=>tail['flag'+o.toString(16)]=x});for(const o of[0x3cf0,0x3cf4,0x3cf8])v.pointers.add(o);Object.defineProperty(a.execution,'field3cf0',{configurable:true,value:v.record(0x3cf0,12)});projected.add(owner);}if(raw instanceof Uint8Array&&!raw.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,k,Object.getOwnPropertyDescriptor(a,k));return a;}
export function createNativeLegacySnowGlobe(world,dispatch){
 const fail=n=>{throw Error('Native legacy Snow Globe requires '+n+'.');};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail('synchronous '+n);return r;};
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 const adjectiveWorld=new Proxy(world,{get(o,k){if(k==='invokeNativeAdjectivePredicateActorVirtual'&&o[k]===undefined)return createNativePetSocialObjects(world).actorVirtual;const x=Reflect.get(o,k,o);return typeof x==='function'?x.bind(o):x;}}),playback=createNativeFilmstripPlayback(world),adjectives=createNativeAdjectivePredicate(adjectiveWorld);
 const push=(f,n)=>use('selectNativeLegacySnowGlobeGroup',playback.selectNamed,f,n),reset=(f,n)=>use('resetNativeLegacySnowGlobeFilm',playback.reset,f,n);
 const capturePush=()=>{const fn=world.selectNativeLegacySnowGlobeGroup;return fn===undefined?playback.selectNamed:(...args)=>fn.call(world,...args);};
 const rng=(fn=world.nextRandom)=>{if(typeof fn!=='function')fail('CRT rand');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');return n>>2;};
 // P4 rand2 48c360 / P5 490bc0: no draw for nonpositive span;
 // otherwise one live CRT call, arithmetic shift2 and inclusive modulus.
 const defaultRand2=(lo,hi)=>{lo|=0;hi|=0;const span=(hi-lo)|0;if(span<=0)return lo;const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');return(lo+(n>>2)%((span+1)|0))|0;};
 const captureRand2=()=>world.rand2??defaultRand2;
 const virtual=(...args)=>(dispatch??createNativeToyUpdateVirtuals(world))(...args),v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 function frame(a,n,body){const h=nativeRuntimeMemoryFor(a),bytes=call('getNativeLegacySnowGlobeStackBytes',a,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes),views=createNativeHeapRecordViews(h,raw);try{const r=body(h,raw,views);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 // 1900..1a87 owns8B through ToySprite construction, both module table
 // publications, captured rand2 and viewport read. History remains untouched.
 function construct(raw,module,tables=nativeFamilyRoomToyTables(module),virtualBase=1){if(module?.container!==NATIVE_LEGACY_SNOW_GLOBE.container||module.sha256!==NATIVE_LEGACY_SNOW_GLOBE.sha256)fail('verified original module');const a=nativeLegacySnowGlobeView(raw),h=nativeRuntimeMemoryFor(a),s=a.execution;if(h.bytes(a).length!==NATIVE_LEGACY_SNOW_GLOBE.size)fail('exact compatible3cfc allocation');return frame(a,8,(_h,local,views)=>{views.record(0,4).field0=0;h.writePointer(local,4,a);let head=null,complete=false;try{if(virtualBase!==0){s.field130=tables.vb;s.field3434=tables.hostVb;views.record(0,4).field0=1;head=s.field3cf0;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_REFERENCE_HEAD_VTABLE;}use('constructNativeLegacySnowGlobeBase',a=>createNativeFamilyRoomToyConstruction(world).constructBase(a,0),a);const publish=t=>{const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;};publish(tables.base);s.field3c68=s.field3cc0=s.field3cc4=s.field3cc8=0;const vb=s.field130,draw=captureRand2();if(typeof draw!=='function')fail('rand2');s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;complete=true;for(const flag of['365c','365d','365e','3660'])s['flag'+flag]=1;s.flag3cd0=0;s.field3cd4=s.field3cd8=s.field3ce0=s.field3cec=0;s.field366c=5;s.field3ce4=draw.call(world,-5,5);s.field3ce8=draw.call(world,0,2);const viewport=call('getShlGlobals').field2ac,left=viewport.field0??viewport.left,right=viewport.field8??viewport.right;s.field3cdc=(right-left)|0;return a;}catch(e){if(Number.isInteger(e?.nativeCode)){if(complete)destroy(a);if(head)createNativeReferenceHeadDestruction(world).destroy(head);}throw e;}});}
 // 1d80 directly inlines ToySprite destruction under one4B saved-this frame.
 function destroy(a){return frame(a,4,(h,raw)=>{h.writePointer(raw,0,a);return use('destroyNativeLegacySnowGlobeBase',a=>createNativeFamilyRoomToyDestruction(world).destroyToy(a,true),a);});}
 function deleteActor(a,flags=1){a=nativeLegacySnowGlobeView(a);destroy(a);createNativeReferenceHeadDestruction(world).destroy(a.execution.field3cf0);if(flags&1)call('freeNativePetConstruction',a);return a;}
 // 1b80..1b91 zeros exactly20 entries, never the history count.
 function resetHistory(a){const h=nativeRuntimeMemoryFor(a);h.bytes(a,0x3c70,80).fill(0);}
 // 1ba0..1d2b; source tail3c70..3cd0 is adapted by -8, not blanket
 // actor offsets. The returned draw-point pointer is authoritative.
 function observe(a){return frame(a,8,(_h,_raw,views)=>{const s=a.execution,history=i=>'field'+(0x3c70+i*4).toString(16);
  if(s.field3c68>=20){let equalRun=0,changes=0;s.flag3c6c=1;for(let i=0;i<19;i++){if(s[history(i)]!==s[history(i+1)]){if(equalRun<4)changes++;equalRun=0;s.flag3c6c=0;}else equalRun++;}
   if(changes>=10){v(a,0x2ec);const table=s.field0;s.field3c68=0;virtual(a,table,0x2f4);}else{for(let i=0;i<15;i++)s[history(i)]=s[history(i+5)];s.field3c68=15;for(let i=15;i<20;i++)s[history(i)]=0;}
  }
  const point=v(a,0x34,views.record(0,8)),x=point.field0,y=point.field4;
  if(x!==s.field3cc0||y!==s.field3cc4){s.field3cc8=0;if(world.global66a088.fieldc===a&&(Number(v(a,0x2b8,60))&255))v(a,0x2a8,0,-1);}else s.field3cc8=(s.field3cc8+1)|0;
  const previousX=s.field3cc0,previousY=s.field3cc4,quadrant=x<previousX?(y<previousY?1:3):(y<previousY?2:4);s[history(s.field3c68)]=quadrant;const count=s.field3c68;s.field3cc4=y;s.field3c68=(count+1)|0;s.field3cc0=x;
 });}
 function properties(a,first){if(!(Number(first)&255))return;for(const pair of[[2,77],[6,0],[7,13],[8,100]])v(a,0x190,...pair);const rng=world.nextRandom;if(typeof rng!=='function')fail('CRT rand');for(const[index,base,mod]of[[9,30,11],[10,70,5],[19,20,11],[23,25,11],[24,20,11],[26,30,11]]){const table=a.execution.field0,n=rng.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');virtual(a,table,0x190,index,base+(n>>2)%mod);}}
 function allocate(h,n,fn=world.allocateNativePetConstruction){const p=fn.call(world,Math.max(n>>>0,1));if(!nil(p)){h.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native legacy Snow Globe allocation failed'),{nativeCode:e.code});}
 function query(actor,scene,out,predicate,flags=0,adapter=world){return frame(actor,16,(h,raw,views)=>{views.pointers.add(4);const temporary=views.record(4,12),allocator=world.allocateNativePetConstruction;temporary.field0=null;temporary.field4=0;temporary.field8=0;temporary.field0=allocate(h,0,allocator);let live=true;
  const release=(unwind=false)=>{live=false;if(!nil(temporary.field0)){call('freeNativePetConstruction',temporary.field0);if(unwind)temporary.field0=null;}};
  function reserve(capacity,fn){const old=out.field0;out.field8=capacity;const p=allocate(h,capacity*4,fn),initial=out.field4;out.field0=p;for(let i=0;i<initial;i++)h.writePointer(p,i*4,null);const count=out.field4,destination=out.field0;for(let i=0;i<count;i++)h.writePointer(destination,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  try{if(flags&16){flags^=16;out.field4=0;}views.record(0,4).field0=out.field4;use('enumerateNativeLegacySnowGlobeScene',(s,o,p,f)=>createNativeSceneCandidateQuery(adapter).enumerate(s,o,p,f),scene,temporary,predicate,flags);
   const resultCount=temporary.field4;if(resultCount!==0){const existing=out.field4,capacity=Math.max(existing*2,resultCount+existing);if(capacity>out.field8)reserve(capacity,allocator);for(let i=0;i<temporary.field4;i++){const previous=out.field4,backing=temporary.field0,available=out.field8,needed=(previous+1)|0,child=h.readPointer(backing,i*4);if(needed>available)reserve(frame(actor,8,(_heap,_raw,v)=>{v.record(0,4).field0=1;v.record(4,4).field0=out.field8*2;return Math.max(needed,v.record(0,4).field0,v.record(4,4).field0);}),world.allocateNativePetConstruction);const count=(out.field4+1)|0;out.field4=count;const destination=out.field0;h.writePointer(destination,(count-1)*4,null);h.writePointer(destination,(count-1)*4,child);}}
   const result=(out.field4-views.record(0,4).field0)|0;release();return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&live)release(true);throw e;}
 });}
 function hold(_a,out){out.field0=out.field4=300;return out;}

 // 1f10/1f60 and24a0..26eb: scene and click methods retain their distinct
 // base entry points. In particular Dropped never resets a busy film queue.
 function added(a,parent){use('addedNativeLegacySnowGlobeBase',(a,p)=>createNativeToySceneMembership(world).added(a,p),a,parent);const caseOwner=world.getNativeLegacySnowGlobeCaseReference===undefined?world.global66ab54:call('getNativeLegacySnowGlobeCaseReference').fieldc,owner=use('castNativeLegacySnowGlobeParent',p=>createNativeAlpoDrawPoint(a,world).castParent(p),parent);if(owner===caseOwner){a.execution.field3cd4=0;a.execution.flag3cd0=0;}}
 function stopWeather(a){const s=a.execution,film=s.field3c24;s.field3cd4=0;s.flag3cd0=0;reset(film,0);push(s.field3c24,'RestingA');}
 function dropped(a,first=null,second=null){use('releasedNativeLegacySnowGlobeBase',a=>createNativeToyPickup(world,virtual).baseRelease(a),a,first,second);const s=a.execution;if(s.flag3666&&!nil(s.field3c24)&&v(a,0x18c,5)===-1){const film=s.field3c24;if(film.field114.field90>film.field114.field98)return;const select=capturePush();select(film,nil(first)?'DroppedA':first);select(s.field3c24,nil(second)?'RestingA':second);return;}v(a,0x208);}
 function grabbed(a,name=null){use('grabbedNativeLegacySnowGlobeBase',a=>createNativeToyPickup(world,virtual).basePickup(a),a,name);const s=a.execution;if(s.flag3666&&!nil(s.field3c24)&&v(a,0x18c,5)===-1){const film=s.field3c24;s.field3cec=0;reset(film,1);push(s.field3c24,nil(name)?'GrabbedA':name);v(a,0x1f8);}if(s.field3654!==0){const src=nativeRuntimeMemoryFor(s.field3650).bytes(s.field3650),target=world.global647d28,dst=target instanceof Uint8Array?target:nativeRuntimeMemoryFor(target)?.bytes(target);if(!dst||src.length<576||dst.length<576)fail('original576-byte Banner storage');const input=new DataView(src.buffer,src.byteOffset,src.byteLength),output=new DataView(dst.buffer,dst.byteOffset,dst.byteLength);for(let i=0;i<576;i+=4)output.setUint32(i,input.getUint32(i,true),true);}}
 function removed(a,parent,first=null,second=null){use('removedNativeLegacySnowGlobeBase',(a,p)=>createNativeToySceneMembership(world).baseScene(a,p,false),a,parent,first,second);const s=a.execution;if(nil(s.field3c24)||!s.flag3666||v(a,0x18c,4)!==-1||v(a,0x18c,5)!==-1)return;let held=false;if(!nil(v(a,0x21c)))held=v(a,0x21c)===world.global66a338||!nil(s.field3320);if(held){const film=s.field3c24;s.field3cec=0;reset(film,0);push(s.field3c24,nil(first)?'GrabbedA':first);if(v(a,0x21c)===world.global66a338)v(a,0x1a0);}else{reset(s.field3c24,0);push(s.field3c24,nil(second)?'RestingA':second);}}
 // 1ed0 owns no new frame and reloads both roots after inherited continuation.
 function* runUpdateTask(a,runToy){yield*resolveNativeTaskResultTask(runToy(a));v(a,0x2f0);v(a,0x1f8);}
 // 1e20..1eb5: allocation/point share8B; only the incomplete constructor
 // allocation is EH-owned here. Once constructed, the particle owns its refs.
 function spawn(a,module=a.execution.field0.module){return frame(a,8,(h,raw,views)=>{const allocation=allocate(h,0x3c94);h.writePointer(raw,0,allocation);let pending=true;try{const child=use('constructNativeLegacySnowGlobeParticle',(raw,m)=>createNativeLegacySnowflake(world).construct(raw,m,1),allocation,module);pending=false;const id=call('mapNativeLoadInfoId',1000);use('initializeNativeLegacySnowGlobeParticle',(c,id,p,m)=>createNativeLegacySnowflake(world).initialize(c,id,p,m),child,id,a,module);const x=rng()%a.execution.field3cdc;use('positionNativeLegacySnowGlobeParticle',(c,t,out,x,y)=>createNativeLegacySnowflake(world).invoke(c,t,0x38,out,x,y),child,child.execution.field0,views.record(0,8),x,-10);return child;}catch(e){if(Number.isInteger(e?.nativeCode)&&pending)call('freeNativePetConstruction',h.readPointer(raw,0));throw e;}});}

 // 21b0: 76 bytes; localtime/predicate overlap is intentional. The final
 // saved-this load happens while a cdecl argument remains on the native stack.
 function activateWeather(a){return frame(a,76,(h,raw,views)=>{const s=a.execution,predicateRaw=views.record(24,52);h.writePointer(raw,8,a);
  if(s.field3cec===0)push(s.field3c24,'HoldToShake');else{const film=s.field3c24;if(film.field114.field90<=film.field114.field98)push(film,'ShakeCycle');}s.field3cec=70;
  const area=world.global66a810.field4.fieldc;
  // P4 Area+3c is named GetIsIndoor (Kitchen/Family imported thunks).
  // Its explicit P5 ABI counterpart is +cc, not numeric slot+3c.
  if(low(use('invokeNativeLegacySnowGlobeAreaVirtual',(owner,table,slot)=>{if(nativeSceneAreaOverrides(table,slot))return createNativeSceneAreaVirtuals(world).invoke(owner,table,slot);if(slot===0xcc&&castNativeStartupArea(owner,world)===owner)return Number(!isNativeEditorAreaTable(table)&&!isNativeAdoptionAreaTable(table));/*their own +cc (1000b410, 10002700) is false; the others here keep 4cfdb0 or answer true*/fail('canonical Area indoor body');},area,area.field0,0xcc))){
   views.record(0,4).field0=call('nextUnixTime',null);const tm=call('localtime',h.bytes(raw,0,4)),memory=nativeRuntimeMemoryFor(tm),bytes=memory?.bytes(tm),data=bytes&&new DataView(bytes.buffer,bytes.byteOffset,bytes.length),copy=predicateRaw;
   for(let i=0;i<36;i+=4)copy['field'+i.toString(16)]=data?data.getInt32(i,true):tm['field'+i.toString(16)];
   if(!(copy.field10===11&&copy.fieldc>=21)&&!(copy.field10===0&&copy.fieldc===1))return;
  }
  const wasActive=s.flag3cd0;s.field3cd4=840;if(wasActive)return;
  const predicate=adjectives.construct(predicateRaw,0);predicate.fieldc=1;let predicateLive=true,vectorLive=false;views.pointers.add(12);const out=views.record(12,12);
  const release=()=>{vectorLive=false;if(!nil(out.field0)){call('freeNativePetConstruction',out.field0);out.field0=null;}};
  try{out.field0=null;out.field4=out.field8=0;out.field0=allocate(h,0);vectorLive=true;views.record(4,4).field0=77;views.record(0,4).field0=0;adjectives.append(predicate,2,()=>views.record(0,4).field0,()=>views.record(4,4).field0);
   const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return (p,t,slot,...args)=>adjectives.invoke(p,t,slot,...args);const x=o[k];return typeof x==='function'?x.bind(world):x;}});
   const count=query(a,world.global66a810.field4.fieldc,out,predicate,0,adapter);let active=false;
   for(let i=0;i<count&&!active;i++){const child=h.readPointer(out.field0,i*4),globe=use('castNativeLegacySnowGlobe',owner=>{const a=nativeLegacySnowGlobeView(owner);if(!isNativeLegacySnowGlobeTable(a.execution.field0))fail('canonical Snow Globe RTTI');return a;},child);active=Boolean(globe.execution.flag3cd0);}
   if(!active){const saved=h.readPointer(raw,8);saved.execution.flag3cd0=1;saved.execution.field3cd8=0;}
   release();predicateLive=false;adjectives.destroy(predicate);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(vectorLive)release();if(predicateLive)adjectives.destroy(predicate);}throw e;}
 });}
 // 1fa0..21ae owns no extra local bytes. All state reads remain live after
 // inherited continuation and each original virtual/allocator callback.
 function* runAlwaysTask(a,runAlpo,module=a.execution.field0.module){yield*resolveNativeTaskResultTask(runAlpo(a));const s=a.execution;
  if(s.field3cec>0){s.field3cec=(s.field3cec-1)|0;if(s.field3cec===0){reset(s.field3c24,0);push(s.field3c24,'ShakeToHold');}else{const film=s.field3c24;if(film.field114.field90<=film.field114.field98)push(film,'ShakeCycle');}}
  const tick=()=>call('getShlGlobals').field368,initialShell=call('getShlGlobals'),draw=captureRand2(),firstTick=initialShell.field368;if(typeof draw!=='function')fail('rand2');
  if(firstTick%5===0&&low(v(a,0x2b8,1))){const x=s.field3ce4,n=draw.call(world,x===-5?0:-1,x===5?0:1);s.field3ce4=(s.field3ce4+n)|0;}
  if(tick()%5===0&&low(v(a,0x2b8,4))){const y=s.field3ce8,n=draw.call(world,y===0?0:-1,y===2?0:1);s.field3ce8=(s.field3ce8+n)|0;}
  if(s.flag3cd0){s.field3cd4=(s.field3cd4-1)|0;s.field3cd8=(s.field3cd8-1)|0;if(s.field3cd4===0){s.field3cd4=0;s.flag3cd0=0;}
   if(s.field3cd8<=0){v(a,0x2a8,5,-1);if(low(v(a,0x2b8,25)))v(a,0x2a8,7,-1);}
   if(s.flag3cd0&&s.field3ce0<=45&&low(v(a,0x2b8,20))){const count=draw.call(world,1,3);for(let i=0;i<count;i++)use('spawnNativeLegacySnowGlobeParticle',spawn,a,module);}
  }
 }
 function foley(a,event,other){return frame(a,60,(_h,_raw,views)=>{
  if(event===0||event===1||event===4){v(a,0x2ac);const table=a.execution.field0,index=7+rng()%4;return virtual(a,table,0x2a4,views.record(0,20),index,0,100,0,0);}
  if(event===7){const table=a.execution.field0,index=rng()%3;return virtual(a,table,0x2a4,views.record(20,20),index,0,100,0,0);}
  if(event===5){const index=use('rand2',defaultRand2,0,3);a.execution.field3cd8=index<2?84:index===2?224:182;return v(a,0x2a4,views.record(40,20),index+3,0,100,0,0);}
  return use('foleyNativeLegacySnowGlobeBase',(a,e,x)=>createNativeAlpoEventSound(world,virtual).handle(a,e,x),a,event,other);
 });}
 function invoke(a,table,slot,...args){if(!isNativeLegacySnowGlobeTable(table))fail('canonical captured root');switch(slot){case 0x198:return grabbed(a,...args);case 0x19c:return dropped(a,...args);case 0x1ac:return;case 0x1b0:return stopWeather(a);case 0x1fc:return added(a,...args);case 0x200:return removed(a,...args);case 0x204:return hold(a,...args);case 0x2a8:return foley(a,...args);case 0x2e4:return properties(a,...args);case 0x2ec:return activateWeather(a);case 0x2f0:return observe(a);case 0x2f4:return resetHistory(a);default:fail('source slot '+slot.toString(16));}}
 return{construct,destroy,deleteActor,invoke,observe,resetHistory,properties,hold,query,added,stopWeather,dropped,grabbed,removed,spawn,runUpdateTask,runUpdate:(...args)=>runNativeTask(runUpdateTask(...args)),activateWeather,foley,runAlwaysTask,runAlways:(...args)=>runNativeTask(runAlwaysTask(...args))};
}
