import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {isNativeLegacySnowGlobeTable,nativeLegacySnowGlobeView} from './native-legacy-snow-globe.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {registerNativeSceneFilmTable,registerNativeScenePropTables,registerNativeScenePropModule,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

// Private Snow Globe particle component. Original 3c9c/head3c90 becomes an
// explicit compatible Alpo3c94/head3c88, with a real borrowed parent link,
// original six films, native scene admission and native retirement.
const SOURCE={container:'Toyz/Snow Globe.toy',sha256:'a1237fc2ce9ff472d21d91585208c2011d2a4ae966a547ac5b0dc0f645de6284'},cache=new WeakMap(),projected=new WeakSet();
export function nativeLegacySnowflakeTables(module){if(module?.container!==SOURCE.container||module.sha256!==SOURCE.sha256)throw Error('Native legacy snowflake requires verified original module.');if(!cache.has(module)){const t=rva=>Object.freeze({module,rva});cache.set(module,Object.freeze({root:t(0x44f0),host:t(0x44bc),member:t(0x44ac),head:t(0x449c),reference:registerNativeModuleReleasingReferenceTable(t(0x47d0)),vb:Object.freeze({module,rva:0x47e8,field0:-0x130,field4:0x3b58}),hostVb:Object.freeze({module,rva:0x47e0,field0:-4,field4:0x854}),film:t(0x4814),texture:t(0x47f4)}));const row=cache.get(module);registerNativeSceneFilmTable(row.film);registerNativeScenePropTables('legacysnowflake',row.root,row.host);}return cache.get(module);}
export function nativeLegacySnowflakeView(raw){const h=nativeRuntimeMemoryFor(raw),owner=h.owner(raw);if(h.bytes(owner).length!==0x3c94)throw Error('Native legacy snowflake requires exact compatible3c94 owner.');const a=createNativeActorStorage(h,owner,'alpo');if(!projected.has(owner)){const v=createNativeHeapRecordViews(h,owner),s=a.execution;for(let o=0x3c60;o<0x3c94;o+=4)v.pointers.delete(o);for(const o of[0x3c68,0x3c6c,0x3c70,0x3c74,0x3c88,0x3c8c,0x3c90])v.pointers.add(o);const tail=v.record(0x3c60,40);Object.defineProperty(s,'flag3c60',{configurable:true,get:()=>tail.flag0,set:x=>tail.flag0=x});for(const off of[4,24,28,32,36])Object.defineProperty(s,'field'+(0x3c60+off).toString(16),{configurable:true,get:()=>tail['field'+off.toString(16)],set:x=>tail['field'+off.toString(16)]=x});Object.defineProperty(s,'field3c68',{configurable:true,value:v.record(0x3c68,16)});Object.defineProperty(s,'field3c88',{configurable:true,value:v.record(0x3c88,12)});projected.add(owner);}if(raw instanceof Uint8Array&&!raw.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,k,Object.getOwnPropertyDescriptor(a,k));return a;}
export function createNativeLegacySnowflake(world,dispatch){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,fail=n=>{throw Error('Native legacy snowflake requires '+n+'.');};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail('synchronous '+n);return r;},use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 // P4 rand2 48c360 / P5 490bc0: no draw for nonpositive span;
 // otherwise one live CRT call, arithmetic shift2 and inclusive modulus.
 const defaultRand2=(lo,hi)=>{lo|=0;hi|=0;const span=(hi-lo)|0;if(span<=0)return lo;const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');return(lo+(n>>2)%((span+1)|0))|0;};
 const captureRand2=()=>world.rand2??defaultRand2;
 const virtual=(a,t,slot,...args)=>typeof dispatch==='function'?dispatch(a,t,slot,...args):invoke(a,t,slot,...args),v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args),links=createNativeReferenceLink(world),heads=createNativeReferenceHeadDestruction(world),playback=createNativeFilmstripPlayback(world);
 function castGlobe(owner){return use('castNativeLegacySnowGlobe',a=>{if(nil(a))return null;const p=nativeLegacySnowGlobeView(a);if(!isNativeLegacySnowGlobeTable(p.execution.field0))fail('canonical Snow Globe RTTI');return p;},owner);}
 function stack(a,n){const h=nativeRuntimeMemoryFor(a),b=call('getNativeLegacySnowflakeStackBytes',a,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);return{h,raw,views:createNativeHeapRecordViews(h,raw),done:()=>h.releaseStackStorage(raw)};}
 const push=(f,n)=>use('selectNativeLegacySnowflakeGroup',playback.selectNamed,f,n),reset=(f,n)=>use('resetNativeLegacySnowflakeFilm',playback.reset,f,n),capturePush=()=>{const fn=world.selectNativeLegacySnowflakeGroup;return fn===undefined?playback.selectNamed:(...args)=>fn.call(world,...args);};
 function publish(a,t){const s=a.execution,vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;}
 function construct(raw,module,virtualBase=1){const a=nativeLegacySnowflakeView(raw),s=a.execution,t=nativeLegacySnowflakeTables(module),f=stack(a,8);let head=null,base=false,reference=false;
  try{f.views.record(0,4).field0=0;f.h.writePointer(f.raw,4,a);if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;f.views.record(0,4).field0=1;head=s.field3c88;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
   use('constructNativeLegacySnowflakeBase',a=>createNativeAlpoConstruction(a,world).construct(0),a);base=true;const r=s.field3c68;r.field8=r;r.field4=r;r.fieldc=null;r.field0=t.reference;reference=true;
   const vb=s.field130,draw=captureRand2();if(typeof draw!=='function')fail('rand2');s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;s.flag3c60=s.flag3669=s.flag366a=s.flag3667=0;
   s.field3c78=draw.call(world,-3,3);s.field3c7c=draw.call(world,-1,1);s.field3c80=draw.call(world,2,5);f.done();return a;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(reference)links.destroy(s.field3c68,0);if(base)use('destroyNativeLegacySnowflakeBase',a=>createNativeAlpoDestruction(world).destroy(a),a);if(head)heads.destroy(head);f.done();}throw e;}
 }
 // The original destructor has no automatic locals or EH wrapper. Its smart
 // parent is borrowed, and the live count belongs to the surviving globe.
 function destroy(a,module=a.execution.field0.module){a=nativeLegacySnowflakeView(a);const s=a.execution,t=nativeLegacySnowflakeTables(module);publish(a,t);const ref=s.field3c68;if(!nil(ref.fieldc)){const parent=castGlobe(ref.fieldc);parent.execution.field3ce0=(parent.execution.field3ce0-1)|0;}ref.field0=t.reference;links.destroy(ref,0);use('destroyNativeLegacySnowflakeBase',a=>createNativeAlpoDestruction(world).destroy(a),a);}
 function deleteActor(a,flags=1,module=a.execution.field0.module){a=nativeLegacySnowflakeView(a);destroy(a,module);heads.destroy(a.execution.field3c88);if(flags&1)call('freeNativePetConstruction',a);return a;}

 function allocate(h,n){const p=call('allocateNativePetConstruction',Math.max(1,n>>>0));if(!nil(p)){h.bytes(p).fill(0);return p;}const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native legacy snowflake allocation failed'),{nativeCode:state.code});}
 //1650..18dd: exact1236-byte frame, actual parent link and LoadInfo. P4
 // Filmstrip300B becomes336B; original retained FLH/FLM drawing data is loaded
 // through its explicit lossless SPR adapter, with no asset modification.
 function initialize(a,id,parent,module=a.execution.field0.module){a=nativeLegacySnowflakeView(a);const f=stack(a,0x4d4),{h,raw,views}=f,s=a.execution,t=nativeLegacySnowflakeTables(module),frames=createNativeFilmstripFrames(world);let pending=false;
  try{links.assign(s.field3c68,parent);parent.execution.field3ce0=(parent.execution.field3ce0+1)|0;const table=s.field0,info=createNativeBreedLoadInfo(world).construct(h.bytes(raw,0xa4,0x430),id,'Snowflake');virtual(a,table,0x1f4,info,4);
   v(a,0x190,6,0);v(a,0x190,7,8);const colored=low(v(a,0x2b8,65)),random=world.nextRandom;if(typeof random!=='function')fail('CRT rand');const draw=()=>{const n=random.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');return n>>2;};
   if(colored){v(a,0x190,2,34);const root=s.field0,n=draw();virtual(a,root,0x190,34,90+n%11);}else v(a,0x190,2,1);
   for(const pair of[[8,10],[9,2],[10,90],[22,5]])v(a,0x190,...pair);
   // Four original P4 physics DWORDs3bb4..3bc0 translate by -4, unlike tail-8.
   for(const off of[0x3bb0,0x3bb4,0x3bb8,0x3bbc])s['field'+off.toString(16)]=0;
   const allocation=allocate(h,0x150);h.writePointer(raw,0x10,allocation);pending=true;const film=use('constructNativeLegacySnowflakeFilm',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),allocation,s.field3c68.fieldc.execution.field4);film.field0=t.film;film.field8=t.texture;pending=false;s.field3c24=film;
   const index=1+draw()%6,path='\\Art\\NewDownloads\\Toyz\\Snow_Globe_X1\\Snowflake_X'+index+'.spr',pathBytes=h.bytes(raw,0x24,128);pathBytes.set(Uint8Array.from(path+'\0',c=>c.charCodeAt(0)));use('loadNativeLegacySnowflakeFilm',(film,p)=>createNativeFilmstripLoading(world).load(film,p),s.field3c24,pathBytes);
   const first=s.field3c24,lookup=world.findNativeLegacySnowflakeFrame,find=lookup===undefined?frames.find:(...args)=>lookup.call(world,...args);if((find(first,'Dropping')<<16)>>16>=0)use('selectNativeLegacySnowflakeFrame',frames.select,first,find(first,'Dropping'));
   const current=s.field3c24,frame=find(current,'Dropping'),rect=use('getNativeLegacySnowflakeBounds',frames.rectangle,current,views.record(0x14,16),frame),out=views.record(0,16);out.field0=rect.field0;out.field8=rect.field8;out.field4=rect.field4;out.fieldc=rect.fieldc;v(a,0x2c,out);
   use('registerNativeLegacySnowflake',a=>createNativePetUtilitySprites(a,world).register(a),a);use('moveNativeLegacySnowflakeHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),a);f.done();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(pending)call('freeNativePetConstruction',h.readPointer(raw,0x10));f.done();}throw e;}
 }
 // 12e0..14b1 keeps16B across inherited Alpo update. The first point's copied
 // y is re-read after the Area floor callback; later fall movement reloads it.
 function* runUpdateTask(a,runAlpo){const f=stack(a,16),s=a.execution;try{yield*resolveNativeTaskResultTask(runAlpo(a));const select=capturePush();if(!s.flag3c60){const film=s.field3c24;if(film.field114.field90<=film.field114.field98)select(film,'Dropping');}
   if(!s.flag3c60){const p=v(a,0x34,f.views.record(8,8)),point=f.views.record(0,8);point.field0=p.field0;point.field4=p.field4;const area=world.global66a810.field4.fieldc,height=use('getNativeLegacySnowflakeFloor',(a,t,p)=>createNativePetRestoredAdmission(world).floor(a,t,p),area,area.field0,point),table=s.field0;
    if(point.field4>=height&&low(virtual(a,table,0x2b8,3))){const film=s.field3c24;s.flag3c60=1;reset(film,0);s.field3c64=use('rand2',defaultRand2,1,10);v(a,0x1f8);f.done();return;}
    const p2=v(a,0x34,f.views.record(8,8)),x=p2.field0,fall=s.field3c80,y=p2.field4;v(a,0x38,f.views.record(8,8),x,(y+fall)|0);v(a,0x1f8);f.done();return;
   }
   if(s.field3c64>0){s.field3c64=(s.field3c64-1)|0;if(s.field3c64===0){reset(s.field3c24,0);select(s.field3c24,'Melting');}}
   if(s.field3c64===0){const film=s.field3c24;if(film.field114.field90<=film.field114.field98)v(a,0x6c,1);}v(a,0x1f8);f.done();
  }catch(e){if(Number.isInteger(e?.nativeCode))f.done();throw e;}}
 //14d0..164a captures the parent before the inherited continuation, but reads
 // its wind only at the final move. Individual rand2 imports remain live.
 function* runAlwaysTask(a,runAlpo){const f=stack(a,12),s=a.execution;try{const parent=castGlobe(s.field3c68.fieldc);f.h.writePointer(f.raw,0,parent);yield*resolveNativeTaskResultTask(runAlpo(a));if(!s.flag3c60){const p=v(a,0x34,f.views.record(4,8));let x=p.field0,y=p.field4;const tick=()=>call('getShlGlobals').field368;
    if(tick()%5===0&&low(v(a,0x2b8,10))){const dx=s.field3c78,n=use('rand2',defaultRand2,dx===-3?0:-1,dx===3?0:1);s.field3c78=(s.field3c78+n)|0;}
    if(tick()%5===0&&low(v(a,0x2b8,10))){const dy=s.field3c7c,n=use('rand2',defaultRand2,dy===-1?0:-1,dy===1?0:1);s.field3c7c=(s.field3c7c+n)|0;}
    if(tick()%2===0){x=(x+s.field3c78)|0;y=(y+s.field3c7c)|0;}
    // Compatibility correction: Case return can retire the Globe while its
    // flakes remain in the Area. The original1625/162b blindly reads its wind.
    // Recheck the borrowed link before resolving the captured pointer, which
    // may have been freed during the inherited continuation. Orphan flakes
    // retain their own drift, fall and melt, without the absent Globe's wind.
    if(!nil(parent)&&s.field3c68.fieldc===parent){const owner=f.h.readPointer(f.raw,0),wy=owner.execution.field3ce8,wx=owner.execution.field3ce4;y=(y+wy)|0;x=(x+wx)|0;}
    v(a,0x38,f.views.record(4,8),x,y);
   }f.done();}catch(e){if(Number.isInteger(e?.nativeCode))f.done();throw e;}}
 function invoke(a,table,slot,...args){if(nativeKitchenPropKind(table)!=='legacysnowflake')fail('canonical captured particle root');a=nativeLegacySnowflakeView(a);const s=a.execution;
  if(slot===0)return deleteActor(a,args[0],table.module);if(slot===0x6c)return createNativeActorRemoval(world).removeAlpo(a,args[0]);if(slot===0x74)return createNativeToyDrawing(world).drawAlpo(a,...args);
  if(slot===0x188)return 209;if(slot===0x18c)return s['field'+(0x3ac4+args[0]*4).toString(16)];if(slot===0x190)return s['field'+(0x3ac4+args[0]*4).toString(16)]=args[1]|0;
  if(slot===0x1f4)return createNativeAlpoInitialization(a,world).initAlpoSprite(...args);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(a);if(slot===0x1ac)return;if(slot===0x1b0)return contact(a);
  if(slot===0x1fc||slot===0x200)return createNativeToySceneMembership(world).baseScene(a,args[0],slot===0x1fc);
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(a),a).record(0x140,16);if(slot===0x34){const point=createNativeFramePointVirtuals(world).invoke(a,table,slot);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
  if(slot===0x2c)return createNativeAlpoDrawPoint(a,world).setDrawRect(...args);if(slot===0x38)return createNativeAlpoDrawPoint(a,world).setDrawPoint(...args);if(slot===0x4c)return createNativeAlpoDrawPoint(a,world).dirty(...args);
  if(slot===0x21c)return s.field3c38;if(slot===0x238)return s.flag3bcc;if(slot===0x23c)return s.flag3bcc=Number(args[0])&255;if(slot===0x2b8){const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');return(n>>2)%100<(args[0]|0);}
  return call('invokeNativeLegacySnowflakeVirtual',a,table,slot,...args);
 }
 const contact=a=>v(a,0x6c,1);
 return{construct,initialize,destroy,deleteActor,invoke,hostUpdateTask:runUpdateTask,hostAlwaysTask:runAlwaysTask,runUpdateTask,runUpdate:(...args)=>runNativeTask(runUpdateTask(...args)),runAlwaysTask,runAlways:(...args)=>runNativeTask(runAlwaysTask(...args)),contact};
}

registerNativeScenePropModule('legacysnowflake',{view:nativeLegacySnowflakeView,factory:createNativeLegacySnowflake});
