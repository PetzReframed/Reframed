import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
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
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeSpriteBoundary} from './native-sprite-boundary.js';
import {createNativeAreaLedgeRegistration} from './native-area-ledge-registration.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {setNativeAlpoHolder,setNativeAlpoVelocity,createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAlpoDropTargets} from './native-alpo-drop-targets.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';

// MG_ObstacleCourse (type 1, the AsianTemple monkey's obstacle course) children from Petz 5.exe.
// Rows: root, Host, sound member, head, vbtable, Host vbtable, allocation size, head offset and
// the pointer slots of the class tail. Constructor / deleting wrapper / destructor / Init:
// Sprite_Monkey 5848a0/584970/5849a0/5849e0 (Draw 584b40, Host +8 584b20, Frown 584b90, Grin 584bf0),
// Sprite_SelectorButton 584d50/584e60/584e90/584ed0 (+2dc 584e50, +188 584e40, Draw 585620,
// Host +0 585080, Host +8 5851c0), Sprite_ObstacleCourseSelector 5851f0/585310/585340/585460
// (+2dc 5853e0, +2e0 585440, Draw 585620, Host +0 585650, Host +8 5856d0), Sprite_Bridge
// 582d30/582e40/582e70/582f10 (Host +8 583230), Sprite_Pause_Table 585e00/585f20/585f50/585fe0
// (Host +8 586290), Sprite_OC_Hoop 5858a0/585990/5859c0/+2e0 585a60 (+2d8 585bb0, +2dc 585b90,
// Host +8 585b60), Sprite_Slalom 5868b0/5869d0/586a00/586aa0 (586c80, 586da0, Host +8 586e90,
// Draw 4cfdc0 RET 0x10) and Sprite_Slalom_Pole 5865e0/5866d0/586700/586740 (Host +8 588590, a jump
// to AlpoSprite::RunUpdate). Host +0 is AlpoSprite::RunClicks (5885a0 jumps to 4a7070) except for
// the button and the selector. The two jump obstacles (Sprite_Jump 583980 with three
// Sprite_TripleJump_Hurdle 583610, Sprite_LongJump 584470 with Sprite_LongJumpStart/End
// 583df0/584130) are made only for choices 4 and 5, which no button offers; they are not ported.
const t=address=>Object.freeze({address}),rows={
 monkey:[0x5c0cf8,0x5c0cc4,0x5c0cb4,0x5c0ca4,0x5c0fdc,0x5c0fd4,0x3c6c,0x3c60,[]],
 button:[0x5c1060,0x5c102c,0x5c101c,0x5c100c,0x5c1348,0x5c1340,0x3c8c,0x3c80,[0x3c60]],
 selector:[0x5c13a8,0x5c1374,0x5c1364,0x5c1354,0x5c1694,0x5c168c,0x3ca4,0x3c98,[0x3c60,0x3c64,0x3c68,0x3c6c,0x3c70]],
 bridge:[0x5bf8d8,0x5bf8a4,0x5bf894,0x5bf884,0x5bfbbc,0x5bfbb4,0x3cc4,0x3cb8,[0x3c60,0x3c64,0x3c68,0x3cb4]],
 table:[0x5c1a88,0x5c1a54,0x5c1a44,0x5c1a34,0x5c1d6c,0x5c1d64,0x3ca4,0x3c98,[0x3c64,0x3c68,0x3c6c,0x3c70]],
 hoop:[0x5c1718,0x5c16e4,0x5c16d4,0x5c16c4,0x5c1a04,0x5c19fc,0x3c7c,0x3c70,[0x3c60,0x3c64,0x3c6c]],
 slalom:[0x5c2134,0x5c2100,0x5c20f0,0x5c20e0,0x5c2418,0x5c2410,0x3ccc,0x3cc0,[0x3c64,0x3c68,0x3c6c,0x3c70,0x3c74,0x3c78]],
 pole:[0x5c1df0,0x5c1dbc,0x5c1dac,0x5c1d9c,0x5c20d4,0x5c20cc,0x3c7c,0x3c70,[0x3c60,0x3c64]],
},byTable=new WeakMap(),byHost=new WeakMap(),tables={};
for(const[k,r]of Object.entries(rows)){const[root,host,member,head,vb,hostVb,size,headOffset,pointers]=r;const table=Object.freeze({root:t(root),host:t(host),member:t(member),head:t(head),vb:Object.freeze({address:vb,field0:-0x130,field4:headOffset-0x130}),hostVb:Object.freeze({address:hostVb,field0:-4,field4:headOffset-0x3434}),size,headOffset,pointers:Object.freeze(pointers)});tables[k]=table;byTable.set(table.root,k);byHost.set(table.host,k);registerNativeScenePropTables('oc'+k,table.root,table.host);}
export const NATIVE_OBSTACLE_COURSE_CHILD_TABLES=Object.freeze(tables);
export const nativeObstacleCourseChildKind=table=>byTable.get(table)??null;
const projected=new WeakMap();
export function nativeObstacleCourseChildView(raw,kind){const c=tables[kind],h=nativeRuntimeMemoryFor(raw);if(!c||!h||h.bytes(h.owner(raw)).length!==c.size)throw Error('Native obstacle course child requires its exact allocation and kind.');const actor=createNativeActorStorage(h,h.owner(raw),'alpo');if(projected.has(actor)&&projected.get(actor)!==kind)throw Error('Native obstacle course child cannot change class projection.');
 if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),s=actor.execution;for(let o=0x3c60;o<c.headOffset;o+=4)v.pointers.delete(o);for(const o of c.pointers)v.pointers.add(o);const tail=c.headOffset>0x3c60?v.record(0x3c60,c.headOffset-0x3c60):null; //the monkey has no tail: its head is at +3c60
  for(let o=0x3c60;o<c.headOffset;o+=4)Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>tail['field'+(o-0x3c60).toString(16)],set:x=>{tail['field'+(o-0x3c60).toString(16)]=x;}});
  for(let o=0x3c60;o<c.headOffset;o++)Object.defineProperty(s,'flag'+o.toString(16),{configurable:true,get:()=>tail['flag'+(o-0x3c60).toString(16)],set:x=>{tail['flag'+(o-0x3c60).toString(16)]=x;}});
  for(const o of[c.headOffset,c.headOffset+4,c.headOffset+8])v.pointers.add(o);v.embed(s,'field'+c.headOffset.toString(16),v.record(c.headOffset,12));projected.set(actor,kind);}
 if(raw instanceof Uint8Array&&!raw.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,k,Object.getOwnPropertyDescriptor(actor,k));return actor;}
const OBSTACLE='\\Art\\Sprites\\MiniGames\\Obstacle_Course.spr'; //654568
// SelectorButton Init 584ed0: art and group by button index (654cd0, 654ce0).
export const NATIVE_OBSTACLE_COURSE_BUTTONS=Object.freeze([['OC_BridgeButton.spr','bridgestill'],['OC_Poles_Button.spr','polesstill'],['OC_Table_Button.spr','stoptablestill'],['OC_Hoop_Button.spr','hoopstill']]);
// Selector RunClicks 585650: a press in [8,75)x[10,100) (the background's corner) loses the game.
export const NATIVE_OBSTACLE_COURSE_QUIT=Object.freeze([8,10,75,100]);
const GOLD_HOOP='\\Resource\\Toyz\\Gold Hoop.toy'; //585a94: "%s%s%s" \Resource\Toyz\ Gold Hoop .toy
const ACTION_JUMP_THROUGH_HOOP=0x20e; //PlanJumpThroughHoop's action, read from the pet's +4b30
const word=(h,raw,offset)=>{const b=h.bytes(raw,offset,2);return b[0]|(b[1]<<8);};
const otherPetMarks=new WeakMap(); //port addition: obstacle -> (pet -> marks), see petMarks
export function createNativeObstacleCourseChildren(world){
 const fail=x=>{throw Error('Native obstacle course children require '+x+'.');},nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then||r?.next)fail('synchronous '+n);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world),T=tables;
 const kindOf=actor=>{const kind=nativeObstacleCourseChildKind((actor.execution??actor).field0);if(!kind)fail('canonical child root');return kind;};
 function frame(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeObstacleCourseChildStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function scoped(actor,n,body){const f=frame(actor,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function publish(s,c){const vb=s.field130;s.field0=c.root;s.field3430.field0=c.host;s.field364c.field0=c.member;s['field'+(vb.field4+0x130).toString(16)].field0=c.head;}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native obstacle course child allocation failed.'),{nativeCode:state.code});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 const flags=(s,values)=>{for(const[o,v]of values)s['flag'+o.toString(16)]=v;};
 const zero=(actor,offset,n)=>nativeRuntimeMemoryFor(actor).bytes(actor,offset,n).fill(0);
 const localTime=(actor,offset)=>call('getLocalTime',nativeRuntimeMemoryFor(actor).bytes(actor,offset,16)); //GetLocalTime (5a7194)
 const v=(a,slot,...args)=>invoke(a,(a.execution??a).field0,slot,...args);
 const dirty=a=>v(a,0x48,v(a,0x28),1);
 const shell=()=>call('getShlGlobals');
 const game=()=>{const m=nativeScenePropModule('ocgame');if(!m)fail('the obstacle course game module');return m.factory(world);};
 const gameCall=(g,address,...args)=>game().call(g,address,...args);
 // Constructors in the original stack order; vb is the hidden final flag.
 function construct(kind,raw,a=null,b=null,c=null,virtualBase=1){const actor=nativeObstacleCourseChildView(raw,kind),s=actor.execution,d=T[kind],f=frame(actor,8),local=f.v.record(0,8);local.field0=0;f.h.writePointer(f.raw,4,actor);
  try{if(virtualBase!==0){s.field130=d.vb;s.field3434=d.hostVb;local.field0=1;const head=s['field'+d.headOffset.toString(16)];head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}createNativeAlpoConstruction(actor,world).construct(0);publish(s,d);
   if(kind==='monkey')flags(s,[[0x3665,0],[0x3667,0],[0x3668,0],[0x3669,0]]); //5848a0(vb)
   else if(kind==='button'){flags(s,[[0x3665,0],[0x3667,0],[0x3668,0],[0x3669,0],[0x366a,0]]);s.flag3c78=0;s.field3c60=a;s.field3c74=-1;localTime(actor,0x3c64);} //584d50(selector, vb)
   else if(kind==='selector'){s.flag3c79=0;s.flag3c7a=0;s.field3c7c=-1;s.flag3c78=0;s.field3c74=4;for(const o of[0x3c64,0x3c68,0x3c6c,0x3c70])s['field'+o.toString(16)]=null;s.field3c90=0;zero(actor,0x3c94,2);flags(s,[[0x3665,0],[0x3667,0],[0x3668,0],[0x3669,0],[0x366a,0]]);s.field3c60=a;} //5851f0(game, vb)
   else if(kind==='bridge'){s.field3c68=b;s.field3c6c=c;s.field3c60=a;s.field3cb4=null;flags(s,[[0x3665,0],[0x3667,0],[0x3668,1]]);zero(actor,0x3c70,0x44);} //582d30(area, game, index, vb)
   else if(kind==='table'){s.field3c70=b;s.field3c64=a;s.field3c6c=null;s.field3c68=null;s.flag3c94=0;s.field3c60=c;zero(actor,0x3c74,0x20);flags(s,[[0x3665,0],[0x3667,0],[0x3668,1]]);} //585e00(area, game, index, vb)
   else if(kind==='hoop'){s.field3c64=b;s.field3c68=c;s.field3c60=a;flags(s,[[0x3665,0],[0x3667,0],[0x3668,1]]);s.field3c6c=null;world.global66b978=0;} //5858a0(area, game, index, vb)
   else if(kind==='slalom'){s.field3c74=a;s.field3c64=b;s.field3c60=c;flags(s,[[0x3665,0],[0x3667,0],[0x3668,0]]);s.field3c68=null;s.field3c6c=null;s.field3c70=null;s.field3c78=null;zero(actor,0x3c7c,0x44);} //5868b0(area, game, index, vb)
   else if(kind==='pole'){s.field3c68=b;s.field3c60=c;s.field3c64=a;flags(s,[[0x3665,0],[0x3667,0],[0x3668,1],[0x3669,0]]);} //5865e0(area, index, slalom, vb)
   f.release();return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(local.field0&1)createNativeReferenceHeadDestruction(world).destroy(s['field'+d.headOffset.toString(16)]);f.release();}throw e;}}
 const clone=library=>nil(library)?null:use('cloneNativeObstacleCourseChildLibrary',x=>createNativeResourceLibrary(world).clone(x),library);
 const info=(actor,f,id,name)=>{const i=createNativeBreedLoadInfo(world).construct(f.h.bytes(f.raw,0x10,0x430),id,name);v(actor,0x1f4,i,4);};
 function film(actor,f,path){const s=actor.execution;let pending=allocate(0x150);f.h.writePointer(f.raw,0,pending);try{s.field3c24=use('constructNativeObstacleCourseChildFilm',(r,l)=>films.construct(r,l),pending,s.field4);pending=null;}catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)free(pending);throw e;}use('loadNativeObstacleCourseChildFilm',(x,p)=>films.load(x,p),s.field3c24,path);}
 const admit=actor=>{use('registerNativeObstacleCourseChild',a=>createNativePetUtilitySprites(a,world).register(a),actor);use('moveNativeObstacleCourseChildHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor);}; //Oberon::AddAlpo 4cdca0, MoveAlpoToHere 4cdec0
 const layer=(s,value)=>{s.field3b6c=value;s.flag3b78=1;};
 // Reset, PushGroup, the group's bounds (4391e0) moved by (dx, dy), +2c.
 function pose(actor,f,group,dx=0,dy=0){const s=actor.execution;playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group);const r=frames.namedRectangle(s.field3c24,f.v.record(0x440,16),group);r.field0=(r.field0+dx)|0;r.field8=(r.field8+dx)|0;r.field4=(r.field4+dy)|0;r.fieldc=(r.fieldc+dy)|0;v(actor,0x2c,r);return r;}
 // The Area's pets (41b990 with PetzMatch) into a vector allocated first (PetzNew(0)); `before` runs
 // between that allocation and the query, as in the Inits; the vector is freed after the body.
 function pets(actor,body,before=null){return scoped(actor,0x1c,f=>{for(const o of[0,0xc,0x10,0x14])f.v.pointers.add(o);const list=f.v.record(0,12),predicate=f.v.record(0xc,16),output=createNativeWorldFrameOutput(world);list.field0=null;list.field4=0;list.field8=0;let allocated=false,constructed=false;
  const release=()=>{allocated=false;free(list.field0);};
  try{list.field0=allocate(0);allocated=true;before?.();
   output.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;constructed=true;createNativeSceneCandidateQuery(world).query(world.global66a820,list,predicate,0);constructed=false;output.destroyPredicate(predicate);for(const o of[0xc,0x10,0x14])f.v.pointers.delete(o);
   const first=()=>{if(list.field4<1)fail('a pet in the vector the original reads (its first element is uninitialized when the Area has none)');return f.h.readPointer(list.field0,0);};
   const r=body(list,first);release();return r;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(constructed)output.destroyPredicate(predicate);if(allocated)release();}throw e;}});}
 // Port addition, not in the original (mini-games with several pets): the bridge, table and slalom
 // follow one pet, the first listed at their Init, and fail with any other pet count or pet. With
 // more pets, or another pet alone, every listed pet runs the obstacle on its own marks and any one
 // finishing it passes: the Init pet keeps its marks in the obstacle's own fields as the original
 // does, the other pets' marks are kept in otherPetMarks. Only an empty room still fails.
 function petMarks(actor,pet){let m=otherPetMarks.get(actor);if(!m)otherPetMarks.set(actor,m=new Map());let r=m.get(pet);if(!r)m.set(pet,r={flags:[0,0,0,0],on:0,time:new Uint8Array(16)});return r;}
 const listedPets=(actor,list)=>{const h=nativeRuntimeMemoryFor(actor),out=[];for(let i=0;i<list.field4;i++)out.push(h.readPointer(list.field0,i*4));return out;};
 const ledgeOf=pet=>{nativeActorRecordViews(nativeRuntimeMemoryFor(pet),pet).pointers.add(0x367c);return pet.execution.field367c;}; //the pet's ledge (+367c) is a pointer slot, as physics declares it
 const point=pet=>createNativeFramePointVirtuals(world).invoke(pet,pet.execution.field0,0x34);
 const inside=(p,r)=>p.x>=r[0]&&p.x<r[2]&&p.y>=r[1]&&p.y<r[3];
 const rectAt=(s,offset)=>[s['field'+offset.toString(16)],s['field'+(offset+4).toString(16)],s['field'+(offset+8).toString(16)],s['field'+(offset+12).toString(16)]];
 function makeLedge(actor,area,key){return scoped(actor,0x10,f=>{const own=v(actor,0x28),copy=f.v.record(0,16);copy.field0=own.field0;copy.field4=own.field4;copy.field8=own.field8;copy.fieldc=own.fieldc;const p=allocate(0x30);let pending=true;try{const b=createNativeSpriteBoundary(world).construct(p,copy,1,1);pending=false;actor.execution[key]=b;createNativeSpriteBoundary(world).setRectangle(b,copy);createNativeAreaLedgeRegistration(world).add(area,b);}catch(e){if(Number.isInteger(e?.nativeCode)&&pending)free(p);throw e;}});} //Ledge::Ledge 4c6b50 (rect, 1, 1), SetBounds 4c6cc0, Area::AddLedge 4ae2e0
 // Inits (+2d8; the hoop's is +2e0).
 function initialize(raw,id,library=null,index=0,kind=kindOf(raw)){const actor=nativeObstacleCourseChildView(raw,kind),s=actor.execution;
  if(kind==='monkey')return scoped(actor,0x450,f=>{info(actor,f,id,'Monkey');s.field4=clone(library);film(actor,f,'\\Art\\Sprites\\MiniGames\\Monkey.spr');admit(actor);layer(s,-40000);shell();pose(actor,f,'WakeUpAnim');v(actor,0x1f8);}); //5849e0
  if(kind==='button')return scoped(actor,0x450,f=>{const[art,group]=NATIVE_OBSTACLE_COURSE_BUTTONS[index]??fail('a button index the original tables hold');localTime(actor,0x3c64);s.field3c74=index;const sel=s.field3c60;v(sel,0x28); //584ed0
   info(actor,f,id,'ObstacleCourseSelectorButton');s.field4=clone(library);film(actor,f,'\\Art\\Sprites\\MiniGames\\'+art);playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group);s.field3c24.field112=0;admit(actor);
   const r=frames.namedRectangle(s.field3c24,f.v.record(0x440,16),group);v(actor,0x2c,r);layer(s,-20000);v(actor,0x1f8);});
  if(kind==='selector')return scoped(actor,0x450,f=>{info(actor,f,id,'ObstacleCourseSelector');s.field4=clone(s.field4);film(actor,f,'\\Art\\Sprites\\MiniGames\\OC_Selector_Bkgd.spr');admit(actor); //585460: its own (empty) +4 is cloned, not the argument
   playback.reset(s.field3c24,0);s.field3c24.field112=0;const own=v(actor,0x28),r=f.v.record(0x440,16);r.field0=own.field0;r.field8=own.field8;r.field4=own.field4;r.fieldc=own.fieldc;v(actor,0x2c,r);layer(s,-30000);v(actor,0x1f8);
   for(let i=0;i<4;i++){let pending=allocate(0x3c8c);f.h.writePointer(f.raw,4,pending);try{const b=construct('button',pending,actor);pending=null;s['field'+(0x3c64+i*4).toString(16)]=b;}catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)free(pending);throw e;}const b=s['field'+(0x3c64+i*4).toString(16)];v(b,0x2d8,call('mapNativeLoadInfoId',4000),library,i);}
   s.flag3c79=1;});
  if(kind==='bridge')return pets(actor,(_list,first)=>{s.field3cb4=first(); //582f10
   const q=v(actor,0x28),left=q.field0,top=q.field4,w=(q.field8-left)|0,step=Math.trunc(((w%4)+w)/4);let x=left; //the four quarters above the deck, 200 high
   for(let i=0;i<4;i++){const o=0x3c74+i*16;s['field'+o.toString(16)]=x;x=(x+step)|0;s['field'+(o+4).toString(16)]=(top-200)|0;s['field'+(o+8).toString(16)]=x;s['field'+(o+12).toString(16)]=top;}},
   ()=>scoped(actor,0x450,f=>{info(actor,f,id,'Bridge');s.field4=clone(library);film(actor,f,OBSTACLE);admit(actor);layer(s,-40000);playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,'Bridgestill');shell();
   const r=frames.namedRectangle(s.field3c24,f.v.record(0x440,16),'Bridgestill'),dx=(0x200-Math.trunc(((r.field8-r.field0)|0)/2))|0;r.field0=(r.field0+dx)|0;r.field8=(r.field8+dx)|0;r.field4=(r.field4+500)|0;r.fieldc=(r.fieldc+500)|0;v(actor,0x2c,r);v(actor,0x1f8);
   if(!nil(s.field3c60))makeLedge(actor,s.field3c60,'field3c64');}));
  if(kind==='table')return pets(actor,(_list,first)=>{s.field3c6c=first();},()=>scoped(actor,0x450,f=>{info(actor,f,id,'PauseTable');s.field4=clone(library);admit(actor);film(actor,f,OBSTACLE);layer(s,-40000);playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,'PauseTablestill');shell(); //585fe0
   const r=frames.namedRectangle(s.field3c24,f.v.record(0x440,16),'PauseTablestill');r.field0=(r.field0+350)|0;r.field8=(r.field8+350)|0;r.field4=(r.field4+450)|0;r.fieldc=(r.fieldc+450)|0;v(actor,0x2c,r);v(actor,0x1f8);
   if(!nil(s.field3c64))makeLedge(actor,s.field3c64,'field3c68');}));
  if(kind==='hoop')return scoped(actor,0x840,f=>{world.global66b978=0;info(actor,f,id,'Hoop'); //585a60: no film; the Gold Hoop toy at (512,600)
   const toy=loadToy(f.h,Uint8Array.from(GOLD_HOOP+'\0',c=>c.charCodeAt(0)));s.field3c6c=toy;admit(actor);
   if(!nil(s.field3c6c)){toyVirtual(s.field3c6c,0x2d8,1,0);toyVirtual(s.field3c6c,0x38,f.v.record(0,8),0x200,0x258);s.field3c6c.execution.flag365d=0;use('moveNativeObstacleCourseToyToArea',(x,area)=>createNativeSceneMembership(world).moveToArea(world.global66a810,x,area,-1),s.field3c6c,s.field3c60);}}); //Area +14 Host::MoveAlpoInside 4c1c60 (Oberon::MoveAlpoToHost 4cdf00, index -1)
  if(kind==='slalom')return pets(actor,(_list,first)=>scoped(actor,0x450,f=>{s.field3c78=first();admit(actor);info(actor,f,id,'SpriteSlalomController');s.field4=clone(s.field4);gates(actor);}), //586aa0: three poles, the pet, then itself (its own empty +4 cloned)
   ()=>scoped(actor,4,f=>{for(let i=0;i<3;i++){let pending=allocate(0x3c7c);f.h.writePointer(f.raw,0,pending);const key='field'+(0x3c68+i*4).toString(16);try{s[key]=construct('pole',pending,s.field3c74,i,actor);pending=null;}catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)free(pending);throw e;}v(s[key],0x2d8,call('mapNativeLoadInfoId',4000),library);}}));
  if(kind==='pole')return scoped(actor,0x450,f=>{info(actor,f,id,'SlalomPole');s.field4=clone(library);film(actor,f,OBSTACLE);admit(actor);layer(s,-40000);playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,'Polestill');shell(); //586740
   const r=frames.namedRectangle(s.field3c24,f.v.record(0x440,16),'Polestill'),dx=Math.imul((s.field3c68+1)|0,250);r.field0=(r.field0+dx)|0;r.field8=(r.field8+dx)|0;r.field4=(r.field4+400)|0;r.fieldc=(r.fieldc+400)|0;v(actor,0x2c,r);v(actor,0x1f8);});
  fail('an Init the class has');}
 // Gold Hoop download (DLLNew 463600, __RTDynamicCast XDownload -> ToySprite) and its virtuals.
 function loadToy(h,path){const loaded=world.loadNativeObstacleCourseToy===undefined?createNativeDownloadLoading(world,h).load(2,path,0):call('loadNativeObstacleCourseToy',2,path,0);if(nil(loaded))return null;
  const captured=loaded?.execution?.field0??loaded?.field0;if(world.castNativeHostToyDownload===undefined&&(nativeFamilyRoomToyKind(captured)||nativeAdoptionBallKind(captured)||nativeStarterToyKind(captured)))return loaded;
  return call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');}
 function toyVirtual(toy,slot,...args){const table=toy.execution.field0;if(world.invokeNativeObstacleCourseToyVirtual!==undefined)return call('invokeNativeObstacleCourseToyVirtual',toy,table,slot,...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(toy,world).setDrawPoint(...args);return createNativeAdoptionStarterToyInitialization(world).invoke(toy,table,slot,...args);}
 // Slalom 586da0: four gates from the poles' rectangles, 50 high above the first pole's bottom.
 function gates(actor){const s=actor.execution,p=i=>s['field'+(0x3c68+i*4).toString(16)],r=i=>v(p(i),0x28),bottom=r(0).fieldc,top=(bottom-50)|0,set=(o,a,b,c,d)=>{s['field'+o.toString(16)]=a;s['field'+(o+4).toString(16)]=b;s['field'+(o+8).toString(16)]=c;s['field'+(o+12).toString(16)]=d;};
  const l0=r(0).field0;set(0x3c80,0,top,(l0-5)|0,bottom);
  const l1=r(1).field0,m0=r(0).field0;s.field3c94=top;s.field3c98=(l1-5)|0;s.field3c90=(m0+5)|0;s.field3c9c=bottom;
  const l2=r(2).field0,m1=r(1).field0;s.field3ca4=top;s.field3ca8=(l2-5)|0;s.field3ca0=(m1+5)|0;s.field3cac=bottom;
  const m2=r(2).field0;s.field3cbc=bottom;s.field3cb4=top;s.field3cb0=(m2+5)|0;s.field3cb8=0x400;}
 // Monkey 584b90 / 584bf0.
 function monkeyPlay(raw,group){const actor=nativeObstacleCourseChildView(raw,'monkey');return scoped(actor,0x450,f=>{pose(actor,f,group);v(actor,0x1f8);});}
 const frown=raw=>monkeyPlay(raw,'FrownAnim'),grin=raw=>monkeyPlay(raw,'GrinAnim');
 // Selector +2dc 5853e0: finished buttons take the opposite visibility; +2e0 585440.
 function selectorVisible(actor,value){const s=actor.execution,on=Number(value)&255;s.flag3c78=on;for(let i=0;i<s.field3c74;i++){const b=s['field'+(0x3c64+i*4).toString(16)];v(b,0x2dc,(s['flag'+(0x3c90+i).toString(16)]&255)?Number(on===0):on);}}
 function selectorDone(actor,index){const s=actor.execution;s['flag'+((0x3c90+(index|0))>>>0).toString(16)]=1;v(actor,0x2dc,1);}
 // Button Host +0 585080: after AlpoSprite::RunClicks, a visible button takes a press inside it once
 // a second has passed since the first button's Init (66b938, set once), and at most one press per
 // local-clock second (the selector's +3c80 time); with no obstacle running it starts its own.
 function buttonClicks(actor,baseInput){const s=actor.execution,h=nativeRuntimeMemoryFor(actor);baseInput(actor);if(!(s.flag3c78&255))return;
  if(!((world.global66b938??0)&255)){const now=scoped(actor,0x10,f=>{call('getLocalTime',f.h.bytes(f.raw,0,16));return word(f.h,f.raw,12);});let next=(word(h,actor,0x3c70)+1)|0;if(next>59)next=(next-60)|0;if(next>now)return;}
  world.global66b938=1;if(!(s.flag3c78&255))return;if(!(shell().flag2da&255))return;
  const r=v(actor,0x28),left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc,m=shell(),x=m.field2f8,y=m.field2fc;if(x<left||x>=right||y<top||y>=bottom)return;
  const index=s.field3c74,sel=s.field3c60,now=scoped(actor,0x10,f=>{call('getLocalTime',f.h.bytes(f.raw,0,16));return f.h.bytes(f.raw,0,16).slice();}),second=now[12]|(now[13]<<8);
  if(word(h,sel,0x3c8c)===second)return;h.bytes(sel,0x3c80,16).set(now);
  const g=sel.execution.field3c60;if(Number(gameCall(g,0x590240))&255)gameCall(g,0x58fef0,index);dirty(sel);}
 // Selector Host +0 585650: dirty while shown, AlpoSprite::RunClicks, then a press in the quit corner loses.
 function selectorClicks(actor,baseInput){const s=actor.execution;if(s.flag3c78&255)dirty(actor);baseInput(actor);if(!(shell().flag2da&255))return;const m=shell(),x=m.field2f8,y=m.field2fc,[l,tp,r,b]=NATIVE_OBSTACLE_COURSE_QUIT;if(x>=l&&x<r&&y>=tp&&y<b)gameCall(s.field3c60,0x590200,0);}
 function clicks(raw,baseInput){const kind=kindOf(raw),actor=nativeObstacleCourseChildView(raw,kind);if(kind==='button')return buttonClicks(actor,baseInput);if(kind==='selector')return selectorClicks(actor,baseInput);return baseInput(actor);}
 // Bridge 583230: the stored pet, alone in the Area, must cross all four quarters on the bridge's ledge, then leave it.
 function bridgeUpdate(actor){const s=actor.execution;return pets(actor,(list,first)=>{
  if(list.field4>0&&!nil(s.field3cb4)&&(list.field4>1||first()!==s.field3cb4))return bridgeAnyPet(actor,listedPets(actor,list)); //port addition (petMarks)
  if(list.field4!==1||first()!==s.field3cb4){s.field3cb4=null;return gameCall(s.field3c68,0x590200,s.field3c6c);}
  const pet=s.field3cb4;if(ledgeOf(pet)===s.field3c64)for(let i=0;i<4;i++)if(inside(point(pet),rectAt(s,0x3c74+i*16)))s['flag'+(0x3c70+i).toString(16)]=1;
  if(ledgeOf(s.field3cb4)!==s.field3c64){for(let i=0;i<4;i++)if(!(s['flag'+(0x3c70+i).toString(16)]&255))return;gameCall(s.field3c68,0x590170,s.field3c6c);}});}
 // Port addition (petMarks): 583230's body for each listed pet, the Init pet on the bridge's own quarter flags.
 function bridgeAnyPet(actor,list){const s=actor.execution;
  for(const pet of list){const own=pet===s.field3cb4,m=own?null:petMarks(actor,pet).flags,marked=i=>own?s['flag'+(0x3c70+i).toString(16)]&255:m[i],mark=i=>{if(own)s['flag'+(0x3c70+i).toString(16)]=1;else m[i]=1;};
   if(ledgeOf(pet)===s.field3c64)for(let i=0;i<4;i++)if(inside(point(pet),rectAt(s,0x3c74+i*16)))mark(i);
   if(ledgeOf(pet)!==s.field3c64&&[0,1,2,3].every(marked))return gameCall(s.field3c68,0x590170,s.field3c6c);}}
 // Pause Table 586290: the stored pet leaves the table at least 15 local-clock seconds after it got on (minute changes counted, the hour not).
 const tableSeconds=(m1,s1,m2,s2)=>m1===m2?(s2-s1)|0:((Math.imul((m2-m1)|0,60)-s1)+s2)|0;
 function tableUpdate(actor){const s=actor.execution,h=nativeRuntimeMemoryFor(actor);return pets(actor,(list,first)=>{
  if(list.field4>1||(list.field4===1&&first()!==s.field3c6c))return tableAnyPet(actor,listedPets(actor,list)); //port addition (petMarks)
  if(list.field4!==1)return gameCall(s.field3c70,0x590200,s.field3c60);
  const pet=s.field3c6c;if(nil(pet))return;
  if(ledgeOf(pet)!==s.field3c68&&(s.flag3c94&255)){s.flag3c94=0;localTime(actor,0x3c84);const m1=word(h,actor,0x3c7e),m2=word(h,actor,0x3c8e),s1=word(h,actor,0x3c80),s2=word(h,actor,0x3c90);
   const elapsed=m1===m2?(s2-s1)|0:((Math.imul((m2-m1)|0,60)-s1)+s2)|0;if(elapsed>=15)gameCall(s.field3c70,0x590170,s.field3c60);return;}
  if(ledgeOf(pet)===s.field3c68&&!(s.flag3c94&255)){s.flag3c94=1;localTime(actor,0x3c74);}});}
 // Port addition (petMarks): 586290's body for each listed pet, the Init pet on the table's own flag and times.
 function tableAnyPet(actor,list){const s=actor.execution,h=nativeRuntimeMemoryFor(actor);
  for(const pet of list){const own=pet===s.field3c6c,m=own?null:petMarks(actor,pet),on=own?s.flag3c94&255:m.on,onTable=ledgeOf(pet)===s.field3c68;
   if(!onTable&&on){let elapsed;if(own){s.flag3c94=0;localTime(actor,0x3c84);elapsed=tableSeconds(word(h,actor,0x3c7e),word(h,actor,0x3c80),word(h,actor,0x3c8e),word(h,actor,0x3c90));}
    else{m.on=0;const now=new Uint8Array(16);call('getLocalTime',now);elapsed=tableSeconds(m.time[10]|(m.time[11]<<8),m.time[12]|(m.time[13]<<8),now[10]|(now[11]<<8),now[12]|(now[13]<<8));}
    if(elapsed>=15)return gameCall(s.field3c70,0x590170,s.field3c60);continue;}
   if(onTable&&!on){if(own){s.flag3c94=1;localTime(actor,0x3c74);}else{m.on=1;call('getLocalTime',m.time);}}}}
 // OC_Hoop +2d8 585bb0: the one pet's action 0x20e (jumping through a hoop) sets 66b978; any later action passes.
 // Port addition, not in the original: 585bb0 fails unless exactly one pet is in the Area and reads that
 // pet's action; only an empty Area fails here, and any listed pet's 0x20e sets 66b978.
 function hoopCheck(actor){const s=actor.execution;return pets(actor,list=>{if(list.field4===0){gameCall(s.field3c64,0x590200,s.field3c68);return 0;}
  if(listedPets(actor,list).some(pet=>pet.execution.field4b30===ACTION_JUMP_THROUGH_HOOP)){world.global66b978=1;return 0;}return (world.global66b978??0)&255?1:0;});}
 // Slalom 586c80 and 586e90: the stored pet, alone, must pass gates 1 and 2 (between the poles) without gate 0 or 3.
 function slalomPet(actor){const s=actor.execution;return pets(actor,(list,first)=>{if(list.field4===1&&first()===s.field3c78)return 1;
  if(list.field4>0&&!nil(s.field3c78))return listedPets(actor,list); //port addition (petMarks)
  s.field3c78=null;return 0;});}
 // Port addition (petMarks): 586e90's body for each listed pet, the Init pet on the slalom's own gate flags.
 function slalomAnyPet(actor,list){const s=actor.execution;
  for(const pet of list){const own=pet===s.field3c78,m=own?null:petMarks(actor,pet).flags,f=i=>own?s['flag'+(0x3c7c+i).toString(16)]&255:m[i];
   const p=point(pet);for(let i=0;i<4;i++)if(inside(p,rectAt(s,0x3c80+i*16))){if(own)s['flag'+(0x3c7c+i).toString(16)]=1;else m[i]=1;break;}
   if((f(1)||f(2))&&(f(0)||f(3))){if(own){zero(actor,0x3c7c,0x44);gates(actor);}else m.fill(0);continue;}
   if(f(1)&&f(2)&&!f(0)&&!f(3))return gameCall(s.field3c64,0x590170,s.field3c60);}}
 function slalomUpdate(actor){const s=actor.execution,listed=slalomPet(actor);if(Array.isArray(listed))return slalomAnyPet(actor,listed);if(!listed)return gameCall(s.field3c64,0x590200,s.field3c60);
  const p=point(s.field3c78);for(let i=0;i<4;i++)if(inside(p,rectAt(s,0x3c80+i*16))){s['flag'+(0x3c7c+i).toString(16)]=1;break;}
  const f=i=>s['flag'+(0x3c7c+i).toString(16)]&255;
  if((f(1)||f(2))&&(f(0)||f(3))){zero(actor,0x3c7c,0x44);gates(actor);return;}
  if(f(1)&&f(2)&&!f(0)&&!f(3))gameCall(s.field3c64,0x590170,s.field3c60);}
 const draw=(actor,args)=>use('drawNativeObstacleCourseChild',(a,...x)=>createNativeToyDrawing(world).drawAlpo(a,...x),actor,...args);
 function monkeyDraw(actor,args){const s=actor.execution;scoped(actor,0x10,f=>{const r=frames.rectangle(s.field3c24,f.v.record(0,16),(s.field3c24.field112<<16)>>16);v(actor,0x2c,r);});return draw(actor,args);} //584b40
 function selectorUpdate(actor){const s=actor.execution;if(s.flag3c7a&255)return;s.flag3c7a=1;playback.reset(s.field3c24,0);s.field3c24.field112=0; //5856d0: at (0,0) with frame 0's size
  scoped(actor,0x10,f=>{const q=frames.rectangle(s.field3c24,f.v.record(0,16),0),w=(q.field8-q.field0)|0,hgt=(q.fieldc-q.field4)|0;q.field0=0;q.field4=0;q.field8=w;q.fieldc=hgt;v(actor,0x2c,q);});v(actor,0x1f8);}
 function* hostUpdateTask(raw,table,runAlpo){const kind=byHost.get(table);if(!kind)fail('canonical captured Host table');const actor=nativeObstacleCourseChildView(raw,kind),s=actor.execution;
  if(kind==='monkey'){v(actor,0x1f8);yield* runAlpo(actor);return;} //584b20
  if(kind==='button'){if(s.flag3c78&255)dirty(actor);yield* runAlpo(actor);return;} //5851c0
  if(kind==='selector'){yield* runAlpo(actor);selectorUpdate(actor);return;}
  if(kind==='bridge'||kind==='table'){const p=allocate(0);try{yield* runAlpo(actor);if(kind==='bridge')bridgeUpdate(actor);}catch(e){if(Number.isInteger(e?.nativeCode))free(p);throw e;}free(p);if(kind==='table')tableUpdate(actor);return;} //583230 allocates a vector it never uses; 586290 queries into its first vector (the port's pets helper allocates its own)
  if(kind==='hoop'){yield* runAlpo(actor);if(Number(v(actor,0x2d8))&255)v(actor,0x2dc);return;} //585b60
  if(kind==='slalom'){yield* runAlpo(actor);return slalomUpdate(actor);}
  yield* runAlpo(actor);} //Pole 588590
 function invoke(raw,table,slot,...args){if(world.invokeNativeObstacleCourseChildVirtual!==undefined)return call('invokeNativeObstacleCourseChildVirtual',raw,table,slot,...args);const kind=nativeObstacleCourseChildKind(table);if(!kind)return call('invokeUnknownNativeObstacleCourseChildVirtual',raw,table,slot,...args);const actor=nativeObstacleCourseChildView(raw,kind),s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0],kind);
  if(slot===0x74){if(kind==='slalom')return; //4cfdc0
   if(kind==='monkey')return monkeyDraw(actor,args);if((kind==='button'||kind==='selector')&&!(s.flag3c78&255))return;return draw(actor,args);} //585620
  if(slot===0x188)return kind==='button'?0xd4:0xd1; //584e40 / 584210
  if(slot===0x2d8){if(kind==='hoop')return hoopCheck(actor);return initialize(actor,args[0],args[1],args[2],kind);}
  if(slot===0x2dc&&kind==='button'){s.flag3c78=Number(args[0])&255;return;} //584e50
  if(slot===0x2dc&&kind==='selector')return selectorVisible(actor,args[0]);
  if(slot===0x2dc&&kind==='hoop')return gameCall(s.field3c64,0x590170,s.field3c68); //585b90
  if(slot===0x2e0&&kind==='selector')return selectorDone(actor,args[0]);
  if(slot===0x2e0&&kind==='hoop')return initialize(actor,args[0],args[1],0,kind);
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
  // AlpoSprite bodies the classes inherit, reached by the physics of the bridge, table, hoop and slalom (their
  // +3669 keeps AlpoSprite's 1): GetDrawPoint 48d490, GetGrabbed 420710, GetDropped 420740, GetBounced 420770,
  // GetGrabRect 420970, SetGrabbing 4a86e0, SetVelocity 4a89e0, GetAdjective 4206c0, 4206a0, RET 405ce0, clip
  // 4a83a0, PlayFoleySound 4a8ce0, 4a9320, GetDropTest 4a7890, GetIsInside 4a7bb0 and the flag accessors 4205c0..420690.
  if(slot===0x34){const out=args[0],mid=(a,b)=>{const x=(a+b)|0;return((x-(x>>31))|0)>>1;};out.field0=mid(s.field148,s.field140);out.field4=mid(s.field144,s.field14c);return out;}
  if(slot===0x1d0)return !nil(v(actor,0x21c))&&nil(s.field3c48)?1:0;
  if(slot===0x1d4)return nil(v(actor,0x21c))&&!nil(s.field3c48)?1:0;
  if(slot===0x1d8)return s.flag3b9c;
  if(slot===0x228){const r=createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x3bb0,16);return r.field0||r.field8||r.field4||r.fieldc?r:v(actor,0x28);}
  if(slot===0x220)return setNativeAlpoHolder(actor,world,...args);
  if(slot===0x298)return setNativeAlpoVelocity(actor,...args);
  if(slot===0x18c)return s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)];
  if(slot===0x180)return s.field366c;
  if(slot===0x194)return;
  if(slot===0x208)return createNativeAlpoDrawPoint(actor,world).clip();
  if(slot===0x2a8)return createNativeAlpoEventSound(world,invoke).handle(actor,...args);
  if(slot===0x2ac)return createNativeAlpoEventSound(world,invoke).surface(actor);
  if(slot===0x1a4||slot===0x1bc)return createNativeAlpoDropTargets(world,createNativeToyUpdateVirtuals(world)).invoke(actor,table,slot,...args); //GetDropTest 4a7890 reads the dropped sprite's +34 through its own table (the toy dispatcher hands these children back here)
  if(slot===0x15c)return s.flag3662;if(slot===0x170)return s.flag3669;if(slot===0x178)return s.flag366a;
  if(slot===0x148||slot===0x174||slot===0x17c){s[{0x148:'flag365d',0x174:'flag3669',0x17c:'flag366a'}[slot]]=Number(args[0])&255;return;}
  return call('invokeUnknownNativeObstacleCourseChildVirtual',actor,table,slot,...args);}
 // Destructors: the selector deletes its buttons (585340), the slalom its poles (586a00); the bridge
 // (582e70) and table (585f50) remove their ledge from the Area without deleting it; the hoop (5859c0)
 // removes the Gold Hoop from the Area (Host::RemAlpo) without deleting it. Both leaks are corrected below.
 function destroy(raw,kind=kindOf(raw)){const actor=nativeObstacleCourseChildView(raw,kind),s=actor.execution;publish(s,T[kind]);
  if(kind==='selector')for(let i=0;i<4;i++){const key='field'+(0x3c64+i*4).toString(16),b=s[key];if(!nil(b)){v(b,0,1);s[key]=null;}}
  if(kind==='slalom')for(let i=0;i<3;i++){const key='field'+(0x3c68+i*4).toString(16),p=s[key];if(!nil(p)){v(p,0,1);s[key]=null;}s[key]=null;}
  if(kind==='bridge'&&!nil(s.field3c64)){const b=s.field3c64;createNativeAreaLedgeRegistration(world).remove(s.field3c60,b);s.field3c64=null;reclaimAtExit(b);}
  if(kind==='table'&&!nil(s.field3c68)){createNativeAreaLedgeRegistration(world).remove(s.field3c64,s.field3c68);reclaimAtExit(s.field3c68);}
  if(kind==='hoop'&&!nil(s.field3c6c)){const toy=s.field3c6c;
   // Original5859c0 removes even a held toy and orphans it. Preserve its current
   // owner (Area for cursor holding, pet Host for carrying); normal owner cleanup applies.
   if(nil(toy.execution.field3c38)){use('removeNativeObstacleCourseToyFromArea',(area,x)=>createNativeSceneMembership(world).remove(area,x),s.field3c60,toy);s.field3c6c=null;
    use('deleteNativeObstacleCourseToy',x=>createNativeActorDeletion(world).invoke(x,x.execution.field0,0,1),toy);}else s.field3c6c=null;} //port correction: an unheld Gold Hoop is deleted (the original leaks it)
  createNativeAlpoDestruction(world).destroy(actor);}
 // Port correction: the original never deletes a removed bridge or table ledge (a pet may still stand on it,
 // +367c); the port keeps it for the session and frees it at process exit (CRT atexit).
 function reclaimAtExit(ledge){if(typeof world.registerNativeExitHandler!=='function')fail('registerNativeExitHandler');world.registerNativeExitHandler(()=>createNativeSpriteBoundary(world).destroy(ledge,1));}
 function deleteActor(raw,flags=1,kind=kindOf(raw)){const actor=nativeObstacleCourseChildView(raw,kind);destroy(actor,kind);createNativeReferenceHeadDestruction(world).destroy(actor.execution['field'+T[kind].headOffset.toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,initialize,invoke,destroy,deleteActor,clicks,hostUpdateTask,frown,grin,gates,view:raw=>nativeObstacleCourseChildView(raw,kindOf(raw))};
}
for(const kind of Object.keys(tables))registerNativeScenePropModule('oc'+kind,{view:raw=>nativeObstacleCourseChildView(raw,kind),factory:world=>{const api=createNativeObstacleCourseChildren(world);return{...api,deleteActor:(a,f)=>api.deleteActor(a,f,kind)};}});
