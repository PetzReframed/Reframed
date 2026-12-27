import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,registerNativeSceneFilmTable,nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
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

// Wild West.env LocalProp1110/12d0 and Sprite_DoorWW2ea0/3000/30c0/31e0.
// The door's third initializer argument is unused in the original body.
const SHA='8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c',cache=new WeakMap(),projected=new WeakSet();
export function nativeWildWestPropTables(module){
 if(module?.container!=='Area/Wild West.env'||module.sha256!==SHA)throw Error('Native Wild West props require verified original module.');
 if(!cache.has(module)){
  const t=rva=>Object.freeze({module,rva}),make=(root,host,member,head,vb,hostVb,offset)=>Object.freeze({root:t(root),host:t(host),member:t(member),head:t(head),vb:Object.freeze({module,rva:vb,field0:-0x130,field4:offset-0x130}),hostVb:Object.freeze({module,rva:hostVb,field0:-4,field4:offset-0x3434})});
  const row=Object.freeze({prop:make(0x96e8,0x96b4,0x96a4,0x9694,0x99c8,0x99c0,0x3c60),door:make(0xa788,0xa754,0xa744,0xa734,0xaa68,0xaa60,0x3c68),film:t(0x99f8),texture:t(0x99d4)});
  for(const kind of['prop','door'])registerNativeScenePropTables('west'+kind,row[kind].root,row[kind].host);
  registerNativeSceneFilmTable(row.film);cache.set(module,row);
 }return cache.get(module);
}
export function nativeWildWestPropView(raw){
 const kind=nativeKitchenPropKind(raw.execution?.field0),external=nativeScenePropModule(kind);if(['westpump','westhandle','westtrough','westwater'].includes(kind)&&external)return external.view(raw);
 const heap=nativeRuntimeMemoryFor(raw),size=heap?.bytes(raw).length;if(!heap||![0x3c6c,0x3c74].includes(size))throw Error('Native Wild West prop requires exact shared allocation.');
 const actor=createNativeActorStorage(heap,heap.owner(raw),'alpo');
 if(size===0x3c74&&!projected.has(actor)){
  const v=createNativeHeapRecordViews(heap,actor),s=actor.execution;v.pointers.delete(0x3c60);v.pointers.delete(0x3c64);for(const o of[0x3c68,0x3c6c,0x3c70])v.pointers.add(o);
  const tail=v.record(0x3c60,8);for(const o of[0,1,2])Object.defineProperty(s,'flag'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['flag'+o.toString(16)],set:x=>{tail['flag'+o.toString(16)]=x;}});
  Object.defineProperty(s,'field3c68',{configurable:true,value:v.record(0x3c68,12)});projected.add(actor);
 }
 if(raw instanceof Uint8Array&&!raw.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));return actor;
}
export function createNativeWildWestProps(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Wild West props require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Wild West props require synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 function stack(actor,n){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeWildWestPropsStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native Wild West props require exact automatic bytes.');const raw=h.registerStackStorage(bytes);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function install(s,t){s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(s.field130.field4+0x130).toString(16)].field0=t.head;}
 function constructBase(actor,module){
  const s=actor.execution,row=nativeWildWestPropTables(module),scope=stack(actor,12);
  try{createNativeAlpoConstruction(actor,world).construct(0);install(s,row.prop);for(const o of[0x3665,0x3667,0x3668,0x3669])s['flag'+o.toString(16)]=0;s.flag366a=1;scope.release();return actor;}
  catch(e){if(Number.isInteger(e?.nativeCode))scope.release();throw e;}
 }
 function construct(kind,raw,module,virtualBase=1){
  if(!['prop','door'].includes(kind))throw Error('Native Wild West prop kind is not implemented.');const row=nativeWildWestPropTables(module),t=row[kind],actor=nativeWildWestPropView(raw),s=actor.execution,headOffset=kind==='door'?0x3c68:0x3c60;
  if(nativeRuntimeMemoryFor(actor).bytes(actor).length!==headOffset+12)throw Error('Native Wild West constructor requires exact class allocation.');const outer=stack(actor,12);let head;
  try{
   if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;head=s['field'+headOffset.toString(16)];head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
   if(kind==='door')constructBase(actor,module);else{createNativeAlpoConstruction(actor,world).construct(0);install(s,row.prop);for(const o of[0x3665,0x3667,0x3668,0x3669])s['flag'+o.toString(16)]=0;s.flag366a=1;}
   if(kind==='door'){s.flag3c60=0;s.flag3c62=0;install(s,t);}outer.release();return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(head)createNativeReferenceHeadDestruction(world).destroy(head);outer.release();}throw e;}
 }
 function allocateFilm(){const raw=call('allocateNativePetConstruction',0x150);if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter='336';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Wild West Filmstrip allocation failed.'),{nativeCode:e.code});}
 function initArt(actor,library,path,group,depth){
  actor=nativeWildWestPropView(actor);const s=actor.execution,row=nativeWildWestPropTables(s.field0.module),{release}=stack(actor,0x18);let pending=null;
  try{
   s.field4=nil(library)?null:use('cloneNativeWildWestPropLibrary',l=>createNativeResourceLibrary(world).clone(l),library);
   pending=allocateFilm();const film=use('constructNativeWildWestFilmstrip',(p,l)=>films.construct(p,l),pending,s.field4);film.field0=row.film;film.field8=row.texture;pending=null;s.field3c24=film;
   use('loadNativeWildWestFilmstrip',(f,p)=>films.load(f,p),s.field3c24,path);playback.reset(s.field3c24,0);const index=frames.find(s.field3c24,group),q=s.field3c24.field114;compressNativeStack(nativeStackStorage(q));const slots=nativeStackStorage(q),count=slots.field90,frame=(index<<16)>>16;if(!appendNativeFilmstripWord(slots,count,frame))slots.words[count]=frame;slots.field90=(slots.field90+1)|0;
   use('registerNativeWildWestProp',a=>createNativePetUtilitySprites(a,world).register(a),actor);s.field3b6c=depth;s.flag3b78=1;use('moveNativeWildWestPropHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);release();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(pending!==null)call('freeNativePetConstruction',pending);release();}throw e;}
 }
 function initialize(kind,actor,id,library,point){
  if(kind!=='door')throw Error('Native Wild West initializer kind is not implemented.');actor=nativeWildWestPropView(actor);const s=actor.execution,{h,raw,v,release}=stack(actor,0x444);
  try{const info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,4,0x430),id,'Door');invoke(actor,s.field0,0x1f4,info,4);initArt(actor,library,'\\Art\\Sprites\\Area\\WildWest\\Door_X1.spr',world.restoredRoomSet?.['Wild West']?'In':'doorSwingIn',world.restoredRoomSet?.['Wild West']?-50000:-50500);
   if(world.restoredRoomSet?.['Wild West']){
    invoke(actor,s.field0,0x38,v.record(0x434,8),point.field0,point.field4);
   }else{
    const film=s.field3c24,bounds=v.record(0x434,16);
    use('getNativeWildWestPropFilmBounds',(f,out)=>frames.rectangle(f,out,0),film,bounds);
    invoke(actor,s.field0,0x2c,bounds);
   }
   use('loadNativeWildWestPropSounds',(a,n)=>createNativeSoundStartup(a,world).load(n),actor,'\\Art\\Sprites\\Area\\WildWest\\Sounds_Area_WildWest_Doors.txt');invoke(actor,s.field0,0x1f8);release();}
  catch(e){if(Number.isInteger(e?.nativeCode))release();throw e;}
 }
 const random=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Wild West props require CRT rand.');return n;};
 function notify(actor){const empty=world.getEmptySprite===undefined?world.global66acf8:call('getEmptySprite');if(empty===undefined)throw Error('Native Wild West props require original EmptySprite.');return use('notifyNativeWildWestPropEvent',(event,a,b,c)=>createNativeAlpoDestruction(world).notify(event,a,b,c),0x11,actor,empty,0);}
 function doorClicks(actor,runAlpo){
  actor=nativeWildWestPropView(actor);const s=actor.execution,{v,release}=stack(actor,0x38);let clicked=false;
  try{runAlpo(actor);if(nil(invoke(actor,s.field0,0x21c))&&nil(world.global66a088.fieldc)&&nil(world.global66a098.fieldc)&&call('getShlGlobals').flag2da&&!call('getShlGlobals').flag2db){const mouse=call('getShlGlobals'),rect=invoke(actor,s.field0,0x28);if(mouse.field2f8>=rect.field0&&mouse.field2f8<rect.field8&&mouse.field2fc>=rect.field4&&mouse.field2fc<rect.fieldc){clicked=true;s.flag3c60=1;}}
   if(s.flag3c60&&!call('getShlGlobals').flag2da)s.flag3c60=0;
   const q=s.field3c24.field114;if(q.field90<=q.field98&&clicked){s.flag3c61=Number(((random()>>2)%2)===0);playback.selectNamed(s.field3c24,world.restoredRoomSet?.['Wild West']?(s.flag3c61?'In':'Out'):(s.flag3c61?'doorSwingIn':'doorSwingOut'));const index=((random()>>2)%4)+4,table=s.field0;invoke(actor,table,0x2a4,v.record(0x20,20),index,0,100,0,0);notify(actor);s.flag3c62=1;}release();
  }catch(e){if(Number.isInteger(e?.nativeCode))release();throw e;}
 }
 function* hostUpdateTask(actor,runAlpo,kind=nativeKitchenPropKind(actor.execution.field0)){
  actor=nativeWildWestPropView(actor);const s=actor.execution,scope=stack(actor,kind==='westdoor'?0x20:4);
  try{yield*runAlpo(actor);if(kind==='westdoor'){const q=s.field3c24.field114;if(q.field90<=q.field98&&s.flag3c62&&!s.flag3c60){playback.selectNamed(s.field3c24,s.flag3c61?'ClosingIn':'ClosingOut');const index=(random()>>2)%4,table=s.field0;invoke(actor,table,0x2a4,scope.v.record(0xc,20),index,0,100,0,0);s.flag3c62=0;notify(actor);}}invoke(actor,s.field0,0x1f8);scope?.release();}
  catch(e){if(scope&&Number.isInteger(e?.nativeCode))scope.release();throw e;}
 }
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeWildWestPropVirtual!==undefined)return call('invokeNativeWildWestPropVirtual',actor,table,slot,...args);
  const kind=nativeKitchenPropKind(table);
  if(['westpump','westhandle','westtrough','westwater'].includes(kind))return nativeScenePropModule(kind).factory(world).invoke(actor,table,slot,...args);
  if(!['westprop','westdoor'].includes(nativeKitchenPropKind(table)))return call('invokeUnknownNativeWildWestPropVirtual',actor,table,slot,...args);actor=nativeWildWestPropView(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0],table);if(slot===0x188)return 209;if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);if(slot===0x74)return createNativeToyDrawing(world).drawAlpo(actor,...args);if(slot===0x1ac)return;
  if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return s.flag3bcc;}
  if(slot===0x21c)return s.field3c38;if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);return call('invokeUnknownNativeWildWestPropVirtual',actor,table,slot,...args);
 }
 function deleteActor(actor,flags=1,captured=actor.execution?.field0){
  actor=nativeWildWestPropView(actor);const kind=nativeKitchenPropKind(captured);if(!['westprop','westdoor'].includes(kind))throw Error('Native Wild West props require canonical deleting table.');const outer=stack(actor,4);let inner;
  try{inner=stack(actor,4);createNativeAlpoDestruction(world).destroy(actor);inner.release();inner=null;createNativeReferenceHeadDestruction(world).destroy(actor.execution[kind==='westdoor'?'field3c68':'field3c60']);if(flags&1)call('freeNativePetConstruction',actor);outer.release();return actor;}
  catch(e){if(Number.isInteger(e?.nativeCode)){inner?.release();outer.release();}throw e;}
 }

 return{construct,constructBase,initialize,initArt,doorClicks,hostUpdateTask,hostUpdate:(...args)=>runNativeSynchronousTask(hostUpdateTask(...args)),invoke,deleteActor};
}
for(const kind of['westprop','westdoor'])registerNativeScenePropModule(kind,{view:nativeWildWestPropView,factory:createNativeWildWestProps});
