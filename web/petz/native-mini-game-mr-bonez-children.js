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

// Mr Bonez children from Petz 5.exe. Sprite_MrBonez: constructor589340, deleting
// wrapper589410, destructor589440, Init(+2d8)589480, Frown5895c0, Smile589620,
// Host RunUpdate584b20, Draw AlpoSprite4ac7e0. Sprite_SimonTile: constructor589780,
// deleting wrapper589880, destructor5898b0, Init5898f0, Host RunUpdate588590
// (AlpoSprite4a7670), Draw5891e0. Sprite_MusicNote: constructor4e9250, deleting
// wrapper4e9330, destructor4e9360, Init4e93a0, PlayAnim4e9490, Draw4e95c0, Host
// RunUpdate588d10. Every Host +0 (5885a0) jumps to AlpoSprite::RunClicks4a7070.
// Rows: root, Host, sound member, head, vbtable, Host vbtable, size, head offset.
const t=address=>Object.freeze({address}),rows={
 bonez:[0x5c3c38,0x5c3c04,0x5c3bf4,0x5c3be4,0x5c3f1c,0x5c3f14,0x3c6c,0x3c60],
 tile:[0x5c3fa0,0x5c3f6c,0x5c3f5c,0x5c3f4c,0x5c4280,0x5c4278,0x3c84,0x3c78],
 note:[0x5bb738,0x5bb704,0x5bb6f4,0x5bb6e4,0x5bba18,0x5bba10,0x3c74,0x3c68],
},byTable=new WeakMap(),tables={};
for(const[k,r]of Object.entries(rows)){const[root,host,member,head,vb,hostVb,size,headOffset]=r;const table=Object.freeze({root:t(root),host:t(host),member:t(member),head:t(head),vb:Object.freeze({address:vb,field0:-0x130,field4:headOffset-0x130}),hostVb:Object.freeze({address:hostVb,field0:-4,field4:headOffset-0x3434}),size,headOffset});tables[k]=table;byTable.set(table.root,k);registerNativeScenePropTables('bonez'+k,table.root,table.host);}
export const NATIVE_MR_BONEZ_CHILD_TABLES=Object.freeze(tables);
export const nativeMrBonezChildKind=table=>byTable.get(table)??null;
// Tile Init5898f0 switch (589b74): colour, then the hit RECT +3c68..+3c74.
export const NATIVE_SIMON_TILES=Object.freeze([['Blue',[356,400,454,442]],['Orange',[590,645,766,745]],['Red',[275,645,424,745]],['Purple',[60,500,172,560]],['Green',[563,400,680,442]],['Yellow',[836,500,980,560]]]);
// Note PlayAnim4e9490 (4e959c) and Draw4e95c0 (4e9690): group colour and draw point by note index.
export const NATIVE_MUSIC_NOTES=Object.freeze([['Blue',400,425],['Green',615,425],['Orange',675,700],['Yel',900,525],['Red',350,700],['Vio',115,525]]);
const projected=new WeakMap();
export function nativeMrBonezChildView(raw,kind){const t=tables[kind],h=nativeRuntimeMemoryFor(raw);if(!t||!h||h.bytes(h.owner(raw)).length!==t.size)throw Error('Native Mr Bonez child requires its exact allocation and kind.');const actor=createNativeActorStorage(h,h.owner(raw),'alpo');if(projected.has(actor)&&projected.get(actor)!==kind)throw Error('Native Mr Bonez child cannot change class projection.');
 if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),s=actor.execution;for(let o=0x3c60;o<t.headOffset;o+=4)v.pointers.delete(o);const tail=t.headOffset>0x3c60?v.record(0x3c60,t.headOffset-0x3c60):null;
  for(let o=0x3c60;o<t.headOffset;o+=4)Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>tail['field'+(o-0x3c60).toString(16)],set:x=>{tail['field'+(o-0x3c60).toString(16)]=x;}});
  for(let o=0x3c60;o<t.headOffset;o++)Object.defineProperty(s,'flag'+o.toString(16),{configurable:true,get:()=>tail['flag'+(o-0x3c60).toString(16)],set:x=>{tail['flag'+(o-0x3c60).toString(16)]=x;}});
  for(const o of[t.headOffset,t.headOffset+4,t.headOffset+8])v.pointers.add(o);v.embed(s,'field'+t.headOffset.toString(16),v.record(t.headOffset,12));projected.set(actor,kind);}
 if(raw instanceof Uint8Array&&!raw.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,k,Object.getOwnPropertyDescriptor(actor,k));return actor;}
const INIT=Object.freeze({
 bonez:{frame:0x444,info:0x14,pending:0,rect:4,name:'MrBonez',path:'\\Art\\Sprites\\MiniGames\\MrBonez.spr',layer:-40000},
 tile:{frame:0x544,info:0x114,pending:0,rect:4,name:'SimonSprite',path:'\\Art\\Sprites\\MiniGames\\MrBonez_Tiles.spr',layer:-50000},
 note:{frame:0x434,info:4,pending:0,name:'SimonMusicNote',path:'\\Art\\Sprites\\MiniGames\\MrBonez_Notes.spr',layer:20000},
});
const signedWord=n=>(Number(n)<<16)>>16;
export function createNativeMrBonezChildren(world){
 const fail=x=>{throw Error('Native Mr Bonez children require '+x+'.');},nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then||r?.next)fail('synchronous '+n);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world);
 const kindOf=actor=>{const kind=nativeMrBonezChildKind((actor.execution??actor).field0);if(!kind)fail('canonical child root');return kind;};
 function frame(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeMrBonezChildStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(n+' automatic bytes');const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function scoped(actor,n,body){const f=frame(actor,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function publish(s,t){const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;}
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Mr Bonez child allocation failed.'),{nativeCode:state.code});}
 const flags=(s,values)=>{for(const[o,v]of values)s['flag'+o.toString(16)]=v;};
 // Constructors589340(vb), 589780(index,vb) and 4e9250(vb).
 function construct(kind,raw,a=0,virtualBase=1){const actor=nativeMrBonezChildView(raw,kind),s=actor.execution,t=tables[kind],f=frame(actor,8),local=f.v.record(0,8);local.field0=0;f.h.writePointer(f.raw,4,actor);
  try{if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;local.field0=1;const head=s['field'+t.headOffset.toString(16)];head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}createNativeAlpoConstruction(actor,world).construct(0);publish(s,t);
   if(kind==='bonez')flags(s,[[0x3665,0],[0x3667,0],[0x3668,0],[0x3669,0]]);
   else if(kind==='tile'){s.field3c60=a;s.flag3c64=0;flags(s,[[0x3665,0],[0x3667,0],[0x3668,1],[0x3669,0],[0x366a,0]]);s.field3c68=0;s.field3c6c=0;s.field3c70=0;s.field3c74=0;}
   else{s.flag3c60=1;s.field3c64=6;flags(s,[[0x3665,0],[0x3667,0],[0x3668,1],[0x3669,0],[0x366a,0]]);}
   f.release();return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(local.field0&1)createNativeReferenceHeadDestruction(world).destroy(s['field'+t.headOffset.toString(16)]);f.release();}throw e;}}
 const clone=library=>nil(library)?null:use('cloneNativeMrBonezChildLibrary',x=>createNativeResourceLibrary(world).clone(x),library);
 // Inits589480/5898f0/4e93a0 (id, library): each clones the library first.
 function initialize(raw,id,library=null,kind=kindOf(raw)){const actor=nativeMrBonezChildView(raw,kind),s=actor.execution,d=INIT[kind];
  return scoped(actor,d.frame,f=>{let pending=null;try{
   let group=null;if(kind==='bonez')group='MrBonesWakeUpanim';else if(kind==='tile'){const row=NATIVE_SIMON_TILES[s.field3c60];if(!row)fail('a tile index 0..5');[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]=row[1];group=row[0]+'Tilestill';}
   s.field4=clone(library);
   const table=s.field0,info=createNativeBreedLoadInfo(world).construct(f.h.bytes(f.raw,d.info,0x430),id,d.name);invoke(actor,table,0x1f4,info,4);
   pending=allocate(0x150);f.h.writePointer(f.raw,d.pending,pending);const film=use('constructNativeMrBonezChildFilm',(r,l)=>films.construct(r,l),pending,s.field4);pending=null;s.field3c24=film;
   use('loadNativeMrBonezChildFilm',(v,p)=>films.load(v,p),film,d.path);
   use('registerNativeMrBonezChild',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
   use('moveNativeMrBonezChildHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),actor); //Oberon::MoveAlpoToHere 4cdec0
   s.field3b6c=d.layer;s.flag3b78=1;if(kind==='note')return;
   playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,group);if(kind==='bonez')call('getShlGlobals'); //589571: the result is unused
   const rect=frames.namedRectangle(s.field3c24,f.v.record(d.rect,16),group);invoke(actor,s.field0,0x2c,rect);invoke(actor,s.field0,0x1f8);
  }catch(e){if(Number.isInteger(e?.nativeCode)&&pending!==null)call('freeNativePetConstruction',pending);throw e;}});}
 // Frown5895c0 / Smile589620.
 function bonezPlay(raw,name){const actor=nativeMrBonezChildView(raw,'bonez'),s=actor.execution;return scoped(actor,0x10,f=>{playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,name);const rect=frames.namedRectangle(s.field3c24,f.v.record(0,16),name);invoke(actor,s.field0,0x2c,rect);invoke(actor,s.field0,0x1f8);});}
 const frown=raw=>bonezPlay(raw,'MrBonesFrownanim'),smile=raw=>bonezPlay(raw,'MrBonesSmileanim');
 // MusicNote PlayAnim4e9490(index): +3c64 index, MusNote<colour>Anim, its bounds, then its draw point.
 function notePlay(raw,index){const actor=nativeMrBonezChildView(raw,'note'),s=actor.execution;return scoped(actor,0x118,f=>{s.field3c64=index|0;const row=NATIVE_MUSIC_NOTES[index];if(!row)fail('a note index 0..5');const name='MusNote'+row[0]+'Anim';
  playback.reset(s.field3c24,0);playback.selectNamed(s.field3c24,name);const rect=frames.namedRectangle(s.field3c24,f.v.record(8,16),name);invoke(actor,s.field0,0x2c,rect);invoke(actor,s.field0,0x38,f.v.record(0,8),row[1],row[2]);invoke(actor,s.field0,0x1f8);});}
 const draw=(actor,args)=>use('drawNativeMrBonezChild',(a,...v)=>createNativeToyDrawing(world).drawAlpo(a,...v),actor,...args);
 // Tile Draw5891e0 (shared with Sprite_VaseLid): lit tiles only, at the current frame's bounds.
 function tileDraw(actor,args){const s=actor.execution;if(!(s.flag3c64&255))return;return scoped(actor,0x10,f=>{const film=s.field3c24,rect=frames.rectangle(film,f.v.record(0,16),signedWord(film.field112));invoke(actor,s.field0,0x2c,rect);draw(actor,args);});}
 // Note Draw4e95c0: visible notes at the current frame's bounds, moved to their point unless index 6.
 function noteDraw(actor,args){const s=actor.execution;if(!(s.flag3c60&255))return;return scoped(actor,0x18,f=>{const film=s.field3c24,rect=frames.rectangle(film,f.v.record(8,16),signedWord(film.field112));invoke(actor,s.field0,0x2c,rect);const index=s.field3c64;
  if(index!==6){const row=NATIVE_MUSIC_NOTES[index];if(!row)fail('a note index 0..6');invoke(actor,s.field0,0x38,f.v.record(0,8),row[1],row[2]);}return draw(actor,args);});}
 function* hostUpdateTask(raw,table,runAlpo){const kind=Object.keys(tables).find(k=>tables[k].host===table);if(!kind)fail('canonical captured Host table');const actor=nativeMrBonezChildView(raw,kind),s=actor.execution;
  if(kind==='bonez'){invoke(actor,s.field0,0x1f8);yield* runAlpo(actor);return;} //584b20: +1f8, then AlpoSprite::RunUpdate
  yield* runAlpo(actor);
  if(kind==='note'&&(s.flag3c60&255))invoke(actor,s.field0,0x1f8); //588d10
 }
 function invoke(raw,table,slot,...args){if(world.invokeNativeMrBonezChildVirtual!==undefined)return call('invokeNativeMrBonezChildVirtual',raw,table,slot,...args);const kind=nativeMrBonezChildKind(table);if(!kind)return call('invokeUnknownNativeMrBonezChildVirtual',raw,table,slot,...args);const actor=nativeMrBonezChildView(raw,kind),s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0],kind);
  if(slot===0x74)return kind==='tile'?tileDraw(actor,args):kind==='note'?noteDraw(actor,args):draw(actor,args);
  if(slot===0x188)return 0xd1; //584210
  if(slot===0x2d8&&kind==='bonez')return initialize(actor,args[0],args[1],kind);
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
  return call('invokeUnknownNativeMrBonezChildVirtual',actor,table,slot,...args);}
 function destroy(raw,kind=kindOf(raw)){const actor=nativeMrBonezChildView(raw,kind);publish(actor.execution,tables[kind]);createNativeAlpoDestruction(world).destroy(actor);}
 function deleteActor(raw,flags=1,kind=kindOf(raw)){const actor=nativeMrBonezChildView(raw,kind);destroy(actor,kind);createNativeReferenceHeadDestruction(world).destroy(actor.execution['field'+tables[kind].headOffset.toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,initialize,invoke,destroy,deleteActor,frown,smile,notePlay,hostUpdateTask};
}
for(const kind of Object.keys(tables))registerNativeScenePropModule('bonez'+kind,{view:raw=>nativeMrBonezChildView(raw,kind),factory:world=>{const api=createNativeMrBonezChildren(world);return{...api,deleteActor:(a,f)=>api.deleteActor(a,f,kind)};}});
