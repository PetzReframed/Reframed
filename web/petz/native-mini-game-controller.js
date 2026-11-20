import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativePrairieDogInitialization} from './native-mini-game-prairie-dog-initialization.js';
import {isNativePrairieDogTable} from './native-mini-game-prairie-dog-storage.js';
import {createNativeScarabCrunch,isNativeScarabCrunchTable} from './native-mini-game-scarab-crunch.js';
import {createNativeMrBonez,isNativeMrBonezTable} from './native-mini-game-mr-bonez.js';
import {createNativeMrKnight,isNativeMrKnightTable} from './native-mini-game-mr-knight.js';
import {createNativeObstacleCourse,isNativeObstacleCourseTable} from './native-mini-game-obstacle-course.js';

// MiniGameController5933b0/5933d0/593400/593570. Concrete game factories
// other than the recovered Prairie Dog, Scarab Crunch, Mr Bonez, Mr Knight and the obstacle course remain explicit dependencies.
export const NATIVE_MINI_GAME_FACTORIES=Object.freeze({
 1:Object.freeze({name:'MG_ObstacleCourse',size:0x42ac,address:0x58fae0}),
 3:Object.freeze({name:'MG_MrBonez',size:0x42ec,address:0x58d820}),
 4:Object.freeze({name:'MG_ScarabCrunchy',size:0x42d4,address:0x592470}),
 5:Object.freeze({name:'MG_PrarieDog',size:0x4534,address:0x5909a0}),
 7:Object.freeze({name:'MG_MrKnight',size:0x42e4,address:0x58e940}),
});
const views=new WeakMap();
export function nativeMiniGameControllerView(raw){
 const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length<0x18)throw Error('Native MiniGameController requires its actual 24-byte owner.');
 const owner=heap.owner(raw);if(heap.bytes(owner).byteOffset!==heap.bytes(raw).byteOffset)throw Error('Native MiniGameController requires its allocation base.');
 let controller=views.get(owner);if(controller)return controller;
 const view=createNativeHeapRecordViews(heap,owner);view.pointers.add(0);view.pointers.add(4);controller=view.record(0,0x18);views.set(owner,controller);
 // Area+9d4 may resolve the original allocation after a pointer round trip.
 if(owner!==controller)for(const key of ['field0','field4','field8','fieldc','field10','flag14'])Object.defineProperty(owner,key,{configurable:true,get:()=>controller[key],set:value=>{controller[key]=value;}});
 return controller;
}
export function createNativeMiniGameController(world,{invokeVirtual=null}={}){
 const nil=x=>x===null||x===0,native=e=>Number.isInteger(e?.nativeCode);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native MiniGameController requires ${name}.`);const result=world[name](...args);if(result?.then||result?.next)throw Error(`Native MiniGameController requires synchronous ${name}.`);return result;};
 function construct(raw,area){const c=nativeMiniGameControllerView(raw);c.field0=area;c.flag14=0;c.field4=null;c.field8=0;c.fieldc=0;c.field10=0;return c;}
 function invoke(actor,slot,...args){
  if(nil(actor))throw Error(`Native MiniGameController reached original null game receiver at virtual 0x${slot.toString(16)}.`);
  const table=(actor.execution??actor).field0;
  if(invokeVirtual){const result=invokeVirtual(actor,table,slot,...args);if(result?.then||result?.next)throw Error('Native MiniGameController requires synchronous captured virtual.');return result;}
  if(world.invokeNativeMiniGameControllerVirtual!==undefined)return call('invokeNativeMiniGameControllerVirtual',actor,table,slot,...args);
  if(slot===0)return createNativeActorDeletion(world).invoke(actor,table,slot,...args);
  if(world.invokeNativeMiniGameInitializeVirtual===undefined&&isNativePrairieDogTable(table))return createNativePrairieDogInitialization(world).invoke(actor,table,slot,...args);
  if(world.invokeNativeMiniGameInitializeVirtual===undefined&&isNativeScarabCrunchTable(table))return createNativeScarabCrunch(world).invoke(actor,table,slot,...args);
  if(world.invokeNativeMiniGameInitializeVirtual===undefined&&isNativeMrBonezTable(table))return createNativeMrBonez(world).invoke(actor,table,slot,...args);
  if(world.invokeNativeMiniGameInitializeVirtual===undefined&&isNativeMrKnightTable(table))return createNativeMrKnight(world).invoke(actor,table,slot,...args);
  if(world.invokeNativeMiniGameInitializeVirtual===undefined&&isNativeObstacleCourseTable(table))return createNativeObstacleCourse(world).invoke(actor,table,slot,...args);
  return call('invokeNativeMiniGameInitializeVirtual',actor,table,slot,...args);
 }
 function retire(controller,stop){const c=nativeMiniGameControllerView(controller),child=c.field4;if(stop)c.flag14=0;if(!nil(child)){invoke(child,0,1);c.field4=null;c.field4=null;}}
 function start(controller,type){
  const c=nativeMiniGameControllerView(controller),heap=nativeRuntimeMemoryFor(c),bytes=call('getNativeMiniGameControllerStackBytes',c,4);
  if(!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native MiniGameController requires its exact 4-byte reused argument slot.');
  const raw=heap.registerStackStorage(bytes),view=createNativeHeapRecordViews(heap,raw);view.pointers.add(0);const pending=view.record(0,4);new DataView(bytes.buffer,bytes.byteOffset,4).setInt32(0,Number(type)|0,true);
  let constructing=false;
  try{
   const selected=Number(type)|0;c.field8=selected;c.flag14=1;
   const definition=NATIVE_MINI_GAME_FACTORIES[selected];
   if(definition){
    const allocation=call('allocateNativePetConstruction',definition.size);pending.field0=allocation;constructing=true;
    const factory=`constructNativeMiniGame${definition.address.toString(16)}`;
    const game=nil(allocation)?null:selected===5&&world[factory]===undefined?createNativePrairieDogInitialization(world).construct(allocation,c,c.field0,1):selected===4&&world[factory]===undefined?createNativeScarabCrunch(world).construct(allocation,c,c.field0,1):selected===3&&world[factory]===undefined?createNativeMrBonez(world).construct(allocation,c,c.field0,1):selected===7&&world[factory]===undefined?createNativeMrKnight(world).construct(allocation,c,c.field0,1):selected===1&&world[factory]===undefined?createNativeObstacleCourse(world).construct(allocation,c,c.field0,1):call(factory,allocation,c,c.field0,1);
    constructing=false;c.field4=game;
   }
   // The original default switch arm also initializes the existing receiver.
   invoke(c.field4,0x318);heap.releaseStackStorage(raw);
  }catch(error){if(native(error)){if(constructing)call('freeNativePetConstruction',pending.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{construct,start,stop:controller=>retire(controller,true),destroy:controller=>retire(controller,false),view:nativeMiniGameControllerView};
}
