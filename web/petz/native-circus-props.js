import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE,createNativeReferenceLink} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,registerNativeSceneFilmTable,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {appendNativeFilmstripWord,nativeStackStorage} from './native-stack-storage.js';
import {compressNativeStack} from './native-stack-compress.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';

// Circus.env LocalCircusProp: constructor2170, InitArt22c0, Host+8 22a0.
// The two machine dials own only the inherited primary Filmstrip and library.
// CircusArtPart2990/2c90 adds borrowed group name, click2ae0 and timed sound2c20;
// its machine body and eight band actors retain the moved3c70 reference head.
const SHA='3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768',cache=new WeakMap(),projected=new WeakSet();
export function nativeCircusPropTables(module){
 if(module?.container!=='Area/Circus.env'||module.sha256!==SHA)throw Error('Native Circus props require verified original module.');
 if(!cache.has(module)){
  const t=rva=>Object.freeze({module,rva}),row=Object.freeze({prop:Object.freeze({root:t(0x6994),host:t(0x6960),member:t(0x6950),head:t(0x6940),vb:Object.freeze({module,rva:0x6c74,field0:-0x130,field4:0x3b30}),hostVb:Object.freeze({module,rva:0x6c6c,field0:-4,field4:0x82c})}),art:Object.freeze({root:t(0x7054),host:t(0x7020),member:t(0x7010),head:t(0x7000),vb:Object.freeze({module,rva:0x7334,field0:-0x130,field4:0x3b40}),hostVb:Object.freeze({module,rva:0x732c,field0:-4,field4:0x83c})}),film:t(0x6ca4),texture:t(0x6c80)});
  registerNativeScenePropTables('circusprop',row.prop.root,row.prop.host);registerNativeScenePropTables('circusart',row.art.root,row.art.host);registerNativeSceneFilmTable(row.film);cache.set(module,row);
 }return cache.get(module);
}
export function nativeCircusPropView(raw){
 const heap=nativeRuntimeMemoryFor(raw),size=heap?.bytes(raw).length;if(size===0x3c84&&nativeKitchenPropKind(raw.execution?.field0)==='circuspump')return raw;
 if(!heap||![0x3c6c,0x3c7c].includes(size))throw Error('Native Circus prop requires exact shared3c6c/3c7c owner.');
 const actor=createNativeActorStorage(heap,heap.owner(raw),'alpo');
 if(size===0x3c7c&&!projected.has(actor)){const v=createNativeHeapRecordViews(heap,actor),s=actor.execution;for(const o of[0x3c70,0x3c74,0x3c78])v.pointers.add(o);v.pointers.add(0x3c60);for(const o of[0x3c64,0x3c68,0x3c6c])v.pointers.delete(o);const tail=v.record(0x3c60,16);for(const o of[0,4,8,12])Object.defineProperty(s,'field'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['field'+o.toString(16)],set:x=>{tail['field'+o.toString(16)]=x;}});Object.defineProperty(s,'field3c70',{configurable:true,value:v.record(0x3c70,12)});projected.add(actor);}
 if(raw instanceof Uint8Array&&!raw.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 return actor;
}
export function createNativeCircusProps(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Circus props require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Circus props require synchronous ${n}.`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 const names=new Map(),namePointer=name=>{if(typeof name!=='string')return name;if(!names.has(name))names.set(name,Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0)));return names.get(name);};
 const isArt=table=>nativeKitchenPropKind(table)==='circusart';
 function construct(kind,raw,module,virtualBase=1){
  if(!['prop','art'].includes(kind))throw Error('Native Circus props require implemented prop/art kind.');const t=nativeCircusPropTables(module)[kind],actor=nativeCircusPropView(raw),s=actor.execution;if(nativeRuntimeMemoryFor(actor).bytes(actor).length!==(kind==='art'?0x3c7c:0x3c6c))throw Error('Native Circus constructor requires exact class allocation.');let head;
  if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;head=s[kind==='art'?'field3c70':'field3c60'];head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(e){if(Number.isInteger(e?.nativeCode)&&head)createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
  if(kind==='art'){s.field3c60=0;s.field3c64=-1;s.field3c68=0;s.field3c6c=0;}s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(s.field130.field4+0x130).toString(16)].field0=t.head;
  for(const o of[0x3665,0x3667,0x3668,0x3669])s['flag'+o.toString(16)]=0;s.flag366a=1;return actor;
 }
 function allocate(){const raw=call('allocateNativePetConstruction',0x150);if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const error=call('getRawMemoryErrorState');error.parameter='336';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Circus Filmstrip allocation failed.'),{nativeCode:error.code});}
 // Imported435d00: compress, append signed WORD; unlike SelectNamed this queues one frame.
 function pushFrame(film,index){compressNativeStack(nativeStackStorage(film.field114));const stack=nativeStackStorage(film.field114),count=stack.field90,frame=(index<<16)>>16;if(!appendNativeFilmstripWord(stack,count,frame))stack.words[count]=frame;stack.field90=(stack.field90+1)|0;}
 function initArt(actor,depth,library,spriteName,groupName,point,module=actor.execution.field0.module){
  actor=nativeCircusPropView(actor);const s=actor.execution,row=nativeCircusPropTables(module),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCircusPropsStackBytes',actor,8);
  if(!(bytes instanceof Uint8Array)||bytes.length!==8)throw Error('Native Circus props require exact8 automatic bytes.');const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw);let pending=null;
  try{
   s.field4=nil(library)?null:use('cloneNativeCircusPropLibrary',l=>createNativeResourceLibrary(world).clone(l),library);
   pending=allocate();const film=use('constructNativeCircusFilmstrip',(p,l)=>films.construct(p,l),pending,s.field4);film.field0=row.film;film.field8=row.texture;pending=null;s.field3c24=film;
   use('loadNativeCircusFilmstrip',(f,p)=>films.load(f,p),film,spriteName);playback.reset(s.field3c24,0);
   const index=frames.find(s.field3c24,groupName);pushFrame(s.field3c24,index);
   use('registerNativeCircusProp',a=>createNativePetUtilitySprites(a,world).register(a),actor);s.flag3b78=1;s.field3b6c=depth;
   use('moveNativeCircusPropHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);
   const table=s.field0,y=point.field4,x=point.field0;invoke(actor,table,0x38,v.record(0,8),x,y);invoke(actor,s.field0,0x1f8);heap.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);heap.releaseStackStorage(raw);}throw e;}
 }
 // CircusArtPart InitArt2c90 has eight arguments, including borrowed group name,
 // initial sound delay and sound count. Its film publication EH matches22c0.
 function initArtPart(actor,depth,library,spriteName,groupName,point,soundName,delay,count,module=actor.execution.field0.module){
  actor=nativeCircusPropView(actor);const s=actor.execution,row=nativeCircusPropTables(module),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCircusPropsStackBytes',actor,8);if(!(bytes instanceof Uint8Array)||bytes.length!==8)throw Error('Native Circus props require exact8 automatic bytes.');const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw);let pending=null;
  try{s.field3c68=count;s.field3c60=namePointer(groupName);s.field3c64=delay;s.field4=nil(library)?null:use('cloneNativeCircusPropLibrary',l=>createNativeResourceLibrary(world).clone(l),library);pending=allocate();const film=use('constructNativeCircusFilmstrip',(p,l)=>films.construct(p,l),pending,s.field4);film.field0=row.film;film.field8=row.texture;pending=null;s.field3c24=film;use('loadNativeCircusFilmstrip',(f,p)=>films.load(f,p),film,spriteName);playback.reset(s.field3c24,0);const index=frames.find(s.field3c24,groupName);pushFrame(s.field3c24,index);use('registerNativeCircusProp',a=>createNativePetUtilitySprites(a,world).register(a),actor);s.field3b6c=depth;s.flag3b78=1;if(!nil(soundName))use('loadNativeCircusPropSounds',(a,n)=>createNativeSoundStartup(a,world).load(n),actor,soundName);use('moveNativeCircusPropHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);const table=s.field0,y=point.field4,x=point.field0;invoke(actor,table,0x38,v.record(0,8),x,y);invoke(actor,s.field0,0x1f8);heap.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);heap.releaseStackStorage(raw);}throw e;}
 }
 // Host0 2ae0 does not call inherited RunClicks. It marks UserStop even when
 // an earlier animation is still queued, but starts only an idle sequence.
 function artClicks(actor){actor=nativeCircusPropView(actor);const s=actor.execution;if((s.field3c64|0)<0||!nil(invoke(actor,s.field0,0x21c))||!nil(world.global66a088.fieldc)||!nil(world.global66a098.fieldc))return;const getShell=world.getShlGlobals;if(typeof getShell!=='function')throw Error('Native Circus props require getShlGlobals.');if(!getShell.call(world).flag2da||getShell.call(world).flag2db)return;const shell=getShell.call(world),rect=invoke(actor,s.field0,0x28),x=shell.field2f8;if(x<rect.field0||x>=rect.field8)return;const y=shell.field2fc;if(y<rect.field4||y>=rect.fieldc)return;createNativeReferenceLink(world).assign(world.global66a098,actor);getShell.call(world).field514=10;const film=s.field3c24,q=film.field114;if((q.field90|0)>(q.field98|0))return;playback.selectNamed(film,s.field3c60);s.field3c6c=s.field3c64;}
 function* hostUpdateTask(actor,runAlpo,capturedKind=nativeKitchenPropKind(actor.execution.field0)){actor=nativeCircusPropView(actor);const s=actor.execution,art=capturedKind==='circusart';let heap,raw,v;if(art){heap=nativeRuntimeMemoryFor(actor);const bytes=call('getNativeCircusPropsStackBytes',actor,20);if(!(bytes instanceof Uint8Array)||bytes.length!==20)throw Error('Native Circus props require exact20 automatic bytes.');raw=heap.registerStackStorage(bytes);v=createNativeHeapRecordViews(heap,raw);}try{yield*runAlpo(actor);invoke(actor,s.field0,0x1f8);if(art&&(s.field3c6c|0)>0){s.field3c6c=(s.field3c6c-1)|0;if(s.field3c6c===0){const table=s.field0,random=call('nextRandom');if(!Number.isInteger(random)||random<0||random>32767)throw Error('Native Circus props require CRT rand.');const count=s.field3c68|0;if(count===0)throw Object.assign(Error('Native Circus ArtPart integer divide by zero.'),{nativeCode:0xc0000094});invoke(actor,table,0x2a4,v.record(0,20),(random>>2)%count,0,100,0,0);}}if(art)heap.releaseStackStorage(raw);}catch(e){if(art&&Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeCircusPropVirtual!==undefined)return call('invokeNativeCircusPropVirtual',actor,table,slot,...args);
  if(!['circusprop','circusart','circuspump'].includes(nativeKitchenPropKind(table)))return call('invokeUnknownNativeCircusPropVirtual',actor,table,slot,...args);actor=nativeCircusPropView(actor);
  if(slot===0)return deleteActor(actor,args[0],table);if(slot===0x188)return 209;
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);if(slot===0x74)return createNativeToyDrawing(world).drawAlpo(actor,...args);
  if(slot===0x1ac)return; //Imported4ad580 FixRects RET4.
  if(slot===0x21c)return actor.execution.field3c38;if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);
  return call('invokeUnknownNativeCircusPropVirtual',actor,table,slot,...args);
 }
 function deleteActor(actor,flags=1,captured=actor.execution?.field0){actor=nativeCircusPropView(actor);if(!['circusprop','circusart'].includes(nativeKitchenPropKind(captured)))throw Error('Native Circus props require canonical deleting table.');const art=isArt(captured);createNativeAlpoDestruction(world).destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution[art?'field3c70':'field3c60']);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,initArt,initArtPart,artClicks,invoke,deleteActor,hostUpdateTask,hostUpdate:(actor,runAlpo)=>runNativeSynchronousTask(hostUpdateTask(actor,runAlpo))};
}
registerNativeScenePropModule('circusprop',{view:nativeCircusPropView,factory:createNativeCircusProps});
registerNativeScenePropModule('circusart',{view:nativeCircusPropView,factory:createNativeCircusProps});
