import {createNativePaintCan} from './native-paint-can.js';
import {createNativeMarbleVase} from './native-marble-vase.js';
import {createNativeXmasTree} from './native-xmas-tree.js';
import {createNativeXmasBox} from './native-xmas-box.js';
import {createNativeXmasDecoration} from './native-xmas-decoration.js';
import {createNativeLegacyEasterBasket} from './native-legacy-easter-basket.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {createNativeSpriteHole} from './native-sprite-hole.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {createNativeCaseDropTarget} from './native-case-drop-target.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativeFootprintTable} from './native-footprint.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeKitchenCabinet,isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeKitchenProp} from './native-kitchen-props.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {isNativeAdoptionBackgroundTable} from './native-adoption-background-construction.js';
// Alpo1bc4a7bb0 parent exclusion;1a4 4a7890 geometry/Area acceptance.
// Scene prop kinds whose roots keep Alpo 4a7bb0/4a7890 (local/prop-drop-audit, tests/petz/test_native_scene_prop_drop_slots.py),
// including AsianTemple's monkey, weather and day-to-cloudy (45f0, 496c, 4cb0), the Fantasy Castle's knight, arm, armor and
// spell book (4600, 4978, 4cc0, 500c), the Haunted Mansion's eight props (5600..6d14), the Haunted Box ghost (65f8) and
// every mini-game host and child (EXE 5bb738, 5bf8d8..5c8be8).
const ALPO_SCENE_PROP_KINDS=new Set(['westprop','westdoor','westposter','westgopher','westhummingbird','westpump','westhandle','westtrough','westwater','feederbird','circusprop','circusart','circuspump','circuswagon','snowground','snowlights','snowsmoke','snowtree','snowgeesens','snowgeeseew','yardleaf','yardprop','salonweather','salondoor','saloncloudy','salontub','salonhandle','salonbubbles','salonsuds','salonhead','salonclosetcase','legacysnowflake','vaselid','window','sink','ssship','bhcloud','bhplane','bhwave',
 'atmonkey','atweather','atcloudy','fcknight','fcarm','fcarmor','fcbook','hmclock','hmminute','hmhour','hmpendulum','hmdrawer','hmeyes','hmbat','hmbonez','hmghost',
 'bonezgame','bonezbonez','boneznote','boneztile','knightgame','knightarm','knightarmhead','knighthead','knightblue','knightrock','knightpaper','knightscissor','knightred','knightscoreboard',
 'ocgame','ocbridge','ocmonkey','ocbutton','ocselector','ochoop','octable','ocpole','ocslalom','prairiedoggame','prairiedoggopher','prairiedogaway','prairiedoggrid','prairiedogcompetitor','prairiedogtile',
 'scarabcrunchgame','scarabcobra','scarabscarab','scarabbutton','scarabbackground','scarabdisplay','scarabsmoke','scarabvase','minigamesmoke']);
export function createNativeAlpoDropTargets(world,childVirtual){
 const nil=v=>v===null||v===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native drop target requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native drop target requires synchronous ${name}.`);return r;};
 const common=table=>isNativeKitchenCabinetTable(table)||table===NATIVE_BANNER_SPRITE_TABLES.root||table===NATIVE_HART_TABLES.root||table===NATIVE_CURSOR_TABLES.root||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeFamilyRoomBackgroundKind(table)||isNativeLairTable(table)||table===NATIVE_DOOR_TABLES.root||isNativeCaseTable(table)||isNativeBreedVtable(table)||[0x5b5510,0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||isNativeFootprintTable(table)||table===NATIVE_MOUSE_SPRITE_TABLES.root||nativeWeatherParticleKind(table)!==null||ALPO_SCENE_PROP_KINDS.has(nativeKitchenPropKind(table))||nativeNurseryPropKind(table)!==null||isNativeEnchantedBoxTable(table)||isNativeAdoptionSpriteTable(table)||isNativeAdoptionBackgroundTable(table); //the Adoption Center's Sprite_Adpt (EXE 5b9e98, ENV 5e34) and board managers (ENV 5638, 59a8), the Nursery window and mobile (4650, 49c4), the Enchanted and Haunted Boxes (65a8, 696c), rain and snow particles (5bcc40, 5bcf94), the Back Yard leaves and blinds (66d8, 719c), the South Seas ship (4640) and the Beach clouds, plane and wave (668c, 6a18, 6ee8) keep 4a7890/4a7bb0; starter, ball, Footprint 5bb078 and MouseSprite 5b7124 tables keep Alpo 4a7bb0/4a7890
 function areaCast(host){const heap=nativeRuntimeMemoryFor(host);if(heap&&heap.bytes(host).byteOffset-heap.bytes(heap.owner(host)).byteOffset===0x3430){const owner=createNativeActorStorage(heap,heap.owner(host));return call('castNativeHost',owner,host,'Area');}return castNativeStartupArea(host,world);}
 function parent(host){if(nil(host))return null;const heap=nativeRuntimeMemoryFor(host);if(!heap)throw Error('Native drop target requires shared parent Host.');const actor=createNativeActorStorage(heap,heap.owner(host));return call('castNativeHost',actor,host,'AlpoSprite');}
 function excluded(actor,target){const s=actor.execution,first=s.field3b64;if(!nil(first)&&areaCast(first)!==null)return 0;const second=s.field3b64,owner=nil(second)?null:parent(second);if(owner===target)return 1;const third=s.field3b64,next=nil(third)?null:parent(third);if(nil(next))throw Error('Native drop target reached original null parent virtual1bc.');return invoke(next,next.execution.field0,0x1bc,target);}
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeAlpoDropTargetVirtual!==undefined)return call('invokeNativeAlpoDropTargetVirtual',actor,table,slot,...args);
  if(table===NATIVE_CURSOR_TABLES.root&&slot===0x1a4)return 0;
  if(slot===0x1a4&&nativeFamilyRoomToyKind(table)==='paintcan')return createNativePaintCan(world,childVirtual).dropTest(actor,args[0]);
  if(slot===0x1a4&&nativeFamilyRoomToyKind(table)==='vase')return createNativeMarbleVase(world,childVirtual).dropTest(actor,args[0]);
  if(slot===0x1a4&&nativeFamilyRoomToyKind(table)==='xmastree')return createNativeXmasTree(world,childVirtual).dropTest(actor,args[0]);
  if(slot===0x1a4&&nativeFamilyRoomToyKind(table)==='xmasbox')return createNativeXmasBox(world,childVirtual).accepts(actor,args[0]);
  if(slot===0x1a4&&['xmasornament','xmaslight'].includes(nativeFamilyRoomToyKind(table)))return createNativeXmasDecoration(world,childVirtual).dropTest(actor,args[0]);
  if(nativeFamilyRoomToyKind(table)==='pillow'&&slot===0x1a4)return pillowAccept(actor,args[0]);
  if(nativeFamilyRoomToyKind(table)==='hole'&&slot===0x1a4)return createNativeSpriteHole(world).accepts(actor,args[0]); //49bcf0
  if(nativeFamilyRoomToyKind(table)==='easterbasket'&&slot===0x1a4)return createNativeLegacyEasterBasket(world,childVirtual).accepts(actor,args[0]);
  if(nativeFamilyRoomToyKind(table)==='tbox'&&slot===0x1a4)return createNativeSpriteTreatBox(world,childVirtual).accepts(actor,args[0]); //4a4bb0
  if(nativeKitchenPropKind(table)==='circuswagon'&&slot===0x1a4)return nativeScenePropModule('circuswagon').factory(world).dropTest(actor,args[0]); //Circus10001780, not inherited Alpo geometry
  if(isNativeCaseTable(table)&&slot===0x1a4)return createNativeCaseDropTarget(world).accept(actor,args[0]);
  if(nativeKitchenPropKind(table)==='salonclosetcase'&&slot===0x1a4)return createNativeKitchenProp(world,table).dropTest(actor,args[0]); //Sprite_CClo::GetDropTest 4e6420
  if(isNativeKitchenCabinetTable(table)&&slot===0x1a4)return createNativeKitchenCabinet(world).dropTest(actor,args[0]); //Sprite_Cabn 4dfa90
  if(common(table)&&slot===0x1bc)return excluded(actor,args[0]);
  if(common(table)&&slot===0x1a4&&!isNativeCaseTable(table)&&nativeKitchenPropKind(table)!=='salonclosetcase'&&nativeFamilyRoomToyKind(table)!=='pillow')return accept(actor,args[0]);
  if(slot===0x28)return createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args);
  if(slot===0x34)return childVirtual?childVirtual(actor,table,slot,...args):createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args);
  if(world.invokeUnknownNativeAlpoDropTargetVirtual===undefined)throw Error(`Native drop target requires invokeUnknownNativeAlpoDropTargetVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)}).`);
  return call('invokeUnknownNativeAlpoDropTargetVirtual',actor,table,slot,...args);
 }
 function accept(actor,target){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(8)),point=createNativeHeapRecordViews(heap,raw).record(0,8),s=actor.execution;
  const edge=(r,n)=>r['field'+n.toString(16)]??r[({0:'left',4:'top',8:'right',12:'bottom'})[n]];
  const inside=(p,r)=>{const x=p.field0??p.x;if(x<edge(r,0)||x>=edge(r,8))return false;const y=p.field4??p.y;return y>=edge(r,4)&&y<edge(r,12);};
  try{const result=invoke(target,target.execution.field0,0x34,point);let hit=inside(result,invoke(actor,s.field0,0x28));if(!hit){const shell=call('getShlGlobals'),mouse={get field0(){return shell.field2f8;},get field4(){return shell.field2fc;}};hit=inside(mouse,invoke(actor,s.field0,0x28));}const attachment=hit?s.field3b64:null,value=hit&&!nil(attachment)&&areaCast(attachment)!==null?1:0;heap.releaseStackStorage(raw);return value;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 // Pillow4a0460..4a0523 copies both rectangles before testing their cropped overlap.
 function pillowAccept(actor,target){
  const edge=(r,n)=>r['field'+n.toString(16)]??r[({0:'left',4:'top',8:'right',12:'bottom'})[n]];
  const a=invoke(actor,actor.execution.field0,0x28),left=edge(a,0),top=edge(a,4),right=edge(a,8),bottom=edge(a,12);
  const b=invoke(target,target.execution.field0,0x28),otherLeft=edge(b,0),otherTop=edge(b,4),otherRight=edge(b,8),otherBottom=edge(b,12);
  const croppedTop=(top+Math.trunc(((bottom-top)|0)/4))|0;
  const croppedOtherTop=(otherTop+Math.trunc(((otherBottom-otherTop)|0)/2))|0;
  if(left>=otherRight||croppedTop>=otherBottom||right<=otherLeft||bottom<=croppedOtherTop)return 0;
  const host=actor.execution.field3b64;if(nil(host)||nil(areaCast(host)))return 0;
  if(childVirtual)childVirtual(actor,actor.execution.field0,0x274,0);else invoke(actor,actor.execution.field0,0x274,0);
  return 1;
 }
 return{invoke,excluded,accept,pillowAccept};
}
