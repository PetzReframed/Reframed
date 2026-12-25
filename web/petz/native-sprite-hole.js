import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeCaseHostAdd} from './native-case-host-add.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction,registerNativeExeFamilyRoomToy} from './native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyDestruction} from './native-family-room-toy-destruction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {compressNativeStack} from './native-stack-compress.js';
import {appendNativeFilmstripWord,nativeStackStorage} from './native-stack-storage.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';

const fixed=address=>Object.freeze({address});
// Sprite_Hole: constructor49b8d0, initialization49ba90, destructor49b9d0/49ba00,
// overrides +188 49b9a0, +1a8 49b9b0, +1a4 49bcf0, +1ac 49be40, +1cc 49bfc0,
// +74 49c1e0, Host +4 49bc90, Host +14 49bdd0 and the dig step49c130.
// DownloadArea::GetHoleTypeName4b06d0 (+128) and MakeHoleHere4b0740 (+100).
export const NATIVE_HOLE_TABLES=Object.freeze({
 root:fixed(0x5b0040),host:fixed(0x5b000c),member:fixed(0x5afffc),head:fixed(0x5affec),
 vb:Object.freeze({address:0x5b0334,field0:-0x130,field4:0x3b50}),hostVb:Object.freeze({address:0x5b032c,field0:-4,field4:0x84c}),
});
export const isNativeHoleTable=table=>table===NATIVE_HOLE_TABLES.root;
export const isNativeHoleHostTable=table=>table===NATIVE_HOLE_TABLES.host;
const SURFACE_NAMES=Object.freeze({1:'D1',2:'G1',11:'S1'});

export function createNativeSpriteHole(world){
 const fail=n=>{throw Error(`Native Sprite_Hole requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 const adjective=(actor,index)=>actor.execution[`field${(0x3ac4+index*4).toString(16)}`]|0; //ToySprite +18c
 const percent=(value,scale)=>Math.trunc(Math.imul(value,scale)/100)|0; //0x51eb851f IMUL/SAR5 rounding
 // The accept-all predicate5a79b8: generic test4c9350 with +14 40d200 (always1).
 const ANY=fixed(0x5a79b8);
 function children(actor,vector){
  const base=createNativeSceneCandidateQuery(world);
  const test=(filter,table,slot,candidate,...rest)=>{
   if(table!==ANY)return call('invokeNativeSceneCandidatePredicate',filter,table,slot,candidate,...rest);
   if(slot===0x14)return 1;
   if(nil(candidate)||(Number(base.invokeActor(candidate,0x68))&255))return null;
   return filter.fieldc===2?null:candidate;
  };
  const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return test;const x=o[k];return typeof x==='function'?x.bind(world):x;}});
  return createNativeSceneCandidateQuery(adapter).enumerate(actor.execution.field3430,vector,{field0:ANY,field4:null,field8:null,fieldc:0},0);
 }
 function pushFrame(strip,index){compressNativeStack(nativeStackStorage(strip.field114));const stack=nativeStackStorage(strip.field114),count=stack.field90,frame=(index<<16)>>16;if(!appendNativeFilmstripWord(stack,count,frame))stack.words[count]=frame;stack.field90=(stack.field90+1)|0;} //435d00
 function rectangle(actor,offset=0x140){const heap=nativeRuntimeMemoryFor(actor),owner=heap.owner(actor),base=heap.bytes(actor).byteOffset-heap.bytes(owner).byteOffset;return createNativeHeapRecordViews(heap,owner).record(base+offset,16);}
 function region(actor){const heap=nativeRuntimeMemoryFor(actor),views=createNativeHeapRecordViews(heap,actor);for(const o of[0x160,0x16c,0x18c])views.pointers.add(o);return views.record(0x160,0x34);}
 // Hole receiver virtuals: overrides here, inherited ToySprite bodies by their recovered modules.
 function virtual(actor,slot,...args){
  const s=actor.execution,table=s.field0;
  if(world.invokeNativeHoleVirtual!==undefined)return call('invokeNativeHoleVirtual',actor,table,slot,...args);
  if(!isNativeHoleTable(table))return call('invokeUnknownNativeHoleVirtual',actor,table,slot,...args);
  if(slot===0x18c)return adjective(actor,args[0]);
  if(slot===0x190){s[`field${(0x3ac4+Math.imul(args[0]|0,4)).toString(16)}`]=args[1]|0;return;}
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x28)return rectangle(actor);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x44||slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x188)return 0xcf;
  if(slot===0x1a8)return isFull(actor);
  if(slot===0x1a4)return accepts(actor,...args);
  if(slot===0x1ac)return update(actor,...args);
  if(slot===0x1cc)return releaseChildren(actor);
  if(slot===0x74)return draw(actor,...args);
  return call('invokeUnknownNativeHoleVirtual',actor,table,slot,...args);
 }
 // Child receivers: the shared Alpo +38/+28/+14c/+144/+34 bodies.
 function childPoint(child,out,x,y){const table=child.execution.field0;if(world.invokeNativeHoleChildVirtual!==undefined)return call('invokeNativeHoleChildVirtual',child,table,0x38,out,x,y);return createNativeAlpoDrawPoint(child,world).setDrawPoint(out,x,y);}
 function construct(raw,flag=1){
  const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==0x3c8c)fail('actual0x3c8c allocation');
  registerNativeExeFamilyRoomToy(NATIVE_HOLE_TABLES,'hole'); //lazy: no hole table exists before the first construction
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,raw);
  for(const offset of[0x3c60,0x3c80,0x3c84,0x3c88])views.pointers.add(offset);
  const tail=views.record(0x3c60,0x20),head=views.record(0x3c80,12);
  for(let offset=0x3c60;offset<0x3c80;offset+=4){const local=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,`field${offset.toString(16)}`,{configurable:true,get:()=>tail[local],set:value=>{tail[local]=value;}});}
  Object.defineProperty(s,'field3c80',{configurable:true,value:head});
  if(flag!==0){s.field130=NATIVE_HOLE_TABLES.vb;s.field3434=NATIVE_HOLE_TABLES.hostVb;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);}
  try{createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);}
  catch(error){if(Number.isInteger(error?.nativeCode)&&flag!==0){head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const t=NATIVE_HOLE_TABLES;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s[`field${(s.field130.field4+0x130).toString(16)}`].field0=t.head;
  s.flag3667=0;s.flag3669=0;s.field3c68=0;s.field3c6c=0;s.field3c70=0;s.field3c74=0;return actor;
 }
 function initialize(actor,id,point,name){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution,bytes=call('getNativeHoleStackBytes',actor,0x550);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0x550)fail('0x550 automatic bytes');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),frames=createNativeFilmstripFrames(world);let pending=null;
  try{
   heap.bytes(raw,0x20,256).fill(0);
   const captured=s.field0,info=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,0x120,0x430),id,'Hole');
   virtual(actor,0x1f4,info,4);s.field3b6c=-40000;s.flag3b78=1;
   const input=typeof name==='string'?name.split('\0')[0]:String.fromCharCode(...name.subarray(0,name.indexOf(0)<0?name.length:name.indexOf(0))),path=`\\Art\\Sprites\\Hole\\Hole_${input}.spr`;
   const destination=heap.bytes(raw,0x20);for(let i=0;i<=path.length;i++)destination[i]=i===path.length?0:path.charCodeAt(i);
   pending=call('allocateNativePetConstruction',0x150);
   const film=nil(pending)?null:use('constructNativeHoleFilmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),pending,s.field4);pending=null;s.field3c24=film;
   use('loadNativeHoleFilmstrip',(f,p)=>createNativeFilmstripLoading(world).load(f,p),film,path);
   const strip=s.field3c24,index=use('findNativeHoleFrame',(f,n)=>frames.find(f,n),strip,'HoleA');s.field3c78=(use('countNativeHoleFrames',(f,i)=>frames.count(f,i),strip,index)-6)|0;
   s.field3c24.field112=0;const depth=virtual(actor,0x18c,8);pushFrame(s.field3c24,percent(depth,s.field3c78));
   const rect=use('getNativeHoleRectangle',(f,o,n)=>frames.namedRectangle(f,o,n),s.field3c24,views.record(0x10,16),'HoleA');virtual(actor,0x2c,rect);
   const y=point.field4,x=point.field0;virtual(actor,0x38,views.record(8,8),x,y);
   for(const [index,value] of [[2,16],[6,1],[7,-1],[9,0],[25,60]])virtual(actor,0x190,index,value);
   virtual(actor,0x1cc);
   use('registerNativeHole',a=>createNativePetUtilitySprites(a,world).register(a),actor);
   use('initializeNativeHoleHost',(h,...a)=>createNativeHostInitialization(actor,world).init(h,...a),s.field3430,1,0,0);
   void captured;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(!nil(pending))call('freeNativePetConstruction',pending);heap.releaseStackStorage(raw);}throw e;}
  heap.releaseStackStorage(raw);return actor;
 }
 const isFull=actor=>Number(virtual(actor,0x18c,8)>=80); //49b9b0
 //49c130: digging deeper adds3 up to100, filling subtracts6 down to0; the frame follows.
 function dig(actor,deeper){
  const s=actor.execution,current=virtual(actor,0x18c,8),grow=(Number(deeper)&255)!==0,next=grow?Math.min((current+3)|0,100):Math.max((current-6)|0,0);
  virtual(actor,0x190,8,next);pushFrame(s.field3c24,percent(next,s.field3c78));return grow?Number(next>=100):Number(next<=0);
 }
 //49bcf0: drop target test; 2 accepts a full hole's droppable sprite, 1 an Area-hosted hole.
 function accepts(actor,target){
  const s=actor.execution,inside=p=>p.x>=s.field3c68&&p.x<s.field3c70&&p.y>=s.field3c6c&&p.y<s.field3c74;
  const center=world.invokeNativeHoleChildVirtual!==undefined?call('invokeNativeHoleChildVirtual',target,target.execution.field0,0x34):createNativeFramePointVirtuals(world).invoke(target,target.execution.field0,0x34);
  if(!inside(center)){const shell=world.getShell===undefined?call('getShlGlobals'):call('getShell'),cursor={x:shell.field2f8|0,y:shell.field2fc|0};if(!inside(cursor))return 0;}
  if((target.execution.flag365e&255)&&isFull(actor))return 2; //+14c 4205d0
  return nil(castNativeStartupArea(s.field3b64,world))?0:1;
 }
 //49be40: capture the drawing rectangle, recentre children when moved, and dirty their regions.
 function update(actor,force){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),scratch=heap.registerStackStorage(new Uint8Array(0x30)),views=createNativeHeapRecordViews(heap,scratch);
  views.pointers.add(0);const vector=views.record(0,12);vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',1);
  try{
   const rect=virtual(actor,0x28);s.field3c68=rect.field0;s.field3c70=rect.field8;s.field3c6c=rect.field4;s.field3c74=rect.fieldc;
   children(actor,vector);
   const listed=()=>{const out=[];for(let i=0;i<(vector.field4|0);i++)out.push(heap.readPointer(vector.field0,i*4));return out;};
   if((Number(virtual(actor,0x238))&255)||(Number(force)&255)){virtual(actor,0x23c,0);for(const child of listed()){const x=Math.trunc(((s.field3c68+s.field3c70)|0)/2)|0,y=Math.trunc(((s.field3c6c+s.field3c74)|0)/2)|0;childPoint(child,views.record(16,8),x,y);}}
   for(const child of listed()){virtual(actor,0x48,rectangle(child),0);virtual(actor,0x44,region(child),0);}
  }finally{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(scratch);}
 }
 //49bfc0: a populated hole returns movable children to the Case, otherwise to the current area.
 function releaseChildren(actor){
  const s=actor.execution;if(!(s.field3430.flag8&255))return;
  const heap=nativeRuntimeMemoryFor(actor),scratch=heap.registerStackStorage(new Uint8Array(0x30)),views=createNativeHeapRecordViews(heap,scratch);
  views.pointers.add(0);const vector=views.record(0,12);vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',1);
  try{
   const found=children(actor,vector);
   if(found){for(let i=0;i<(vector.field4|0);i++){const child=heap.readPointer(vector.field0,i*4);let placed=false;
    if(child.execution.flag365d&255){ //+144 4205b0
     for(const n of[16,20,24,28])views.pointers.add(n);const temporary=createNativePetStartupWorldReferences(world).caseReference(views.record(16,16)),caseActor=temporary.fieldc;
     try{placed=(Number(world.invokeNativeHoleCaseHostAdd!==undefined?call('invokeNativeHoleCaseHostAdd',caseActor.execution.field3430,child,actor):createNativeCaseHostAdd(world).add(caseActor.execution.field3430,child,actor))&255)!==0;}finally{createNativeReferenceLink(world).detach(temporary);}
    }
    if(!placed)use('moveNativeHoleChild4cdec0',(m,a,i)=>createNativeSceneMembership(world).addToCurrent(m,a,i),world.global66a810,child,-1);
   }}
  }finally{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(scratch);}
 }
 //49c1e0: an almost empty hole (depth below3) draws nothing.
 function draw(actor,...args){if(virtual(actor,0x18c,8)<3)return;return createNativeToyDrawing(world).drawAlpo(actor,...args);}
 //49bc90 after the inherited history phase4a7500: post0x85d when fullness changes.
 function afterHostHistory(actor){
  const s=actor.execution,full=isFull(actor),app=call('getNativeApplicationGlobals');
  if(!nil(app.field24)&&(s.field353c|0)!==full)call('postMessageA',app.field24,0x85d,0x84a50000,0);
  s.field353c=full;
 }
 //49bdd0 before Host::AddChild4c1c60: the child is centred and clipped to the hole.
 function prepareChild(actor,child){
  const s=actor.execution,x=Math.trunc(((s.field3c68+s.field3c70)|0)/2)|0,y=Math.trunc(((s.field3c6c+s.field3c74)|0)/2)|0,heap=nativeRuntimeMemoryFor(actor),scratch=heap.registerStackStorage(new Uint8Array(8));
  try{childPoint(child,createNativeHeapRecordViews(heap,scratch).record(0,8),x,y);const clip=rectangle(child,0x3bb0);clip.field0=s.field3c68;clip.field8=s.field3c70;clip.field4=s.field3c6c;clip.fieldc=s.field3c74;}
  finally{heap.releaseStackStorage(scratch);}
 }
 function destroy(actor,flags){
  createNativeFamilyRoomToyDestruction(world).destroyToy(actor,false);
  createNativeReferenceHeadDestruction(world).destroy(actor.execution.field3c80);
  if(flags&1)call('freeNativePetConstruction',actor);return actor;
 }
 //4b06d0: surface1/2/11 names D1/G1/S1; other surfaces leave the buffer untouched.
 // Area_Editor::GetHoleTypeName 1000e480 (Editor.env +128): the hole kind of the point (GetPropertyAt 1000e520, key 0: a
 // below-horizon area's +3cc4 or the scene's +c88) indexes "\0SDG" (24d30); sprintf "%c1" (24d2c) names S1, D1 or G1 and
 // kind 0 leaves the buffer untouched.
 function surfaceName(area,point,out){
  if(world.invokeNativeHoleAreaVirtual===undefined&&isNativeEditorAreaTable(area.field0)){const letter='\0SDG\0'.charCodeAt(createNativeAlpoPhysicsArea(world).editorProperty(area,0,point));if(!letter)return 0;out.set([letter,0x31,0]);return 1;}
  const surface=world.invokeNativeHoleAreaVirtual!==undefined?call('invokeNativeHoleAreaVirtual',area,area.field0,0xb4,point):createNativeAlpoEventSound(world).areaVirtual(area,area.field0,0xb4,point);
  const name=SURFACE_NAMES[surface];if(name===undefined)return 0;
  out.set([...name].map(c=>c.charCodeAt(0)).concat(0));return 1;
 }
 //4b0740: MakeHoleHere returns null for an unnamed surface or a failed allocation.
 function makeHoleHere(area,point){
  const heap=nativeRuntimeMemoryFor(area)??nativeRuntimeMemoryFor(world.global66a810);if(!heap)fail('shared area');
  const scratch=heap.registerStackStorage(new Uint8Array(0x34)),name=heap.bytes(scratch,0,0x34);let pending=null;
  try{
   if(!surfaceName(area,point,name)){heap.releaseStackStorage(scratch);return null;}
   pending=call('allocateNativePetConstruction',0x3c8c);
   const hole=nil(pending)?null:use('constructNativeHole49b8d0',(r,f)=>construct(r,f),pending,1);pending=null;
   if(nil(hole)){heap.releaseStackStorage(scratch);return null;}
   const id=use('allocateNativeHoleId4ac930',n=>createNativeAlpoIdAllocation(null,world).getUniqueId(n),2000);
   use('initializeNativeHole49ba90',(...a)=>initialize(...a),hole,id,point,name);
   use('addNativeHole4cdf00',(...a)=>createNativeSceneMembership(world).moveToArea(...a),world.global66a810,hole,area,-1);
   heap.releaseStackStorage(scratch);return hole;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(!nil(pending))call('freeNativePetConstruction',pending);heap.releaseStackStorage(scratch);}throw error;}
 }
 return{construct,initialize,virtual,isFull,dig,accepts,update,releaseChildren,draw,afterHostHistory,prepareChild,destroy,surfaceName,makeHoleHere};
}
