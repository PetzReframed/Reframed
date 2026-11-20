import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeCaseHostAdd} from './native-case-host-add.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeWorldFrameActorDrawing} from './native-world-frame-actor-drawing.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables,nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativeFrameRectangleTable} from './native-frame-point-virtuals.js';
import {castNativePetUpdateAttachment} from './native-pet-startup-world-references.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';

export const NATIVE_MARBLE_VASE_SHA256='89cd5c9a53a6bfe2462c25698f14d140135340a1a3e4707eb58a1c0694024876';
// The Flowers toy's selector-0 potted flower (Sprite_Bowl_F1); selector 1 is a butterfly.
const isNativeVaseFlowerPot=t=>t?.module?.container==='Toyz/Flowers.toy'&&nativeFamilyRoomToyKind(t)==='bowl';
export const NATIVE_MARBLE_VASE_SLOTS=Object.freeze([0x1a4,0x1a8,0x1ac,0x1cc,0x2e4,0x2e8,0x2ec,0x2f0]);
// Sprite_Vase_M1 original module: properties12f0, admission1390 and
// position1a60. Container traversal/drawing are separate from these operations.
export function createNativeMarbleVase(world,dispatch){
 const fail=n=>{throw Error(`Native Marble Vase requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const invoke=(...a)=>(dispatch??createNativeToyUpdateVirtuals(world))(...a),v=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args),nil=x=>x===null||x===0;
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMarbleVaseStackBytes',actor,n);if(!h||!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const copy=(to,from)=>{to.field0=from.field0;to.field4=from.field4;to.field8=from.field8;to.fieldc=from.fieldc;return to;};
 const behavior=actor=>use('castNativeMarbleVaseBehavior',a=>{if(!isNativeFrameRectangleTable(a.execution.field0))fail('canonical VaseBehavior-negative actor');return null;},actor);
 const seed=actor=>use('castNativeMarbleVaseSeed',a=>{if(nativeFamilyRoomToyKind(a.execution.field0)==='seed')return a;if(!isNativeFrameRectangleTable(a.execution.field0))fail('canonical Sprite_Seed-negative actor');return null;},actor);
 const area=(actor,host)=>use('castNativeMarbleVaseArea',h=>castNativePetUpdateAttachment(actor,h,world),host);
 //1110: exact direct-Toy constructor, eight-byte automatic state, moved head.
 function construct(raw,module){
  const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw),actor=createNativeActorStorage(heap,owner,'alpo'),s=actor.execution,t=nativeFamilyRoomToyTables(module);
  if(module.sha256!==NATIVE_MARBLE_VASE_SHA256||nativeFamilyRoomToyKind(t.root)!=='vase'||heap.bytes(actor).length!==0x3c84)fail('canonical Vase allocation');
  if(owner instanceof Uint8Array&&!owner.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(owner,k,Object.getOwnPropertyDescriptor(actor,k));
  const views=nativeActorRecordViews(heap,actor);views.pointers.delete(0x3c68);const rect=views.record(0x3c68,16),head=views.record(0x3c78,12);
  for(let o=0;o<16;o+=4)Object.defineProperty(s,'field'+(0x3c68+o).toString(16),{configurable:true,get:()=>rect['field'+o.toString(16)],set:x=>rect['field'+o.toString(16)]=x});
  for(const o of[0x3c78,0x3c7c,0x3c80])views.pointers.add(o);Object.defineProperty(s,'field3c78',{configurable:true,value:head});
  return frame(actor,8,(h,stack,vw)=>{vw.record(0,4).field0=0;h.writePointer(stack,4,actor);s.field130=t.vb;s.field3434=t.hostVb;vw.record(0,4).field0=1;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=Object.freeze({address:0x5a76d0});
   try{createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);}catch(e){if(Number.isInteger(e?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
   const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;
   s.flag365d=1;s.flag3660=1;s.flag365c=1;s.field3c68=0;s.field3c6c=0;s.field3c70=0;s.field3c74=0;s.field366c=5;return actor;
  });
 }
 const destroy=(actor,base)=>frame(actor,4,(h,raw)=>{h.writePointer(raw,0,actor);return base();});
 function properties(actor,first){if(!(Number(first)&255))return;for(const[i,value]of[[2,65],[6,10],[7,13],[8,80],[9,40],[10,30],[19,5],[26,5]])v(actor,0x190,i,value);}
 const initializeHost=actor=>createNativeHostInitialization(actor,world).init(actor.execution.field3430,3,0,0);
 // 1390 uses half-open mouth bounds, accepting either the target center or
 // current mouse point. A wilted Sprite_Seed must fit strictly within width+10.
 function dropTest(actor,target){return frame(actor,16,(_h,_raw,views)=>{
  const s=actor.execution,p=v(target,0x34,views.record(0,16));
  const inside=p=>{const x=p.field0;if(x<s.field3c68||x>=s.field3c70)return false;const y=p.field4;return y>=s.field3c6c&&y<s.field3c74;};
  if(!inside(p)){const sh=call('getShlGlobals');if(!inside({get field0(){return sh.field2f8;},get field4(){return sh.field2fc;}}))return 0;}
  const custom=behavior(target);
  const accepts=()=>{const host=s.field3b64;if(nil(host)||nil(area(actor,host)))return 1;return Number(v(actor,0x1a8))&255?2:1;};
  if(!nil(custom))return Number(call('invokeNativeMarbleVaseBehavior',custom,custom.field0,0,actor))&255?accepts():1;
  const type=v(target,0x18c,2),plant=seed(target);let deadPlant=false;
  if(!nil(plant)&&!(Number(v(plant,0x2ec))&255))deadPlant=!(plant.execution.flag3c68&255);
  // Both rectangles are queried even when type/plant tests already failed.
  const r=v(target,0x28),left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc;
  views.record(0,16).field4=top;views.record(0,16).fieldc=bottom;
  const own=v(actor,0x28),ownLeft=own.field0,ownTop=own.field4,ownRight=own.field8,ownBottom=own.fieldc;
  views.record(0,16).field4=ownTop;views.record(0,16).fieldc=ownBottom;
  const fits=(((ownRight-ownLeft)|0)+10|0)>((right-left)|0);
  // Owner rule (2026-11-02, refined 2026-11-03), a deliberate deviation: the Vase takes every
  // grown flower from a seed pack, whatever its width, except the Carrot (a vegetable), and the
  // Flowers toy's potted flower as before. All original queries above still run; fits is unused.
  if(type===31&&deadPlant&&plant.execution.field0.module?.container!=='Toyz/Carrot Seeds.toy')return accepts();
  return isNativeVaseFlowerPot(target.execution.field0)?accepts():1;
 });}
 // 1a60: clamp the child's hold point, translate its rectangle, and always
 // set its grab rectangle bottom to the mouth bottom. False does not move it.
 function position(actor,target,force){return frame(actor,24,(_h,_raw,views)=>{
  const s=actor.execution,rect=copy(views.record(8,16),v(target,0x28));v(target,0x3c,views.record(0,8));
  const point=views.record(0,8),oldX=point.field0,oldY=point.field4;let x=oldX,y=oldY;
  if(Number(force)&255){const left=(s.field3c68+5)|0;if(oldX<left)x=left;const right=(s.field3c70-5)|0;if(x>right)x=right;
   const bottom=s.field3c74;if(y>bottom)y=bottom;const top=s.field3c6c;if(y<top)y=top;
   const dx=(x-oldX)|0,dy=(y-oldY)|0;rect.field0=(rect.field0+dx)|0;rect.fieldc=(rect.fieldc+dy)|0;rect.field4=(rect.field4+dy)|0;rect.field8=(rect.field8+dx)|0;
   v(target,0x2c,rect);
  }
  rect.fieldc=s.field3c74;return v(target,0x22c,rect);
 });}
 // Host+28/+2c maintain aggregate mass before inherited notifications4a7e00.
 function childAdded(actor,child){actor.execution.field138=(actor.execution.field138+child.execution.field138)|0;return use('notifyNativeMarbleVaseBaseChild',()=>{},actor,child,true);}
 function childRemoved(actor,child){actor.execution.field138=(actor.execution.field138-child.execution.field138)|0;return use('notifyNativeMarbleVaseBaseChild',()=>{},actor,child,false);}
 // Each original GetHostList owns a vector and Match in the caller's frame.
 // Preserve the live backing/count through child callbacks and typed unwinds.
 function children(actor,heap,views,vo,po,body,before=()=>{},enabled=()=>true){
  for(const o of[vo,po,po+4,po+8])views.pointers.add(o);
  const vector=views.record(vo,12),predicate=views.record(po,16);let stage=-1;
  const output=createNativeWorldFrameOutput(world),adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const x=o[k];return typeof x==='function'?x.bind(world):x;}});
  vector.field0=null;vector.field4=0;vector.field8=0;
  try{vector.field0=call('allocateNativePetConstruction',0);stage=0;before();
   if(enabled()){output.constructPredicate(predicate,0);stage=1;const enumerated=use('enumerateNativeMarbleVaseChildren',(host,vec,p)=>createNativeSceneCandidateQuery(adapter).enumerate(host,vec,p,0),actor.execution.field3430,vector,predicate);stage=0;output.destroyPredicate(predicate);
    const result=body(vector,predicate,enumerated);stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);return result;
   }
   stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)output.destroyPredicate(predicate);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 }
 // 1550: inherited Host transfer first, then position, attach and wilt a plant.
 function moveInside(actor,child,from){
  const result=use('moveNativeMarbleVaseChild',(a,c)=>{createNativeSceneMembership(world).moveToArea(world.global66a810,c,a.execution.field3430,-1);return 1;},actor,child,from);
  v(actor,0x2f0,child,1);v(child,0x218,1);
  const custom=behavior(child);
  if(!nil(custom)){const h=nativeRuntimeMemoryFor(actor),mouth=createNativeHeapRecordViews(h,actor).record(0x3c68,16);call('invokeNativeMarbleVaseBehavior',custom,custom.field0,4,actor,mouth);return result;}
  const plant=seed(child);
  if(!nil(plant)){use('removeNativeMarbleVaseSeedFromHost',(a,host,first,second)=>createNativeToySceneMembership(world).removed(a,host,first,second),plant,actor.execution.field3430,0,'GrabbedB');v(plant,0x2f4);v(plant,0x17c,1);
   const reference=child.execution.field3c3c;if(!nil(reference.fieldc)){createNativeReferenceLink(world).detach(reference);reference.fieldc=null;}v(child,0x17c,1);
  }
  return result;
 }
 // 1630 returns eligible contents to the Case, otherwise to the current Area.
 function spill(actor){return frame(actor,28,(heap,_raw,views)=>children(actor,heap,views,0,12,(vector,reference,enumerated)=>{
  if(!enumerated||vector.field4<=0)return;
  const getter=world.getNativeMarbleVaseCaseReference,getCase=getter===undefined?createNativePetStartupWorldReferences(world).caseReference:out=>getter.call(world,out);
  for(let i=0;i<vector.field4;i++){
   let returned=false;const child=heap.readPointer(vector.field0,i*4);
   if(Number(v(child,0x144))&255){views.pointers.add(24);getCase(reference);let attached=true;
    try{const caseActor=reference.fieldc,host=caseActor.execution.field3430,table=host.field0,item=heap.readPointer(vector.field0,i*4);returned=!!use('admitNativeMarbleVaseCaseChild',(a,h,t,c,from)=>createNativeCaseHostAdd(world).add(h,c,from),caseActor,host,table,item,actor);attached=false;reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(reference);}
    catch(e){if(Number.isInteger(e?.nativeCode)&&attached){reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(reference);}throw e;}
   }
   if(!returned){const child=heap.readPointer(vector.field0,i*4);use('moveNativeMarbleVaseChildToArea',(a)=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),child);}
  }
 },()=>{},()=>!!(actor.execution.flag3438&255)));}
 // 1810 retains the snapshot through movement and every final dirty callback.
 function fixRects(actor,force){return frame(actor,44,(heap,_raw,views)=>children(actor,heap,views,32,16,vector=>{
  for(const o of[16,20,24])views.pointers.delete(o);
  const s=actor.execution;
  if((Number(v(actor,0x238))&255)&&s.field3ba4!==0){
   const old=use('getNativeMarbleVasePreviousRect',raw=>createNativeHeapRecordViews(heap,raw).record(0,16),s.field3ba0),half=n=>Math.trunc((n|0)/2)|0,dx0=half((old.field0+old.field8)|0),dy0=half((old.field4+old.fieldc)|0);
   const previous=views.record(0,8);previous.field0=dx0;previous.field4=dy0;
   const point=v(actor,0x34,views.record(8,8)),y=point.field4,x=point.field0,oldX=previous.field0,oldY=previous.field4,dx=(x-oldX)|0,dy=(y-oldY)|0;previous.field0=dx;
   for(let i=0;i<vector.field4;i++){const child=heap.readPointer(vector.field0,i*4),p=v(child,0x34,views.record(8,8));p.field0=(p.field0+views.record(0,8).field0)|0;p.field4=(p.field4+dy)|0;const y=p.field4,x=p.field0;v(child,0x38,views.record(16,16),x,y);}
  }
  if((Number(v(actor,0x238))&255)||(Number(force)&255)){
   force=1;v(actor,0x23c,0);const r=v(actor,0x28);s.field3c68=r.field0;s.field3c70=r.field8;s.field3c6c=r.field4;s.field3c74=r.fieldc;
   const host=s.field3b64,parent=nil(host)?null:call('castNativeHost',actor,host,'AlpoSprite');
   if(!nil(parent))s.field3c74=s.field3c6c;
   else{s.field3c74=(s.field3c6c+20)|0;s.field3c68=(s.field3c68+10)|0;s.field3c70=(s.field3c70-10)|0;}
  }
  for(let i=0;i<vector.field4;i++){
   if(Number(v(heap.readPointer(vector.field0,i*4),0x20))&255)v(actor,0x2f0,heap.readPointer(vector.field0,i*4),force);
   const captured=s.field0,r=v(heap.readPointer(vector.field0,i*4),0x28);invoke(actor,captured,0x48,r,0);
   const table=s.field0,child=heap.readPointer(vector.field0,i*4),previous=createNativeHeapRecordViews(heap,child).record(0x160,0x34);invoke(actor,table,0x44,previous,0);
  }
 }));}
 // 1b40 draws children between the Vase's ordinary image and its B mask frame.
 function draw(actor,clip,bounds,destination,flags){return frame(actor,304,(heap,raw,views)=>children(actor,heap,views,4,32,vector=>{
  if(vector.field4<=0)return;
  for(let i=0;i<vector.field4;i++)use('drawNativeMarbleVaseChild',(a,d,f)=>createNativeWorldFrameActorDrawing(world).drawChild(a,d,f),heap.readPointer(vector.field0,i*4),destination,0);
  const s=actor.execution,film=s.field3c24,bytes=heap.bytes(raw,48,256),source=film.field10;let n=0;do{bytes[n]=source[n];}while(bytes[n++]!==0);
  const name=()=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0))),frames=createNativeFilmstripFrames(world),lookup=world.findNativeMarbleVaseFrame,find=lookup===undefined?frames.find:(f,n)=>lookup.call(world,f,n),signed=n=>(n<<16)>>16;
  const start=signed(find(film,name()));views.record(0,4).field0=start;bytes[bytes.indexOf(0)-1]=66;
  const r=v(actor,0x28),rect=views.record(16,16);rect.field0=r.field0;rect.field8=r.field8;rect.field4=r.field4;rect.fieldc=r.fieldc;
  const nextFilm=s.field3c24,current=signed(nextFilm.field112),mask=signed(find(nextFilm,name())),index=(mask+current-views.record(0,4).field0)|0;
  use('moveNativeMarbleVaseFrameRect',(f,r,to,from)=>{const old=frames.rectangle(f,{},signed(from)),next=frames.rectangle(f,{},signed(to));r.field0=(r.field0+next.field0-old.field0)|0;r.field4=(r.field4+next.field4-old.field4)|0;r.field8=(r.field0-next.field0+next.field8)|0;r.fieldc=(r.field4-next.field4+next.fieldc)|0;return r;},s.field3c24,rect,index,current);
  return use('drawNativeMarbleVaseMask',(f,n,d,r,c,k)=>createNativeTextureDrawing(world).draw(f,signed(n),d,r,c,k),s.field3c24,index,destination,rect,rect,253);
 },()=>use('drawNativeMarbleVaseBase',(a,...args)=>createNativeToyDrawing(world).drawAlpo(a,...args),actor,clip,bounds,destination,flags)));}
 function invokeSlot(actor,slot,...args){if(slot===0x1a8)return 1;if(slot===0x2ec)return 2;const method={0x1a4:dropTest,0x1ac:fixRects,0x1cc:spill,0x2e4:properties,0x2e8:initializeHost,0x2f0:position}[slot];if(!method)fail('recovered module slot');return method(actor,...args);}
 return{construct,destroy,properties,initializeHost,dropTest,position,childAdded,childRemoved,moveInside,spill,fixRects,draw,invoke:invokeSlot};
}
