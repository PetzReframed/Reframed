import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {registerNativeScenePropTables,registerNativeScenePropModule} from './native-kitchen-prop-tables.js';

// Mr Knight children from Petz 5.exe, all 0x3c74 bytes with the reference head at +3c68.
// Each constructor (game, vb) keeps the game at +3c60 and the visible byte +3c64.
// Constructor / deleting wrapper / destructor / Init(id, library) / PlayAnim:
// Arm 58b6a0/58b780/58b7b0/58b7f0/58b8e0, ArmHead 58ba50/58bb30/58bb60/58bba0/58bc90,
// Head 58be20/58bf00/58bf30/58bf70/58c060, Blue 58c1d0/58c2c0/58c2f0/58c330/58c420,
// Rock 58c590/58c670/58c6a0/58c6e0/58c7d0, Paper 58c8d0/58c9b0/58c9e0/58ca20/58cb10,
// Scissor 58cc50/58cd30/58cd60/58cda0/58ce90, Red 58d0d0/58d1b0/58d1e0/58d220/58d310,
// Scoreboard 58d480/58d560/58d590/58d5d0/58d6c0. Shared: +2d8 SetVisible58cb70,
// +74 Draw58cc20, Host +8 58bd00 (AlpoSprite::RunUpdate, then +1f8). Host +0: Rock
// 58c830, Paper 58cb80 and Scissor 58cef0 choose 1, 2 and 3; the others AlpoSprite::RunClicks4a7070.
// Rows: root, Host, sound member, head, vbtable, Host vbtable.
const t=address=>Object.freeze({address}),rows={
 arm:[0x5c5758,0x5c5724,0x5c5714,0x5c5704,0x5c5a40,0x5c5a38],
 armhead:[0x5c5ac0,0x5c5a8c,0x5c5a7c,0x5c5a6c,0x5c5da8,0x5c5da0],
 head:[0x5c5e28,0x5c5df4,0x5c5de4,0x5c5dd4,0x5c6110,0x5c6108],
 blue:[0x5c6190,0x5c615c,0x5c614c,0x5c613c,0x5c6478,0x5c6470],
 rock:[0x5c64f8,0x5c64c4,0x5c64b4,0x5c64a4,0x5c67e0,0x5c67d8],
 paper:[0x5c6840,0x5c680c,0x5c67fc,0x5c67ec,0x5c6b28,0x5c6b20],
 scissor:[0x5c6b88,0x5c6b54,0x5c6b44,0x5c6b34,0x5c6e70,0x5c6e68],
 red:[0x5c6ef0,0x5c6ebc,0x5c6eac,0x5c6e9c,0x5c71d8,0x5c71d0],
 scoreboard:[0x5c7258,0x5c7224,0x5c7214,0x5c7204,0x5c7540,0x5c7538],
},SIZE=0x3c74,HEAD=0x3c68,byTable=new WeakMap(),tables={};
for(const[k,r]of Object.entries(rows)){const[root,host,member,head,vb,hostVb]=r;const table=Object.freeze({root:t(root),host:t(host),member:t(member),head:t(head),vb:Object.freeze({address:vb,field0:-0x130,field4:HEAD-0x130}),hostVb:Object.freeze({address:hostVb,field0:-4,field4:HEAD-0x3434})});tables[k]=table;byTable.set(table.root,k);registerNativeScenePropTables('knight'+k,table.root,table.host);}
export const NATIVE_MR_KNIGHT_CHILD_TABLES=Object.freeze(tables);
export const nativeMrKnightChildKind=table=>byTable.get(table)??null;
// Init rows: LoadInfo name, strip, layer; the constructor's visible byte (Blue and Red start hidden).
// PlayAnim rows: the group table (656ba8, 656d7c, 656f10, 657104, 65750c, 6572a8..6572b0,
// 6576ac), whether it is indexed, and whether the old rectangle is dirtied first.
const INIT=Object.freeze({
 arm:{name:'Knight_Arm',path:'\\Art\\Sprites\\MiniGames\\Knight_Arm.spr',layer:-50000,visible:1,groups:['handLoopanim','introanim','paperanim','rockanim','reststill','sissorsanim'],dirty:true},
 armhead:{name:'Knight_Arm_Head',path:'\\Art\\Sprites\\MiniGames\\Knight.spr',layer:-30000,visible:1,groups:['loosesanim','winsanim'],dirty:true},
 head:{name:'Knight_Head',path:'\\Art\\Sprites\\MiniGames\\Knight_Head.spr',layer:-30000,visible:1,groups:['AsleepHoldstill','awakeHoldstill','fallAsleepanim','turnHoldstill','turnIntroanim','turnOutroanim','wakeUpanim'],dirty:true},
 blue:{name:'Knight_Blue',path:'\\Art\\Sprites\\MiniGames\\MrKnight_Blue.spr',layer:-20000,visible:0,groups:['Blue1still','Blue2still','Blue3still'],dirty:false},
 rock:{name:'MrKnight_Rock',path:'\\Art\\Sprites\\MiniGames\\Rock.spr',layer:-30000,visible:1,group:'RockBtnstill',choice:1},
 paper:{name:'MrKnight_Paper',path:'\\Art\\Sprites\\MiniGames\\Paper.spr',layer:-30000,visible:1,group:'PaperBtnstill',choice:2},
 scissor:{name:'MrKnight_Scissor',path:'\\Art\\Sprites\\MiniGames\\Scissor.spr',layer:-30000,visible:1,group:'ScissorBtnstill',choice:3},
 red:{name:'Knight_Red',path:'\\Art\\Sprites\\MiniGames\\MrKnight_Red.spr',layer:-20000,visible:0,groups:['Red1still','Red2still','Red3still'],dirty:false},
 scoreboard:{name:'Knight_Scoreboard',path:'\\Art\\Sprites\\MiniGames\\MrKnight_Scoreboard.spr',layer:-30000,visible:1,group:'backgroundstill'},
});
export const NATIVE_MR_KNIGHT_CHILD_ROWS=INIT;
const projected=new WeakMap();
export function nativeMrKnightChildView(raw,kind){const h=nativeRuntimeMemoryFor(raw);if(!tables[kind]||!h||h.bytes(h.owner(raw)).length!==SIZE)throw Error('Native Mr Knight child requires its exact allocation and kind.');const actor=createNativeActorStorage(h,h.owner(raw),'alpo');if(projected.has(actor)&&projected.get(actor)!==kind)throw Error('Native Mr Knight child cannot change class projection.');
 if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),s=actor.execution;v.pointers.add(0x3c60);v.pointers.delete(0x3c64);const tail=v.record(0x3c60,8);
  Object.defineProperty(s,'field3c60',{configurable:true,get:()=>tail.field0,set:x=>{tail.field0=x;}});
  Object.defineProperty(s,'flag3c64',{configurable:true,get:()=>tail.flag4,set:x=>{tail.flag4=x;}});
  for(const o of[HEAD,HEAD+4,HEAD+8])v.pointers.add(o);v.embed(s,'field'+HEAD.toString(16),v.record(HEAD,12));projected.set(actor,kind);}
 if(raw instanceof Uint8Array&&!raw.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,k,Object.getOwnPropertyDescriptor(actor,k));return actor;}
export function createNativeMrKnightChildren(world){
 const fail=x=>{throw Error('Native Mr Knight children require '+x+'.');},nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then||r?.next)fail('synchronous '+n);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);
 const kindOf=actor=>{const kind=nativeMrKnightChildKind((actor.execution??actor).field0);if(!kind)fail('canonical child root');return kind;};
 function frame(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeMrKnightChildStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function scoped(actor,n,body){const f=frame(actor,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function publish(s,t){const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Mr Knight child allocation failed.'),{nativeCode:state.code});}
 // Constructors (game, vb): the game at +3c60, +3c64 visible (Blue and Red hidden), +3665/+3667/+3668/+3669 clear.
 function construct(kind,raw,game,virtualBase=1){const actor=nativeMrKnightChildView(raw,kind),s=actor.execution,t=tables[kind],f=frame(actor,8),local=f.v.record(0,8);local.field0=0;f.h.writePointer(f.raw,4,actor);
  try{if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;local.field0=1;const head=s['field'+HEAD.toString(16)];head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}createNativeAlpoConstruction(actor,world).construct(0);publish(s,t);
   s.field3c60=game;s.flag3c64=INIT[kind].visible;for(const o of[0x3665,0x3667,0x3668,0x3669])s['flag'+o.toString(16)]=0;
   f.release();return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(local.field0&1)createNativeReferenceHeadDestruction(world).destroy(s['field'+HEAD.toString(16)]);f.release();}throw e;}}
 const clone=library=>nil(library)?null:use('cloneNativeMrKnightChildLibrary',x=>createNativeResourceLibrary(world).clone(x),library);
 // Inits (id, library): the library cloned first, LoadInfo, the strip, AddAlpo, MoveAlpoToHere, the layer kept; no group yet.
 function initialize(raw,id,library=null,kind=kindOf(raw)){const actor=nativeMrKnightChildView(raw,kind),s=actor.execution,d=INIT[kind];
  return scoped(actor,0x434,f=>{let pending=null;try{
   s.field4=clone(library);
   const table=s.field0,info=createNativeBreedLoadInfo(world).construct(f.h.bytes(f.raw,4,0x430),id,d.name);invoke(actor,table,0x1f4,info,4);
   pending=allocate(0x150);f.h.writePointer(f.raw,0,pending);const film=use('constructNativeMrKnightChildFilm',(r,l)=>films.construct(r,l),pending,s.field4);pending=null;s.field3c24=film;
   use('loadNativeMrKnightChildFilm',(v,p)=>films.load(v,p),film,d.path);
   use('registerNativeMrKnightChild',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
   use('moveNativeMrKnightChildHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor); //Oberon::MoveAlpoToHere 4cdec0
   s.field3b6c=d.layer;s.flag3b78=1;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)call('freeNativePetConstruction',pending);throw e;}});}
 // PlayAnim: (Arm, ArmHead, Head: the old rectangle dirtied), Reset, PushGroup, the group's bounds, +2c, +1f8.
 function play(raw,index=0){const kind=kindOf(raw),actor=nativeMrKnightChildView(raw,kind),s=actor.execution,d=INIT[kind];return scoped(actor,0x10,f=>{
  const name=d.groups?d.groups[index]:d.group;if(name===undefined)fail('a group index the original table holds');
  if(d.dirty)invoke(actor,s.field0,0x48,invoke(actor,s.field0,0x28),1);
  playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,name);const rect=frames.namedRectangle(s.field3c24,f.v.record(0,16),name);invoke(actor,s.field0,0x2c,rect);invoke(actor,s.field0,0x1f8);});}
 // 58f0b0, the game's choice (a direct call): +42b4 = 1, +42c4 = the choice.
 function choose(game,value){const b=nativeRuntimeMemoryFor(game).bytes(game,0x42b4,0x14);b[0]=1;new DataView(b.buffer,b.byteOffset,0x14).setInt32(0x10,value|0,true);}
 // Rock/Paper/Scissor Host +0: AlpoSprite::RunClicks, then a fresh press inside +28 with nothing
 // grabbed (+21c), nothing held (66a094) or captured (66a0a4) chooses 1, 2 or 3.
 function clicks(host,baseInput){const kind=kindOf(host),actor=nativeMrKnightChildView(host,kind),s=actor.execution,choice=INIT[kind].choice;if(!choice)fail('a Rock, Paper or Scissor receiver');baseInput(actor);
  if(!nil(invoke(actor,s.field0,0x21c))||!nil(world.global66a088.fieldc)||!nil(world.global66a098.fieldc))return;
  const m=call('getShlGlobals');if(!(m.flag2da&255)||(m.flag2db&255))return;
  const rect=invoke(actor,s.field0,0x28),x=m.field2f8,y=m.field2fc;
  if(x>=rect.field0&&x<rect.field8&&y>=rect.field4&&y<rect.fieldc)choose(s.field3c60,choice);}
 const draw=(actor,args)=>use('drawNativeMrKnightChild',(a,...v)=>createNativeToyDrawing(world).drawAlpo(a,...v),actor,...args);
 function* hostUpdateTask(raw,table,runAlpo){const kind=Object.keys(tables).find(k=>tables[k].host===table);if(!kind)fail('canonical captured Host table');const actor=nativeMrKnightChildView(raw,kind);
  yield* runAlpo(actor);invoke(actor,actor.execution.field0,0x1f8);} //58bd00
 function invoke(raw,table,slot,...args){if(world.invokeNativeMrKnightChildVirtual!==undefined)return call('invokeNativeMrKnightChildVirtual',raw,table,slot,...args);const kind=nativeMrKnightChildKind(table);if(!kind)return call('invokeUnknownNativeMrKnightChildVirtual',raw,table,slot,...args);const actor=nativeMrKnightChildView(raw,kind),s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0],kind);
  if(slot===0x74){if(nil(s.field3c24)||!(s.flag3c64&255))return;return draw(actor,args);} //58cc20
  if(slot===0x2d8){s.flag3c64=Number(args[0])&255;return;} //58cb70
  if(slot===0x188)return 0xd1; //584210
  if(slot===0x278||slot===0x1ac)return;
  if(slot===0x21c)return s.field3c38; //420960
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args);
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  return call('invokeUnknownNativeMrKnightChildVirtual',actor,table,slot,...args);}
 function destroy(raw,kind=kindOf(raw)){const actor=nativeMrKnightChildView(raw,kind);publish(actor.execution,tables[kind]);createNativeAlpoDestruction(world).destroy(actor);}
 function deleteActor(raw,flags=1,kind=kindOf(raw)){const actor=nativeMrKnightChildView(raw,kind);destroy(actor,kind);createNativeReferenceHeadDestruction(world).destroy(actor.execution['field'+HEAD.toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,initialize,invoke,destroy,deleteActor,play,choose,clicks,hostUpdateTask};
}
for(const kind of Object.keys(tables))registerNativeScenePropModule('knight'+kind,{view:raw=>nativeMrKnightChildView(raw,kind),factory:world=>{const api=createNativeMrKnightChildren(world);return{...api,deleteActor:(a,f)=>api.deleteActor(a,f,kind)};}});
