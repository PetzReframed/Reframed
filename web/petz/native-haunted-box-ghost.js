import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeEnchantedBoxTables} from './native-enchanted-box-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';

// The Haunted Box module's second class, Sprite_Ghost (AlpoSprite, 0x3c94 bytes, reference head
// +3c88; tables root 65f8, Host 65c4, member 65b4, head 65a4, vbtables 68dc (-0x130, 0x3b58) and
// 68d4 (-4, 0x854)). Its tables match the Haunted Mansion's Sprite_Bat apart from its own +0
// (10001220: ~AlpoSprite, the head, PetzDelete; its tables are not restored first), +188
// (10001210: 0xd1), +2d8 Init (10001260) and Host +8 RunUpdate (10001400). Start (10001580) is
// called directly by the box's RunUpdate. Tail: +3c60 x, +3c64 y, +3c68 direction, +3c6c
// flying, +3c6d its group name. The module counts living ghosts in 10008990: the constructor
// (10001110) adds one and only a finished flight takes it off again. It is routed with the
// Haunted Mansion's self-answering props ('hm' kinds).
const SIZE=0x3c94,HEAD=0x3c88,KIND='hmghost';
const GROUPS=Object.freeze(['GhostAAnim','GhostBAnim','GhostCAnim']); //10008610, 1000861c, 10008628
const cache=new WeakMap(),projected=new WeakSet(),counts=new WeakMap(),members=new WeakSet();
// The member table 65b4 keeps BannerAble::GetBannerDataFromFile 4b3af0 and AlpoSprite's +4 (420910).
export const isNativeHauntedBoxGhostBannerTable=t=>members.has(t);
function tables(module){
 if(!cache.has(module)){const box=nativeEnchantedBoxTables(module),t=rva=>Object.freeze({module,rva});
  const row=Object.freeze({root:t(0x65f8),host:t(0x65c4),member:t(0x65b4),head:t(0x65a4),vb:Object.freeze({module,rva:0x68dc,field0:-0x130,field4:0x3b58}),hostVb:Object.freeze({module,rva:0x68d4,field0:-4,field4:0x854}),film:box.film,texture:box.texture});
  registerNativeScenePropTables(KIND,row.root,row.host);members.add(row.member);cache.set(module,row);}
 return cache.get(module);
}
export const nativeHauntedBoxGhostTables=tables;
export function nativeHauntedBoxGhostView(raw){
 if(!(raw instanceof Uint8Array))return raw;
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==SIZE)throw Error('Native Sprite_Ghost requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;
 const s=actor.execution,c=createNativeHeapRecordViews(h,raw);for(const o of[HEAD,HEAD+4,HEAD+8])c.pointers.add(o);
 const r=c.record(0x3c60,16);for(const [name,field] of [['field3c60','field0'],['field3c64','field4'],['field3c68','field8'],['flag3c6c','flagc']])Object.defineProperty(s,name,{configurable:true,get:()=>r[field],set:v=>{r[field]=v;}});
 Object.defineProperty(s,'field3c88',{configurable:true,value:c.record(HEAD,12)});projected.add(actor);return actor;
}
export function createNativeHauntedBoxGhost(world){
 const fail=n=>{throw Error(`Native Sprite_Ghost requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),rand=()=>call('nextRandom')>>2;
 const view=nativeHauntedBoxGhostView;
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Sprite_Ghost allocation failed.'),{nativeCode:e.code});}
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeHauntedBoxGhostStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xd1;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 const self=(actor,slot,...a)=>invoke(actor,actor.execution.field0,slot,...a);
 const done=actor=>{const stack=actor.execution.field3c24.field114;return (stack.field90|0)<=(stack.field98|0);};
 const count=module=>counts.get(module)??0,add=(module,n)=>counts.set(module,(count(module)+n)|0);
 const text=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...bytes.subarray(0,end<0?bytes.length:end));};
 const nameBytes=actor=>nativeRuntimeMemoryFor(actor).bytes(actor,0x3c6d,HEAD-0x3c6d);
 // Constructor 10001110 (most-derived): vbtables and head, AlpoSprite(0), the module tables, the
 // input flags +3665/+3667..+366a cleared, the tail cleared, then the ghost count one higher.
 function construct(raw,module){
  const t=tables(module),actor=view(raw),s=actor.execution,head=s.field3c88;
  s.field130=t.vb;s.field3434=t.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw error;}
  s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;head.field0=t.head;
  s.flag3665=0;s.flag3667=0;s.flag3668=0;s.flag3669=0;s.flag366a=0;s.field3c60=0;s.field3c64=0;s.field3c68=0;s.flag3c6c=0;
  add(module,1);return actor;
 }
 const make=module=>{const raw=allocate(SIZE);try{return construct(raw,module);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}};
 // Init +2d8 10001260(id, library), frame 0x534: the library's clone first, LoadInfo(id, "Ghost")
 // and InitAlpoSprite(info, 4), the strip \Art\Sprites\Toyz\Ghost.spr (Reset(0), frame 0),
 // XSoundInit and the banner from Ghost\ files the module does not carry, Oberon::AddAlpo and
 // MoveAlpoToHere(-1).
 function init(actor,id,library){actor=view(actor);const s=actor.execution,t=tables(s.field0.module);
  scratch(actor,0x534,(h,raw)=>{
   s.field4=nil(library)?null:createNativeResourceLibrary(world).clone(library);
   self(actor,0x1f4,createNativeBreedLoadInfo(world).construct(h.bytes(raw,0x104,0x430),id,'Ghost'),4);
   const allocation=allocate(0x150);let film;
   try{film=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,s.field4);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
   film.field0=t.film;film.field8=t.texture;s.field3c24=film;films.load(film,Uint8Array.from('\\Art\\Sprites\\Toyz\\Ghost.spr\0',c=>c.charCodeAt(0)));
   playback.reset(s.field3c24,0);s.field3c24.field112=0;
   const path=h.bytes(raw,4,256),put=v=>{path.fill(0);for(let i=0;i<v.length;i++)path[i]=v.charCodeAt(i);};
   put('\\Art\\Sprites\\Toyz\\Ghost\\Sounds_Ghost.txt');use('loadNativeHauntedBoxGhostSounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,path);
   put('\\Art\\Sprites\\Toyz\\Ghost\\BEvent_Ghost.txt');const member=s.field364c,v=createNativeHeapRecordViews(h,h.owner(actor));v.pointers.add(0x3650);
   use('loadNativeHauntedBoxGhostBanner',(a,m,tb,p,out)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,tb,p,out),actor,member,member.field0,path,v.record(0x3650,12));
   use('registerNativeHauntedBoxGhost',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
   createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1); //Oberon::MoveAlpoToHere 4cdec0
  });}
 // Start 10001580(x, y): one of three groups (rand2(0,2)), x, y, flying, direction 1; PushGroup
 // (no Reset); layer 20000; the strip's bounds moved to (x-2000, y-2000) through +2c;
 // MoveAlpoToHere(-1); +1f8.
 function start(actor,x,y){actor=view(actor);const s=actor.execution,n=rand()%3,group=nameBytes(actor);group.fill(0,0,GROUPS[n].length+1);for(let i=0;i<GROUPS[n].length;i++)group[i]=GROUPS[n].charCodeAt(i);
  s.field3c60=x|0;s.flag3c6c=1;s.field3c68=1;s.field3c64=y|0;playback.selectNamed(s.field3c24,text(group));s.field3b6c=20000;s.flag3b78=1;
  return scratch(actor,0x20,(h,raw,v)=>{if(s.field3c24.fieldc!==1)fail('a loaded Petz5Filmstrip for its bounds (439490)');const b=frames.rectangle(s.field3c24,v.record(0,16),0);
   self(actor,0x2c,{field0:(b.field0+x-2000)|0,field4:(b.field4+y-2000)|0,field8:(b.field8+x-2000)|0,fieldc:(b.fieldc+y-2000)|0});
   createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1);self(actor,0x1f8);});}
 // Host +8 10001400: AlpoSprite::RunUpdate; while flying, a played-out group restarts (Reset(0)
 // and the same name pushed again); between y -70 and 850 it rises by 4 or 5 times its direction
 // and, behind a 20% chance, x moves by up to 3 right (50%) or left; +38 at (x, y) and +1f8. Out of
 // that range it stops, the count falls by one and it deletes itself.
 function* hostUpdateTask(actor,base){actor=view(actor);const s=actor.execution;yield* base(actor);
  if(!(s.flag3c6c&255))return;
  if(done(actor)){playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,text(nameBytes(actor)));}
  const y=s.field3c64|0;
  if(y>850||y< -70){s.flag3c6c=0;add(s.field0.module,-1);return deleteActor(actor,1);}
  s.field3c64=(y-Math.imul(rand()%2+4,s.field3c68|0))|0;
  if(Number(self(actor,0x2b8,20))&255){if(Number(self(actor,0x2b8,50))&255)s.field3c60=(s.field3c60+rand()%4)|0;else s.field3c60=(s.field3c60-rand()%4)|0;}
  scratch(actor,8,(h,raw,v)=>self(actor,0x38,v.record(0,8),s.field3c60|0,s.field3c64|0));self(actor,0x1f8);}
 function draw(actor,clip,bounds,destination,flags){actor=view(actor);if(nil(actor.execution.field3c24))return;return createNativeToyDrawing(world).drawAlpo(actor,clip,bounds,destination,flags);} //AlpoSprite::Draw 4ac7e0
 // The AlpoSprite bodies these tables keep, as for the Haunted Mansion's props.
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeHauntedBoxGhostVirtual!==undefined)return call('invokeNativeHauntedBoxGhostVirtual',actor,table,slot,...args);
  if(nativeKitchenPropKind(table)!==KIND)return call('invokeUnknownNativeHauntedBoxGhostVirtual',actor,table,slot,...args);
  actor=view(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return 0xd1;
  if(slot===0x2d8)return init(actor,...args);
  if(slot===0x74)return draw(actor,...args);
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld()).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x21c)return s.field3c38;
  if(slot===0x1d0)return !nil(s.field3c38)&&nil(s.field3c48)?1:0;
  if(slot===0x1d4)return nil(s.field3c38)&&!nil(s.field3c48)?1:0;
  if(slot===0x1d8)return s.flag3b9c;
  if(slot===0x228)return s.field3bb0||s.field3bb8||s.field3bb4||s.field3bbc?{field0:s.field3bb0,field4:s.field3bb4,field8:s.field3bb8,fieldc:s.field3bbc}:self(actor,0x28); //420970
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //4207b0
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1ac)return; //AlpoSprite 4ad580 RET4
  if(slot===0x1b0)return; //4098f0 RET
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld()).refresh(actor);
  if(slot===0x2b8)return (rand()%100)<args[0]?1:0; //420b90
  if(slot===0x18c)return s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)]|0; //4206c0
  if(slot===0x68)return s.flag1c8&255; //420c90
  if(slot===0x2a8||slot===0x220||slot===0x274)return createNativeToyUpdateVirtuals(Object.assign(Object.create(world),{invokeUnknownNativeToyUpdateVirtual:(a,t,n,...x)=>nativeKitchenPropKind(t)===KIND&&n!==0x2a8&&n!==0x220&&n!==0x274?invoke(a,t,n,...x):call('invokeUnknownNativeToyUpdateVirtual',a,t,n,...x)}))(actor,table,slot,...args);
  return call('invokeUnknownNativeHauntedBoxGhostVirtual',actor,table,slot,...args);
 }
 function deleteActor(actor,flags=1){actor=view(actor);const s=actor.execution;
  createNativeAlpoDestruction(localWorld()).destroy(actor);
  createNativeReferenceHeadDestruction(world).destroy(s.field3c88);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,make,init,start,hostUpdateTask,draw,invoke,deleteActor,view,count};
}
registerNativeScenePropModule(KIND,{view:nativeHauntedBoxGhostView,factory:createNativeHauntedBoxGhost});
