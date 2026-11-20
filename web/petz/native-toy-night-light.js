import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
// Cat Night Light.toy (Sprite_Cloc_C2) and Paw Night Light.toy (Sprite_Cloc_P1): the EXE
// Sprite_Cloc 495be0 (the Cuckoo Clock's class, kind 'clock') with the same module code in
// both, only the names differ. Own bodies (Cat Night Light RVAs; the Paw Night Light's are the
// same up to +1ac and 0x10 later from there): +40 SetHoldPoint 100011f0, +74 Draw 10001b20
// (Sprite_Cloc::Draw 496660, whose +2ec DrawFace is the module's RET 4 10001290), +198
// RunClicksGrabbed 100014b0, +19c RunClicksDropped 10001790 (Sprite_Cloc::RunClicksDropped
// 495f40 with region 13 instead of 3 and the light groups), +1ac FixRects 10001b40, +2a8
// PlayFoleySound 10001aa0 (the Cuckoo Clock's body), +2e0 InitToyResources 100012e0 (the fixed
// name), +2e4 InitToy 100014f0 (then Sprite_Cloc::InitToyExtraCode 495e90) and Host +8
// RunUpdate 100015d0 (then Sprite_Cloc::RunUpdate 495f10).
const LIGHTS=Object.freeze({
 'Toyz/Cat Night Light.toy':Object.freeze({name:'Cloc_C2',off:'catlightoff',on:'catlighton',bright:'catlightonBright'}),
 'Toyz/Paw Night Light.toy':Object.freeze({name:'Cloc_P1',off:'pawlightoff',on:'pawlighton',bright:'pawlightonBright'})});
export const NATIVE_NIGHT_LIGHT_MODULES=Object.freeze(Object.keys(LIGHTS));
export const isNativeNightLightTable=table=>nativeFamilyRoomToyKind(table)==='clock'&&Object.hasOwn(LIGHTS,table?.module?.container??'');
export const isNativeNightLightHostTable=table=>nativeFamilyRoomToyHostKind(table)==='clock'&&Object.hasOwn(LIGHTS,table?.module?.container??'');
export const nativeNightLightName=module=>LIGHTS[module?.container]?.name;
export const NATIVE_NIGHT_LIGHT_SLOTS=Object.freeze([0x40,0x170,0x174,0x198,0x19c,0x2a8,0x2ec]);
const OUTLET=13; //Area +b0(0xd): the region the light must sit in (the Family Room's and Kitchen's wall outlet)
const SLOW=1.0; //double 10003800: the drop needs speed (+3bd0) <= 1.0
const ANY=Object.freeze({address:0x5a79b8}); //Match(0) 40d1b0: ScreenAlpo 4c9350, +14 40d200 accepts; read back from the frame it may be another object of this address (the drop-target search writes the world output predicate first), so it is matched by address
export function createNativeToyNightLight(world,virtual){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native night light requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native night light requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
 const v=(actor,slot,...args)=>virtual(actor,actor.execution.field0,slot,...args);
 const groups=actor=>{const g=LIGHTS[actor.execution.field0?.module?.container];if(!g)throw Error('Native night light requires a night light module table.');return g;};
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeNightLightStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native night light requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const bytes=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length);};
 const frames=()=>createNativeFilmstripFrames(world),playback=()=>createNativeFilmstripPlayback(world);
 const index=(film,name)=>frames().find(film,name)&0xffff; //Petz5Filmstrip::GetCommentIndex 435010
 const at=(film,name)=>(film.field112&0xffff)===index(film,name); //cmp si, ax on the strip's +112
 const push=(film,name)=>playback().selectNamed(film,name); //PushGroup 4351a0
 const night=()=>low(world.global66a820.flag220); //g_Oberon +10 (the current Area) +220
 const setPhysical=(actor,value)=>{bytes(actor).setUint8(0x3669,Number(value)&255);}; //+174 AlpoSprite::SetPhysical 420670
 // __RTDynamicCast(Host -> Area) of the toy's Host (+3b64), then Area +b0(13).
 // Original Update/Drop dereference a failed cast. A contained or unowned
 // light has no wall outlet; keep ordinary updating and the physical drop path.
 function outlet(actor){const host=actor.execution.field3b64,area=nil(host)?null:castNativeStartupArea(host,world);
  if(nil(area))return null;
  return createNativeAreaPermissions(world).invoke(area,area.field0,0xb0,OUTLET);}
 const rects=(region,body)=>{if((region.field4|0)<=0)return false;const h=nativeRuntimeMemoryFor(region.field0);for(let i=0;i<(region.field4|0);i++){const b=h.bytes(region.field0,i*16,16),d=new DataView(b.buffer,b.byteOffset,16);if(body([0,4,8,12].map(o=>d.getInt32(o,true))))return true;}return false;};
 // The lit group (100016e9.. / 10001933..): "...onBright" at night, "...on" otherwise, unless the strip is there already.
 function lit(actor){const film=actor.execution.field3c24,g=groups(actor),name=night()?g.bright:g.on;if(!at(film,name))push(film,name);}
 // Mounted (100016a2.. / 100018f0..): SetPhysical(0), layer -50000 kept (+3b78), foley 5.
 function mount(actor){const s=actor.execution;setPhysical(actor,0);s.field3b6c=-50000;s.flag3b78=1;v(actor,0x2a8,5,-1);}
 // Sprite_Cloc::RunUpdate 495f10: AlpoSprite::RunUpdate, then SetDirty(+3c68 rectangle, 1) and +1f8.
 function clocUpdate(actor,base,child){base(actor);const h=nativeRuntimeMemoryFor(actor);child(actor,0x48,createNativeHeapRecordViews(h,h.owner(actor)).record(0x3c68,16),1);return child(actor,0x1f8);}
 // Host +8 100015d0 (receiver actor+3430): a pending +3c94 shows the "...off" group; then, while the
 // draw point (+34) lies in region 13 (its predicate +2c slot +4, else the bounds and one
 // rectangle, half-open) and the strip is not on "GrabbedA", the light mounts and shows its lit
 // group; last Sprite_Cloc::RunUpdate.
 function runUpdate(actor,base,child){const s=actor.execution,data=bytes(actor),film=s.field3c24;
  if(data.getUint8(0x3c94)){data.setUint8(0x3c94,0);playback().reset(film,0);push(film,groups(actor).off);}
  const inside=frame(actor,12,(h,raw,views)=>{const region=outlet(actor);if(nil(region))return false;const p=views.record(4,8);v(actor,0x34,p);const x=p.field0|0,y=p.field4|0;
   if(!nil(region.field2c))return low(call('invokeNativeNightLightRegionTest',region.field2c,0x4,region.field30,p));
   if(x<region.field1c||x>=region.field24||y<region.field20||y>=region.field28)return false;
   return rects(region,([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b);}); //10001db0
  if(inside&&!at(film,'GrabbedA')){mount(actor);lit(actor);}
  return clocUpdate(actor,base,child);}
 // +198 100014b0: ToySprite::RunClicksGrabbed 4ebad0, then Reset and "GrabbedA".
 function grabbed(actor,name){const result=createNativeToyPickup(world,virtual).pickup(actor,name),film=actor.execution.field3c24;playback().reset(film,0);push(film,'GrabbedA');return result;}
 const area=r=>Math.imul((r[3]-r[1])|0,(r[2]-r[0])|0);
 const intersect=(a,b)=>a[0]<b[2]&&a[1]<b[3]&&a[2]>b[0]&&a[3]>b[1]?[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])]:[0,0,0,0]; //10001e30, touching edges are empty
 const within=(a,b)=>[b[0],b[2]].every(x=>x>=a[0]&&x<=a[2])&&[b[1],b[3]].every(y=>y>=a[1]&&y<=a[3]); //10001de0
 const box=r=>[r.field0|0,r.field4|0,r.field8|0,r.fieldc|0];
 // Every sprite class an Area holds keeps XSprite::GetDrawRect 420c10 (+140) at +28.
 const drawRect=sprite=>{const s=sprite.execution;return[s.field140|0,s.field144|0,s.field148|0,s.field14c|0];};
 // 10001ee0 (a module copy of 41b990) over the current Area with Match(0) and flags 0.
 function areaSprites(h,views){for(const n of[0xc,0x18])views.pointers.add(n);const vector=views.record(0xc,12),match=views.record(0x18,16);
  vector.field0=call('allocateNativePetConstruction',0);vector.field4=0;vector.field8=0;match.field0=ANY;match.field4=match;match.field8=match;match.fieldc=0;
  const base=createNativeSceneCandidateQuery(world);
  const test=(filter,table,slot,candidate,...rest)=>{if(table?.address!==ANY.address)return call('invokeNativeSceneCandidatePredicate',filter,table,slot,candidate,...rest);if(slot===0x14)return 1;if(nil(candidate)||low(base.invokeActor(candidate,0x68)))return null;return filter.fieldc===2?null:candidate;};
  const query=createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return test;const x=o[k];return typeof x==='function'?x.bind(world):x;}}));
  try{if(world.enumerateNativeNightLightSprites41b990!==undefined)call('enumerateNativeNightLightSprites41b990',world.global66a820,vector,match,0);else query.query(world.global66a820,vector,match,0);}
  catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',vector.field0);throw e;}
  const list=[];for(let i=0;i<(vector.field4|0);i++)list.push(h.readPointer(vector.field0,i*4));return{vector,list};}
 // +19c 10001790: the drop mounts the light when it overlaps no other grabbable sprite (not
 // itself, not the cursor), moves no faster than 1.0 and its draw rectangle lies in region 13
 // (the predicate +2c slot +0, else inside the bounds and covered by the rectangles' summed
 // overlaps); it then drops with "MountedA"/"HangingA" and shows its lit group. Otherwise
 // SetPhysical(1), layer 0, the caller's groups and "...off". Both clear +3c7c.
 function dropped(actor,first,second){const s=actor.execution;
  return frame(actor,0x28,(h,raw,views)=>{const {vector,list}=areaSprites(h,views),cursor='global66a338' in world?world.global66a338:call('getCursorSprite');
   try{const own=()=>box(v(actor,0x28));
    let mounted=!list.some(o=>{if(o===actor||o===cursor)return false;if(!low(createNativeGoalTargetTypes(world).invoke(o,o.execution.field0,0x214)))return false;const a=own(),b=drawRect(o);return b[0]<a[2]&&b[1]<a[3]&&b[2]>a[0]&&b[3]>a[1];});
    if(mounted)mounted=bytes(actor).getFloat64(0x3bd0,true)<=SLOW;
    if(mounted){const region=outlet(actor);
     if(nil(region))mounted=false;
     else{const rect=v(actor,0x28),r=box(rect);
      if(!nil(region.field2c))mounted=low(call('invokeNativeNightLightRegionTest',region.field2c,0,region.field30,rect));
      else if(!within([region.field1c|0,region.field20|0,region.field24|0,region.field28|0],r))mounted=false;
      else{const need=area(r);let sum=0;mounted=rects(region,q=>{sum=(sum+area(intersect(r,q)))|0;return sum>=need;});}}}
    const film=s.field3c24;
    if(mounted){mount(actor);createNativeToyPickup(world,virtual).release(actor,'MountedA','HangingA');lit(actor);}
    else{setPhysical(actor,1);s.field3b6c=0;createNativeToyPickup(world,virtual).release(actor,first,second);playback().reset(film,0);push(film,groups(actor).off);}
    bytes(actor).setInt16(0x3c7c,0,true);
   }finally{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);}});}
 // +40 100011f0: centre the draw rectangle on (x, y) through SetDrawRect (+2c 4a8040), SetDirty(1).
 function holdPoint(actor,out,x,y){const r=box(v(actor,0x28)),half=n=>((n-(n>>31))|0)>>1,dx=(x-half(r[0]+r[2]))|0,dy=(y-half(r[1]+r[3]))|0;
  createNativeAlpoDrawPoint(actor,world).setDrawRect({field0:(r[0]+dx)|0,field4:(r[1]+dy)|0,field8:(r[2]+dx)|0,fieldc:(r[3]+dy)|0});v(actor,0x4c,1);out.field0=x;out.field4=y;return out;}
 // +1ac 10001b40: when moved (+238) or forced, clear the moved flag and set +3c68..+3c74 to the
 // bounds of frame min(current, "HangingA"), moved by the draw rectangle's offset from them.
 function fixRects(actor,force){const s=actor.execution;if(!low(v(actor,0x238))&&!low(force))return;
  frame(actor,0x14,(h,raw,views)=>{v(actor,0x23c,0);const film=s.field3c24,hang=index(film,'HangingA'),cur=film.field112&0xffff,n=((cur<<16)>>16)<((hang<<16)>>16)?cur:hang,rect=views.record(4,16);
   const origin=frames().rectangle(film,rect,n),left=origin.field0,top=origin.field4,bounds=v(actor,0x28),dx=(bounds.field0-left)|0,dy=(bounds.field4-top)|0,b=frames().rectangle(s.field3c24,rect,n);
   s.field3c68=b.field0;s.field3c70=b.field8;s.field3c6c=b.field4;s.field3c74=b.fieldc;
   s.field3c68=(s.field3c68+dx)|0;s.field3c6c=(s.field3c6c+dy)|0;s.field3c70=(s.field3c70+dx)|0;s.field3c74=(s.field3c74+dy)|0;});}
 // +74 10001b20 -> Sprite_Cloc::Draw 496660: AlpoSprite::Draw 4ac7e0, then +2ec (RET 4).
 function draw(actor,...args){return createNativeToyDrawing(world).drawAlpo(actor,...args);}
 function invoke(actor,table,slot,...args){
  if(!isNativeNightLightTable(table))throw Error('Native night light requires a night light module table.');
  if(slot===0x40)return holdPoint(actor,...args);
  if(slot===0x170)return bytes(actor).getUint8(0x3669); //AlpoSprite::GetPhysical 420660
  if(slot===0x174){setPhysical(actor,args[0]);return;}
  if(slot===0x198)return grabbed(actor,...args);
  if(slot===0x19c)return dropped(actor,...args);
  // +2a8 10001aa0 (the Cuckoo Clock's 10001580 byte for byte): events 5 and 7 play the clock's
  // sounds, any other AlpoSprite::PlayFoleySound 4a8ce0.
  if(slot===0x2a8)return args[0]===5||args[0]===7?createNativeFamilyRoomToyPhases(world).soundEvent(actor,'clock',args[0]):createNativeAlpoEventSound(world,virtual).handle(actor,...args);
  if(slot===0x2ec)return; //10001290: RET 4
  throw Error(`Native night light has no body for slot 0x${slot.toString(16)}.`);}
 return{invoke,runUpdate,grabbed,dropped,holdPoint,fixRects,draw};
}
