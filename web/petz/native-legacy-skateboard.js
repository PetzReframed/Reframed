import {NATIVE_LEGACY_SKATEBOARD} from './native-legacy-skateboard-tables.js';
import {createNativeSkateboardBehaviorRegistration} from './native-legacy-skateboard-registration.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {registerNativeSceneFilmTable} from './native-kitchen-prop-tables.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeDownloadedScripts} from './native-downloaded-scripts.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

// P4 Sprite_Skateboard_X1 on an explicit compatible P5 owner: source tail
// 3c70..3c95 is 3c68..3c8d and the virtual head moves 3c98->3c90. P4 speed and
// angle 3bd8/3be0 are the named P5 3bd0/3bd8; the film queue moves +14->+114.
export const NATIVE_SKATEBOARD_SLOTS=Object.freeze([0x198,0x19c,0x1ec,0x200,0x2a8,0x2e0,0x2e4]);
const films=new WeakMap();
export function nativeLegacySkateboardFilmTables(module){if(module?.container!==NATIVE_LEGACY_SKATEBOARD.container||module.sha256!==NATIVE_LEGACY_SKATEBOARD.sha256)throw Error('Legacy Skateboard requires verified original module.');if(!films.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(NATIVE_LEGACY_SKATEBOARD.film[0]),member:t(NATIVE_LEGACY_SKATEBOARD.film[1])});registerNativeSceneFilmTable(row.root);films.set(module,row);}return films.get(module);}
export function createNativeLegacySkateboard(world,dispatch,registration=createNativeSkateboardBehaviorRegistration(world)){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,below=(a,b)=>Number.isNaN(a)||a<b,half=x=>((x-(x>>31))|0)>>1,fail=n=>{throw Error(`Legacy Skateboard requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const value=world[n](...args);if(value?.then)fail('synchronous '+n);return value;},use=(n,body,...args)=>world[n]===undefined?body(...args):call(n,...args);
 const virtual=(...args)=>(dispatch??createNativeToyUpdateVirtuals(world))(...args),v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 const playback=createNativeFilmstripPlayback(world),frames=createNativeWorldFrameOutput(world),head=createNativeReferenceHeadDestruction(world);
 const data=a=>{const b=nativeRuntimeMemoryFor(a).bytes(a);return new DataView(b.buffer,b.byteOffset,b.length);},speed=a=>data(a).getFloat64(0x3bd0,true),angle=a=>data(a).getFloat64(0x3bd8,true);
 const rand=(fn=world.nextRandom)=>{if(typeof fn!=='function')fail('MSVCRT rand');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 const verify=module=>{if(module?.container!==NATIVE_LEGACY_SKATEBOARD.container||module.sha256!==NATIVE_LEGACY_SKATEBOARD.sha256)fail('verified original module');return module;};
 // Static initializer 1000 copies binary64 pi (4468) to 6858 before any use.
 const pickAngle=a=>Math.PI*(a.execution.flag3c8c?0.95:0.05);
 const push=(film,name)=>use('selectNativeLegacySkateboardGroup',playback.selectNamed,film,name),reset=(film,flag)=>use('resetNativeLegacySkateboardFilm',playback.reset,film,flag);
 const capturePush=()=>{const fn=world.selectNativeLegacySkateboardGroup;return fn===undefined?playback.selectNamed:(...args)=>{const r=fn.call(world,...args);if(r?.then)fail('synchronous PushGroup');return r;};};
 function automatic(actor,n){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSkateboardStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);return{h,raw,views:createNativeHeapRecordViews(h,raw)};}
 function frame(actor,n,body){const f=automatic(actor,n);try{const r=body(f.h,f.raw,f.views);f.h.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function* frameTask(actor,n,body){const f=automatic(actor,n);try{const r=yield*body(f.h,f.raw,f.views);f.h.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function allocate(heap,n,fn=world.allocateNativePetConstruction){if(typeof fn!=='function')fail('PetzNew');const p=fn.call(world,Math.max(n>>>0,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Legacy Skateboard allocation failed.'),{nativeCode:e.code});}
 // 10e0: 8B mask/saved-this frame; after the tables, four flags, wait -1, rand
 // then moving=0 and direction=(rand%100<50).
 function withConstructionFrame(actor,body){return frame(actor,8,(h,raw,views)=>{views.record(0,4).field0=0;h.writePointer(raw,4,actor);return body(()=>{views.record(0,4).field0=1;});});}
 function tail(actor){const s=actor.execution,views=nativeActorRecordViews(nativeRuntimeMemoryFor(actor),actor);for(let o=0x3c68;o<0x3c90;o+=4)views.pointers.delete(o);views.pointers.add(0x3c80);const r=views.record(0x3c68,40,{bytes:[0x24,0x25]});for(let o=0;o<0x24;o+=4)Object.defineProperty(s,'field'+(0x3c68+o).toString(16),{configurable:true,get:()=>r['field'+o.toString(16)],set:x=>{r['field'+o.toString(16)]=x;}});for(const o of[0x24,0x25])Object.defineProperty(s,'flag'+(0x3c68+o).toString(16),{configurable:true,get:()=>r['field'+o.toString(16)],set:x=>{r['field'+o.toString(16)]=x;}});
  for(const k of['flag365c','flag365d','flag365e','flag3660'])s[k]=1;s.field3c88=-1;const n=rand();s.flag3c8d=0;s.flag3c8c=n%100<50?1:0;return actor;}
 // 12b0 is P4 ToySprite::InitToyResources with module Filmstrip tables and the
 // sound list read from NewDownloads. Its original .flm paths select the
 // retained lossless .spr counterparts; P4 Filmstrip300B is P5 Petz5Filmstrip336B.
 function resources(actor,module=actor.execution.field0.module){verify(module);return frame(actor,0x204,(h,raw)=>{const s=actor.execution,bytes=h.bytes(raw),name=bytes.subarray(4,260),path=bytes.subarray(260,516);
  const library=s.field4,handles=nil(library)?world.global663324:createNativeResourceLibrary(world).handles(library);if(handles===undefined)fail('global663324');const modules=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles;
  use('loadNativeLegacySkateboardString',(m,id,out,n)=>createNativeLoadStringA(world).loadStringA(m,id,out,n),modules[0],0x3ea,name,256);
  function format(prefix,middle,suffix){let at=0;const put=c=>{if(at>=path.length)fail('sprintf backing');path[at++]=c;},literal=t=>{for(const c of t)put(c.charCodeAt(0));},text=()=>{for(let i=0;;i++){if(i>=name.length)fail('terminated toy name');if(!name[i])break;put(name[i]);}};literal(prefix);text();literal('\\'+middle);text();literal(suffix);put(0);return path;}
  const loading=createNativeFilmstripLoading(world),t=nativeLegacySkateboardFilmTables(module);
  for(const[field,suffix]of[['field3c24','.spr'],['field3c60','_Away.spr']]){format('\\Art\\Sprites\\Toyz\\','',suffix);const allocation=allocate(h,0x150);h.writePointer(raw,0,allocation);let strip;
   try{strip=use('constructNativeLegacySkateboardFilm',(r,lib)=>loading.construct(r,lib),allocation,s.field4);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
   strip.field0=t.root;strip.field8=t.member;s[field]=strip;use('loadNativeLegacySkateboardFilm',(f,p)=>loading.load(f,p),strip,path);s[field].field112=0;}
  use('loadNativeLegacySkateboardSounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,format('\\Art\\NewDownloads\\Toyz\\','Sounds_','.txt'));
  const banner=format('\\Art\\Sprites\\Toyz\\','BEvent_','.txt'),member=s.field364c;use('loadNativeLegacySkateboardBanner',(a,m,tb,p,o)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,tb,p,o),actor,member,member.field0,banner,nativeActorRecordViews(h,actor).record(0x3650,12));
 });}
 // 14c0 is Dogbed1610 with adjective78, Activity12 and35=100; the descriptors
 // register even when restoring.
 function properties(actor,first,module=actor.execution.field0.module){verify(module);return frame(actor,64,(h,raw)=>{
  if(low(first)){for(const[i,n]of[[2,78],[6,9],[7,12],[8,100],[9,100]])v(actor,0x190,i,n);const draw=world.nextRandom;for(const[i,base,mod]of[[10,20,5],[26,15,11]]){const t=actor.execution.field0,n=rand(draw);virtual(actor,t,0x190,i,base+n%mod);}v(actor,0x190,35,100);}
  const s=actor.execution;for(let i=0;i<4;i++)s['field'+(0x3c70+4*i).toString(16)]=0;s.field3c80=null;s.field3c84=0;registration.register(actor,h.bytes(raw,20,44),h.bytes(raw,20,24),h.bytes(raw,0,20),module);
 });}
 const group=(a,left,right)=>a.execution.flag3c8c?left:right;
 // 1a40/1ae0/1bb0 are the P4 ToySprite pickup/drop/removal with direction
 // defaults. Direction is module-private: no base callback writes it.
 function grabbed(actor,name){return createNativeToyPickup(world,virtual).pickup(actor,nil(name)?group(actor,'GrabbedLeft','GrabbedRight'):name);}
 function dropped(actor,first,second){createNativeToyPickup(world,virtual).baseRelease(actor);const s=actor.execution;if(s.flag3666&&!nil(s.field3c24)&&v(actor,0x18c,5)===-1){reset(s.field3c24,0);const select=capturePush();select(s.field3c24,nil(first)?group(actor,'DroppedLeft','DroppedRight'):first);select(s.field3c24,nil(second)?group(actor,'RestingLeft','RestingRight'):second);}else v(actor,0x208);}
 function removed(actor,scene,first,second){return use('removeNativeLegacySkateboardBase',(a,h,x,y)=>createNativeToySceneMembership(world).removed(a,h,x,y),actor,scene,nil(first)?group(actor,'GrabbedLeft','GrabbedRight'):first,nil(second)?group(actor,'RestingLeft','RestingRight'):second);}
 // 1dc0 owns60B: drop sounds0..4 for events1/4, contact plus pickup5..9 for0/5.
 function foley(actor,event,flavor){return frame(actor,60,(_h,_raw,views)=>{const e=event>>>0;
  if(e===1||e===4){const t=actor.execution.field0,n=rand();return virtual(actor,t,0x2a4,views.record(e===1?0:20,20),n%5,0,100,0,0);}
  if(e===0||e===5){v(actor,0x2ac);const t=actor.execution.field0,n=rand();return virtual(actor,t,0x2a4,views.record(40,20),n%5+5,0,100,0,0);}
  return use('foleyNativeLegacySkateboardBase',(a,e,x)=>createNativeAlpoEventSound(world,virtual).handle(a,e,x),actor,event,flavor);});}
 // 1890 owns40B: point0, rect8, playpen top/right/bottom at28..36 (left stays in
 // a register). It is the P5 Sled move with named offsets.
 function move(actor){return frame(actor,40,(_h,_raw,views)=>{const s=actor.execution;data(actor).setFloat64(0x3bd0,speed(actor)-2,true);if(below(speed(actor),10)){for(const slot of[0x174,0x218,0x164])v(actor,slot,1);return;}
  const rect=views.record(8,16),source=v(actor,0x28);for(const k of['field0','field4','field8','fieldc'])rect[k]=source[k];const screen=call('getShlGlobals').field2ac,left=screen.left,bounds=views.record(24,16);bounds.field4=screen.top;bounds.field8=screen.right;bounds.fieldc=screen.bottom;
  if(rect.field8<left||rect.field0>bounds.field8){s.flag3c8c=s.flag3c8c?0:1;data(actor).setFloat64(0x3bd8,pickAngle(actor),true);const table=s.field0,area=world.global66a810.field4.fieldc,areaTable=area.field0,out=views.record(0,8),point=virtual(actor,table,0x34,out),floor=use('getNativeLegacySkateboardFloor',(a,t,p)=>createNativePetRestoredAdmission(world).floor(a,t,p),area,areaTable,point),again=v(actor,0x34,out),span=((again.field4-floor)|0)-50|0;let y=floor;if(span>0)y=(floor+rand()%span)|0;
   const width=half((rect.field8-rect.field0)|0),x=s.flag3c8c?(bounds.field8+width+5)|0:(left-width-5)|0;v(actor,0x38,out,x,y);const n=rand();s.flag3c8d=1;s.field3c88=n%10+6;}
  push(s.field3c24,s.flag3c8c?'MoveL':'MoveR');
 });}
 // Host1cf0 owns20B; the inherited update may suspend before the countdown.
 function* runUpdateTask(actor,runAlpo){return yield* frameTask(actor,20,function*(_h,_raw,views){const s=actor.execution;yield* resolveNativeTaskResultTask(runAlpo(actor));
  if(!low(v(actor,0x170))){const wait=s.field3c88;if(wait<0){if(s.flag3c8d){const t=s.field0;virtual(actor,t,0x2a4,views.record(0,20),10,0,100,0,0);}s.flag3c8d=0;const heading=angle(actor),table=s.field0,velocity=speed(actor);virtual(actor,table,0x2c8,velocity,heading);const q=s.field3c24.field114;if(q.field90<=q.field98){move(actor);v(actor,0x1f8);return;}}else s.field3c88=(wait-1)|0;}
  v(actor,0x1f8);});}
 // 32b0 equals Dogbed2c70: captured allocator, borrowed entries,16B frame.
 function query(actor,scene,out,predicate,flags=0,adapter=world){return frame(actor,16,(h,raw,views)=>{views.pointers.add(4);const temporary=views.record(4,12),allocator=world.allocateNativePetConstruction;temporary.field0=null;temporary.field4=0;temporary.field8=0;temporary.field0=allocate(h,0,allocator);let live=true;
  const release=(unwind=false)=>{live=false;if(!nil(temporary.field0)){call('freeNativePetConstruction',temporary.field0);if(unwind)temporary.field0=null;}};
  function reserve(capacity,fn){const old=out.field0;out.field8=capacity;const p=allocate(h,capacity*4,fn),initial=out.field4;out.field0=p;for(let i=0;i<initial;i++)h.writePointer(p,i*4,null);const count=out.field4,destination=out.field0;for(let i=0;i<count;i++)h.writePointer(destination,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  try{if(flags&16){flags^=16;out.field4=0;}views.record(0,4).field0=out.field4;use('enumerateNativeSkateboardScene',(s,o,p,f)=>createNativeSceneCandidateQuery(adapter).enumerate(s,o,p,f),scene,temporary,predicate,flags);
   if(temporary.field4!==0){const capacity=Math.max(out.field4*2,temporary.field4+out.field4);if(capacity>out.field8)reserve(capacity,allocator);for(let i=0;i<temporary.field4;i++){const child=h.readPointer(temporary.field0,i*4),needed=(out.field4+1)|0;if(needed>out.field8)reserve(Math.max(1,out.field8*2,needed),world.allocateNativePetConstruction);const count=(out.field4+1)|0;out.field4=count;const destination=out.field0;h.writePointer(destination,(count-1)*4,null);h.writePointer(destination,(count-1)*4,child);}}
   const result=(out.field4-views.record(0,4).field0)|0;release();return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&live)release(true);throw e;}
 });}
 // 1eb0 equals Dogbed1a70 with clocks/pet/index at source3c78/3c88/3c8c.
 function patch(actor,pet,path,flag){return frame(actor,28,(h,raw,views)=>{for(const o of[0,12,16,20])views.pointers.add(o);const vector=views.record(0,12),predicate=views.record(12,16);vector.field0=null;vector.field4=vector.field8=0;let stage=-1;const finish=value=>{stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);return value;};
  try{vector.field0=allocate(h,0);stage=0;frames.constructPredicate(predicate,0);predicate.field0={address:0x5a76e0};stage=1;query(actor,world.global66a810.field4.fieldc,vector,predicate,0);stage=2;head.retire(predicate);stage=0;createNativeReferenceLink(world).destroy(predicate,0);
   let index=0;const count=vector.field4,backing=vector.field0;for(let i=0;i<count;i++)if(h.token(h.readPointer(backing,i*4))===h.token(pet))index=i;if(index<0||index>=4)index=0;
   const ps=pet.execution;if(ps.field338c>0)return finish(0);const t=ps.field0,request=isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address)?ps.flag3389:virtual(pet,t,0x134);if(low(request)||ps.flag3e0c||!ps.field3d50.flag20)return finish(0);
   const clock=world.timeGetTime;if(typeof clock!=='function')fail('timeGetTime');const tick=()=>Math.floor((clock.call(world)>>>0)/17)>>>0,key='field'+(0x3c70+4*index).toString(16),now=tick();if(((actor.execution[key]+180)>>>0)>=now)return finish(0);actor.execution[key]=tick()|0;
   if(!low(use('loadNativeDownloadedScripts47d2f0',(a,p,f,l)=>createNativeDownloadedScripts(world).load(a,p,f,l),pet,path,flag,actor.execution.field4)))return finish(0);actor.execution.field3c80=pet;actor.execution.field3c84=index;return finish(1);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)head.destroy(predicate);else if(stage===2)createNativeReferenceLink(world).destroy(predicate,0);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 });}
 // 1210 inlines ToySprite destruction under one4B saved-this frame.
 function destroy(actor,base){return frame(actor,4,(h,raw)=>{h.writePointer(raw,0,actor);return base(actor,true);});}
 function invoke(actor,table,slot,...args){if(slot===0x198)return grabbed(actor,...args);if(slot===0x19c)return dropped(actor,...args);if(slot===0x1ec)return patch(actor,...args);if(slot===0x200)return removed(actor,...args);if(slot===0x2a8)return foley(actor,...args);if(slot===0x2e0)return resources(actor,table.module);if(slot===0x2e4)return properties(actor,args[0],table.module);fail('slot0x'+slot.toString(16));}
 return{withConstructionFrame,tail,resources,properties,pickAngle,grabbed,dropped,removed,foley,move,query,patch,destroy,invoke,runUpdateTask,runUpdate:(...a)=>runNativeTask(runUpdateTask(...a))};
}
