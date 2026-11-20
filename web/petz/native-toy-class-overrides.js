import {createNativeSnowball,NATIVE_SNOWBALL_SLOTS} from './native-snowball.js';
import {createNativePirateFlag,NATIVE_PIRATE_FLAG_SLOTS} from './native-pirate-flag.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from './native-adoption-ball-initialization.js';
import {createNativeToyUpdateVirtuals,setNativeAlpoHolder,setNativeAlpoVelocity} from './native-toy-update-virtuals.js';
import {createNativeToyModuleEventSound,isNativeToyModuleEventSoundTable} from './native-toy-module-event-sound.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeToyRagdoll,NATIVE_TOY_RAGDOLL_SLOTS} from './native-toy-ragdoll.js';
import {createNativeToyPlush,NATIVE_TOY_PLUSH_SLOTS} from './native-toy-plush.js';
import {createNativeToyBoomerang,NATIVE_TOY_BOOMERANG_SLOTS} from './native-toy-boomerang.js';
import {createNativeSpriteCrab,NATIVE_SPRITE_CRAB_SLOTS} from './native-sprite-crab.js';
import {createNativeSpriteFlyingBug,NATIVE_FLYING_BUG_SLOTS} from './native-sprite-flying-bug.js';
import {createNativeSpriteBttl,NATIVE_SPRITE_BTTL_SLOTS} from './native-sprite-bttl.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';

const nil=value=>value===null||value===0||value===undefined;
// _ftol keeps only the low dword; invalid conversions yield 0 (masked x87).
const ftol=value=>!Number.isFinite(value)||value< -(2**63)||value>=2**63?0:Math.trunc(value)|0;
const kinds=new Set(['snwb','flag','chew','toss','beach','ragdoll','plush','boom','crab','bttl','fthr','fbug','hoop']);
// Beach Ball group table10004140, indexed by level + sector*2.
const BEACH_GROUPS=['Aggressive','UsedA','UsedB','UsedE','UsedF','UsedC','UsedD','UsedG','UsedH','Sprite_Ball_B2','XDownload','XDownload'];
// Slots whose class or module body differs from the ToySprite bodies native-toy-spawn routes.
export const isNativeToyClassOverride=(table,slot)=>{const kind=nativeAdoptionBallKind(table);return kind==='snwb'?NATIVE_SNOWBALL_SLOTS.includes(slot):kind==='flag'?NATIVE_PIRATE_FLAG_SLOTS.includes(slot):kind==='hoop'?slot===0x19c||slot===0x204:kind==='fbug'?NATIVE_FLYING_BUG_SLOTS.includes(slot):kind==='fthr'?slot===0x274||slot===0x19c:kind==='boom'?NATIVE_TOY_BOOMERANG_SLOTS.includes(slot):kind==='crab'?NATIVE_SPRITE_CRAB_SLOTS.includes(slot):kind==='bttl'?NATIVE_SPRITE_BTTL_SLOTS.includes(slot):kind==='ragdoll'?slot===0x274||NATIVE_TOY_RAGDOLL_SLOTS.includes(slot):kind==='plush'?slot===0x19c||NATIVE_TOY_PLUSH_SLOTS.includes(slot):kind==='chew'?slot===0x274||slot===0x19c:kind==='toss'?slot===0x19c||slot===0x2ec:kind==='beach'&&slot===0x19c;};
export const isNativeToyClassKind=table=>kinds.has(nativeAdoptionBallKind(table));

// Sprite_Chew SetUsed495aa0, Sprite_Toss RunUpdate4a5240/RunClicksDropped4a5720/
// SetFlyingLoop4a5890, AlpoSprite SmoothPolarOffset4ac660 and the Beach Ball
// module's RunUpdate100013f0 and RunClicksDropped10001610; the Scarecrow Ragdoll
// and Unicorn bodies are in native-toy-ragdoll.js. Other slots fall
// through to the inherited ToySprite and Alpo bodies.
export function createNativeToyClassOverrides(world,updateScenePhase){
 const fail=name=>{throw Error(`Native toy class override requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const base=createNativeToyUpdateVirtuals(world),playback=createNativeFilmstripPlayback(world);
 const data=actor=>{const bytes=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(bytes.buffer,bytes.byteOffset,bytes.length);};
 const rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 const stack=film=>nativeStackStorage((film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film).field114);
 const select=(film,name)=>world.selectNativeToyFilmstrip4351a0===undefined?playback.selectNamed(film,name):call('selectNativeToyFilmstrip4351a0',film,name);
 const reset=film=>world.resetNativeToyFilmstrip435b00===undefined?playback.reset(film,0):call('resetNativeToyFilmstrip435b00',film,0);
 const shell=()=>call('getShlGlobals');
 const rect=()=>{const r=shell().field2ac;return{left:r.field0??r.left,top:r.field4??r.top,right:r.field8??r.right,bottom:r.fieldc??r.bottom};};
 const notify=(event,first,second)=>world.notifyNativeToyEvent4cefd0===undefined?createNativeAlpoDestruction(world).notify(event,first,second,0):call('notifyNativeToyEvent4cefd0',event,first,second,0);
 const release=(actor,dropped,resting)=>world.releaseNativeToy4ebb50===undefined?createNativeToyPickup(world,virtual).release(actor,dropped,resting):call('releaseNativeToy4ebb50',actor,dropped,resting); //ToySprite RunClicksDropped
 const groupName=actor=>{const bytes=nativeRuntimeMemoryFor(actor).bytes(actor,0x3c7d,0x43),end=bytes.indexOf(0);if(end<0)fail('terminated Sprite_Toss group name');return String.fromCharCode(...bytes.subarray(0,end));};
 // Runs fn with automatic storage of size bytes; native unwinds release it, host failures keep it.
 function frame(actor,size,fn){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(size)),views=createNativeHeapRecordViews(heap,raw);
  try{const result=fn(views);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }

 function virtual(actor,table,slot,...args){
  const kind=nativeAdoptionBallKind(table);
  if(kind==='snwb'&&NATIVE_SNOWBALL_SLOTS.includes(slot))return createNativeSnowball(world,dispatch).invoke(actor,table,slot,...args);
  if(!kinds.has(kind))return base(actor,table,slot,...args);
  const s=actor.execution;
  if(kind==='flag'&&NATIVE_PIRATE_FLAG_SLOTS.includes(slot))return createNativePirateFlag(world,dispatch).invoke(actor,table,slot,...args);
  if(kind==='hoop'&&slot===0x26c)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args); //420b10
  if(kind==='hoop'&&slot===0x204){args[0].x=192;args[0].y=154;return args[0];} //49c4c0
  if(kind==='hoop'&&slot===0x19c){const held=s.field3c48,root=s.field0;return release(actor,Number(dispatch(actor,root,0x26c,held))&255?'RestingA':args[0],args[1]);} //49c570
  if(kind==='fbug'&&slot===0x6c)return createNativeActorRemoval(world).removeAlpo(actor,...args); //inherited4a85e0
  if(kind==='fbug'&&NATIVE_FLYING_BUG_SLOTS.includes(slot))return createNativeSpriteFlyingBug(world,dispatch).invoke(actor,table,slot,...args);
  if(kind==='plush'&&NATIVE_TOY_PLUSH_SLOTS.includes(slot))return createNativeToyPlush(world,dispatch).invoke(actor,table,slot,...args); //Plush module bodies
  if(kind==='boom'&&NATIVE_TOY_BOOMERANG_SLOTS.includes(slot))return createNativeToyBoomerang(world,dispatch).invoke(actor,table,slot,...args); //Red Boomerang module bodies
  if(kind==='crab'&&NATIVE_SPRITE_CRAB_SLOTS.includes(slot))return createNativeSpriteCrab(world,dispatch).invoke(actor,table,slot,...args); //Sprite_Crab and Hermit Crab module bodies
  if(kind==='bttl'&&NATIVE_SPRITE_BTTL_SLOTS.includes(slot))return createNativeSpriteBttl(world,dispatch).invoke(actor,table,slot,...args); //Sprite_Bttl and message bottle module bodies
  if((kind==='crab'||kind==='fthr'||kind==='snwb')&&slot===0x2b8)return rand()%100<args[0]?1:0; //420b90
  if(kind==='crab'&&slot===0x218){data(actor).setUint8(0x3667,Number(args[0])&255);return Number(args[0])&255;} //420950
  if((kind==='crab'||kind==='fbug')&&slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args); //4a8040
  if(kind==='fthr'&&slot===0x274){if(Number(v(actor,0x2b8,20))&255){select(s.field3c24,'Blown');select(s.field3c24,'RestingA');}return;} //49b790
  if((kind==='chew'||kind==='ragdoll')&&slot===0x274)return setUsedChew(actor);
  if(kind==='ragdoll'&&NATIVE_TOY_RAGDOLL_SLOTS.includes(slot))return createNativeToyRagdoll(world,dispatch).invoke(actor,table,slot,...args);
  if(kind==='toss'&&slot===0x19c)return droppedToss(actor,...args);
  if(kind==='toss'&&slot===0x2ec)return setFlyingLoop(actor,...args);
  if(kind==='beach'&&slot===0x19c)return droppedBeach(actor,...args);
  if(slot===0x19c)return release(actor,...args);
  if(slot===0x2a8&&isNativeToyModuleEventSoundTable(table))return createNativeToyModuleEventSound(world,virtual).handle(actor,table,...args);
  if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args); //4a8c90
  if(slot===0x2ac)return createNativeAlpoEventSound(world,virtual).surface(actor); //4a9320
  if(slot===0x2c8)return smoothPolarOffset(actor,...args);
  if(slot===0x190||slot===0x2e0||slot===0x2e4||slot===0x2e8||slot===0x1ac)return createNativeAdoptionBallInitialization(world).invoke(actor,table,slot,...args);
  if(slot===0x18c)return s[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]; //4206c0
  if(slot===0x164){data(actor).setUint8(0x3665,Number(args[0])&255);return Number(args[0])&255;} //420630
  if(slot===0x170)return data(actor).getUint8(0x3669); //420660
  if(slot===0x174){data(actor).setUint8(0x3669,Number(args[0])&255);return Number(args[0])&255;} //420670
  if(slot===0x27c)return data(actor).getFloat64(0x3bd0,true); //420b50
  if(slot===0x220)return setNativeAlpoHolder(actor,world,...args); //4a86e0
  if(slot===0x298)return setNativeAlpoVelocity(actor,...args); //4a89e0
  return base(actor,table,slot,...args);
 }
 // Bodies dispatch through the captured root table; a host may intercept those calls.
 const dispatch=(actor,table,slot,...args)=>world.invokeNativeToyClassVirtual===undefined?virtual(actor,table,slot,...args):call('invokeNativeToyClassVirtual',actor,table,slot,...args);
 const v=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);

 //495aa0: once the current sequence ends, queue UsedA and play foley5. The argument is unused.
 function setUsedChew(actor){
  const s=actor.execution,film=s.field3c24,current=stack(film);
  if(current.field90<=current.field98){select(film,'UsedA');v(actor,0x2a8,5,-1);}
 }
 //4a5890: copy UsedB when looping, otherwise UsedA one time in four, into +3c7d.
 function setFlyingLoop(actor,loop){
  const name=Number(loop)&255?'UsedB':rand()%4?'UsedB':'UsedA',bytes=nativeRuntimeMemoryFor(actor).bytes(actor,0x3c7d,6);
  for(let i=0;i<name.length;i++)bytes[i]=name.charCodeAt(i);bytes[name.length]=0;
 }
 //4ac660: offset the hold point by (r cos a, r sin a), carrying fractions in +3be0/+3be8
 // and moving a nonempty +3bb0 rectangle with the resulting hold-point change.
 function smoothPolarOffset(actor,radius,angle){
  const d=data(actor);
  return frame(actor,0x20,views=>{
   const first=v(actor,0x34,views.record(8,8)),firstX=first.field0,firstY=first.field4,second=v(actor,0x34,views.record(0,8));
   const x=second.field0+Math.cos(angle)*radius,y=Math.sin(angle)*radius+second.field4;
   let ix=ftol(x),iy=ftol(y);
   d.setFloat64(0x3be0,(x-ix)+d.getFloat64(0x3be0,true),true);
   d.setFloat64(0x3be8,(y-iy)+d.getFloat64(0x3be8,true),true);
   ix=(ix+ftol(d.getFloat64(0x3be0,true)))|0;iy=(iy+ftol(d.getFloat64(0x3be8,true)))|0;
   d.setFloat64(0x3be0,d.getFloat64(0x3be0,true)-ftol(d.getFloat64(0x3be0,true)),true);
   d.setFloat64(0x3be8,d.getFloat64(0x3be8,true)-ftol(d.getFloat64(0x3be8,true)),true);
   v(actor,0x38,views.record(0x10,8),ix,iy);
   const s=actor.execution;
   if(s.field3bb0||s.field3bb8||s.field3bb4||s.field3bbc){
    const hold=v(actor,0x34,views.record(0x18,8)),dx=(hold.field0-firstX)|0,dy=(hold.field4-firstY)|0;
    s.field3bb0=(s.field3bb0+dx)|0;s.field3bb4=(s.field3bb4+dy)|0;s.field3bb8=(s.field3bb8+dx)|0;s.field3bbc=(s.field3bbc+dy)|0;
   }
  });
 }
 //4a5720: below speed30 the disk is just dropped; a faster release throws it for
 // 1..8 screen passes chosen from the last mouse step, then tells pets (event5).
 function droppedToss(actor,dropped,resting){
  const s=actor.execution,d=data(actor),speed=d.getFloat64(0x3bd0,true);
  if(30>speed){release(actor,dropped,resting);v(actor,0x164,1);v(actor,0x174,1);return;}
  v(actor,0x164,0);v(actor,0x174,0);s.field3c68=0;
  const from=shell(),to=shell(),dx=to.field300-from.field2f8,dy=to.field304-from.field2fc;
  const steps=Math.trunc(ftol(Math.sqrt(dx*dx+dy*dy)-30)/25),passes=((steps<7?steps:7)+1)|0;
  s.field3c70=0;s.field3c6c=passes;s.field3c74=0;s.field3c78=0;d.setUint8(0x3c7c,0);
  d.setFloat64(0x3bd0,Math.imul(passes,2)+20,true);
  v(actor,0x2ec,1);reset(s.field3c24);select(s.field3c24,groupName(actor));
  notify(5,actor,s.field3c48);
 }
 // Host+8 bodies take the owner; ECX=owner+3430 in the original.
 function runToy(actor){runAlpo(actor);v(actor,0x1f8);} //ToySprite58bd00
 function runAlpo(actor){if(world.runNativeToyAlpoUpdate!==undefined)return call('runNativeToyAlpoUpdate',actor);createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();} //4a7670
 function runToss(actor){
  const s=actor.execution,d=data(actor);
  runAlpo(actor);
  if(v(actor,0x170)&255)return v(actor,0x1f8);
  if(s.field3c70!==0){s.field3c70=(s.field3c70-1)|0;return v(actor,0x1f8);}
  frame(actor,0x18,views=>{
   const step=d.getUint8(0x3c7c)?(s.field3c74-1)|0:(s.field3c74+1)|0;s.field3c74=step>0?step:0;
   const speed=Math.imul(s.field3c6c,2)+20;d.setFloat64(0x3bd0,speed,true);
   v(actor,0x2c8,speed,d.getFloat64(0x3bd8,true));
   const lower=d.getUint8(0x3c7c)?0:-5;let fall=(rand()%3+s.field3c68-1)|0;fall=fall<5?fall:5;fall=fall>lower?fall:lower;s.field3c68=fall;
   const point=v(actor,0x34,views.record(8,8));point.field4=(point.field4+fall)|0;
   const saved=views.record(0x10,8);saved.field0=point.field0;saved.field4=point.field4;
   v(actor,0x38,views.record(8,8),saved.field0,saved.field4);
   const film=s.field3c24,current=stack(film);
   if(current.field90<=current.field98){
    if(d.getUint8(0x3c7c)&&s.field3c74===0){
     select(film,'DroppedA');select(s.field3c24,'RestingA');v(actor,0x164,1);v(actor,0x174,1);
     d.setFloat64(0x3bd0,20+10,true);v(actor,0x2a8,1,-1);
    }else select(film,groupName(actor));
   }
   const count=s.field3c78;s.field3c78=(count+1)|0;
   if(count===0){v(actor,0x2a8,6,-1);const cursor='global66a338' in world?world.global66a338:call('getNativeCursorSprite4ba5a0',0);notify(5,actor,cursor);}
   if(d.getUint8(0x3c7c))return;
   let screen=rect(),draw=v(actor,0x28);
   if(draw.field0<screen.right&&draw.field4<screen.bottom&&draw.field8>screen.left&&draw.fieldc>screen.top)return;
   // Off screen: re-enter from the side it left, heading back, at a random middle height.
   v(actor,0x2ec,0);
   screen=rect();const quarter=Math.trunc((screen.bottom-screen.top)/4);
   if(quarter===0)fail('nonzero screen height (integer division)');
   let y=(rand()%(quarter*2)-quarter+saved.field4)|0;y=y<quarter*3?y:quarter*3;y=y>quarter?y:quarter;
   let direction=d.getFloat64(0x3bd8,true),x;
   // x87 C0 is also set for unordered operands, so NaN takes the first branch.
   if(!(-Math.PI/2>=direction)&&!(direction>=Math.PI/2)){screen=rect();draw=v(actor,0x28);x=(Math.trunc((draw.field8-draw.field0)/2)+screen.right+2)|0;direction=Math.PI;}
   else{screen=rect();draw=v(actor,0x28);x=(screen.left-Math.trunc((draw.field8-draw.field0)/2)-2)|0;direction=0;}
   while(direction>Math.PI)direction-=2*Math.PI;
   while(direction< -Math.PI)direction+=2*Math.PI;
   d.setFloat64(0x3bd8,direction,true);
   saved.field0=x;saved.field4=y;
   s.field3c68=-s.field3c68|0;s.field3c6c=(s.field3c6c-1)|0;
   if(s.field3c6c!==0)s.field3c74=0;
   else{
    // Last pass: land with a short roll somewhere at or below the area floor.
    const roll=s.field3c74;s.field3c74=roll>10?(rand()%Math.trunc(roll/2)+Math.trunc(roll/4))|0:10;d.setUint8(0x3c7c,1);
    const area=world.global66a820,floor=createNativePetRestoredAdmission(world).floor(area,area.field0,saved);
    if(saved.field4<floor)saved.field4=(rand()%100+floor+100)|0;
   }
   s.field3c70=14;s.field3c78=0;v(actor,0x38,views.record(8,8),saved.field0,saved.field4);
  });
  v(actor,0x1f8);
 }
 // Beach Ball speed level (0 still, 1 slow, 2 fast) and sector. The module clamps the
 // sector with max(sector,3), so every direction but exactly pi selects G/H.
 const level=speed=>speed>1?speed>10?2:1:0;
 const sector=direction=>{const value=ftol((Math.PI+direction)*2/Math.PI);return value>3?value:3;};
 //10001610: set adjective10, the speed level and sector, then ToySprite release4ebb50.
 function droppedBeach(actor,dropped,resting){
  const s=actor.execution,d=data(actor),speed=d.getFloat64(0x3bd0,true);
  v(actor,0x190,10,speed>=20?20:10);
  s.field3c70=level(d.getFloat64(0x3bd0,true));s.field3c74=sector(d.getFloat64(0x3bd8,true));
  release(actor,dropped,resting);
 }
 //100013f0
 function runBeach(actor){
  const s=actor.execution,d=data(actor);
  runAlpo(actor);
  if(!nil(v(actor,0x21c)))return v(actor,0x1f8);
  v(actor,0x190,10,d.getFloat64(0x3bd0,true)>=20?20:10);
  const film=s.field3c24,current=stack(film),speed=d.getFloat64(0x3bd0,true);
  if(current.field90>current.field98){
   if((speed===0||Number.isNaN(speed))&&d.getUint8(0x3c68)===0){reset(film);return v(actor,0x1f8);}
   d.setUint8(0x3c68,0);return v(actor,0x1f8);
  }
  if(!(speed>0)||nil(s.field3b64)||nil(castNativeStartupArea(s.field3b64,world)))return v(actor,0x1f8);
  const target=level(d.getFloat64(0x3bd0,true)),next=sector(d.getFloat64(0x3bd8,true));
  if(next!==s.field3c74){s.field3c70=(s.field3c70-1)|0;if(s.field3c70<=0){s.field3c70=0;s.field3c74=next;}}
  else{if(s.field3c70<target)s.field3c70=(s.field3c70+1)|0;if(s.field3c70>target)s.field3c70=(s.field3c70-1)|0;}
  if(s.field3c70!==0){const index=(s.field3c70+Math.imul(s.field3c74,2))|0;if(index<0||index>=BEACH_GROUPS.length)fail('Beach Ball group table index');select(s.field3c24,BEACH_GROUPS[index]);return v(actor,0x1f8);}
  for(let i=0;i<5;i++)select(s.field3c24,'RestingA');
  return v(actor,0x1f8);
 }
 // Sprite_Fthr Host +8 49b680: the base update advances the strip before its name is copied.
 function runFeather(actor){
  runAlpo(actor);const film=actor.execution.field3c24,bytes=(film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film).field10,end=bytes.indexOf(0);
  if(end<0)fail('terminated feather filmstrip group');const name=String.fromCharCode(...bytes.subarray(0,end));
  data(actor).setUint8(0x3667,name==='Blown'?0:1);
  if(name==='RestingA'&&rand()%1000<2){select(actor.execution.field3c24,'Blown');select(actor.execution.field3c24,'RestingA');}
  return v(actor,0x1f8);
 }
 // Sprite_Hoop Host49c4e0 calls ToySprite58bd00 (including +1f8) before reading the live strip.
 function runHoop(actor){return frame(actor,256,views=>{runToy(actor);const film=actor.execution.field3c24,bytes=(film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film).field10,end=bytes.indexOf(0);if(end<0||end>=256)fail('bounded Hoop group name');const copy=nativeRuntimeMemoryFor(actor).bytes(views.record(0,256));copy.set(bytes.subarray(0,end+1));data(actor).setUint8(0x3667,String.fromCharCode(...copy.subarray(0,end))==='DroppedA'?0:1);});}
 function runUpdate(actor,kind){return kind==='flag'?createNativePirateFlag(world,dispatch).runUpdate(actor,runAlpo):kind==='hoop'?runHoop(actor): kind==='fbug'?createNativeSpriteFlyingBug(world,dispatch).runUpdate(actor,runAlpo):kind==='fthr'?runFeather(actor):kind==='toss'?runToss(actor):kind==='beach'?runBeach(actor):kind==='plush'?createNativeToyPlush(world,dispatch).runUpdate(actor,runToy):kind==='boom'?createNativeToyBoomerang(world,dispatch).runUpdate(actor,runAlpo):kind==='crab'?createNativeSpriteCrab(world,dispatch).runUpdate(actor,runAlpo):runToy(actor);}
 return{virtual,runUpdate,setUsedChew,setFlyingLoop,smoothPolarOffset,droppedToss,droppedBeach,runToss,runBeach};
}
