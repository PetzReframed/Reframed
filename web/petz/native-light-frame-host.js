import {isNativeSimpleClockTable} from './native-simple-clock.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativeSalonToys,nativeSalonToyKind} from './native-salon-toys.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeGarmentSprite,isNativeGarmentSlot} from './native-garment-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeSpriteTreatBox,isNativeTreatBoxModuleSlot} from './native-sprite-treat-box.js';
import {createNativeToyRagdoll} from './native-toy-ragdoll.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFrameGeometry} from './native-frame-geometry.js';
import {createNativeFrameUpdateVirtuals} from './native-frame-update-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {copyNativeBallStateRaw} from './native-frame-reference.js';
import {createNativeLightFrameUpdate} from './native-light-frame-update.js';
import {isNativeHauntedBoxTable,isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {createNativeToyNightLight,isNativeNightLightTable} from './native-toy-night-light.js';
import {createNativeBirdFeeder} from './native-bird-feeder.js';
import {createNativeSpriteBask} from './native-sprite-bask.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeEnchantedBoxDrawing} from './native-enchanted-box-drawing.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
const OWN_HOLD=new Set(['Toyz/Cat Night Light.toy','Toyz/Paw Night Light.toy','Toyz/Bird Feeder.toy']);
// The Haunted Mansion props keep the Alpo hold bodies (a grabbed clock hand, RF-858CDE71).
const MANSION=new Set(['hmclock','hmminute','hmhour','hmpendulum','hmdrawer','hmeyes','hmbat','hmbonez']);
// Alpo hold4a8180/4a82b0 and ScriptSprite hold47f110. Verified Milk/Bone,
// Pillow/Brush and Pet hold children dispatch here; unknown classes remain explicit.
export function createNativeLightFrameHost(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native light frame host requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native light frame host requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0,half=x=>Math.trunc((x|0)/2)|0,point=(out,p)=>{out.x=p.x|0;out.y=p.y|0;return out;};
 function scriptHold(actor,out){const s=actor.execution;if(s.field3310>-1){const ball=s.field3310,resource=s.field3080,rect=invoke(actor,s.field0,0x28);return point(out,createNativeFrameGeometry(actor,world).getGazeBallOffset(actor,resource,0x31b8,rect,ball));}return point(out,{x:half(s.field148+s.field140),y:half(s.field14c+s.field144)});}
 function hold(actor,out){const s=actor.execution;
  if(nil(s.field3c24)||invoke(actor,s.field0,0x18c,5)===100)return scriptHold(actor,out);
  let target=s.field3320;
  if(!nil(target)&&((Number(invoke(target,target.execution.field0,0x10))&255)!==0)){
   target=s.field3320;if(!nil(target)){const ball=target.execution.field3310;if(ball===invoke(target,target.execution.field0,0xe8,3)){const r=invoke(actor,s.field0,0x28);return point(out,{x:half(r.left+r.right),y:half(Math.imul(r.top,2)+20)});}}
  }
  const film=s.field3c24,rect={};createNativeFilmstripFrames(world).rectangle(film,rect,film.field112);
  const x=half(rect.field0+rect.field8),y=half(rect.field4+rect.fieldc),offset=invoke(actor,s.field0,0x204,{}),dx=(offset.x-x)|0,dy=(offset.y-y)|0,p=invoke(actor,s.field0,0x34,{});
  p.x=(p.x+dx)|0;p.y=(p.y+dy)|0;return point(out,p);
 }
 function setHold(actor,out,x,y){const s=actor.execution;s.flag3bcc=1;for(const k of ['field3bb0','field3bb4','field3bb8','field3bbc'])s[k]=0;
  const held=invoke(actor,s.field0,0x3c,{}),p=invoke(actor,s.field0,0x34,{}),px=(p.x-held.x+x)|0,py=(p.y-held.y+y)|0;
  const dx=(px-half(s.field140+s.field148))|0,dy=(py-half(s.field14c+s.field144))|0;
  s.field140=(s.field140+dx)|0;s.field148=(s.field148+dx)|0;s.field144=(s.field144+dy)|0;s.field14c=(s.field14c+dy)|0;
  invoke(actor,s.field0,0x4c,1);invoke(actor,s.field0,0x208);return scriptHold(actor,out);
 }
 function invoke(actor,table,slot,...args){
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root&&(slot===0x28||slot===0x34))return createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args);
  const pet=isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
  const mouse=table===NATIVE_MOUSE_SPRITE_TABLES.root;
  // Every Sprite_Cloc module imports GetHoldPoint 4a8180; the night lights (100011f0) and the Bird Feeder (10001890) own +40.
  if(slot===0x40&&nativeFamilyRoomToyKind(table)==='clock'&&OWN_HOLD.has(table.module?.container)){const toys=createNativeToyUpdateVirtuals(world);return isNativeNightLightTable(table)?createNativeToyNightLight(world,toys).invoke(actor,table,slot,...args):createNativeBirdFeeder(world,toys).invokeFeeder(actor,table,slot,...args);} //Night Light 100011f0, Bird Feeder 10001890
  // Enchanted Box +40 100012a0 (a carried box gets it from +10c 47f510): its own SetHoldPoint.
  if(slot===0x40&&isNativeEnchantedBoxTable(table)&&!isNativeHauntedBoxTable(table))return createNativeEnchantedBoxDrawing(world).setDrawPoint(actor,...args);
  if(slot===0x40&&nativeFamilyRoomToyKind(table)==='bask'&&table.module?.container==='Toyz/Nest Bed.toy')return createNativeSpriteBask(world,createNativeToyUpdateVirtuals(world)).invoke(actor,table,slot,...args); //Nest Bed 10001560
  // CursorSprite 5b64c8 and Sprite_Hole 5b0040 keep the Alpo bodies routed here: +3c 4a8180, +40 4a82b0,
  // +28 420c10, +34 48d490, +18c 4206c0, +204 420920, +4c 4a7d00 and +208 4a83a0; the Enchanted Box
  // too, except its own +40 100012a0 (a Flowers butterfly asks any target it chose +3c).
  if(!pet&&!mouse&&!isNativeSimpleClockTable(table)&&table!==NATIVE_CASE_TABLES.root&&!nativeStarterToyKind(table)&&!nativeAdoptionBallKind(table)&&!['jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','xmastree','xmasbox','xmasornament','xmaslight','bugbarn','legacyroach','legacyglobe','vacuum','medicine','dogbed','skateboard','carpet','plane','surprise','surpriselid','bubblemaker','bubble','redcar','easterbasket','easteregg','menorah','wwfind','flute','tumbleweed','tortoise','balloon','cannon','confetti','stol','sled','coalbag','coal','chest','pillow','post','brush','bowl','tbox','snkb','glmp','bask','shel','clot','treat','food','crumb','hotc','spra','mist','musicbox','seed','wcan','bfly','danc','ppom','clock'].includes(nativeFamilyRoomToyKind(table))&&!isNativeHauntedBoxTable(table)&&!isNativePictureFrameTable(table)&&table!==NATIVE_CURSOR_TABLES.root&&nativeFamilyRoomToyKind(table)!=='hole'&&!isNativeEnchantedBoxTable(table)&&!MANSION.has(nativeKitchenPropKind(table)))return call('invokeUnknownNativeLightFrameVirtual',actor,table,slot,...args);
  const s=actor.execution;
  if((pet||mouse)&&slot===0x10)return Number(pet);
  if(pet&&slot===0xe8)return createNativeFrameConstraints(world).invoke(actor,table,slot,...args);
  if(isNativeTreatBoxModuleSlot(table,slot))return createNativeSpriteTreatBox(world).invoke(actor,table,slot,...args); //Bacon and Spider Snacks module +40
  if(slot===0x40&&nativeAdoptionBallKind(table)==='ragdoll')return createNativeToyRagdoll(world).invoke(actor,table,slot,...args); //Scarecrow Ragdoll and Unicorn module +40
  if(slot===0x40&&nativeSalonToyKind(table)){const p=createNativeSalonToys(world).setHold(actor,...args);p.x=p.field0;p.y=p.field4;return p;}
  if(slot===0x3c)return hold(actor,...args);if(slot===0x40)return setHold(actor,...args);
  if(slot===0x28||slot===0x34)return createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args);
  if(slot===0x18c)return s[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`];
  if(slot===0x204&&isNativeGarmentSlot(table,slot))return createNativeGarmentSprite(world).invoke(actor,table,slot,...args); //496cc0 or the host garments' 100013d0
  if(slot===0x204&&nativeFamilyRoomToyKind(table)==='carpet')return point(args[0],{x:151,y:93});
  if(slot===0x204&&(['dogbed','easterbasket','easteregg','vacuum','legacyglobe'].includes(nativeFamilyRoomToyKind(table))||nativeFamilyRoomToyKind(table)==='bowl'&&table.module?.container==='Toyz/Feeder.toy'))return point(args[0],{x:300,y:300}); //P4 +208 GetHoldMagic (12c,12c): Dogbed 11c0, Easter Basket 11d0, Easter Egg 11e0, Feeder 1210, Snow Globe 1d30, Vacuum 11d0
  if(slot===0x204&&nativeFamilyRoomToyKind(table)==='balloon')return point(args[0],table.module?.container==='Toyz/Blue Balloon.toy'?{x:64,y:164}:{x:128,y:172}); //Blue Balloon 10001210; Red/Green import Sprite_Balloon 493fb0
  if(slot===0x204&&nativeFamilyRoomToyKind(table)==='confetti')return point(args[0],{x:154,y:90}); //Sprite_Conf_X1 100012a0
  if(slot===0x204&&nativeAdoptionBallKind(table)==='hoop')return point(args[0],{x:192,y:154}); //Sprite_Hoop49c4c0
  if(slot===0x204)return point(args[0],{x:128,y:90});
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  if(slot===0x208)return createNativeAlpoDrawPoint(actor,world).clip();
  return call('invokeUnknownNativeLightFrameVirtual',actor,table,slot,...args);
 }
 const hostServices={getSwingInputs:(_actor,target,out)=>{const p=createNativeFramePointVirtuals(world).invoke(target,target.execution.field0,0x34,out);out.x=p.x;out.y=p.y;},getHoldPoint:(a,out)=>invoke(a,a.execution.field0,0x3c,out),setHoldPoint:(a,...args)=>invoke(a,a.execution.field0,0x40,...args),
  getFrameRect:a=>invoke(a,a.execution.field0,0x28),updateFudgers:a=>createNativeFrameUpdateVirtuals(world).updateFrame(a),
  moveFrameRect:(a,resource,rect)=>createNativeFrameGeometry(a,Object.assign(Object.create(world),{getFrameGeometryResources:()=>resource})).moveStackPlaybackRect(a,{rect}),
  setFrameRect:(a,rect)=>createNativeAlpoDrawPoint(a,world).setDrawRect({get field0(){return rect.left;},get field4(){return rect.top;},get field8(){return rect.right;},get fieldc(){return rect.bottom;}}),copyFrameState:(a,d,s)=>copyNativeBallStateRaw(a.execution,d,a.execution,s,world),
  updateSwing:a=>createNativeLightFrameUpdate(a,new Proxy(world,{get(target,name){const value=target[name]??hostServices[name];return typeof value==='function'?value.bind(target):value;}})).updateSwing()};
 return{invoke,hold,setHold,scriptHold,hostServices};
}
