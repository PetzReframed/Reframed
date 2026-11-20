import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMouseStateNavigation} from './native-mouse-state-navigation.js';
import {createNativeMouseStateActivation} from './native-mouse-state-activation.js';
import {createNativeFrameUpdate} from './native-frame-update.js';
import {createNativeFrameGeometry} from './native-frame-geometry.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeWorldCursor} from './native-world-cursor.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeSpriteFood} from './native-sprite-food.js';

// Full embedded states4(52c570..52ca0c),5(52ca10..52cb02) and8(52cb10..52cb55).
// State4 captures Trait2 before RNG and the Mouse table before Trait3 reads.
export function createNativeMouseStateInteraction(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse interaction state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Mouse interaction state requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,state=a=>a.execution??a;
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function invoke(a,t,slot,...args){
  if(world.invokeNativeMouseActivationVirtual!==undefined)return call('invokeNativeMouseActivationVirtual',a,t,slot,...args);
  if(t===NATIVE_MOUSE_SPRITE_TABLES.root){if(slot===0x328)return createNativePetSocialAwareness(world).relativeRectangle(a,...args);if(slot===0x394)return createNativePetPickupAttachment(world).attach(a,...args);}
  if(slot===0x220)return createNativePetPickupAttachment(world).invoke(a,t,slot,...args);
  if(slot===0x2ec&&world.invokeNativeMouseInteractionTargetVirtual===undefined&&nativeFamilyRoomToyKind(t)==='food')return createNativeSpriteFood(world).newCrumb(a); //Sprite_Food GetNewCrum 49b330
  if(slot===0x2ec)return call('invokeNativeMouseInteractionTargetVirtual',a,t,slot,...args);
  return createNativeMouseStateNavigation(world).invoke(a,t,slot,...args);
 }
 function execute(actor,id,enter,leave){
  const s=state(actor),v=(slot,...args)=>invoke(actor,s.field0,slot,...args),change=next=>createNativeMouseStateActivation(world).change(actor,next),pop=()=>world.popNativeMouseInteractionScript===undefined?createNativeFrameUpdate(actor,world).popScript():call('popNativeMouseInteractionScript',actor);
  const near=()=>{if(low(v(0x484,0)))return true;const table=s.field0;return low(invoke(actor,table,0x484,cursor()));};
  if(id===5){
   if(low(enter)){v(0xdc,0,0,0,2500,0);const table=s.field0,chance=invoke(actor,table,0x2b8,20);invoke(actor,table,0xac,low(chance)?43:29,-1,0);}
   if(low(leave)){const target=s.field3d7c;if(!nil(target))v(0xdc,1,target,0,2500,0);return;}
   const mask=pop();if(near()){v(0x84,1,5);change(3);return;}if(!(mask&1))return;
   if(low(v(0x2b8,30))){v(0xac,32,-1,0);pop();}else change(3);return;
  }
  if(id===8){if(low(leave))return;const mask=pop();if(nil(s.field3d9c)){change(7);return;}if(mask&1){v(0xac,33,-1,0);pop();}return;}
  if(id!==4)throw Error('Native Mouse interaction state requires state4,5 or8.');
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeMouseInteractionStackBytes',actor,24);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==24)throw Error('Native Mouse interaction state requires shared actor and24 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8),rect=views.record(8,16),links=createNativeReferenceLink(world);
  const traitRow=(index,backing=heap.readPointer(actor,0x3d4c))=>{const view=createNativeHeapRecordViews(heap,backing);view.pointers.add(index*44);return view.record(index*44,44);},traitCall=(row,slot,...args)=>createNativePetBiorhythmUpdate(world).traitVirtual(row,row.field0,slot,...args),trait=(i,slot,...args)=>traitCall(traitRow(i),slot,...args);
  const targetCall=(slot,...args)=>{const target=s.field3d7c;return invoke(target,state(target).field0,slot,...args);};
  function run(){
   if(low(enter))v(0xac,7,-1,0);if(low(leave))return;
   const mask=pop();let blocked=near();if(!blocked){const target=s.field3d7c,table=s.field0;blocked=!low(invoke(actor,table,0x498,target));}
   if(blocked){v(0x84,1,5);change(3);return;}if(!(mask&1))return;
   if(targetCall(0x18c,12)>=2){
    const table=s.field0,resources=s.field3080,bounds=invoke(actor,table,0x28),offset=createNativeFrameGeometry(actor,world).getGazeBallOffset(actor,resources,0x31b8,bounds,10);point.field0=offset.x;point.field4=offset.y;
    const target=s.field3d7c,captured=s.field0;invoke(actor,captured,0x328,rect,target);
    const left=(rect.field0-5)|0,top=(rect.field4-5)|0,right=(rect.field8+5)|0,bottom=(rect.fieldc+5)|0,special=s.flag3d5c;rect.field0=left;rect.field4=top;rect.field8=right;rect.fieldc=bottom;
    let canPick=false;
    if(!special){const x=point.field0;let inside=false;if(x>=left&&x<right){const y=point.field4;inside=y>=top&&y<bottom;}if(inside)canPick=true;else{let angle=s.field31f8;if(angle<0)angle=(-angle)|0;canPick=angle>96;}}
    if(canPick&&targetCall(0x18c,8)>10){canPick=false;if(targetCall(0x18c,2)===14){const contained=targetCall(0x2ec);if(!nil(contained)){v(0xb8,31,-1,1,0,-1);links.assign(s.field3d70,contained);canPick=true;}}}
    if(canPick){
     const held=world.global66a094;if(held===s.field3d7c){invoke(held,state(held).field0,0x220,0,0);const manager=world.global663238;if(world.setNativeAlpoInputCursor===undefined)createNativeWorldCursor(world).hostServices.setNativeAlpoInputCursor(manager,0);else call('setNativeAlpoInputCursor',manager,0);}
     const selected=s.field3d7c,table=s.field0;invoke(actor,table,0x394,selected,10,0,-1,0,1,0);v(0xac,11,-1,0);links.assign(s.field3d70,v(0x4a4));change(3);return;
    }
    if(low(v(0x2b8,50))&&v(0x94,0)===0){v(0xb8,31,-1,1,0,-1);trait(2,0x14,10);}
    const row=traitRow(2),sample=call('nextRandom'),value=traitCall(row,0xc);if(value>=70+(sample>>2)%30){links.assign(s.field3d70,v(0x49c));change(5);return;}
   }else{
    trait(0,0x18,5);if(low(v(0x2b8,20))&&v(0x94,0)===0)v(0xb8,21,-1,1,0,-1);
    const backing=heap.readPointer(actor,0x3d4c),table=s.field0,value=traitCall(traitRow(3,backing),0xc);if(low(invoke(actor,table,0x2b8,value)))links.assign(s.field3d70,v(0x49c));
    if(low(v(0x2b8,10))){change(5);return;}
   }
   v(0xac,7,-1,0);pop();
  }
  try{run();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{execute,invoke};
}
