import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {registerNativeExeFamilyRoomToy,createNativeFamilyRoomToyConstruction} from './native-family-room-toy-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE,createNativeReferenceLink,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToyCasePlacement} from './native-toy-case-placement.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeWorldFrameActorDrawing} from './native-world-frame-actor-drawing.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeCaseHostAdd} from './native-case-host-add.js';
import {createNativeCaseDropTarget} from './native-case-drop-target.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativePersonalityStartup} from './native-personality-startup.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativeWorldUpdate} from './native-world-update.js';
// Surprise.toy (module RVAs; full bodies and every table slot pinned by
// tests/petz/test_native_surprise.py). GetSprite 100026c0 builds, by LoadInfo selector:
//  0 Sprite_Pres_W1 : Sprite_Pres (0x3c84 bytes, head 3c78; EXE 4a0af0, tables 5038/5004/4ff4/4fe4),
//  1 Sprite_PLid_W1 : Sprite_PLid (0x3c74, head 3c68; EXE 4a0960, tables 4ce0/4cac/4c9c/4c8c),
//  2 Sprite_Bubl_B1 : ToySprite (0x3c74, head 3c68; 4eb7d0 inline, tables 4980/494c/493c/492c),
//  3 Sprite_Bubl_B2 : ToySprite (0x3c94, head 3c88; constructor 10001110, tables 4598/4564/4554/4544),
//  4 an 8-byte XDownload (table 4c80).
// The present's state is Host +10c (root 353c): 0 lid on, 3 open. Bubble fields: 3c68 size
// class 0..3, 3c6c life, byte 3c70 popped, doubles 3c78 speed and 3c80 angle. Module statics
// (per loaded module): s_BublCount 100079a8, s_WindFixed/Speed/Angle 10007990/98/a0, all 0.
export const NATIVE_SURPRISE_CONTAINER='Toyz/Surprise.toy',NATIVE_SURPRISE_SHA256='f9a3097ae4f4747ca0bb1c30559f6a35ab7d679332f08921b3c918cf07d2b426';
const CLASSES=Object.freeze({
 surprise:Object.freeze({selector:0,size:0x3c84,head:0x3c78,tables:[0x5038,0x5004,0x4ff4,0x4fe4],vb:[0x5338,0x5330],exe:[0x5b2768,0x5b2734,0x5b2724,0x5b2714]}),
 surpriselid:Object.freeze({selector:1,size:0x3c74,head:0x3c68,tables:[0x4ce0,0x4cac,0x4c9c,0x4c8c],vb:[0x4fd8,0x4fd0],exe:[0x5b2410,0x5b23dc,0x5b23cc,0x5b23bc]}),
 bubblemaker:Object.freeze({selector:2,size:0x3c74,head:0x3c68,tables:[0x4980,0x494c,0x493c,0x492c],vb:[0x4c74,0x4c6c]}),
 bubble:Object.freeze({selector:3,size:0x3c94,head:0x3c88,tables:[0x4598,0x4564,0x4554,0x4544],vb:[0x4894,0x488c]}),
});
export const NATIVE_SURPRISE_KINDS=Object.freeze(Object.keys(CLASSES));
export const NATIVE_SURPRISE_SIZES=Object.freeze(Object.fromEntries(Object.entries(CLASSES).map(([k,c])=>[k,c.size])));
export const nativeSurpriseKindForSelector=selector=>NATIVE_SURPRISE_KINDS.find(k=>CLASSES[k].selector===selector)??null;
// Module root/Host overrides each kind routes here (the rest are the EXE parents).
// Inherited AlpoSprite bodies every kind answers here: GetMoved 420aa0 / SetMoved 420ab0 (+3bcc),
// SetDirty(region) 420840, SetGrabRect 4209a0 (+3bb0), GetContainsPet 4a8620 and SetVelocity(speed, angle) 4a8b20.
const INHERITED=[0x22c,0x238,0x23c,0x44,0x210,0x290];
export const NATIVE_SURPRISE_SLOTS=Object.freeze({
 surprise:Object.freeze([...INHERITED,0x74,0x198,0x19c,0x1a4,0x1a8,0x1ac,0x1cc,0x240,0x244,0x248,0x24c,0x274,0x2a8,0x2cc,0x2e4,0x2e8,0x2ec,0x2f0,0x2f4]),
 surpriselid:Object.freeze([...INHERITED,0x2a8,0x2e0,0x2e4,0x2ec]),
 bubblemaker:Object.freeze([...INHERITED,0x2a8,0x2e0,0x2e4]),
 bubble:Object.freeze([...INHERITED,0x274,0x27c,0x2a8,0x2dc,0x2e0,0x2e4,0x2ec,0x2f0]),
});
const fixed=address=>Object.freeze({address}),cache=new WeakMap(),films=new WeakSet(),statics=new WeakMap(),kinds=new WeakMap();
const PRES_EXE=Object.freeze({root:fixed(0x5b2768),host:fixed(0x5b2734),member:fixed(0x5b2724),head:fixed(0x5b2714)}),LID_EXE=Object.freeze({root:fixed(0x5b2410),host:fixed(0x5b23dc),member:fixed(0x5b23cc),head:fixed(0x5b23bc)});
const PI=3.141592653589793,TAU=6.283185307179586; //100044e0/100044f0, copied to 10007968/10007978 at load
const SIZE_CLASS=[0,0,1,1,2,2,2,3,3,3],USED=['UsedA','UsedB','UsedC','UsedD'],POP=['PopA','PopB','PopC','PopD']; //100044f8, 10007154, 10007164
const ART='\\Art\\Sprites\\Toyz\\Pres_W1\\',PATH='\\Resource\\Toyz\\Surprise.toy';
const PETZ_MATCH=fixed(0x5a76e0);
export function nativeSurpriseTables(module){
 if(module?.container!==NATIVE_SURPRISE_CONTAINER||module.sha256!==NATIVE_SURPRISE_SHA256)throw Error('Native Surprise requires original module.');
 if(!cache.has(module)){const t=rva=>Object.freeze({module,rva}),out={};
  for(const[kind,c]of Object.entries(CLASSES)){const[root,host,member,head]=c.tables.map(t);out[kind]=Object.freeze({root,host,member,head,vb:Object.freeze({module,rva:c.vb[0],field0:-0x130,field4:c.head-0x130}),hostVb:Object.freeze({module,rva:c.vb[1],field0:-4,field4:c.head-0x3434})});registerNativeExeFamilyRoomToy(out[kind],kind);kinds.set(root,kind);kinds.set(host,kind);}
  out.film=Object.freeze({root:t(0x48d0),member:t(0x48ac)});films.add(out.film.root);out.smart=registerNativeModuleReleasingReferenceTable(t(0x48dc));out.auxiliary=t(0x4c80);cache.set(module,Object.freeze(out));}
 return cache.get(module);
}
export const nativeSurpriseKind=table=>kinds.get(table)??null;
export const isNativeSurpriseFilmTable=table=>films.has(table);
// The Host table of an actor whose root is a Surprise table (for embedded-Host checks).
export const nativeSurpriseHostTable=root=>{const kind=nativeSurpriseKind(root);return kind?nativeSurpriseTables(root.module)[kind].host:null;};
export const nativeSurpriseStatics=module=>{nativeSurpriseTables(module);if(!statics.has(module))statics.set(module,{count:0,windFixed:0,windSpeed:0,windAngle:0});return statics.get(module);};
const projected=new WeakMap();
export function nativeSurpriseView(raw,kind){
 const c=CLASSES[kind],heap=nativeRuntimeMemoryFor(raw),owner=heap?.owner(raw);if(!c||!owner||heap.bytes(owner).length!==c.size)throw Error('Native Surprise requires exact actor allocation.');
 const actor=createNativeActorStorage(heap,owner,'alpo');if(projected.has(actor)){if(projected.get(actor)!==kind)throw Error('Native Surprise actor kind mismatch.');return actor;}
 if(owner instanceof Uint8Array&&!owner.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(owner,key,Object.getOwnPropertyDescriptor(actor,key));
 const s=actor.execution,views=nativeActorRecordViews(heap,actor),b=heap.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.length);
 for(let o=0x3c68;o<c.head;o+=4){views.pointers.delete(o);Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>d.getInt32(o,true),set:n=>d.setInt32(o,n,true)});}
 if(kind==='bubble')Object.defineProperty(s,'flag3c70',{configurable:true,get:()=>d.getUint8(0x3c70),set:n=>d.setUint8(0x3c70,n)});
 for(const o of[c.head,c.head+4,c.head+8])views.pointers.add(o);Object.defineProperty(s,'field'+c.head.toString(16),{configurable:true,value:views.record(c.head,12)});projected.set(actor,kind);return actor;
}
export function createNativeSurprise(world,dispatch){
 const fail=n=>{throw Error(`Native Surprise requires ${n}.`);},nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const virtual=(a,t,slot,...args)=>{if(typeof dispatch!=='function')fail('native virtual dispatch');return dispatch(a,t,slot,...args);},v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 const rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n>>2;};
 const playback=createNativeFilmstripPlayback(world),frames=createNativeFilmstripFrames(world),push=(film,name)=>use('selectNativeSurpriseGroup',(f,n)=>playback.selectNamed(f,n),film,name),reset=film=>use('resetNativeSurpriseFilm',f=>playback.reset(f,0),film),ready=film=>{const q=film.field114;return(q.field90|0)<=(q.field98|0);};
 const data=a=>{const b=nativeRuntimeMemoryFor(a).bytes(a);return new DataView(b.buffer,b.byteOffset,b.length);},f64=(a,o,n)=>{const d=data(a);if(n!==undefined)d.setFloat64(o,n,true);return d.getFloat64(o,true);};
 const kindOf=a=>{const k=nativeSurpriseKind(a.execution.field0);if(!k)fail('canonical Surprise table');return k;};
 function frame(a,n,body){const h=nativeRuntimeMemoryFor(a),b=call('getNativeSurpriseStackBytes',a,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const sound=(a,table,out,index)=>virtual(a,table,0x2a4,out,index,0,100,0,0); //PlaySoundIndex(out, id, 0, 100, 0, 0)
 const statics=a=>nativeSurpriseStatics(a.execution.field0.module);
 const publish=(a,t)=>{const s=a.execution,vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;};
 // ---- construction ----
 // GetSprite 100026c0 (one saved automatic word) for every selector.
 function factoryFrame(info,body){return frame(info,4,(_h,_r,views)=>{views.record(0,4).field0=0;return body();});}
 // Selectors 0..2 install the final virtual bases and head before the nonvirtual base
 // constructor (4a0af0, 4a0960 or ToySprite 4eb7d0 with 0); the bubble's own constructor
 // 10001110(1) does that itself, recording its unwind state in its 8-byte frame.
 function construct(raw,module,kind){
  const t=nativeSurpriseTables(module)[kind],a=nativeSurpriseView(raw,kind),s=a.execution,head=s['field'+CLASSES[kind].head.toString(16)];
  const body=mark=>{s.field130=t.vb;s.field3434=t.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);mark();
   try{createNativeFamilyRoomToyConstruction(world).constructBase(a,0);}catch(e){if(Number.isInteger(e?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
   if(kind==='surprise'){publish(a,PRES_EXE);s.flag365d=1;s.field3674=25;for(const o of[0x3c68,0x3c6c,0x3c70,0x3c74])s['field'+o.toString(16)]=0;publish(a,t);} //4a0af0 tail
   else if(kind==='surpriselid'){publish(a,LID_EXE);s.flag365d=1;s.flag3660=1;s.field3670=24;publish(a,t);} //4a0960 tail
   else if(kind==='bubblemaker'){publish(a,t);for(const o of[0x365c,0x365d,0x365e,0x3660])s['flag'+o.toString(16)]=1;} //100027f1
   else{publish(a,t);s.flag366a=0;s.flag3669=0;s.flag3668=0;const g=statics(a);g.count=(g.count+1)|0;s.field3c68=0;const n=rand();s.field3c78=0;s.field3c80=0;s.flag3c70=0;s.field3c7c=0;s.field3c84=0;s.field3c6c=(n%300+100)|0;}
   return a;};
  if(kind==='bubblemaker')return body(()=>{});
  return frame(a,8,(h,r,views)=>{views.record(0,4).field0=0;h.writePointer(r,4,a);return body(()=>{if(kind==='bubble')views.record(0,4).field0=1;});});
 }
 // The bubble's destructor 10001280 drops the module count before ToySprite's teardown.
 function destroyed(a){if(kindOf(a)==='bubble'){const g=statics(a);g.count=(g.count-1)|0;}}
 // ---- shared helpers (Sprite_Bask idiom: Host::GetHostList 4c0c90 into an automatic pfvector) ----
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function children(a,views,offset,body,host=a.execution.field3430,matcher=0,flags=0){const h=nativeRuntimeMemoryFor(a);for(const n of[0,12,16,20])views.pointers.add(offset+n);
  const vector=views.record(offset,12),p=views.record(offset+12,16),out=createNativeWorldFrameOutput(world);vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);
  try{out.constructPredicate(p,0);if(matcher)p.field0=matcher;try{const adapter=matcher||world.invokeNativeSceneCandidatePredicate!==undefined?world:new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return out.invokePredicate;const x=Reflect.get(o,k,o);return typeof x==='function'?x.bind(world):x;}});const q=createNativeSceneCandidateQuery(adapter);if(matcher)q.query(host,vector,p,flags);else q.enumerate(host,vector,p,flags);}finally{out.destroyPredicate(p);}
   const list=[];for(let i=0;i<(vector.field4|0);i++)list.push(h.readPointer(vector.field0,i*4));const r=body(list);free(vector.field0);vector.field0=null;return r;}
  catch(e){if(Number.isInteger(e?.nativeCode))free(vector.field0);throw e;}}
 const childRect=c=>{const r=createNativeFramePointVirtuals(world).invoke(c,c.execution.field0,0x28);return{field0:r.left??r.field0,field4:r.top??r.field4,field8:r.right??r.field8,fieldc:r.bottom??r.fieldc};};
 const childPoint=c=>{const p=createNativeFramePointVirtuals(world).invoke(c,c.execution.field0,0x34);return{x:(p.x??p.field0)|0,y:(p.y??p.field4)|0};};
 const adj=(c,i)=>c.execution['field'+(0x3ac4+i*4).toString(16)]|0; //GetAdjValue 4206c0 (every class)
 const state=a=>a.execution.field3430.field10c|0;
 const hostArea=s=>!nil(s.field3b64)&&!nil(castNativeStartupArea(s.field3b64,world));
 const insideSprite=a=>{const s=a.execution;if(nil(s.field3b64)||hostArea(s))return false;return !nil(call('castNativeHost',a,s.field3b64,'AlpoSprite'));};
 const grab=(c,l,t,r,b)=>{const mh=nativeRuntimeMemoryFor(c),base=mh.bytes(c).byteOffset-mh.bytes(mh.owner(c)).byteOffset,g=createNativeHeapRecordViews(mh,mh.owner(c)).record(base+0x3bb0,16);g.field0=l|0;g.field4=t|0;g.field8=r|0;g.fieldc=b|0;}; //SetGrabRect 4209a0
 // ---- Sprite_Pres (EXE) ----
 // GetMoreRoom 4a0bd0: only an open present (state exactly 3) takes more.
 const moreRoom=a=>state(a)===3?1:0;
 // IsBasketLike 4a0be0: open (nonzero) and lying in an Area.
 const basketLike=a=>state(a)!==0&&hostArea(a.execution)?1:0;
 // GetDropTest 4a0f70: the candidate's point, else the cursor, inside the band and the
 // present in an Area; then 2 when the candidate is Presable (+154) and +1a8 agrees.
 function dropTest(a,target){const s=a.execution,inside=(x,y)=>x>=s.field3c68&&x<s.field3c70&&y>=s.field3c6c&&y<s.field3c74,p=childPoint(target);
  if(!inside(p.x,p.y)){const shell=call('getShlGlobals');if(!inside(shell.field2f8|0,shell.field2fc|0))return 0;}
  if(!hostArea(s))return 0;return low(target.execution.flag3660)&&low(v(a,0x1a8))?2:1;}
 // 4a0c20 / 4a0c50: the centre 20 pixels lower, or unchanged.
 function point(a,out,drop){const p=childPoint(a);out.field0=p.x;out.field4=(p.y+drop)|0;return out;}
 // FixRects 4a14b0(force): carry children with a move, rebuild the band (+3c68) when moved or
 // forced, then force becomes 1 (4a15c6 stores 1 in the argument, read back at 4a1676), so
 // SetRects(child, force) aligns every toy child after a move; dirty each child, then +3bb0.
 function fixRects(a,force){const s=a.execution;return frame(a,0x34,(h,raw,views)=>children(a,views,0,list=>{
  if(low(v(a,0x238))&&(s.field3ba4|0)!==0&&list.length>0)for(const c of list){const r=createNativeHeapRecordViews(h,s.field3ba0).record(0,16),px=half(r.field0+r.field8),py=half(r.field4+r.fieldc),o=childPoint(a),q=childPoint(c);createNativeAlpoDrawPoint(c,world).setDrawPoint(views.record(0x20,8),(q.x+o.x-px)|0,(q.y+o.y-py)|0);} //439320 per child
  if(low(v(a,0x238))||low(force)){force=1;v(a,0x23c,0);const r=v(a,0x28);s.field3c68=r.field0;s.field3c70=r.field8;s.field3c6c=r.field4;s.field3c74=r.fieldc;
   if(insideSprite(a))s.field3c74=(s.field3c6c+10)|0;else{const top=s.field3c6c;s.field3c74=(top+(state(a)!==0?30:45))|0;s.field3c6c=(top-10)|0;}}
  for(const c of list){if(isToy(c))setRects(a,c,force);createNativeAlpoDrawPoint(a,world).forwardDirty(0x48,childRect(c),0);const mh=nativeRuntimeMemoryFor(c),base=mh.bytes(c).byteOffset-mh.bytes(mh.owner(c)).byteOffset;createNativeAlpoDrawPoint(a,world).forwardDirty(0x44,createNativeHeapRecordViews(mh,mh.owner(c)).record(base+0x160,0x34),0);}
  const clip=createNativeHeapRecordViews(h,h.owner(a)).record(0x3bb0,16),r=v(a,0x28);clip.field0=r.field0;clip.field8=r.field8;clip.field4=r.field4;clip.fieldc=r.fieldc;clip.field4=s.field3c74;}));}
 const half=x=>{x|=0;return((x-(x>>31))|0)>>1;};
 const isToy=c=>world.isNativeSurpriseChildToy===undefined?!!c.execution.field0?.module||nativeSurpriseKind(c.execution.field0)!==null:call('isNativeSurpriseChildToy',c); //+20 GetIsToyz
 // SetRects 4a1730(child, adjust): nested in a sprite, the band is the grab rectangle; a
 // lid aligns with the draw rectangle's top-left; other contents are nudged inside in order.
 function setRects(a,c,adjust){const s=a.execution;
  if(insideSprite(a))return grab(c,s.field3c68,s.field3c6c,s.field3c70,s.field3c74);
  let{field0:l,field4:t,field8:r,fieldc:b}=childRect(c);
  if(low(adjust)){const d=v(a,0x28),dl=d.field0|0,dt=d.field4|0,db=d.fieldc|0;
   if(adj(c,2)===25){const x=(dl-l)|0,y=(dt-t)|0;l+=x;r+=x;t+=y;b+=y;}
   else{if(l<s.field3c68+10){const x=(s.field3c68-l+10)|0;l+=x;r+=x;}
    if(r>s.field3c70-10){const x=(s.field3c70-r-10)|0;l+=x;r+=x;}
    if(t>s.field3c74-20){const y=(s.field3c74-t-20)|0;t+=y;b+=y;}
    if(t<s.field3c6c-5){const y=(s.field3c6c-t-5)|0;t+=y;b+=y;}
    if(b>db-10){const y=(db-b-10)|0;t+=y;b+=y;}}
   createNativeAlpoDrawPoint(c,world).setDrawRect({field0:l|0,field4:t|0,field8:r|0,fieldc:b|0});}
  grab(c,l,t,r,s.field3c74);}
 // Host +14 4a1050: SetRects(child, 1), dirty its rectangle and region, foley 9 (lid) or 11
 // when it came from another host, then Host::MoveAlpoInside 4c1c60.
 function moveInside(a,c,from){setRects(a,c,1);createNativeAlpoDrawPoint(a,world).forwardDirty(0x48,childRect(c),0);const mh=nativeRuntimeMemoryFor(c),base=mh.bytes(c).byteOffset-mh.bytes(mh.owner(c)).byteOffset;createNativeAlpoDrawPoint(a,world).forwardDirty(0x44,createNativeHeapRecordViews(mh,mh.owner(c)).record(base+0x160,0x34),0);
  if(!nil(from))v(a,0x2a8,adj(c,2)===25?9:11,-1);createNativeSceneMembership(world).moveToArea(world.global66a810,c,a.execution.field3430,-1);return 1;}
 // Host +28 4a1270 / +2c 4a1310: the lid (adjective 2 = 25) closes (0, RestingA) or opens
 // (3, RestingB, foley 10) the present, posting 0x85d on a change; then +138 follows the child.
 function lidChanged(a,c,sign){const s=a.execution,host=s.field3430;
  if(adj(c,2)===25){const next=sign>0?0:3;if(!nil(call('getNativeApplicationGlobals').field24)&&(host.field10c|0)!==next)call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0); //Get_DlgGlobals 478410 +24
   host.field10c=next;push(s.field3c24,sign>0?'RestingA':'RestingB');v(a,0x1f8);if(sign<0)v(a,0x2a8,10,-1);}
  s.field138=(s.field138+sign*(c.execution.field138|0))|0;}
 // Host +0 4a0db0: with the lid on, the lid takes the click (its Host slot 0); then AlpoSprite::RunClicks.
 function runClicks(a,base){const s=a.execution;if(state(a)===0)frame(a,0x1c,(h,raw,views)=>children(a,views,0,list=>{for(const c of list)if(adj(c,2)===25)hostInvoke(c,0);}));return base(a);}
 const hostInvoke=(c,slot,...args)=>{const t=c.execution.field3430.field0;if(world.invokeNativeSurpriseHost!==undefined)return call('invokeNativeSurpriseHost',c,t,slot,...args);return createNativeFamilyRoomToyPhases(world,createNativeWorldUpdate(null,world).updateScenePhase).invokeHost(c,t,slot,...args);};
 // Host +8 4a0ea0: a closed present holding a pet sometimes jiggles (percentChance(2) first).
 function runUpdate(a,base){const s=a.execution;base(a);if(state(a)===0&&low(v(a,0x2b8,2))&&ready(s.field3c24)&&low(v(a,0x210)))push(s.field3c24,'UsedA');return v(a,0x1f8);}
 // +198 4a0f20 / +19c 4a0f40: names chosen by state.
 const grabbed=a=>createNativeToyPickup(world,dispatch).pickup(a,state(a)?'GrabbedB':'GrabbedA');
 const dropped=a=>createNativeToyPickup(world,dispatch).release(a,state(a)?'DroppedB':'DroppedA',state(a)?'RestingB':'RestingA');
 // +274 4a18f0: Used/Resting by state when idle, foley 1 regardless; without film, SetGrabbing(null, actor).
 function setUsed(a,user){const s=a.execution;if(nil(s.field3c24)){if(!nil(user))v(a,0x220,null,user);return;}
  if(ready(s.field3c24)){push(s.field3c24,state(a)?'UsedB':'UsedA');push(s.field3c24,state(a)?'RestingB':'RestingA');}v(a,0x2a8,1,-1);}
 // +2cc 4a1980: AwayA closed, AwayB open, from the away film, then +2d0.
 const away=(a,offset,rect,p)=>createNativeToyCasePlacement(world).place(a,(frames.find(a.execution.field3c60,state(a)?'AwayB':'AwayA')+offset)<<16>>16,rect,p);
 // +1cc 4a10e0: contents except the lid go to the Case (else back to the Area).
 function putStuffInShelf(a){const s=a.execution;if(!low(s.field3430.flag8))return;return frame(a,0x1c,(h,raw,views)=>children(a,views,0,list=>{
  for(const c of list){if(adj(c,2)===25)continue;let placed=false;if(low(c.execution.flag365d)){const caseActor=world.global66ab54;placed=low(createNativeCaseHostAdd(world).add(caseActor.execution.field3430,c,a));}if(!placed)createNativeSceneMembership(world).addToCurrent(world.global66a810,c,-1);}}));}
 // +200 4a13c0: taken out of the Case while held, TakeOut/Grabbed by state; then
 // ToySprite::RemInHostExtraCode with state-chosen names.
 function removed(a,scene,base){const s=a.execution;
  if(!nil(s.field3c38)){const ref=world.getPetStartupCaseReference===undefined?createNativePetStartupWorldReferences(world).caseReference():call('getPetStartupCaseReference'),match=scene===(nil(ref.fieldc)?null:ref.fieldc.host);const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}
   if(match){reset(s.field3c24);push(s.field3c24,state(a)?'TakeOutB':'TakeOutA');push(s.field3c24,state(a)?'GrabbedB':'GrabbedA');s.flag3666=0;}}
  return base(a,scene,state(a)?'GrabbedB':'GrabbedA',state(a)?'RestingB':'RestingA');}
 // Draw 4a19d0: the present; open, its contents and (past TakeOutB) the front overlay, key 253.
 function draw(a,clip,bounds,destination,flags){const s=a.execution;createNativeToyDrawing(world).drawAlpo(a,clip,bounds,destination,flags);
  return frame(a,0x130,(h,raw,views)=>{if(state(a)===0)return;children(a,views,0,list=>{for(const c of list)createNativeWorldFrameActorDrawing(world).drawChild(c,destination,0);});
   const film=s.field3c24,name=film.field10,current=frames.find(film,name),take=frames.find(film,'TakeOutB');if(((current<<16)>>16)<=((take<<16)>>16))return;
   const rect=views.record(0x20,16),b=v(a,0x28);rect.field0=b.field0;rect.field8=b.field8;rect.field4=b.field4;rect.fieldc=b.fieldc;
   const at=(film.field112<<16)>>16,front=(frames.count(film,current)+at)|0,from=frames.rectangle(film,{},at),to=frames.rectangle(film,{},front);
   rect.field0=(rect.field0+to.field0-from.field0)|0;rect.field4=(rect.field4+to.field4-from.field4)|0;rect.field8=(rect.field0-to.field0+to.field8)|0;rect.fieldc=(rect.field4-to.field4+to.fieldc)|0; //MoveFrameRect 435b30
   createNativeTextureDrawing(world).draw(film,front,destination,rect,rect,0xfd);});}
 // ---- module objects ----
 const download=(a,selector)=>{const h=nativeRuntimeMemoryFor(a),loaded=use('loadNativeHostToyDownload',(t,p,sel)=>createNativeDownloadLoading(world,h).load(t,p,sel),2,PATH,selector);if(nil(loaded))return null;if(world.castNativeHostToyDownload===undefined){const t=loaded.execution?.field0??loaded.field0;return nativeSurpriseKind(t)?loaded:null;}return call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');}; //DLLNew 463600, __RTDynamicCast(XDownload->ToySprite): only the four ToySprite classes cast
 // Sprite_Pres_W1 +2f4 10002910 NewNewPLid: selector 1.
 const newLid=a=>download(a,1);
 // Host +1c 10002480 RealFillOnce(mode, explicit): the Bubble Maker (selector 2) 50 above,
 // moved inside, then Sprite_Pres::RealFillOnce 4a0d40 (the lid by +2f4, 50 above, inside).
 function fillOnce(a,mode,explicit){const place=(c,views)=>{v(c,0x2d8,1,0);const p=v(a,0x34,views.record(0,8));p.field4=((p.field4|0)-50)|0;v(c,0x38,views.record(8,8),p.field0|0,p.field4|0);hostInvoke(a,0x14,c,null);};
  return frame(a,0x10,(h,raw,views)=>{if(!low(explicit)){const c=download(a,2);if(!nil(c))place(c,views);}
   frame(a,0x10,(h2,raw2,inner)=>{if(low(explicit))return;const c=v(a,0x2f4);if(!nil(c))place(c,inner);});});} //Sprite_Pres::RealFillOnce 4a0d40 inside the module frame
 // +2a8 10002520: pickups rand%3, drops surface then 3..4, lid on 7..8, lid off 5..6, insert 9.
 function presFoley(a,event,flavor){return frame(a,0x64,(h,raw,views)=>{const t=a.execution.field0;
  if(event===0)return sound(a,t,views.record(0,20),rand()%3);
  if(event===1||event===4){v(a,0x2ac);const tt=a.execution.field0;return sound(a,tt,views.record(0x14,20),(rand()%2+3)|0);}
  if(event===9)return sound(a,t,views.record(0x28,20),(rand()%2+7)|0);
  if(event===10)return sound(a,t,views.record(0x3c,20),(rand()%2+5)|0);
  if(event===11)return sound(a,t,views.record(0x4c,20),9);
  return createNativeAlpoEventSound(world,dispatch).handle(a,event,flavor);});}
 // Lid +2a8 10002360 / Bubble Maker +2a8 10002140: pickup and drop pairs.
 function lidFoley(a,event,flavor){return frame(a,0x28,(h,raw,views)=>{if(event!==0&&event!==1&&event!==4)return createNativeAlpoEventSound(world,dispatch).handle(a,event,flavor);if(event!==0)v(a,0x2ac);const t=a.execution.field0;return sound(a,t,views.record(event===0?0x14:0,20),((rand()%2)+(event===0?0:2))|0);});}
 function makerFoley(a,event,flavor){return frame(a,0x28,(h,raw,views)=>{if(event!==0&&event!==1&&event!==4)return createNativeAlpoEventSound(world,dispatch).handle(a,event,flavor);if(event!==0)v(a,0x2ac);return sound(a,a.execution.field0,views.record(event===0?0x14:0,20),event===0?0:1);});}
 // Bubble +2a8 10001bc0: pickups, drops and slides are silent.
 const bubbleFoley=(a,event,flavor)=>event===0||event===1||event===4?undefined:createNativeAlpoEventSound(world,dispatch).handle(a,event,flavor);
 // Module Petz5Filmstrip (tables 48d0/48ac) at +3c24/+3c60, current frame cleared.
 function film(a,field,path){const s=a.execution,h=nativeRuntimeMemoryFor(a),strips=createNativeFilmstripLoading(world),raw=call('allocateNativePetConstruction',0x150);let strip=null;
  if(!nil(raw)){h.bytes(raw).fill(0);try{use('constructNativePetz5Filmstrip',(r,l)=>strips.construct(r,l),raw,s.field4);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}const t=nativeSurpriseTables(s.field0.module).film;raw.field0=t.root;raw.field8=t.member;strip=raw;}
  s[field]=strip;use('loadNativePetz5Filmstrip',(r,p)=>strips.load(r,p),strip,path);s[field].field112=0;}
 const sounds=(a,path)=>use('loadNativeStarterToySounds',(x,p)=>createNativeSoundStartup(x,world).load(p),a,path);
 function banner(a,path){const s=a.execution,h=nativeRuntimeMemoryFor(a),member=s.field364c;return use('loadNativeStarterToyBanner',(x,m,t,p,vv)=>createNativeBannerLoading(world).loadNativeBreedBanner(x,m,t,p,vv),a,member,member.field0,path,nativeActorRecordViews(h,a).record(0x3650,12));}
 // +2e0: the lid 100021c0 and the Bubble Maker 10001d90 load fixed Pres_W1 art; the bubble 10001350 only its strip and sounds.
 function resources(a){const k=kindOf(a);
  if(k==='surpriselid'){film(a,'field3c24',ART+'Pres_W2.spr');film(a,'field3c60',ART+'Pres_W2_Away.spr');sounds(a,ART+'Sounds_PLid_W1.txt');return banner(a,ART+'BEvent_PLid_W1.txt');}
  if(k==='bubblemaker'){film(a,'field3c24',ART+'Bubl_B1.spr');film(a,'field3c60',ART+'Bubl_B1_Away.spr');sounds(a,ART+'Sounds_Bubl_B1.txt');return banner(a,ART+'BEvent_Bubl_B1.txt');}
  if(k==='bubble'){film(a,'field3c24',ART+'Bubl_B2.spr');return sounds(a,ART+'Sounds_Bubl_B2.txt');}
  fail('recovered resource override');}
 // +2e4 InitToyExtraCode(first, host).
 function properties(a,first){const k=kindOf(a),set=(i,n)=>v(a,0x190,i,n),setr=(i,base,mod)=>{const t=a.execution.field0;virtual(a,t,0x190,i,(base+rand()%mod)|0);};
  if(k==='surprise'){if(!low(first))return;for(const[i,n]of[[2,24],[6,0],[7,12],[8,100],[9,40],[10,25],[19,20]])set(i,n);return;} //10002410
  if(k==='surpriselid'){if(!low(first))return;for(const[i,n]of[[2,25],[6,0],[7,12],[8,50],[9,20],[10,25],[19,20],[26,20]])set(i,n);return;} //100022e0
  if(k==='bubblemaker'){if(!low(first))return;set(2,-1);set(6,5);set(7,8);for(const[i,base,mod]of[[8,35,11],[9,35,11],[10,21,5],[26,25,11],[32,50,11],[27,75,11]])setr(i,base,mod);return;} //10001eb0
  return bubbleProperties(a,first);}
 // Bubble +2e4 10001410: sort depth 20000, a size class, first-time adjectives, then every
 // pet in the Area learns about the bubble (a temporary XTSmartPtr, table 48dc).
 function bubbleProperties(a,first){const s=a.execution;return frame(a,0x1c,(h,raw,views)=>{
  s.field3b6c=20000;s.flag3b78=1;s.field3c68=SIZE_CLASS[rand()%10];
  if(low(first)){if(low(v(a,0x2b8,0x41))){v(a,0x190,2,0x22);const t=s.field0;virtual(a,t,0x190,0x22,(rand()%11+0x5a)|0);}else v(a,0x190,2,1);
   v(a,0x190,6,0xb);v(a,0x190,7,0xe);const n8=rand(),t8=s.field0;virtual(a,t8,0x190,8,(Math.imul(s.field3c68,5)+n8%11)|0);
   for(const[i,base,mod]of[[9,10,11],[10,1,5],[0x13,0x37,11],[0x17,0xf,11],[0x19,0x5a,11],[0x1a,0x5a,11],[0x1b,0xf,11]]){const t=s.field0;virtual(a,t,0x190,i,(rand()%mod+base)|0);}
   v(a,0x190,0x24,0x14);}
  const pets=children(a,views,0,list=>list,world.global66a820,PETZ_MATCH,2); //RealGetAlpoList 10002c60 on g_Oberon+10; pets answer +2ec with PetSprite::GetPersonality 4cfde0 (+3d44)
  const links=createNativeReferenceLink(world),table=nativeSurpriseTables(s.field0.module).smart;
  for(const pet of pets){const ref=views.record(0x0c,16);for(let i=0;i<16;i+=4)views.pointers.add(0x0c+i);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=table;links.assign(ref,a);
   try{const personality=isNativeBreedVtable(pet.execution.field0)?pet.execution.field3d44:virtual(pet,pet.execution.field0,0x2ec);use('learnNativeSurpriseBubble',(p,r)=>createNativePersonalityStartup(world).learn(p,r),personality,ref);}finally{if(ref.field4!==ref)links.detach(ref);}}
 });}
 // Bubble Maker Host +8 10001fb0: whenever its strip runs out it pumps (UsedA) and, below 40
 // bubbles, blows one (selector 3) from 10 left/18 up at speed 7, angle PI + 0.1*(0..2);
 // 20% of the time every pet hears of it; then a pump sound.
 function makerUpdate(a,base){const s=a.execution;base(a);
  if(ready(s.field3c24))frame(a,0x1c,(h,raw,views)=>{push(s.field3c24,'UsedA');
   if(statics(a).count<40){const b=download(a,3);if(!nil(b)){v(b,0x2d8,1,0);const p=v(a,0x34,views.record(0,8));p.field0=((p.field0|0)-10)|0;p.field4=((p.field4|0)-18)|0;v(b,0x38,views.record(8,8),p.field0|0,p.field4|0);
    const n=rand()%3;v(b,0x290,views.record(8,16),7,n*0.1+PI);createNativeSceneMembership(world).addToCurrent(world.global66a810,b,-1);
    if(low(v(a,0x2b8,0x14)))use('notifyNativeSurpriseEvent4cefd0',(...x)=>createNativeAlpoDestruction(world).notify(...x),5,b,a,0);}}
   const t=s.field0;sound(a,t,views.record(4,20),(rand()%2+2)|0);});
  return v(a,0x1f8);}
 const wrap=angle=>{while(angle>PI)angle-=TAU;while(angle<-PI)angle+=TAU;return angle;};
 // Bubble Host +8 10001740: its own drift (+-0.2, speed 0..5), the shared wind (+-0.1,
 // speed 0..3, once per shell tick +368), both offsets, then life, cursor pops and the strip.
 function bubbleUpdate(a,base){const s=a.execution;base(a);
  f64(a,0x3c78,f64(a,0x3c78)+(rand()%2!==0?0.2:-0.2));f64(a,0x3c80,f64(a,0x3c80)+(rand()%2!==0?0.2:-0.2));
  let sp=f64(a,0x3c78);sp=sp<5?sp:5;sp=sp>0?sp:0;f64(a,0x3c78,sp);f64(a,0x3c80,wrap(f64(a,0x3c80)));
  const g=statics(a),tick=call('getShlGlobals').field368|0;
  if(tick!==g.windFixed){g.windSpeed+=rand()%2!==0?0.1:-0.1;g.windAngle+=rand()%2!==0?0.1:-0.1;let w=g.windSpeed<3?g.windSpeed:3;g.windSpeed=w>0?w:0;g.windAngle=wrap(g.windAngle);g.windFixed=call('getShlGlobals').field368|0;}
  v(a,0x2c8,f64(a,0x3c78),f64(a,0x3c80));v(a,0x2c8,g.windSpeed,g.windAngle);
  if(!low(s.flag3c70)){const life=s.field3c6c;s.field3c6c=(life-1)|0;
   if(life===0)v(a,0x2f0);else{const shell=call('getShlGlobals'),r=v(a,0x28),x=shell.field2f8|0,y=shell.field2fc|0;if(x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc&&low(v(a,0x2b8,0x4b)))v(a,0x2f0);}}
  if(ready(s.field3c24)){if(low(s.flag3c70)){const holder=s.field3320;if(!nil(holder))virtual(holder,holder.execution.field0,0x104);v(a,0x6c,1);return v(a,0x1f8);}push(s.field3c24,USED[s.field3c68]);}
  return v(a,0x1f8);}
 // Bubble +2f0 10001b40 Pop: popped, reset, PopX, a small (0..3) or, for the two larger
 // classes, any (0..5) pop sound. +2ec 10001b00 (grabbed) and +274 10001b20 (used) pop.
 function pop(a){const s=a.execution;return frame(a,0x14,(h,raw,views)=>{s.flag3c70=1;reset(s.field3c24);push(s.field3c24,POP[s.field3c68]);const t=s.field0,n=rand();return sound(a,t,views.record(0,20),n%(s.field3c68>=2?6:4));});}
 function grabbedStuff(a){v(a,0x2f0);return call('setNativeAlpoInputCursor',world.global663238,0);} //XCursor::PushTransitionToNeutral 45eb20(0)
 // Root slot routing for the module and Sprite_Pres bodies.
 function invoke(a,table,slot,...args){const k=nativeSurpriseKind(table);if(!k||!NATIVE_SURPRISE_SLOTS[k].includes(slot))fail(`recovered slot 0x${slot.toString(16)}`);
  if(slot===0x238)return a.execution.flag3bcc;if(slot===0x23c){a.execution.flag3bcc=Number(args[0])&255;return;}if(slot===0x44)return createNativeAlpoDrawPoint(a,world).forwardDirty(slot,...args);
  if(slot===0x22c){const r=args[0];grab(a,r.field0,r.field4,r.field8,r.fieldc);return r;}
  if(slot===0x210)return createNativeCaseDropTarget(world).children(a);
  if(slot===0x290){const[out,speed,angle]=args;f64(a,0x3bd0,speed);f64(a,0x3bd8,angle);for(const o of[0x3be0,0x3be4,0x3be8,0x3bec])data(a).setInt32(o,0,true);const h=nativeRuntimeMemoryFor(out),b=h.bytes(out),d=new DataView(b.buffer,b.byteOffset,16);d.setFloat64(0,Math.cos(angle)*speed,true);d.setFloat64(8,Math.sin(angle)*speed,true);return out;} //the returned point is unused by the pump
  if(slot===0x2a8)return(k==='surprise'?presFoley:k==='surpriselid'?lidFoley:k==='bubblemaker'?makerFoley:bubbleFoley)(a,...args);
  if(slot===0x2e0)return resources(a);
  if(slot===0x2e4)return properties(a,...args);
  if(k==='surprise'){
   if(slot===0x74)return draw(a,...args);if(slot===0x198)return grabbed(a);if(slot===0x19c)return dropped(a);if(slot===0x1a4)return dropTest(a,...args);
   if(slot===0x1a8)return moreRoom(a);if(slot===0x1ac)return fixRects(a,...args);if(slot===0x1cc)return putStuffInShelf(a);if(slot===0x240)return basketLike(a);
   if(slot===0x244)return 1;if(slot===0x248)return point(a,args[0],20);if(slot===0x24c)return point(a,args[0],0);if(slot===0x274)return setUsed(a,...args);
   if(slot===0x2cc)return away(a,...args);if(slot===0x2e8)return createNativeHostInitialization(a,world).init(a.execution.field3430,3,0,0);if(slot===0x2ec)return 2;if(slot===0x2f0)return setRects(a,...args);if(slot===0x2f4)return newLid(a);
}
  if(k==='surpriselid'&&slot===0x2ec)return 3; //4cd1e0
  if(k==='bubble'){if(slot===0x274)return v(a,0x2f0);if(slot===0x2f0)return pop(a);if(slot===0x27c)return 1;if(slot===0x2dc)return 1;if(slot===0x2ec)return grabbedStuff(a);}
  fail(`recovered slot 0x${slot.toString(16)}`);}
 return{factoryFrame,construct,destroyed,invoke,fillOnce,runClicks,runUpdate,makerUpdate,bubbleUpdate,moveInside,lidChanged,removed,draw,dropTest,fixRects,setRects,putStuffInShelf,setUsed,pop,grabbedStuff,presFoley,lidFoley,makerFoley,bubbleFoley,resources,properties,newLid,moreRoom,basketLike,wrap};
}
