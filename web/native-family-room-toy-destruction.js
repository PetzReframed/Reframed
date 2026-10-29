import {createNativeWildWestFinds} from './native-wild-west-finds.js';
import {createNativeTumbleweed} from './native-tumbleweed.js';
import {createNativeDesertTortoise} from './native-desert-tortoise.js';
import {createNativeBirdFeeder,isNativeBirdFeederTable,NATIVE_BIRD_FEEDER_SLOTS} from './native-bird-feeder.js';
import {createNativeCircusCannon} from './native-circus-cannon.js';
import {createNativeBalloon} from './native-balloon.js';
import {createNativeConfettiBall,nativeConfettiBallTables} from './native-confetti-ball.js';
import {createNativeCoal,isNativeCoalTable} from './native-coal.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables,NATIVE_TOY_BASE_TABLES} from './native-family-room-toy-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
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
     if(shell().flag2d){const value=heap.bytes(actor,0x3669,1);if(world.writeNativeClockOption!==undefined)call('writeNativeClockOption',world.global6658d0,out,value,1,3);else createNativeOptionWriting(world).write(world.global6658d0,out,value,1,3);}
     else if(world.removeNativeClockOption!==undefined)call('removeNativeClockOption',world.global6658d0,out);else createNativeCaseOptions(world).removeOption(world.global6658d0,out);
    }
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){toy(actor);heap.releaseStackStorage(raw);}throw error;}
  try{toy(actor);heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function deleteActor(actor,flags,table=actor.execution.field0){const kind=nativeFamilyRoomToyKind(table);if(!kind)throw Error('Native Family toy destruction requires canonical captured root.');if(kind==='wwfind'){createNativeWildWestFinds(world).destroy(actor,()=>toy(actor,true));}else if(kind==='tumbleweed'){createNativeTumbleweed(world).destroy(actor,()=>toy(actor,true));}else if(kind==='tortoise'){createNativeDesertTortoise(world).destroy(actor,nativeFamilyRoomToyTables(table.module),()=>toy(actor,true));}else if(isNativeCoalTable(table)){const t=nativeFamilyRoomToyTables(table.module,true);publish(actor,[t.root,t.host,t.member,t.head]);createNativeCoal(world).saveDecoration(actor,()=>toy(actor,true));}else if(isNativeCarrotSeedTable(table)){const t=nativeFamilyRoomToyTables(table.module,true);publish(actor,[t.root,t.host,t.member,t.head]);createNativeCarrotSeed(world).saveDecoration(actor,()=>toy(actor,true));}else if(kind==='balloon'){createNativeBalloon(world).destroy(actor,()=>toy(actor));}else if(kind==='cannon'){createNativeCircusCannon(world).destroy(actor,()=>{const t=nativeFamilyRoomToyTables(table.module);publish(actor,[t.root,t.host,t.member,t.head]);toy(actor,true);});}else if(kind==='confetti'){const t=nativeFamilyRoomToyTables(table.module),s=actor.execution,vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s.field3c68=nativeConfettiBallTables(table.module).fodder;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;createNativeConfettiBall(world).destroyExtra(actor,()=>toy(actor,true));}else if(kind==='clock'){if(isNativeBirdFeederTable(table)){const t=nativeFamilyRoomToyTables(table.module);publish(actor,[t.root,t.host,t.member,t.head]);createNativeBirdFeeder(world).retireBirds(actor);}clock(actor);}else{if(kind==='musicbox')createNativeMusicBox(world).destroyPrefix(actor,nativeFamilyRoomToyTables(table.module));if(kind==='bfly'){const link=actor.execution.field3c84;if(link.field4!==link)createNativeReferenceLink(world).detach(link);} /*Flowers 10001370: the target XTSmartPtr unlinks first*/toy(actor,kind!=='hole');} /*Music Box 12e0/1310*/createNativeReferenceHeadDestruction(world).destroy(actor.execution[isNativeBirdFeederTable(table)?'field3ca8':kind==='clock'||kind==='sled'?'field3ca0':kind==='hole'?'field3c80':kind==='tortoise'?'field3c88':kind==='tumbleweed'?'field3c70':kind==='confetti'?'field3c90':kind==='bowl'?(table.module?.container==='Toyz/Flowers.toy'?'field3c90':'field3c88'):kind==='seed'?(table.module.container==='Toyz/Carrot Seeds.toy'?'field3c98':'field3c90'):kind==='wcan'||kind==='chest'?'field3c80':kind==='bfly'?'field3cb0':kind==='balloon'||kind==='cannon'||kind==='stol'||kind==='coalbag'||kind==='tbox'||kind==='hotc'||kind==='mist'?'field3c78':kind==='treat'?`field${nativeSpriteTreatHead(table.module).toString(16)}`:kind==='coal'||kind==='crumb'||kind==='spra'||kind==='snkb'||kind==='glmp'?'field3c70':kind==='bask'?'field3c78':kind==='musicbox'?'field3ce8':'field3c68']);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{deleteActor,destroyToy:toy};
}
