import {NativeSoundNameError} from './native-sound-names.js';
import {isNativeEnchantedBoxTable,isNativeHauntedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeHauntedBox} from './native-haunted-box.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetUpdate} from './native-pet-update.js';
import {createNativeEnchantedBoxDestruction} from './native-enchanted-box-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeSoundNamedPlayback} from './native-sound-named-playback.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Original AddInHostExtraCode2310..236e and RemInHostExtraCode1e40..1e58. The Haunted Box's
// 10002870 is the same body with 'hauntedboxopenanim' for 'OpenA'; its 100022d0 is 1e40.
export function createNativeEnchantedBoxPhases(world,updateScenePhase){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Enchanted Box phases require ${name}.`);const r=world[name].call(world,...args);if(r?.then)throw Error(`Native Enchanted Box phases require synchronous ${name}.`);return r;};
 function added(actor,host){
  if(world.addNativeEnchantedBoxToyBase===undefined)createNativeToySceneMembership(world).added(actor,host);else call('addNativeEnchantedBoxToyBase',actor,host);
  const owner=world.castNativeEnchantedBoxAlpo===undefined?call('castNativeHost',actor,host,'AlpoSprite'):call('castNativeEnchantedBoxAlpo',host);
  if(owner!==null&&owner!==0){const s=actor.execution;if(host.field10c===3){const films=createNativeFilmstripPlayback(world);films.reset(s.field3c24,1);films.selectNamed(s.field3c24,isNativeHauntedBoxTable(s.field0)?'hauntedboxopenanim':'OpenA');}s.flag3c91=0;}
 }
 function removed(actor,host,first,second){return createNativeToySceneMembership(world).removed(actor,host,first,second);}
 function invoke(actor,table,slot,...args){if(world.invokeNativeEnchantedBoxPhaseVirtual!==undefined)return call('invokeNativeEnchantedBoxPhaseVirtual',actor,table,slot,...args);if(isNativeEnchantedBoxTable(table)){if(slot===0x1fc)return added(actor,...args);if(slot===0x200)return removed(actor,...args);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);}return call('invokeUnknownNativeEnchantedBoxPhaseVirtual',actor,table,slot,...args);}
 // Complete adjusted Host RunUpdate1e60..208f, with actual base continuation.
 // Original defect fixed, as for the Music Box (native-music-box.js playSong): the original starts the looping jingle with
 // owner 0 (10002005 push 0). CDxSound::PlayCachedSound 42f520 replays any cache row with the same owner word, effects and
 // file name whichever sprite's mixer made it, and XSoundStopMine (10001fa6, StopMySounds 4315a0) stops only rows this
 // box's mixer made, so a box that replayed the row of another Enchanted Box (also one since put away) could not stop the
 // jingle: it looped on with the box shut and in the Case. The owner word is the box's own mixer instead.
 function* updateTask(actor){
  // The Haunted Box's own Host RunUpdate 100022f0.
  if(isNativeHauntedBoxTable(actor.execution.field0))return yield* createNativeHauntedBox(world).updateTask(actor,updateScenePhase,(slot,...args)=>invoke(actor,actor.execution.field0,slot,...args));
  const h=nativeRuntimeMemoryFor(actor),input=call('getNativeEnchantedBoxPhaseStackBytes',actor,276);if(!(input instanceof Uint8Array)||input.length!==276)throw Error('Native Enchanted Box update requires276 automatic bytes.');const raw=h.registerStackStorage(input),v=createNativeHeapRecordViews(h,raw),out=v.record(0,20),name=h.bytes(raw,20,256),s=actor.execution,films=createNativeFilmstripPlayback(world),child=(slot,...args)=>invoke(actor,s.field0,slot,...args);
  try{
   if(world.runNativeEnchantedBoxBaseUpdate!==undefined)yield* resolveNativeTaskResultTask(call('runNativeEnchantedBoxBaseUpdate',actor,updateScenePhase));else yield* createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdateTask();
   if(s.flag3c90!==0){const film=s.field3c24,source=film.field10;let count=0;while(count<source.length&&source[count]!==0)count++;if(count===source.length||count+1>name.length)throw Error('Native Enchanted Box update requires bounded terminated film group.');count++;const sv=new DataView(source.buffer,source.byteOffset,source.byteLength),dv=new DataView(name.buffer,name.byteOffset,name.byteLength);let i=0;for(;i+4<=count;i+=4)dv.setUint32(i,sv.getUint32(i,true),true);for(;i<count;i++)name[i]=source[i];const spinning=String.fromCharCode(...name.subarray(0,count-1))==='SpinA',stack=film.field114,queued=stack.field90,position=stack.field98;
    if((queued|0)<=(position|0)||spinning){s.flag3c90=0;s.flag3c91=Number(s.flag3c91===0);if(spinning)films.reset(s.field3c24,1);const selectedGroup=s.flag3c91!==0?'OpenA':'CloseA';films.selectNamed(s.field3c24,selectedGroup);
     if(s.flag3c91===0){createNativeReferenceLink(world).assign(world.global66a098,actor);createNativeEnchantedBoxDestruction(world).stopMine(actor);child(0x2a4,out,1,0,100,0,0);}
     if(s.flag3c91!==0){child(0x2a4,out,4,0,100,0,0);s.flag3cdc=1;const path=s.field3ce0,owner=h.owner(actor),offset=h.bytes(actor).byteOffset-h.bytes(owner).byteOffset,fx=createNativeHeapRecordViews(h,owner).record(offset+0x3cd0,16),mine=s.field28===null||s.field28===0?0:h.token(s.field28)|0;if(world.playNativeEnchantedBoxNamedSound===undefined)createNativeSoundNamedPlayback(world).play(actor,out,path,fx,mine);else call('playNativeEnchantedBoxNamedSound',actor,out,path,fx,mine);}
    }
   }
   const film=s.field3c24,stack=film.field114,count=stack.field90,position=stack.field98;if((count|0)<=(position|0))films.selectNamed(film,s.flag3c91!==0?'SpinA':'RestA');child(0x1f8);if(s.flag3cb4!==0||s.field3cbc!==0){const table=s.field0,owner=h.owner(actor),offset=h.bytes(actor).byteOffset-h.bytes(owner).byteOffset,rect=createNativeHeapRecordViews(h,owner).record(offset+0x3ca4,16);invoke(actor,table,0x48,rect,1);}h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)||e instanceof NativeSoundNameError)h.releaseStackStorage(raw);throw e;}
 }
 const update=actor=>runNativeSynchronousTask(updateTask(actor));
 return{added,removed,invoke,update,updateTask};
}
