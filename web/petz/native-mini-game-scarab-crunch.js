import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMiniGameBase,nativeMiniGameView} from './native-mini-game-base.js';
import {createNativeMiniGameInitialization} from './native-mini-game-initialization.js';
import {createNativeMiniGameController} from './native-mini-game-controller.js';
import {createNativeMiniGameSound} from './native-mini-game-sound.js';
import {createNativeMiniGamePrize} from './native-mini-game-prize.js';
import {registerNativeMiniGameTable} from './native-mini-game-tables.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeArabiaVaseLid} from './native-arabia-vase-lid.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeScarabCrunchChildren} from './native-mini-game-scarab-crunch-children.js';

// MG_ScarabCrunchy (type 4, Arabia's vases) from Petz 5.exe: constructor592470,
// deleting wrapper592570, destructor5925a0, +328 children5926a0, display catch
// 592a00, miss5929f0, +318 start592a40, +31c stop592a30, +324 update592a90,
// states +2d8..+2fc 592ad0/592b30/592c60/592ec0/592ef0/592f60/592f70/5930b0/
// 593250/5931f0 and +300 sounds5928e0. MiniGame::Update593c30 maps states 0..7
// to +2d8..+2f4 and state 10 to +2f8; states 8 and 9 do nothing there.
const t=address=>Object.freeze({address});
export const NATIVE_SCARAB_CRUNCH_TABLES=Object.freeze({root:t(0x5c8480),host:t(0x5c844c),member:t(0x5c843c),head:t(0x5c842c),vb:Object.freeze({address:0x5c87b4,field0:-0x130,field4:0x4198}),hostVb:Object.freeze({address:0x5c87ac,field0:-4,field4:0xe94})});
export const isNativeScarabCrunchTable=table=>table===NATIVE_SCARAB_CRUNCH_TABLES.root;
registerNativeMiniGameTable(NATIVE_SCARAB_CRUNCH_TABLES.root);
registerNativeScenePropTables('scarabcrunchgame',NATIVE_SCARAB_CRUNCH_TABLES.root,NATIVE_SCARAB_CRUNCH_TABLES.host);
// Derived tail: +4280 display, +4284 four lids, +4294 four vases, +42a4 four
// scarabs, +42b4 cobra, +42b8 pending pop, +42bc misses, +42c0 vase; head +42c8.
const projected=new WeakSet();
export function nativeScarabCrunchView(raw){const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(h.owner(raw)).length!==0x42d4)throw Error('Native Scarab Crunch requires its complete allocation.');const actor=nativeMiniGameView(raw);
 if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),tail=v.record(0x4280,0x48),s=actor.execution;for(let o=0x4280;o<=0x42b4;o+=4)v.pointers.add(o);for(const o of[0x42c8,0x42cc,0x42d0])v.pointers.add(o);
  for(let o=0x4280;o<0x42c8;o+=4)Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>tail['field'+(o-0x4280).toString(16)],set:x=>{tail['field'+(o-0x4280).toString(16)]=x;}});
  Object.defineProperty(s,'flag42b8',{configurable:true,get:()=>tail.flag38,set:x=>{tail.flag38=x;}});v.embed(s,'field42c8',v.record(0x42c8,12));projected.add(actor);}
 return actor;}
const key=o=>'field'+o.toString(16);
export function createNativeScarabCrunch(world){
 const fail=x=>{throw Error('Native Scarab Crunch requires '+x+'.');},nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then||r?.next)fail('synchronous '+n);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),children=createNativeScarabCrunchChildren(world),lids=createNativeArabiaVaseLid(world),T=NATIVE_SCARAB_CRUNCH_TABLES;
 const state=a=>nativeScarabCrunchView(a).execution;
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeScarabCrunchStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b),f={h,raw,v:createNativeHeapRecordViews(h,raw)};try{const r=body(f);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function publish(s){const vb=s.field130;s.field0=T.root;s.field3430.field0=T.host;s.field364c.field0=T.member;s[key(vb.field4+0x130)].field0=T.head;}
 function construct(raw,controller,area,virtualBase=1){const actor=nativeScarabCrunchView(raw),s=actor.execution;return frame(actor,8,f=>{const local=f.v.record(0,8);f.h.writePointer(f.raw,4,actor);local.field0=0;try{
   if(virtualBase!==0){s.field130=T.vb;s.field3434=T.hostVb;local.field0=1;const head=s.field42c8;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
   createNativeMiniGameBase(world).construct(actor,controller,0);publish(s);s.field3c64=area;s.field42c0=-1;s.flag42b8=0;s.field42bc=0;s.field42b4=null;s.field4280=null;
   for(let i=0;i<4;i++){s[key(0x4294+i*4)]=null;s[key(0x42a4+i*4)]=null;s[key(0x4284+i*4)]=null;}return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&(local.field0&1))createNativeReferenceHeadDestruction(world).destroy(s.field42c8);throw e;}});}
 const owned=value=>{if(!nil(value))invoke(value,(value.execution??value).field0,0,1);};
 function destroy(raw){const actor=nativeScarabCrunchView(raw),s=actor.execution;publish(s);let based=false;try{
   if(!nil(s.field4280)){owned(s.field4280);s.field4280=null;}s.field4280=null;
   if(!nil(s.field42b4)){owned(s.field42b4);s.field42b4=null;}s.field42b4=null;
   for(let i=0;i<4;i++)for(const o of[0x4294,0x42a4,0x4284]){const k=key(o+i*4);if(!nil(s[k])){owned(s[k]);s[k]=null;}}
   based=true;createNativeMiniGameBase(world).destroy(actor);
  }catch(e){if(Number.isInteger(e?.nativeCode)&&!based)createNativeMiniGameBase(world).destroy(actor);throw e;}}
 function deleteActor(raw,flags=1){const actor=nativeScarabCrunchView(raw);destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field42c8);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Scarab Crunch child allocation failed.'),{nativeCode:e.code});}
 const library=s=>createNativeMiniGameInitialization(world).areaLibrary(s.field3c64),session=()=>call('mapNativeLoadInfoId',4000);
 // +328 5926a0: MiniGame::Init, Display, then per vase VaseLid, Scarab and an EXE StaticVaseLid, then the Cobra.
 function initializeChildren(raw){const actor=nativeScarabCrunchView(raw),s=actor.execution;use('initializeNativeScarabCrunchCommon',(a,v)=>createNativeMiniGameInitialization(world).initialize(a,v),actor,s.field3c64);
  return frame(actor,4,f=>{let pending=null;const own=(n,make)=>{pending=allocate(n);f.h.writePointer(f.raw,0,pending);const value=make(pending);pending=null;return value;};try{
   // Each child: area->+a8 library, then GetNewSessionID(4000), then its Init.
   s.field4280=own(0x3c94,r=>children.construct('display',r));const displayTable=s.field4280.execution.field0;let lib=library(s);invoke(s.field4280,displayTable,0x2d8,session(),lib);
   for(let i=0;i<4;i++){
    s[key(0x4294+i*4)]=own(0x3c74,r=>children.construct('vase',r,i));lib=library(s);children.initialize(s[key(0x4294+i*4)],session(),lib,'vase');
    s[key(0x42a4+i*4)]=own(0x3c84,r=>children.construct('scarab',r,i,actor));lib=library(s);children.initialize(s[key(0x42a4+i*4)],session(),lib,'scarab');
    s[key(0x4284+i*4)]=own(0x3c74,r=>lids.construct(r,null,i));lib=library(s);lids.initialize(s[key(0x4284+i*4)],session(),lib);v(s[key(0x4284+i*4)],0x2d8,1);lids.playAnim(s[key(0x4284+i*4)],i);
   }
   s.field42b4=own(0x3c74,r=>children.construct('cobra',r,actor));lib=library(s);children.initialize(s.field42b4,session(),lib,'cobra');
   invoke(s.field4280,s.field4280.execution.field0,0x2e0,0);return 1;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)call('freeNativePetConstruction',pending);throw e;}});}
 const v=(a,slot,...args)=>invoke(a,(a.execution??a).field0,slot,...args);
 const idle=a=>{const q=a.execution.field3c24.field114;return q.field90<=q.field98;};
 const random=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n;};
 const chance=(actor,n)=>v(actor,0x2b8,n);
 const cobra=(s,index)=>children.cobraPlay(s.field42b4,index);
 function idleCobra(actor){const s=actor.execution;if(idle(s.field42b4))cobra(s,(Number(chance(actor,50))&255)?3:4);}
 function sound(actor,event){return frame(actor,0x78,f=>{if((event>>>0)>5)return;const id=event===2?(0x24+((random()>>2)%2))|0:[0x22,0x26,0,0x28,0x23,2][event];v(actor,0x2a4,f.v.record(event*20,20),id,0,100,0,0);});}
 function start(actor){const s=actor.execution,table=s.field0;s.field42c0=-1;s.flag42b8=0;s.field3c6c=0;s.field42bc=0;invoke(actor,table,0x328);cobra(s,0);v(actor,0x300,0);}
 function caught(actor){const s=state(actor),display=s.field4280,table=display.execution.field0,count=invoke(display,table,0x2e4);invoke(s.field4280,table,0x2e0,(count+1)|0);v(actor,0x300,2);}
 function missed(actor){const s=state(actor);s.field42bc=(s.field42bc+1)|0;}
 function popVase(s){const index=(random()>>2)%4;s.field42c0=index;children.vasePlay(s[key(0x4294+index*4)]);v(s[key(0x4294+s.field42c0*4)],0x2d8,1);v(s[key(0x4284+s.field42c0*4)],0x2d8,0);s.flag42b8=1;}
 function pets(actor,body){return frame(actor,28,f=>{for(const o of[0,12,16,20])f.v.pointers.add(o);const list=f.v.record(0,12),predicate=f.v.record(12,16),output=createNativeWorldFrameOutput(world);list.field0=null;list.field4=0;list.field8=0;let allocated=false,constructed=false;
  const free=()=>{allocated=false;if(!nil(list.field0))call('freeNativePetConstruction',list.field0);};
  try{const p=call('allocateNativePetConstruction',1);if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Scarab Crunch vector allocation failed.'),{nativeCode:e.code});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);list.field0=p;allocated=true;
   output.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;constructed=true;createNativeSceneCandidateQuery(world).query(world.global66a820,list,predicate,0);constructed=false;output.destroyPredicate(predicate);body(list,f);free();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(constructed)output.destroyPredicate(predicate);if(allocated)free();}throw e;}});}
 // Port addition, not in the original: 592f70 and 5930b0 count the first listed pet only; every pet
 // in the room is counted (with one pet this is the original's single count).
 function bump(f,list,offset){for(let i=0;i<list.field4;i++){const p=f.h.readPointer(list.field0,i*4),info=p.execution.field4b64,b=nativeRuntimeMemoryFor(info).bytes(info,offset,4),d=new DataView(b.buffer,b.byteOffset,4);d.setInt32(0,(d.getInt32(0,true)+1)|0,true);}}
 // States (+2d8 + 4*state).
 function step(actor,index){const s=actor.execution;switch(index){
  case 0:if(idle(s.field42b4)){s.field3c6c=10;cobra(s,(Number(chance(actor,50))&255)?3:4);}return; //592ad0
  case 1:idleCobra(actor); //592b30
   if(s.flag42b8&255){if(idle(s[key(0x4294+s.field42c0*4)])){children.scarabStill(s[key(0x42a4+s.field42c0*4)],s.field42c0);v(s[key(0x42a4+s.field42c0*4)],0x2d8,1);v(s[key(0x4284+s.field42c0*4)],0x2d8,0);s.field3c6c=3;}if(s.flag42b8&255)return;}
   popVase(s);return;
  // Port addition, not in the original: 592c60 loses unless exactly one pet is in the Area; only an
  // empty Area loses here, so a second pet or a visiting host no longer ends the round.
  case 2:return pets(actor,list=>{if(list.field4===0){s.field3c6c=7;return;}idleCobra(actor); //592c60
   if(!(s.flag42b8&255)){if(!(Number(v(s[key(0x42a4+s.field42c0*4)],0x2dc))&255)){popVase(s);return;}if(!(s.flag42b8&255))return;}
   if(idle(s[key(0x4294+s.field42c0*4)])){children.scarabStill(s[key(0x42a4+s.field42c0*4)],s.field42c0);v(s[key(0x42a4+s.field42c0*4)],0x2d8,1);v(s[key(0x4284+s.field42c0*4)],0x2d8,0);v(actor,0x300,1);s.field3c6c=3;}});
  case 3:if(!(Number(v(s[key(0x42a4+s.field42c0*4)],0x2dc))&255)){s.flag42b8=0;s.field3c6c=4;}return; //592ec0
  case 4:{const count=v(s.field4280,0x2e4);if(count>5){s.field3c6c=6;v(actor,0x300,4);cobra(s,2);return;}if(s.field42bc<1){s.field3c6c=5;return;}s.field3c6c=7;v(actor,0x300,3);return;} //592ef0
  case 5:s.field3c6c=2;return; //592f60
  case 6:return pets(actor,(list,f)=>{if(!idle(s.field42b4))return;v(s.field4280,0x2dc,0);cobra(s,1);s.field3c6c=9;v(actor,0x308);s.flag427c=1;if(list.field4>0){bump(f,list,0x5bc64);bump(f,list,0x5bc68);}}); //592f70
  case 7:return pets(actor,(list,f)=>{if(!idle(s.field42b4))return;v(s.field4280,0x2dc,0);cobra(s,1);s.field3c6c=9;s.flag427c=0;if(list.field4>0)bump(f,list,0x5bc68);}); //5930b0
  case 8:v(s.field4280,0x2dc,1);s.field3c6c=1;return; //593250 (+2f8, reached by state 10)
  case 9:if(!idle(s.field42b4))return;if(idle(s.field4278)||!(s.flag427c&255))v(actor,0x31c);return; //5931f0
 }}
 // +324 592a90: the Display's Host update, then state 9 directly or MiniGame::Update593c30.
 function update(actor){const s=actor.execution;if(!nil(s.field4280))children.displayUpdate(s.field4280);const current=s.field3c6c;if(current===9)return step(actor,9);if((current>>>0)<=7)return step(actor,current);if(current===10)return step(actor,8);}
 function invoke(raw,table,slot,...args){if(world.invokeNativeScarabCrunchVirtual!==undefined)return call('invokeNativeScarabCrunchVirtual',raw,table,slot,...args);
  if(!isNativeScarabCrunchTable(table)){const kind=nativeKitchenPropKind(table);if(kind==='vaselid')return lids.invoke(raw,table,slot,...args);const module=kind?nativeScenePropModule(kind):null;if(module)return module.factory(world).invoke(raw,table,slot,...args);return call('invokeUnknownNativeScarabCrunchVirtual',raw,table,slot,...args);}
  const actor=nativeScarabCrunchView(raw),s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x318)return start(actor);
  if(slot===0x31c)return createNativeMiniGameController(world).stop(s.field3c60);
  if(slot===0x320)return; //405ce0 RET
  if(slot===0x324)return update(actor);
  if(slot===0x328)return initializeChildren(actor);
  if(slot>=0x2d8&&slot<=0x2fc&&!((slot-0x2d8)&3))return step(actor,(slot-0x2d8)>>2);
  if(slot===0x300)return sound(actor,args[0]);
  if(slot===0x2a4)return createNativeMiniGameSound(world).play(...args);
  if(slot===0x304)return createNativeMiniGameSound(world).load();
  if(slot===0x308)return world.giveNativeMiniGamePrize===undefined?createNativeMiniGamePrize(world).give(actor):call('giveNativeMiniGamePrize',actor);
  if(slot===0x30c)return createNativeMiniGameInitialization(world).initialize(actor,args[0]);
  if(slot===0x2b8)return ((random()>>2)%100)<args[0]?1:0; //420b90
  if(slot===0x188)return 0xd1; //584210
  if(slot===0x278||slot===0x1ac)return;
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x74)return createNativeToyDrawing(world).drawAlpo(actor,...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  return call('invokeUnknownNativeScarabCrunchVirtual',actor,table,slot,...args);}
 // Direct game bodies reached from a Scarab's Host update.
 function direct(actor,address){if(address===0x592a00)return caught(actor);if(address===0x5929f0)return missed(actor);fail('a recovered direct body 0x'+Number(address).toString(16));}
 return{construct,destroy,deleteActor,initializeChildren,start,update,step,sound,invoke,call:direct};
}
registerNativeScenePropModule('scarabcrunchgame',{view:nativeScarabCrunchView,factory:createNativeScarabCrunch});
