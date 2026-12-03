import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,registerNativeSceneFilmTable,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';

// Snow Scene.env Sprite_SnowLites1110 and Sprite_Smoke1770, both3c74/head3c68.
// These are the two local props actually made by InitTempAlpo3700.
const SHA='3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63',cache=new WeakMap(),projected=new WeakSet(),globals=new WeakMap();
const kindOf=t=>({snowlights:'lights',snowsmoke:'smoke',snowtree:'tree',snowgeesens:'geeseNS',snowgeeseew:'geeseEW'})[nativeKitchenPropKind(t)]??null;
export function nativeSnowScenePropTables(module){
 if(module?.container!=='Area/Snow Scene.env'||module.sha256!==SHA)throw Error('Native Snow props require verified original module.');
 if(!cache.has(module)){
  const t=rva=>Object.freeze({module,rva}),make=(r,h,m,b,v,hv,head=0x3c68)=>Object.freeze({root:t(r),host:t(h),member:t(m),head:t(b),vb:Object.freeze({module,rva:v,field0:-0x130,field4:head-0x130}),hostVb:Object.freeze({module,rva:hv,field0:-4,field4:head-0x3434})});
  const row=Object.freeze({lights:make(0x76f0,0x76bc,0x76ac,0x769c,0x79d4,0x79cc),smoke:make(0x7da8,0x7d74,0x7d64,0x7d54,0x808c,0x8084),tree:make(0x7a64,0x7a30,0x7a20,0x7a10,0x7d48,0x7d40,0x3c60),geeseNS:make(0x80ec,0x80b8,0x80a8,0x8098,0x83d0,0x83c8),geeseEW:make(0x8430,0x83fc,0x83ec,0x83dc,0x8714,0x870c),film:t(0x7a04),texture:t(0x79e0)});
  for(const kind of ['lights','smoke','tree','geeseNS','geeseEW'])registerNativeScenePropTables('snow'+kind.toLowerCase(),row[kind].root,row[kind].host);
  registerNativeSceneFilmTable(row.film);cache.set(module,row);
 }return cache.get(module);
}
export function nativeSnowScenePropView(raw){
 const heap=nativeRuntimeMemoryFor(raw);if(!heap||![0x3c6c,0x3c74].includes(heap.bytes(raw).length))throw Error('Native Snow prop requires exact shared3c74 owner.');
 const actor=raw.execution?raw:createNativeActorStorage(heap,raw,'alpo');if(projected.has(actor))return actor;
 const v=createNativeHeapRecordViews(heap,actor),s=actor.execution;const head=heap.bytes(raw).length-12;for(const o of[head,head+4,head+8])v.pointers.add(o);
 if(head===0x3c68){const tail=v.record(0x3c60,8);Object.defineProperty(s,'flag3c60',{configurable:true,get:()=>tail.flag0,set:x=>{tail.flag0=x;}});}
 Object.defineProperty(s,'field'+head.toString(16),{configurable:true,value:v.record(head,12)});
 if(raw instanceof Uint8Array)for(const key of ['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 projected.add(actor);return actor;
}
// Function-static previous smoke state: bb78, initialized bit0 at bba0. They
// are shared by all Smoke instances from this loaded module in this world.
export function nativeSnowSceneSmokeGlobals(actor,module){
 const heap=nativeRuntimeMemoryFor(actor);let modules=globals.get(heap);if(!modules){modules=new WeakMap();globals.set(heap,modules);}
 if(!modules.has(module))modules.set(module,heap.registerStaticStorage(new Uint8Array(0x2c)));
 return modules.get(module);
}
export function createNativeSnowSceneProps(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Snow props require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Snow props require synchronous ${n}.`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 const tableRow=actor=>nativeSnowScenePropTables(actor.execution.field0.module);
 const here=actor=>use('moveNativeSnowScenePropHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);
 const register=actor=>use('registerNativeSnowSceneProp',a=>createNativePetUtilitySprites(a,world).register(a),actor);
 const clone=library=>nil(library)?null:use('cloneNativeSnowScenePropLibrary',l=>createNativeResourceLibrary(world).clone(l),library);
 function stack(actor,n){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSnowScenePropsStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native Snow props require exact automatic bytes.');const raw=heap.registerStackStorage(bytes);return{heap,raw,v:createNativeHeapRecordViews(heap,raw)};}
 function install(actor,t){const s=actor.execution,vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;}
 function construct(kind,raw,module,virtualBase=1){
  const row=nativeSnowScenePropTables(module),t=row[kind];if(!t||!['lights','smoke','tree','geeseNS','geeseEW'].includes(kind))throw Error('Native Snow props require lights/smoke kind.');const actor=nativeSnowScenePropView(raw),s=actor.execution;let head;
  if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;head=s['field'+(t.vb.field4+0x130).toString(16)];head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(e){if(Number.isInteger(e?.nativeCode)&&head)createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
  install(actor,t);for(const o of(kind==='lights'?[0x3665,0x3667,0x3668,0x3669]:[0x3665,0x3667,0x3668,0x3669,0x366a]))s['flag'+o.toString(16)]=0;if(kind!=='tree')s.flag3c60=0;return actor;
 }
 function allocate(){const p=call('allocateNativePetConstruction',0x150);if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter='336';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Snow Filmstrip allocation failed.'),{nativeCode:e.code});}
 const group=s=>world.restoredRoomSet?.['Snow Scene']?'Smoke':s.flag3c60?'SmokeNight':'SmokeDay';
 function initialize(actor,id,library,treeIndex=0){
  actor=nativeSnowScenePropView(actor);const s=actor.execution,kind=kindOf(s.field0),row=tableRow(actor);if(!kind)throw Error('Native Snow props require canonical initializer.');
  const {heap,raw,v}=stack(actor,kind==='lights'?0x450:0x46c),temp=kind==='lights'?0xc:0x18;v.pointers.add(temp);let pending=false;
  try{
   if(kind==='lights'){const copied=clone(library),captured=s.field0;s.field4=copied;const info=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,0x20,0x430),id,'SnowLites');invoke(actor,captured,0x1f4,info,4);}
   else{const captured=s.field0,info=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,0x3c,0x430),id,kind==='tree'?'Trees':kind==='geeseEW'?'GeeseEW':kind==='geeseNS'?'GeeseNS':'Smoke');invoke(actor,captured,0x1f4,info,4);s.field4=clone(library);}
   const allocation=allocate();heap.writePointer(raw,temp,allocation);pending=true;
   const film=use('constructNativeSnowSceneFilmstrip',(p,l)=>films.construct(p,l),allocation,kind==='lights'?library:s.field4);film.field0=row.film;film.field8=row.texture;pending=false;s.field3c24=film;
   use('loadNativeSnowSceneFilmstrip',(f,p)=>films.load(f,p),film,['tree','geeseNS','geeseEW'].includes(kind)?'\\Art\\Sprites\\Area\\SnowScene\\'+({tree:'Tree_X1',geeseNS:'Gees_V1',geeseEW:'Gees_H1'})[kind]+'.spr':kind==='lights'?'\\Art\\Sprites\\Area\\SnowScene\\SnowLitesNight.spr':world.restoredRoomSet?.['Snow Scene']?'\\Art\\Sprites\\Area\\SnowScene\\Smke_X1.spr':'\\Art\\Sprites\\Area\\SnowScene\\SnowSmoke.spr');
   if(kind==='tree'){
    const strip=s.field3c24;frames.select(strip,treeIndex);register(actor);s.field3b6c=-45000;s.flag3b78=1;
    const rect=frames.rectangle(strip,v.record(8,16),treeIndex),[x,y]=[[0,22],[41,1],[856,1],[991,41]][treeIndex];
    rect.field8+=x-rect.field0;rect.fieldc+=y-rect.field4;rect.field0=x;rect.field4=y;invoke(actor,s.field0,0x2c,rect);here(actor);
   }else if(kind==='geeseNS'||kind==='geeseEW'){register(actor);s.field3b6c=-50000;s.flag3b78=1;s.flag3c60=0;
   }else if(kind==='lights'){
    register(actor);here(actor);const captured=s.field3c24;s.field3b6c=-40000;s.flag3b78=1;playback.reset(captured,0);playback.selectNamed(s.field3c24,'snowscenelites');call('getShlGlobals');
    const bounds=frames.namedRectangle(s.field3c24,v.record(0x10,16),'snowscenelites');invoke(actor,s.field0,0x2c,bounds);
   }else{
    playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group(s));register(actor);const night=s.flag3c60;s.field3b6c=-50000;s.flag3b78=1;
    const bounds=frames.namedRectangle(s.field3c24,v.record(night?0x1c:0x2c,16),group(s)),out=v.record(8,16);
    // The Petz 4 smoke film starts in sheet coordinates. Sprite_Smoke at
    // 10001b50 moves its top left to the chimney while preserving its dimensions.
    out.field0=world.restoredRoomSet?.['Snow Scene']?583:bounds.field0;
    out.field4=world.restoredRoomSet?.['Snow Scene']?0:bounds.field4;
    out.field8=out.field0+bounds.field8-bounds.field0;
    out.fieldc=out.field4+bounds.fieldc-bounds.field4;
    invoke(actor,s.field0,0x2c,out);here(actor);
   }
   invoke(actor,s.field0,0x1f8);heap.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(pending)call('freeNativePetConstruction',heap.readPointer(raw,temp));heap.releaseStackStorage(raw);}throw e;}
 }
 function startFlight(actor){
  const s=actor.execution,kind=kindOf(s.field0),draw=()=>call('nextRandom')>>2;
  const odd=Boolean(draw()%2),first=kind==='geeseEW'?odd:!odd,group=first?'FlyA':'FlyB';
  const shell=call('getShlGlobals'),screen=shell.field2ac,left=typeof screen==='number'?screen:(screen.field0??screen.left),top=shell.field2b0??screen.field4,right=shell.field2b4??screen.field8;
  const {heap,raw,v}=stack(actor,16);try{const strip=s.field3c24;
   if(kind==='geeseEW'){s.restoredSpeed=(4+(draw()%200)*0.02)*(first?-1:1);s.restoredFlightX=0;}
   s.restoredFlightGroup=group;playback.reset(strip,0);frames.select(strip,frames.find(strip,group));playback.selectNamed(strip,group);
   const rect=frames.namedRectangle(strip,v.record(0,16),group),w=rect.field8-rect.field0,h=rect.fieldc-rect.field4;
   let x;if(kind==='geeseEW')x=first?right:left-w;
   else{x=draw()%(700-left-w);if(x>=(first?480:420))x+=200;x+=left;}
   rect.field0=x;rect.field8=x+w;rect.field4=top;rect.fieldc=top+h;invoke(actor,s.field0,0x2c,rect);here(actor);s.flag3c60=1;invoke(actor,s.field0,0x1f8);
  }finally{heap.releaseStackStorage(raw);}
 }
 function geeseUpdate(actor,kind){const s=actor.execution;if(!s.flag3c60)return;
  const q=s.field3c24.field114,finished=q.field90<=q.field98;let leave=finished;
  if(kind==='geeseEW'){
   s.restoredFlightX+=s.restoredSpeed;const dx=Math.trunc(s.restoredFlightX);s.restoredFlightX-=dx;
   const r=invoke(actor,s.field0,0x28),bounds={field0:r.field0+dx,field8:r.field8+dx,field4:r.field4,fieldc:r.fieldc};invoke(actor,s.field0,0x2c,bounds);
   const shell=call('getShlGlobals'),screen=shell.field2ac,left=typeof screen==='number'?screen:(screen.field0??screen.left),right=shell.field2b4??screen.field8;
   leave=bounds.field8<=left||bounds.field0>=right;
   if(!leave&&finished)playback.selectNamed(s.field3c24,s.restoredFlightGroup);
  }
  if(leave){const crib=createNativeAreaLookup(world).find(world.global66a810,'Crib');createNativeSceneMembership(world).moveToArea(world.global66a810,actor,crib,-1);s.flag3c60=0;}
  invoke(actor,s.field0,0x1f8);
 }
 function* hostUpdateTask(actor,runAlpo){
  actor=nativeSnowScenePropView(actor);const s=actor.execution,kind=kindOf(s.field0);
  if(kind==='tree'){yield*runAlpo(actor);return;}if(kind==='geeseEW'||kind==='geeseNS'){geeseUpdate(actor,kind);return;}
  if(kind==='lights'){
   const {heap,raw,v}=stack(actor,0x18);try{const film=s.field3c24,q=film.field114;if(q.field90<=q.field98){playback.reset(film,0);playback.selectNamed(s.field3c24,'snowscenelites');call('getShlGlobals');const bounds=frames.namedRectangle(s.field3c24,v.record(8,16),'snowscenelites');invoke(actor,s.field0,0x2c,bounds);}yield*runAlpo(actor);invoke(actor,s.field0,0x1f8);heap.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}return;
  }
  if(kind!=='smoke')throw Error('Native Snow props require canonical Host update.');
  const bytes=nativeSnowSceneSmokeGlobals(actor,s.field0.module);if(!(bytes[0x28]&1)){bytes[0x28]|=1;bytes[0]=s.flag3c60;}
  if((call('getShlGlobals').field368|0)%3!==0)return;
  if(s.flag3c60!==bytes[0]){playback.reset(s.field3c24,0);bytes[0]=s.flag3c60;}
  const film=s.field3c24,q=film.field114;if(q.field90<=q.field98)playback.selectNamed(film,group(s));invoke(actor,s.field0,0x1f8);
 }
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeSnowScenePropVirtual!==undefined)return call('invokeNativeSnowScenePropVirtual',actor,table,slot,...args);
  const kind=kindOf(table);if(!kind)return call('invokeUnknownNativeSnowScenePropVirtual',actor,table,slot,...args);actor=nativeSnowScenePropView(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0],table);if(slot===0x188)return 209;if(slot===0x2d8)return initialize(actor,...args);
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  if(slot===0x74){if(kind!=='lights'||s.flag3c60)return createNativeToyDrawing(world).drawAlpo(actor,...args);return;}
  if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1ac)return; //4ad580 RET4
  return call('invokeUnknownNativeSnowScenePropVirtual',actor,table,slot,...args);
 }
 function deleteActor(actor,flags=1,captured=actor.execution?.field0){actor=nativeSnowScenePropView(actor);const kind=kindOf(captured);if(!kind)throw Error('Native Snow props require canonical deleting table.');if(kind==='lights')install(actor,nativeSnowScenePropTables(captured.module).lights);const head=actor.execution['field'+(nativeRuntimeMemoryFor(actor).bytes(actor).length-12).toString(16)];createNativeAlpoDestruction(world).destroy(actor);createNativeReferenceHeadDestruction(world).destroy(head);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,initialize,invoke,startFlight,deleteActor,hostUpdateTask,hostUpdate:(actor,runAlpo)=>runNativeSynchronousTask(hostUpdateTask(actor,runAlpo))};
}
for(const kind of['snowlights','snowsmoke','snowtree','snowgeesens','snowgeeseew'])registerNativeScenePropModule(kind,{view:nativeSnowScenePropView,factory:createNativeSnowSceneProps});
