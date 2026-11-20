import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeEnchantedBoxConstruction,nativeEnchantedBoxTables,nativeEnchantedBoxLayout} from './native-enchanted-box-construction.js';
import {NATIVE_TOY_BASE_TABLES} from './native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyDestruction} from './native-family-room-toy-destruction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeSoundCacheStorage} from './native-sound-cache-storage.js';
// Enchanted Box1390..14c9, scalar deleting1360..138b. Native EH4f40/49/57. The Haunted Box's
// 100018a0 and 10001870 are the same bodies with its vector at +3cd0 and its head at +3ce0.
export function createNativeEnchantedBoxDestruction(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Enchanted Box destruction requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Enchanted Box destruction requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 function scratch(actor,body){const h=nativeRuntimeMemoryFor(actor),input=call('getNativeEnchantedBoxDestructionStackBytes',actor,4);if(!(input instanceof Uint8Array)||input.length!==4)throw Error('Native Enchanted Box destruction requires4 automatic bytes.');const raw=h.registerStackStorage(input);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 //48c930..48c93d and4315a0..43168e: owner-filtered cache stop, not global stopAll.
 function stopMine(actor){const mixer=actor.execution.field28;if(nil(mixer))return;return scratch(actor,(h,raw)=>{h.writePointer(raw,0,mixer);const enter=world.enterCriticalSection;if(typeof enter!=='function')throw Error('Native Enchanted Box destruction requires enterCriticalSection.');const globals=call('getNativeSoundMixerGlobals'),lock=globals.field662070;enter.call(world,lock);let slots;
  for(let i=0;i<(globals.field65b390>>>0);i++){slots??=nativeSoundCacheStorage(globals).slots;const current=slots[i].handle;if((current[4]>>>0)!==(h.token(h.readPointer(raw,0))>>>0))continue;enter.call(world,lock);const index=current[0],slot=slots[index];if(!slot)throw Error('Native Enchanted Box destruction requires native cache index.');const stored=slot.handle;if(index===stored[0]&&current[1]===stored[1]&&current[4]===stored[4]&&(current[2]&255)&&(stored[2]&255)){const buffer=slot.field120,status=call('invokeNativeSoundBuffer',buffer,buffer.field0,0x48);slot.flag150=0;if(status===0&&slot.field14c!==1){const live=slot.field120;call('invokeNativeSoundBuffer',live,live.field0,0x34,0);}}call('leaveCriticalSection',lock);}
  call('leaveCriticalSection',lock);
 });}
 const freeVector=actor=>{const s=actor.execution,key=`field${nativeEnchantedBoxLayout(s.field0).vector.toString(16)}`,p=s[key];if(!nil(p)){call('freeNativePetConstruction',p);s[key]=null;}};
 const alpo=actor=>use('destroyNativeEnchantedBoxAlpo',a=>createNativeAlpoDestruction(world).destroy(a),actor);
 function destroy(actor,captured=actor.execution.field0){return scratch(actor,(h,raw)=>{h.writePointer(raw,0,actor);const s=actor.execution,t=nativeEnchantedBoxTables(captured.module),vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;let stage=1;
  try{
   createNativeReferenceLink(world).assign(world.global66a098,actor);
   use('stopNativeEnchantedBoxSounds',stopMine,actor);stage=0;freeVector(actor);
   s.field0=NATIVE_TOY_BASE_TABLES[0];const host=NATIVE_TOY_BASE_TABLES[1],base=s.field130;s.field3430.field0=host;s.field364c.field0=NATIVE_TOY_BASE_TABLES[2];s['field'+(base.field4+0x130).toString(16)].field0=NATIVE_TOY_BASE_TABLES[3];
   const film=s.field3c60;stage=2;if(!nil(film)){use('deleteNativeEnchantedBoxFilm',(p,_table,flags)=>createNativeTextureBitmap(world).destroy(p,flags),film,film.field0,1);s.field3c60=null;}stage=-1;alpo(actor);
  }catch(e){if(Number.isInteger(e?.nativeCode)){const live=()=>{const pointer=h.readPointer(raw,0);return pointer instanceof Uint8Array?createNativeEnchantedBoxConstruction(world).view(pointer):pointer;};if(stage===1){freeVector(live());use('destroyNativeEnchantedBoxToyBase',a=>createNativeFamilyRoomToyDestruction(world).destroyToy(a),live());}else if(stage===0)use('destroyNativeEnchantedBoxToyBase',a=>createNativeFamilyRoomToyDestruction(world).destroyToy(a),live());else if(stage===2)alpo(live());}throw e;}
 });}
 function deleteActor(actor,flags=1,captured=actor.execution.field0){destroy(actor,captured);createNativeReferenceHeadDestruction(world).destroy(actor.execution[`field${nativeEnchantedBoxLayout(captured).end.toString(16)}`]);if(Number(flags)&1)call('freeNativePetConstruction',actor);return actor;}
 return{destroy,deleteActor,stopMine};
}
