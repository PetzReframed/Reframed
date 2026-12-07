import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule,registerNativeSceneFilmTable,nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {compressNativeStack} from './native-stack-compress.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {nativeSouthSeasTables} from './native-south-seas-construction.js';
// South Seas.env's Sprite_Ship (an AlpoSprite, 0x3c74 bytes, head +3c68, constructor 10001110,
// built inline by InitTempAlpo 10001b00) in the shared scene prop registry as 'ssship'.
// Root 4640: +0 deleting destructor 10001210 (~AlpoSprite, ~XSmartObject on the head, bit 0
// frees), +188 GetClassID 100011f0 (0xd1), +2d8 Init 10001250(id, library) (LoadInfo
// "PirateShip", PirateShip.spr with the module's Petz5Filmstrip 495c/4938, AddAlpo), +2dc Start
// 10001490(), +2e0 10001200 (true); Host 460c +8 RunUpdate 10001350. +3c60 is the state (0
// sailing in, 1 waiting, 2 sailing out), an index into the group table 10006144: "OnscreenA",
// "WaitA", "OffscreenA".
const SIZE=0x3c74,HEAD=0x3c68,GROUPS=['OnscreenA','WaitA','OffscreenA'];
const cache=new WeakMap(),projected=new WeakSet(),travelClocks=new WeakMap();
function tables(module){if(!cache.has(module)){const t=nativeSouthSeasTables(module);registerNativeScenePropTables('ssship',t.ship,t.shipHost);registerNativeSceneFilmTable(t.film);cache.set(module,t);}return cache.get(module);}
export const nativeSouthSeasPropTables=tables;
export const NATIVE_SOUTH_SEAS_SHIP_GROUPS=Object.freeze(GROUPS);
export function nativeSouthSeasPropView(raw){
 if(!(raw instanceof Uint8Array))return raw;
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==SIZE)throw Error('Native South Seas prop requires its exact shared backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;
 const s=actor.execution,c=createNativeHeapRecordViews(h,raw);for(const o of[HEAD,HEAD+4,HEAD+8])c.pointers.add(o);
 const tail=c.record(0x3c60,8);Object.defineProperty(s,'field3c60',{configurable:true,get:()=>tail.field0,set:v=>{tail.field0=v;}});
 Object.defineProperty(s,'field'+HEAD.toString(16),{configurable:true,value:c.record(HEAD,12)});projected.add(actor);return actor;
}
export function createNativeSouthSeasProps(world){
 const fail=n=>{throw Error(`Native South Seas props require ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{const fn=world[n];if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const films=createNativeFilmstripLoading(world),frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world),rand=()=>call('nextRandom')>>2;
 const view=actor=>nativeSouthSeasPropView(actor);
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native South Seas props allocation failed.'),{nativeCode:e.code});}
 function scratch(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeSouthSeasPropsStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail(`${n} automatic bytes`);const raw=h.registerStackStorage(b);try{const result=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function localWorld(){return new Proxy(world,{get(target,key){if(Reflect.get(target,key)!==undefined)return Reflect.get(target,key);if(key==='isAlpoInitializationPet')return()=>false;if(key==='getAlpoInitializationId')return()=>0xd1;if(key==='invokeNativeToySceneVirtual')return(a,t,slot,...args)=>invoke(a,t,slot,...args);return undefined;}});}
 const here=actor=>createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1); //Oberon::MoveAlpoToHere 4cdec0
 const register=actor=>use('registerNativeSouthSeasProp',a=>createNativePetUtilitySprites(a,world).register(a),actor); //Oberon::AddAlpo 4cdca0
 const clone=library=>nil(library)?null:createNativeResourceLibrary(world).clone(library);
 const shellRect=()=>{const r=call('getShlGlobals').field2ac;return[r.field0??r.left,r.field4??r.top,r.field8??r.right,r.fieldc??r.bottom].map(x=>x|0);};
 const rect=actor=>{const s=actor.execution;return[s.field140|0,s.field144|0,s.field148|0,s.field14c|0];};
 const inCurrent=actor=>{const host=actor.execution.field3b64;return !nil(host)&&castNativeStartupArea(host,world)===world.global66a820;}; //__RTDynamicCast(Host -> Area) == g_Oberon+10
 const toCrib=actor=>{const crib=createNativeAreaLookup(world).find(world.global66a810,'Crib');return createNativeSceneMembership(world).moveToArea(world.global66a810,actor,crib,-1);}; //GetArea("Crib") 4ced30, MoveAlpoToHost 4cdf00
 // 100013b3..100013da: the ship's rectangle (+28) against the shell rectangle (Shell +2ac).
 const overlaps=actor=>{const [l,t,r,b]=rect(actor),[sl,st,sr,sb]=shellRect();return l<sr&&t<sb&&r>sl&&b>st;};
 // The constructor 10001110(1): AlpoSprite 4a6700(0), then the class tables; +3665, +3667..+366a
 // and the state +3c60 cleared.
 function construct(raw,module){
  const t=tables(module),actor=view(raw),s=actor.execution,head=s['field'+HEAD.toString(16)];
  s.field130=t.shipVb;s.field3434=t.shipHostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw error;}
  s.field0=t.ship;s.field3430.field0=t.shipHost;s.field364c.field0=t.shipMember;head.field0=t.shipHead;
  for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])s['flag'+o.toString(16)]=0;s.field3c60=0;
  return actor;
 }
 const make=module=>{const raw=allocate(SIZE);try{return construct(raw,module);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}};
 // Init 10001250(id, library): LoadInfo(id, "PirateShip") through +1f4 (type 4), the library's
 // clone in +4, a 0x150-byte Petz5Filmstrip with the module's tables loaded with
 // \Art\Sprites\Area\SouthSeas\PirateShip.spr into +3c24, Oberon::AddAlpo.
 function initArt(actor,id,library){actor=view(actor);return scratch(actor,0x434,(h,raw)=>{const s=actor.execution,t=tables(s.field0.module);
  invoke(actor,s.field0,0x1f4,createNativeBreedLoadInfo(world).construct(h.bytes(raw,0,0x430),id,'PirateShip'),4);s.field4=clone(library);
  const allocation=allocate(0x150);let film;try{film=use('constructNativePetz5Filmstrip',(r,l)=>films.construct(r,l),allocation,s.field4);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',allocation);throw e;}
  film.field0=t.film;film.field8=t.filmTexture;s.field3c24=film;films.load(film,Uint8Array.from('\\Art\\Sprites\\Area\\SouthSeas\\PirateShip.spr\0',c=>c.charCodeAt(0)));register(actor);});}
 const jumpPush=(film,name)=>{const index=(frames.find(film,name)<<16)>>16;if(index>=0)frames.select(film,frames.find(film,name));playback.selectNamed(film,name);}; //GetCommentIndex 435010, JumpCut 434fe0, PushGroup 4351a0
 // The first and last visible frames are already cropped at the native left
 // edge. Keep those crops at the visible edge, and keep the whole frame nearest
 // them at its native distance from that edge, so the ship enters and leaves
 // as in the original. Between that frame and the authored dock, whole frames
 // spread over the added wing without stretching the ship. Only a step there
 // covers added distance, so only that step takes longer. Cropped frames and
 // the turn beyond the dock keep the original cadence.
 function restoredTravel(actor){
  const s=actor.execution,film=s.field3c24,phase=s.field3c60|0,first=frames.find(film,GROUPS[0]);
  const dock=frames.rectangle(film,{},first+frames.count(film,first)-1).field0,left=shellRect()[0];
  const group=frames.find(film,GROUPS[phase]),count=frames.count(film,group);let edge=dock;
  for(let index=group;index<group+count;index++){const x=frames.rectangle(film,{},index).field0;if(x>0&&x<edge)edge=x;}
  const place=frame=>{const x=frame.field0;return x>=dock?x:x<=edge?x+left:x+Math.round(left*(dock-x)/(dock-edge));};
  const own=frames.rectangle(film,{},film.field112),stack=nativeStackStorage(film.field114);let next=null;
  if(stack.field98<stack.field90){const index=stack.words[stack.field98];if(index>=group&&index<group+count)next=frames.rectangle(film,{},index);}
  const crossing=left<0&&next!==null&&Math.max(own.field0,next.field0)>edge&&Math.min(own.field0,next.field0)<dock;
  return {film,phase,dock,edge,left,own,next,place,crossing,span:dock-edge,distance:dock-edge-left};
 }
 function positionRestoredShip(actor){
  if(!world.restoredRoomSet?.['South Seas Island'])return;
  const s=actor.execution,t=restoredTravel(actor),clock=travelClocks.get(actor),tick=call('getShlGlobals').field368;
  let x=t.place(t.own);
  // Move the added widescreen offset every tick while a crossing step is held.
  // The native frame's own movement stays in its bitmap sequence. Interpolating
  // that movement too makes the widening departure frames snap backward.
  // During the crossing, the odd tick before an advance runs along the step, so the
  // speed stays even. At the dock and at the frame nearest the edge it stops.
  if(t.crossing&&clock&&clock.film===t.film&&clock.phase===t.phase&&clock.left===t.left&&tick>=clock.tick){
   let progress=(clock.credit+Math.min(1,tick-clock.tick)*t.span/2)/t.distance;
   if(t.next.field0<=t.edge||t.next.field0>=t.dock)progress=Math.min(1,progress);
   x=Math.round(x+(t.place(t.next)-t.next.field0-(x-t.own.field0))*progress);
  }
  const dx=x-s.field140;
  if(dx)invoke(actor,s.field0,0x2c,{field0:x,field4:s.field144,field8:s.field148+dx,fieldc:s.field14c});
 }
 // A crossing step accumulates native travel distance on the original even-tick
 // cadence, so the ship keeps the original screen speed over the added wing.
 // Every other step, WaitA's turn and its draws stay unchanged. The clock
 // belongs to the actor because prop owners are transient.
 function advanceRestoredTravel(actor,tick){
  const phase=actor.execution.field3c60|0;
  if(!world.restoredRoomSet?.['South Seas Island']||phase===1||shellRect()[0]>=0){travelClocks.delete(actor);return true;}
  const t=restoredTravel(actor),clock=travelClocks.get(actor);
  const valid=clock&&clock.film===t.film&&clock.phase===phase&&clock.left===t.left&&tick>=clock.tick;
  if(valid&&clock.tick===tick)return false;
  if(!t.crossing||!valid){travelClocks.set(actor,{film:t.film,phase,left:t.left,tick,credit:0});return !t.crossing;}
  clock.tick=tick;clock.credit+=t.span;
  if(clock.credit<t.distance)return false;
  clock.credit-=t.distance;return true;
 }
 // Port addition: Scene > Disable Ship (world.nativeGameplay.disableShip). While it is on,
 // Start does nothing and a ship that is out goes to the Crib at its next update, as at the
 // end of a voyage. The room's draws and its ocean sound stay the same.
 const shipDisabled=()=>world.nativeGameplay?.disableShip===true;
 // Start 10001490: unless already in the current Area, state 0, +3b78 set, the strip reset,
 // "OnscreenA" (jump-cut when the strip has it, then pushed) and MoveAlpoToHere.
 function start(actor){actor=view(actor);const s=actor.execution;if(inCurrent(actor)||shipDisabled())return;
  travelClocks.delete(actor);s.field3c60=0;s.flag3b78=1;playback.reset(s.field3c24,0);jumpPush(s.field3c24,GROUPS[s.field3c60]);positionRestoredShip(actor);here(actor);}
 // Host RunUpdate 10001350 after AlpoSprite::RunUpdate 4a7670. Once the strip has played out:
 // state 0 goes to 1 with "WaitA"; state 1 stays on "WaitA" unless a 15% draw (+2b8) moves it to
 // 2 with "OffscreenA"; in state 2 the ship goes to the Crib once its rectangle has left the
 // screen. On every even Shell tick the Host's +1f8.
 // Port fix (docs petz/world/bugs/original/south-seas-ship-jumps-back-while-it-waits.md, "The South Seas ship jumps back while it waits"): the
 // original pushes "WaitA" again on a failed draw (1000142d..10001454, PushGroup 4351a0), so the
 // group's last frame is followed by its first, and the art is one slow turn whose ends do not
 // join. waitTurn queues as many frames of the group instead, as a turn back and out again: each
 // frame next to the one before it and the last one the group's last, so the strip plays out on
 // the same ticks, with the same draws, and "OffscreenA" still follows the frame it continues.
 function waitTurn(film){const first=frames.find(film,GROUPS[1]);if(first<0)return;const n=frames.count(film,first),stack=nativeStackStorage(film.field114);compressNativeStack(stack);
  for(let k=0;k<n;k++){stack.words[stack.field90]=(first+n-1-Math.min(k+1,n-1-k))|0;stack.field90=(stack.field90+1)|0;}}
 function shipAfterUpdate(actor){actor=view(actor);if(shipDisabled()){toCrib(actor);return;}const s=actor.execution,stack=s.field3c24.field114;
  if((stack.field90|0)<=(stack.field98|0)){
   const state=s.field3c60|0;
   if(state===0){s.field3c60=1;playback.selectNamed(s.field3c24,GROUPS[1]);}
   else if(state===1){if(Number(invoke(actor,s.field0,0x2b8,15))&255){s.field3c60=2;playback.selectNamed(s.field3c24,GROUPS[2]);}else waitTurn(s.field3c24);}
   else if(state===2&&!overlaps(actor))toCrib(actor);}
  const tick=call('getShlGlobals').field368;
  if(tick%2===0&&advanceRestoredTravel(actor,tick))invoke(actor,s.field0,0x1f8);
  positionRestoredShip(actor);}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeSouthSeasPropVirtual!==undefined)return call('invokeNativeSouthSeasPropVirtual',actor,table,slot,...args);
  if(nativeKitchenPropKind(table)!=='ssship')return call('invokeUnknownNativeSouthSeasPropVirtual',actor,table,slot,...args);
  actor=view(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,args[0]);
  if(slot===0x188)return 0xd1; //100011f0
  if(slot===0x2d8)return initArt(actor,...args);
  if(slot===0x2dc)return start(actor);
  if(slot===0x2e0)return 1; //10001200
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,localWorld()).initAlpoSprite(...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
  if(slot===0x34){const out=args[0],r=rect(actor),half=x=>((x-(x>>31))|0)>>1;out.field0=half(r[0]+r[2]);out.field4=half(r[1]+r[3]);return out;} //XSprite::GetDrawPoint 48d490
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args);
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x74)return nil(s.field3c24)?undefined:createNativeToyDrawing(world).drawAlpo(actor,...args); //AlpoSprite::Draw 4ac7e0
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
  if(slot===0x1ac)return; //AlpoSprite 4ad580 RET4
  if(slot===0x1f8)return createNativeToySceneMembership(localWorld()).refresh(actor);
  if(slot===0x2b8)return (rand()%100)<args[0]?1:0; //420b90
  return call('invokeUnknownNativeSouthSeasPropVirtual',actor,table,slot,...args);
 }
 // 10001210: the class tables, ~AlpoSprite 4a6bf0, ~XSmartObject on the head, bit 0 frees.
 function deleteActor(actor,flags=1){if(nativeKitchenPropKind((actor.execution??actor).field0)!=='ssship')fail('its own destructor table');actor=view(actor);const s=actor.execution;
  travelClocks.delete(actor);
  createNativeAlpoDestruction(localWorld()).destroy(actor);
  createNativeReferenceHeadDestruction(world).destroy(s['field'+HEAD.toString(16)]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;
 }
 return{construct,make,initArt,start,shipAfterUpdate,invoke,deleteActor,view,allocate,scratch};
}
registerNativeScenePropModule('ssship',{view:raw=>nativeSouthSeasPropView(raw),factory:createNativeSouthSeasProps});
