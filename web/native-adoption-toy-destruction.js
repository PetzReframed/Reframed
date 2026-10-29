import {nativeStarterToyKind,NATIVE_EDIBLE_TOY_TABLES} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind,nativeAdoptionBallHeadOffset,nativeAdoptionBallTables} from './native-adoption-ball-construction.js';
import {createNativeFamilyRoomToyDestruction} from './native-family-room-toy-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {NATIVE_LNZ_VTABLES} from './native-lnz-construction.js';
import {createNativeLnzDestruction} from './native-lnz-destruction.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
// Edible4ec0e0 and the original module scalar wrappers (Auto-Rolling Ball 10001320: Edible, then its head at +3d10). Ball, Chew and Toss
// modules inline the shared Toy destructor; edible failure unwinds that same base.
export function createNativeAdoptionToyDestruction(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native adoption toy destruction requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native adoption toy destruction requires synchronous ${name}.`);return result;};
 const toy=(actor,moduleInline=false)=>createNativeFamilyRoomToyDestruction(world).destroyToy(actor,moduleInline);
 function edible(actor){const s=actor.execution,vb=s.field130,t=NATIVE_EDIBLE_TOY_TABLES;s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];s['field'+(vb.field4+0x130).toString(16)].field0=t[3];
  try{const lnz=s.field3c9c;if(lnz!==null&&lnz!==0){const table=lnz.field0;if(world.invokeNativeAdoptionToyDestructionVirtual!==undefined)call('invokeNativeAdoptionToyDestructionVirtual',lnz,table,0,1);else if(table===NATIVE_LNZ_VTABLES.root){createNativeLnzDestruction(world).destroy(lnz);call('freeNativePetConstruction',lnz);}else throw Error('Native adoption toy destruction requires canonical owned LnZ or captured virtual dispatch.');s.field3c9c=null;}}
  catch(error){if(Number.isInteger(error?.nativeCode))toy(actor);throw error;}
  toy(actor);
 }
 // Pirate Flag10001220 clears the active alias before deleting its two owned strips.
 function flag(actor,table){const s=actor.execution,t=nativeAdoptionBallTables(table.module),vb=s.field130;s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];s['field'+(vb.field4+0x130).toString(16)].field0=t[3];s.field3c24=null;
  try{for(const field of['field3c70','field3c74']){const film=s[field];if(film!==null&&film!==0){if(world.invokeNativeFamilyToyDestructionVirtual!==undefined)call('invokeNativeFamilyToyDestructionVirtual',film,film.field0,0,1);else createNativeTextureBitmap(world).destroy(film,1);s[field]=null;}}}
  catch(error){if(Number.isInteger(error?.nativeCode))toy(actor);throw error;}toy(actor,true);
 }
 function deleteActor(actor,flags,table=actor.execution.field0){const kind=nativeStarterToyKind(table)??nativeAdoptionBallKind(table);if(!kind)throw Error('Native adoption toy destruction requires canonical captured root.');if(kind==='flag')flag(actor,table);else if(kind==='milk'||kind==='bone'||kind==='stick'||kind==='tug'||kind==='dirt'||kind==='autoroll')edible(actor);else toy(actor,true);createNativeReferenceHeadDestruction(world).destroy(actor.execution['field'+(kind==='autoroll'?0x3d10:nativeAdoptionBallHeadOffset(table)??0x3ca8).toString(16)]);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{deleteActor,edible};
}
