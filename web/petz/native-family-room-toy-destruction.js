import {forgetNativeSalonToyRoomReference} from './native-salon-toys.js';
import {nativePersistentRetirement} from './native-persistent-retirement.js';
import {createNativeSpriteStool} from './native-sprite-stool.js';
import {createNativePaintLifecycle} from './native-paint-lifecycle.js';
import {createNativeLegacySnowGlobe} from './native-legacy-snow-globe.js';
import {createNativeSurprise} from './native-surprise.js';
import {createNativeLegacyVacuum} from './native-legacy-vacuum.js';
import {createNativeJackOLantern,NATIVE_JACK_O_LANTERN_SLOTS,nativeJackOLanternView} from './native-jack-o-lantern.js';
import {createNativeFleaCircus} from './native-flea-circus.js';
import {createNativeFishFood} from './native-fish-food.js';
import {createNativeGoldfishBowl} from './native-goldfish-bowl.js';
import {createNativeGoldfish} from './native-goldfish.js';
import {createNativeMarbleVase} from './native-marble-vase.js';
import {createNativeLegacyFeeder,isNativeLegacyFeederTable} from './native-legacy-feeder.js';
import {createNativeBugBarn} from './native-bug-barn.js';
import {createNativeMedicineBottle,NATIVE_MEDICINE_BOTTLE_SLOTS} from './native-medicine-bottle.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeXmasTree} from './native-xmas-tree.js';
import {createNativeXmasBox} from './native-xmas-box.js';
import {createNativeXmasDecoration} from './native-xmas-decoration.js';
import {createNativeLegacyDogbed,NATIVE_DOGBED_SLOTS} from './native-legacy-dogbed.js';
import {createNativeLegacySkateboard} from './native-legacy-skateboard.js';
import {createNativeSpriteCarpet} from './native-sprite-carpet.js';
import {createNativeLegacyEasterBasket} from './native-legacy-easter-basket.js';
import {createNativeLegacyEasterEgg} from './native-legacy-easter-egg.js';
import {isNativeSimpleClockTable} from './native-simple-clock.js';
import {createNativePropellerPlane} from './native-propeller-plane.js';
import {createNativeRedToyCar} from './native-red-toy-car.js';
import {createNativeLegacyMenorah} from './native-legacy-menorah.js';
import {createNativeWildWestFinds} from './native-wild-west-finds.js';
import {createNativeFlute} from './native-flute.js';
import {createNativeTumbleweed} from './native-tumbleweed.js';
import {createNativeDesertTortoise} from './native-desert-tortoise.js';
import {createNativeBirdFeeder,isNativeBirdFeederTable,NATIVE_BIRD_FEEDER_SLOTS} from './native-bird-feeder.js';
import {createNativeCircusCannon} from './native-circus-cannon.js';
import {createNativeBalloon} from './native-balloon.js';
import {createNativeConfettiBall,nativeConfettiBallTables} from './native-confetti-ball.js';
import {createNativeCoal,isNativeCoalTable} from './native-coal.js';
import {createNativeCoalBag} from './native-coal-bag.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables,NATIVE_TOY_BASE_TABLES} from './native-family-room-toy-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeSpriteTreatHead} from './native-sprite-treat-box.js';
import {createNativeMusicBox} from './native-music-box.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeCarrotSeed,isNativeCarrotSeedTable} from './native-carrot-seed.js';
const clockTables=Object.freeze([0x5ad5ac,0x5ad578,0x5ad568,0x5ad558].map(address=>Object.freeze({address})));
// Clock495d00..495e85; Toy492df0..492e7b and equivalent DLL inlined bodies.
export function createNativeFamilyRoomToyDestruction(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Family toy destruction requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Family toy destruction requires synchronous ${n}.`);return r;},shell=()=>call('getShlGlobals');
 const alpo=actor=>world.destroyNativeFamilyToyAlpo===undefined?createNativeAlpoDestruction(world).destroy(actor):call('destroyNativeFamilyToyAlpo',actor);
 function publish(actor,t,moduleInline=false){const s=actor.execution;let vb;if(moduleInline){s.field0=t[0];vb=s.field130;}else{vb=s.field130;s.field0=t[0];}s.field3430.field0=t[1];s.field364c.field0=t[2];s['field'+(vb.field4+0x130).toString(16)].field0=t[3];}
 function toy(actor,moduleInline=false){const s=actor.execution;publish(actor,NATIVE_TOY_BASE_TABLES,moduleInline);try{const film=s.field3c60;if(!nil(film)){if(world.invokeNativeFamilyToyDestructionVirtual!==undefined)call('invokeNativeFamilyToyDestructionVirtual',film,film.field0,0,1);else createNativeTextureBitmap(world).destroy(film,1);s.field3c60=null;}}catch(e){if(Number.isInteger(e?.nativeCode))alpo(actor);throw e;}alpo(actor);}
 function clock(actor){const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeClockDestructionStackBytes',actor,0x104);if(!(bytes instanceof Uint8Array)||bytes.length!==0x104)throw Error('Native clock destruction requires actual260-byte automatic frame.');const raw=heap.registerStackStorage(bytes);heap.writePointer(raw,0,actor);publish(actor,clockTables);
  try{
   if(!nil(shell())&&shell().flag2c&&(nil(shell())||shell().field30!==0)&&!call('getNativeShellGlobalStorage').global668a84.flag10){
    const physical=world.invokeNativeClockDestructionVirtual===undefined?s.flag366a:call('invokeNativeClockDestructionVirtual',actor,s.field0,0x178);
    if((physical&255)&&!(s.field39a8&0x200)){
     const source=heap.bytes(actor),name=source.subarray(0x3696),end=name.indexOf(0);if(end<0)throw Error('Native clock destruction requires terminated sprite name.');const key=String.fromCharCode(...name.subarray(0,end))+' '+((s.field3694<<16)>>16)+"'s Physical",out=heap.bytes(raw,4,256);if(key.length>=256)throw Error('Native clock destruction requires bounded original option name.');out.set(Uint8Array.from(key+'\0',c=>c.charCodeAt(0)));
     if(shell().flag2d||nativePersistentRetirement(actor)){const value=heap.bytes(actor,0x3669,1);if(world.writeNativeClockOption!==undefined)call('writeNativeClockOption',world.global6658d0,out,value,1,3);else createNativeOptionWriting(world).write(world.global6658d0,out,value,1,3);}
     else if(world.removeNativeClockOption!==undefined)call('removeNativeClockOption',world.global6658d0,out);else createNativeCaseOptions(world).removeOption(world.global6658d0,out);
    }
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){toy(actor);heap.releaseStackStorage(raw);}throw error;}
  try{toy(actor);heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function deleteActor(actor,flags,table=actor.execution.field0){const kind=nativeFamilyRoomToyKind(table);if(!kind)throw Error('Native Family toy destruction requires canonical captured root.');if(kind==='brush')forgetNativeSalonToyRoomReference(actor,table,world);if(kind==='legacyglobe')return createNativeLegacySnowGlobe(world).deleteActor(actor,flags);if(kind==='paintcan'||kind==='paintbrush'){createNativePaintLifecycle(world,createNativeToyUpdateVirtuals(world)).destroy(actor,kind==='paintcan'?'can':'brush',()=>toy(actor,true));}else if(kind==='jackolantern'){createNativeJackOLantern(world).destroy(actor,()=>toy(actor,true));}else if(kind==='fleacircus'){createNativeFleaCircus(world).destroy(actor,()=>toy(actor,true));}else if(isNativeLegacyFeederTable(table)){createNativeLegacyFeeder(world).destroy(actor,()=>toy(actor,true));}else if(kind==='vase'){createNativeMarbleVase(world).destroy(actor,()=>toy(actor,true));}else if(kind==='xmastree'){createNativeXmasTree(world,createNativeToyUpdateVirtuals(world)).destroy(actor,nativeFamilyRoomToyTables(table.module),(a,inline)=>toy(a,inline));}else if(kind==='xmasbox'){createNativeXmasBox(world).destroy(actor,(a,inline)=>toy(a,inline));}else if(kind==='xmasornament'||kind==='xmaslight'){createNativeXmasDecoration(world,createNativeToyUpdateVirtuals(world)).destroy(actor,nativeFamilyRoomToyTables(table.module,true).base,(a,inline)=>toy(a,inline));}else if(kind==='bugbarn'||kind==='legacyroach'){createNativeBugBarn(world).destroy(actor,()=>toy(actor,true));}else if(kind==='fishfood'||kind==='goldfishbowl'){(kind==='fishfood'?createNativeFishFood:createNativeGoldfishBowl)(world).destroy(actor,()=>toy(actor,true));}else if(kind==='goldfish'){createNativeGoldfish(world).destroy(actor,nativeFamilyRoomToyTables(table.module,true),()=>toy(actor,true));}else if(kind==='medicine'){createNativeMedicineBottle(world).destroy(actor,()=>toy(actor,true));}else if(kind==='dogbed'){createNativeLegacyDogbed(world).destroy(actor,()=>toy(actor,true));}else if(kind==='skateboard'){createNativeLegacySkateboard(world).destroy(actor,()=>toy(actor,true));}else if(kind==='vacuum'){createNativeLegacyVacuum(world).destroy(actor,()=>toy(actor,true));} /*Vacuum 11f0/1220: saved-this, inline ToySprite*/else if(kind==='stol'){createNativeSpriteStool(world).destroy(actor,()=>toy(actor,true));}else if(kind==='carpet'){createNativeSpriteCarpet(world).destroy(actor,()=>toy(actor));}else if(kind==='easterbasket'){createNativeLegacyEasterBasket(world).destroy(actor,()=>toy(actor,true));}else if(kind==='easteregg'){createNativeLegacyEasterEgg(world).destroy(actor,()=>{const t=nativeFamilyRoomToyTables(table.module);publish(actor,[t.root,t.host,t.member,t.head]);toy(actor,true);});}else if(kind==='plane'){createNativePropellerPlane(world).destroy(actor,nativeFamilyRoomToyTables(table.module),()=>toy(actor,true));}else if(kind==='redcar'){createNativeRedToyCar(world,createNativeToyUpdateVirtuals(world)).destroy(actor,nativeFamilyRoomToyTables(table.module),()=>toy(actor,true));}else if(kind==='menorah'){createNativeLegacyMenorah(world).destroy(actor,()=>toy(actor,true));}else if(kind==='wwfind'){createNativeWildWestFinds(world).destroy(actor,()=>toy(actor,true));}else if(kind==='flute'){createNativeFlute(world).destroy(actor,()=>toy(actor,true));}else if(kind==='tumbleweed'){createNativeTumbleweed(world).destroy(actor,()=>toy(actor,true));}else if(kind==='tortoise'){createNativeDesertTortoise(world).destroy(actor,nativeFamilyRoomToyTables(table.module),()=>toy(actor,true));}else if(kind==='coalbag'){createNativeCoalBag(world,createNativeToyUpdateVirtuals(world)).destroy(actor,()=>toy(actor,true));}else if(isNativeCoalTable(table)){const t=nativeFamilyRoomToyTables(table.module,true);publish(actor,[t.root,t.host,t.member,t.head]);createNativeCoal(world).saveDecoration(actor,()=>toy(actor,true));}else if(isNativeCarrotSeedTable(table)){const t=nativeFamilyRoomToyTables(table.module,true);publish(actor,[t.root,t.host,t.member,t.head]);createNativeCarrotSeed(world).saveDecoration(actor,()=>toy(actor,true));}else if(kind==='balloon'){createNativeBalloon(world).destroy(actor,()=>toy(actor));}else if(kind==='cannon'){createNativeCircusCannon(world).destroy(actor,()=>{const t=nativeFamilyRoomToyTables(table.module);publish(actor,[t.root,t.host,t.member,t.head]);toy(actor,true);});}else if(kind==='confetti'){const t=nativeFamilyRoomToyTables(table.module),s=actor.execution,vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s.field3c68=nativeConfettiBallTables(table.module).fodder;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;createNativeConfettiBall(world).destroyExtra(actor,()=>toy(actor,true));}else if(kind==='clock'){if(isNativeBirdFeederTable(table)){const t=nativeFamilyRoomToyTables(table.module);publish(actor,[t.root,t.host,t.member,t.head]);createNativeBirdFeeder(world).retireBirds(actor);}clock(actor);}else{if(kind==='bubble')createNativeSurprise(world).destroyed(actor); /*Surprise 10001280: s_BublCount-- first*/if(kind==='musicbox')createNativeMusicBox(world).destroyPrefix(actor,nativeFamilyRoomToyTables(table.module));if(kind==='bfly'){const link=actor.execution.field3c84;if(link.field4!==link)createNativeReferenceLink(world).detach(link);} /*Flowers 10001370: the target XTSmartPtr unlinks first*/toy(actor,kind!=='hole');} /*Music Box 12e0/1310*/createNativeReferenceHeadDestruction(world).destroy(actor.execution[kind==='paintcan'?'field3c80':kind==='paintbrush'?'field3c70':kind==='jackolantern'||kind==='fishfood'?'field3c70':kind==='goldfishbowl'?'field3c80':kind==='goldfish'?'field3da8':kind==='xmastree'?'field3d78':kind==='xmasbox'?(table.module.container==='Toyz/Xmas Light Box.toy'?'field3cd0':'field3cc0'):kind==='xmasornament'?'field3c70':kind==='xmaslight'?'field3c78':isNativeBirdFeederTable(table)?'field3ca8':isNativeSimpleClockTable(table)?'field3c80':kind==='clock'||kind==='sled'?'field3ca0':kind==='hole'?'field3c80':kind==='bugbarn'||kind==='legacyroach'||kind==='medicine'?'field3c70':kind==='dogbed'?'field3c98':kind==='skateboard'?'field3c90':kind==='tortoise'?'field3c88':kind==='tumbleweed'?'field3c70':kind==='confetti'||kind==='plane'?'field3c90':kind==='danc'?'field3cb8':kind==='bowl'?(table.module?.container==='Toyz/Flowers.toy'?'field3c90':'field3c88'):kind==='seed'?(table.module.container==='Toyz/Carrot Seeds.toy'?'field3c98':'field3c90'):kind==='wcan'||kind==='chest'||kind==='vacuum'?'field3c80':kind==='bfly'||kind==='redcar'?'field3cb0':kind==='vase'||kind==='carpet'||kind==='easterbasket'||kind==='easteregg'||kind==='balloon'||kind==='cannon'||kind==='stol'||kind==='coalbag'||kind==='tbox'||kind==='hotc'||kind==='mist'?'field3c78':kind==='treat'?`field${nativeSpriteTreatHead(table.module).toString(16)}`:kind==='coal'||kind==='crumb'||kind==='spra'||kind==='snkb'||kind==='glmp'||kind==='ppom'?'field3c70':kind==='bask'||kind==='surprise'?'field3c78':kind==='bubble'?'field3c88':kind==='musicbox'?'field3ce8':'field3c68']);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{deleteActor,destroyToy:toy};
}
