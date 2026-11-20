import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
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
import {registerNativeScenePropModule,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {NATIVE_SCARAB_CRUNCH_CHILD_TABLES as T,nativeScarabCrunchChildView,nativeScarabCrunchChildKind} from './native-mini-game-scarab-crunch-children-storage.js';

// Scarab Crunch children from Petz 5.exe. Constructors, deleting wrappers and
// Inits: MrCobra5870c0/5871a0/587210, Scarab587470/5875d0/587640,
// Button588000/5880f0/588160, Background5882e0/5883e0/588450,
// Display5885b0/588680/588770, ScarabSmoke588ab0/588b90/588c00 and
// VaseLid588e40/588f30/588fa0. Bodies: Cobra PlayAnim587300, Scarab still
// 5877c0, activate 587870 and Host RunUpdate587940, Display 5888a0/588930 and
// RunUpdate588860, Background 5883b0, VaseLid PlayAnim589110, RunUpdate5891a0
// and Draw5891e0, ScarabSmoke RunUpdate588d10, shared Draw58cc20/5882b0.
// Cobra groups at 655388; Scarab start points from the 587470 switch.
export const NATIVE_SCARAB_CRUNCH_COBRA_GROUPS=Object.freeze(['cobraenter','cobraexit','cobrahappy','cobraidle1','cobraidle2']);
export const NATIVE_SCARAB_START_POINTS=Object.freeze([[499,447],[632,450],[806,475],[905,477]]);
const LIBRARY_FIRST=new Set(['cobra']);
const INIT=Object.freeze({
 cobra:{frame:0x434,info:4,name:'Cobra',path:'\\Art\\Sprites\\MiniGames\\Cobra.spr',layer:-50000},
 scarab:{frame:0x544,info:0x114,pending:0x10,rect:0,name:'Scarab',path:'\\Art\\Sprites\\MiniGames\\Scarab.spr',layer:-40000},
 button:{frame:0x544,info:0x114,pending:0,rect:4,name:'ScarabCrunchButton',path:'\\Art\\Sprites\\MiniGames\\ScarabCrunch_UI_Button.spr',layer:-30000},
 background:{frame:0x444,info:0x14,pending:0,rect:4,name:'ScarabCrunchBackground',path:'\\Art\\Sprites\\MiniGames\\ScarabCrunch_UI_Background.spr',layer:-40000},
 smoke:{frame:0x444,info:0x14,pending:0,rect:4,name:'ScarabSmoke',path:'\\Art\\Sprites\\MiniGames\\ScarbSmoke.spr',layer:-40000},
 vase:{frame:0x644,info:0x214,pending:0,rect:4,name:'ArabiaVase',layer:-40000},
});
const signedWord=n=>(Number(n)<<16)>>16;
export function createNativeScarabCrunchChildren(world){
 const fail=x=>{throw Error('Native Scarab Crunch children require '+x+'.');},nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then||r?.next)fail('synchronous '+n);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);
 const kindOf=actor=>{const kind=nativeScarabCrunchChildKind((actor.execution??actor).field0);if(!kind)fail('canonical child root');return kind;};
 const view=actor=>nativeScarabCrunchChildView(actor,kindOf(actor));
 function frame(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeScarabCrunchChildStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function scoped(actor,n,body){const f=frame(actor,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function publish(s,t){const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Scarab Crunch child allocation failed.'),{nativeCode:state.code});}
 const flags=(s,values)=>{for(const[o,v]of values)s['flag'+o.toString(16)]=v;};
 function startPoint(s){const p=NATIVE_SCARAB_START_POINTS[s.field3c60];if(p){s.field3c68=p[0];s.field3c6c=p[1];}}
 // Constructors (argument order is the original stack order; vb is the hidden final flag).
 function construct(kind,raw,a=0,b=null,virtualBase=1){const actor=nativeScarabCrunchChildView(raw,kind),s=actor.execution,t=T[kind],f=frame(actor,8),local=f.v.record(0,8);local.field0=0;f.h.writePointer(f.raw,4,actor);
  try{if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;local.field0=1;const head=s['field'+t.headOffset.toString(16)];head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}createNativeAlpoConstruction(actor,world).construct(0);publish(s,t);
   if(kind==='cobra'){s.field3c60=a;s.flag3c64=1;flags(s,[[0x3665,0],[0x3667,0],[0x3668,0],[0x3669,0]]);}
   else if(kind==='scarab'){s.field3c60=a;s.flag3c64=0;s.field3c70=b;s.field3c74=null;flags(s,[[0x3665,0],[0x3667,0],[0x3668,1],[0x3669,0],[0x366a,0]]);startPoint(s);}
   else if(kind==='button'){flags(s,[[0x3665,0],[0x3667,0],[0x3668,0],[0x3669,0],[0x366a,0]]);s.flag3c60=0;s.field3c64=a;}
   else if(kind==='background'){flags(s,[[0x3665,0],[0x3667,0],[0x3668,0],[0x3669,0],[0x366a,0]]);s.flag3c60=0;}
   else if(kind==='display'){for(let o=0x3c60;o<0x3c78;o+=4)s['field'+o.toString(16)]=null;s.field3c78=null;s.field3c7c=0;s.flag3c80=0;}
   else if(kind==='smoke'){s.flag3c60=1;flags(s,[[0x3665,0],[0x3667,0],[0x3668,1],[0x3669,0],[0x366a,0]]);}
   else if(kind==='vase'){s.field3c60=a;s.flag3c64=0;flags(s,[[0x3665,0],[0x3667,0],[0x3668,1],[0x3669,0],[0x366a,0]]);}
   f.release();return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(local.field0&1)createNativeReferenceHeadDestruction(world).destroy(s['field'+t.headOffset.toString(16)]);f.release();}throw e;}}
 const clone=library=>nil(library)?null:use('cloneNativeScarabCrunchChildLibrary',x=>createNativeResourceLibrary(world).clone(x),library);
 // Film Inits share one shape; the Display Init (588770) instead owns its children.
 function initialize(raw,id,library=null,kind=kindOf(raw)){if(kind==='display')return initializeDisplay(raw,id,library);const actor=nativeScarabCrunchChildView(raw,kind),s=actor.execution,d=INIT[kind];
  return scoped(actor,d.frame,f=>{let pending=null;try{
   const index=s.field3c60,group=kind==='scarab'?'scarabpop0'+((index+1)|0)+'still':kind==='button'?'RenderdButtn'+((s.field3c64+1)|0)+'still':kind==='background'?'backgroundstill':kind==='smoke'?'smokeanim':kind==='vase'?'scarabpop0'+((index+1)|0)+'anim':null,path=kind==='vase'?'\\art\\sprites\\minigames\\vase'+((index+1)|0)+'.spr':d.path;
   if(LIBRARY_FIRST.has(kind))s.field4=clone(library);
   const table=s.field0,info=createNativeBreedLoadInfo(world).construct(f.h.bytes(f.raw,d.info,0x430),id,d.name);invoke(actor,table,0x1f4,info,4);
   if(!LIBRARY_FIRST.has(kind)&&kind!=='smoke')s.field4=clone(library);
   pending=allocate(0x150);f.h.writePointer(f.raw,kind==='cobra'?0:d.pending,pending);const film=use('constructNativeScarabCrunchChildFilm',(r,l)=>films.construct(r,l),pending,s.field4);pending=null;s.field3c24=film;
   use('loadNativeScarabCrunchChildFilm',(v,p)=>films.load(v,p),film,path);
   use('registerNativeScarabCrunchChild',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
   use('moveNativeScarabCrunchChildHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor); //Oberon::MoveAlpoToHere 4cdec0
   s.field3b6c=d.layer;s.flag3b78=1;if(kind==='cobra')return;
   playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group);const rect=frames.namedRectangle(s.field3c24,f.v.record(d.rect,16),group);
   if(kind==='scarab'){rect.field0=(rect.field0+s.field3c68)|0;rect.field4=(rect.field4+s.field3c6c)|0;rect.field8=(rect.field8+s.field3c68)|0;rect.fieldc=(rect.fieldc+s.field3c6c)|0;}
   invoke(actor,s.field0,0x2c,rect);if(kind==='button'||kind==='background')invoke(actor,s.field0,0x1f8);
  }catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)call('freeNativePetConstruction',pending);throw e;}});}
 function initializeDisplay(raw,id,library){const actor=nativeScarabCrunchChildView(raw,'display'),s=actor.execution;
  return scoped(actor,4,f=>{let pending=null;try{
   pending=allocate(0x3c74);f.h.writePointer(f.raw,0,pending);const background=construct('background',pending);pending=null;s.field3c78=background;const bgTable=background.execution.field0;invoke(s.field3c78,bgTable,0x2d8,call('mapNativeLoadInfoId',4000),library);
   for(let i=0;i<6;i++){pending=allocate(0x3c74);f.h.writePointer(f.raw,0,pending);const button=construct('button',pending,i);pending=null;const key='field'+(0x3c60+i*4).toString(16);s[key]=button;const table=button.execution.field0;invoke(s[key],table,0x2d8,call('mapNativeLoadInfoId',4000),library);}
  }catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)call('freeNativePetConstruction',pending);throw e;}});}
 function dirty(actor){const table=actor.execution.field0;invoke(actor,table,0x48,invoke(actor,table,0x28),1);}
 // Cobra PlayAnim587300(index).
 function cobraPlay(raw,index){const actor=nativeScarabCrunchChildView(raw,'cobra'),s=actor.execution;return scoped(actor,0x10,f=>{dirty(actor);playback.reset(s.field3c24,0);const name=NATIVE_SCARAB_CRUNCH_COBRA_GROUPS[index];playback.selectNamed(s.field3c24,name);const rect=frames.namedRectangle(s.field3c24,f.v.record(0,16),name);invoke(actor,s.field0,0x2c,rect);invoke(actor,s.field0,0x1f8);});}
 // Scarab still pose5877c0(ret 4; the argument is not read).
 function scarabStill(raw){const actor=nativeScarabCrunchChildView(raw,'scarab'),s=actor.execution;return scoped(actor,0x110,f=>{const name='scarabpop0'+((s.field3c60+1)|0)+'still';playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,name);const r=frames.namedRectangle(s.field3c24,f.v.record(0,16),name),x=s.field3c68,y=s.field3c6c;r.field0=(r.field0+x)|0;r.field4=(r.field4+y)|0;r.field8=(r.field8+x)|0;r.fieldc=(r.fieldc+y)|0;invoke(actor,s.field0,0x2c,r);invoke(actor,s.field0,0x1f8);});}
 // Scarab +2d8 587870: drop the catch smoke, restore the start point, store the flag.
 function scarabActivate(actor,value){const s=actor.execution,smoke=s.field3c74;if(!nil(smoke)){invoke(smoke,smoke.execution.field0,0,1);s.field3c74=null;}startPoint(s);s.flag3c64=Number(value)&255;}
 // VaseLid PlayAnim589110: vase art names its groups 02,01,03,04.
 function vasePlay(raw){const actor=nativeScarabCrunchChildView(raw,'vase'),s=actor.execution;return scoped(actor,0x110,f=>{const index=s.field3c60,n=index===1?1:index===0?2:(index+1)|0,name='scarabpop0'+n+'anim';playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,name);const rect=frames.namedRectangle(s.field3c24,f.v.record(0,16),name);invoke(actor,s.field0,0x2c,rect);invoke(actor,s.field0,0x1f8);});}
 // Display +2dc 5888a0, +2e0 588930.
 function displayVisible(actor,value){const s=actor.execution;s.flag3c80=Number(value)&255;for(let i=0;i<s.field3c7c;i++){const button=s['field'+(0x3c60+i*4).toString(16)],table=button.execution.field0;invoke(button,table,0x48,invoke(button,table,0x28),1);invoke(button,button.execution.field0,0x2dc,s.flag3c80);}const bg=s.field3c78;invoke(bg,bg.execution.field0,0x2dc,s.flag3c80);const table=s.field3c78.execution.field0;invoke(s.field3c78,table,0x48,invoke(s.field3c78,table,0x28),1);}
 function displayCount(actor,value){const s=actor.execution;const table=s.field3c78.execution.field0;s.field3c7c=value|0;invoke(s.field3c78,table,0x48,invoke(s.field3c78,table,0x28),1);}
 // Background +2dc 5883b0: 4c receives the folded constant (&588960 != 0).
 function backgroundVisible(actor,value){const s=actor.execution;invoke(actor,s.field0,0x4c,1);s.flag3c60=Number(value)&255;}
 const draw=(actor,args)=>use('drawNativeScarabCrunchChild',(a,...v)=>createNativeToyDrawing(world).drawAlpo(a,...v),actor,...args);
 function vaseDraw(actor,args){const s=actor.execution;if(!(s.flag3c64&255))return;return scoped(actor,0x10,f=>{const film=s.field3c24,rect=frames.rectangle(film,f.v.record(0,16),signedWord(film.field112));invoke(actor,s.field0,0x2c,rect);draw(actor,args);});}
 const game=(actor,address)=>{const module=nativeScenePropModule('scarabcrunchgame');if(!module)fail('Scarab Crunch game module');return module.factory(world).call(actor,address);};
 function rect(actor){const r=invoke(actor,actor.execution.field0,0x28);return{left:r.field0,top:r.field4,right:r.field8,bottom:r.fieldc};}
 const overlaps=(s,o)=>s.left<o.right&&s.top<o.bottom&&s.right>o.left&&s.bottom>o.top;
 // Catch: smoke at the moved point's half-size offset, then the start point.
 function caught(actor,f){const s=actor.execution;s.flag3c64=0;game(s.field3c70,0x592a00);let pending=allocate(0x3c74);f.h.writePointer(f.raw,0x1c,pending);try{const smoke=construct('smoke',pending);pending=null;s.field3c74=smoke;initialize(s.field3c74,call('mapNativeLoadInfoId',4000),null,'smoke');}catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)call('freeNativePetConstruction',pending);throw e;}
  const a=invoke(actor,s.field0,0x28),height=a.fieldc-a.field4,b=invoke(actor,s.field0,0x28),width=b.field8-b.field0,live=s.field3c74;invoke(live,live.execution.field0,0x38,f.v.record(0x1c,8),(Math.trunc(width/2)+s.field3c68)|0,(Math.trunc(height/2)+s.field3c6c)|0);startPoint(s);}
 const random=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n;};
 function allocateZero(){const p=call('allocateNativePetConstruction',1);if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Scarab vector allocation failed.'),{nativeCode:e.code});}
 // Scarab Host RunUpdate587940.
 function* scarabUpdateTask(raw,runAlpo){const actor=nativeScarabCrunchChildView(raw,'scarab'),s=actor.execution,f=frame(actor,0x12c);for(const o of[0,0x1c,0x20,0x24])f.v.pointers.add(o);const list=f.v.record(0,12),output=createNativeWorldFrameOutput(world);let allocated=false,constructed=false;
  const free=()=>{allocated=false;if(!nil(list.field0))call('freeNativePetConstruction',list.field0);};
  try{list.field0=null;list.field4=0;list.field8=0;list.field0=allocateZero();allocated=true;const predicate=f.v.record(0x1c,16);output.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;constructed=true;createNativeSceneCandidateQuery(world).query(world.global66a820,list,predicate,0);constructed=false;output.destroyPredicate(predicate);f.v.pointers.delete(0x1c);f.v.pointers.delete(0x20);f.v.pointers.delete(0x24);
   yield* runAlpo(actor);
   if(!(s.flag3c64&255)){free();f.release();return;}
   const name='scarabpop0'+((s.field3c60+1)|0)+'still';
   if((random()>>2)%2===0)s.field3c68=(s.field3c68-((random()>>2)%8))|0;else s.field3c68=(s.field3c68+((random()>>2)%8))|0;
   s.field3c6c=(s.field3c6c+((random()>>2)%16))|0;
   const moved=frames.namedRectangle(s.field3c24,f.v.record(0xc,16),name),x=s.field3c68,y=s.field3c6c;moved.field0=(moved.field0+x)|0;moved.field8=(moved.field8+x)|0;moved.fieldc=(moved.fieldc+y)|0;moved.field4=(moved.field4+y)|0;invoke(actor,s.field0,0x2c,moved);
   // Port addition, not in the original: 587940 tests the pet only when exactly one is in the Area;
   // with several, each listed pet is tested in turn and the first one overlapping catches it.
   for(let i=0;i<list.field4;i++){const pet=f.h.readPointer(list.field0,i*4),points=createNativeFramePointVirtuals(world),p=points.invoke(pet,pet.execution.field0,0x28),own=rect(actor);
    if(own.left<p.right&&own.top<p.bottom&&own.right>p.left&&own.bottom>p.top){caught(actor,f);free();f.release();return;}}
   const cursor=world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0'),c=createNativeFramePointVirtuals(world).invoke(cursor,cursor.execution.field0,0x28);
   if(overlaps(rect(actor),c))caught(actor,f);
   const screen=call('getShlGlobals'),r=screen.field2ac,view=typeof r==='object'&&r!==null?{left:r.field0??r.left,top:r.field4??r.top,right:r.field8??r.right,bottom:r.fieldc??r.bottom}:{left:r,top:screen.field2b0,right:screen.field2b4,bottom:screen.field2b8},own=rect(actor); //ShlGlobals+2ac RECT
   if(!overlaps(own,view)){s.flag3c64=0;game(s.field3c70,0x5929f0);startPoint(s);}
   free();f.release();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(constructed)output.destroyPredicate(f.v.record(0x1c,16));if(allocated)free();f.release();}throw e;}}
 // Display Host RunUpdate588860: AlpoSprite::RunUpdate 4a7670, then every caught button shown.
 // The Display is never Inited, admitted, hosted or held, so 4a7670's Host walk (4c0c20),
 // grabbed update and attached physics have no receiver; reaching one is a port fault.
 function displayUpdate(raw){const actor=nativeScarabCrunchChildView(raw,'display'),s=actor.execution,host=s.field3430;
  if((host.flag8&255)&&host.field10c===3&&host.field114!==0)fail('a hosted Display child walk');
  if(s.field3c38!==null&&s.field3c38===call('getCursorSprite'))fail('a held Display');
  if(s.field3c38===null&&(s.flag3669&255)&&!nil(s.field3b64))fail('an attached Display');
  if(s.field3c7c!==0)for(let i=0;i<s.field3c7c;i++){const button=s['field'+(0x3c60+i*4).toString(16)];invoke(button,button.execution.field0,0x2dc,1);}}
 function* hostUpdateTask(raw,table,runAlpo){const kind=Object.keys(T).find(k=>T[k].host===table);if(!kind)fail('canonical captured Host table');const actor=nativeScarabCrunchChildView(raw,kind),s=actor.execution;
  if(kind==='scarab')return yield* scarabUpdateTask(actor,runAlpo);
  yield* runAlpo(actor);
  if(kind==='cobra'||kind==='button')invoke(actor,s.field0,0x1f8); //ToySprite::RunUpdate 58bd00
  else if(kind==='smoke'){if(s.flag3c60&255)invoke(actor,s.field0,0x1f8);}
  else if(kind==='vase'){if(s.flag3c64&255){dirty(actor);invoke(actor,s.field0,0x1f8);}}
  else if(kind==='display')fail('Display Host update outside its game');
 }
 function invoke(raw,table,slot,...args){if(world.invokeNativeScarabCrunchChildVirtual!==undefined)return call('invokeNativeScarabCrunchChildVirtual',raw,table,slot,...args);const kind=nativeScarabCrunchChildKind(table);if(!kind)return call('invokeUnknownNativeScarabCrunchChildVirtual',raw,table,slot,...args);const actor=nativeScarabCrunchChildView(raw,kind),s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0],kind);
  if(slot===0x74){if(kind==='cobra'||kind==='scarab'){if(nil(s.field3c24)||!(s.flag3c64&255))return;return draw(actor,args);}if(kind==='button'||kind==='background'){if(!(s.flag3c60&255))return;return draw(actor,args);}if(kind==='vase')return vaseDraw(actor,args);return draw(actor,args);}
  if(slot===0x188)return kind==='button'||kind==='background'||kind==='display'?0xd4:0xd1; //584e40 / 584210
  if(slot===0x2d8){if(kind==='cobra'||kind==='vase'){s.flag3c64=Number(args[0])&255;return;}if(kind==='scarab')return scarabActivate(actor,args[0]);if(kind==='smoke'){s.flag3c60=Number(args[0])&255;return;}return initialize(actor,args[0],args[1],kind);}
  if(slot===0x2dc&&kind!=='smoke'&&kind!=='vase'){if(kind==='cobra'||kind==='scarab')return s.flag3c64;if(kind==='button'){s.flag3c60=Number(args[0])&255;return;}if(kind==='background')return backgroundVisible(actor,args[0]);return displayVisible(actor,args[0]);}
  if(kind==='display'&&slot===0x2e0)return displayCount(actor,args[0]);
  if(kind==='display'&&slot===0x2e4)return s.field3c7c; //49e3b0
  if(slot===0x278||slot===0x1ac)return;
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args);
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  return call('invokeUnknownNativeScarabCrunchChildVirtual',actor,table,slot,...args);}
 function destroy(raw,kind=kindOf(raw)){const actor=nativeScarabCrunchChildView(raw,kind),s=actor.execution;publish(s,T[kind]);
  if(kind==='display'){for(let o=0x3c60;o<0x3c78;o+=4){const key='field'+o.toString(16),child=s[key];if(!nil(child)){invoke(child,child.execution.field0,0,1);s[key]=null;}}const bg=s.field3c78;if(!nil(bg)){invoke(bg,bg.execution.field0,0,1);s.field3c78=null;}}
  createNativeAlpoDestruction(world).destroy(actor);}
 function deleteActor(raw,flags=1,kind=kindOf(raw)){const actor=nativeScarabCrunchChildView(raw,kind);destroy(actor,kind);createNativeReferenceHeadDestruction(world).destroy(actor.execution['field'+T[kind].headOffset.toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,initialize,invoke,destroy,deleteActor,cobraPlay,scarabStill,vasePlay,displayUpdate,hostUpdateTask,view};
}
for(const kind of Object.keys(T))registerNativeScenePropModule('scarab'+kind,{view:raw=>nativeScarabCrunchChildView(raw,kind),factory:world=>{const api=createNativeScarabCrunchChildren(world);return{...api,deleteActor:(a,f)=>api.deleteActor(a,f,kind)};}});
