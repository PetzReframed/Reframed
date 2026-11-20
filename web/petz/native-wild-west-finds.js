import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';

// These four DLLs derive directly from ToySprite, not Sprite_Shel. Their
// constructors1110 and deleting bodies1210 are shared in structure; only
// InitToy12b0 and Rattlesnake Tail's PlayFoleySound1370 add behavior.
export const NATIVE_WILD_WEST_FINDS=Object.freeze(Object.fromEntries([
 ['Longhorn Skull','22d3b79dfad09e11c7c34cc562d4d38d639ec60944e5620653a3f92096134f36','Sprite_Long_X1',57,false,false],
 ['Arrowhead','af5b6cfe562707dcd2e2b3cf809d58b7be3d6abed2d122d75465ac9be611823c','Sprite_Arrw_X1',56,true,false],
 ['Fossil','11abec24fd48d9a566e548174ea90456af538dde9670153328dbd6791e390119','Sprite_Foss_X1',55,false,false],
 ['Rattlesnake Tail','26413e26f5d75572a17e349d10ab5d1095768e2d6cb825931e86ec9154b920f0','Sprite_Rtle_X1',58,true,true],
].map(([name,sha256,prefix,type,randomSizes,rattle])=>[`Toyz/${name}.toy`,Object.freeze({sha256,prefix,type,randomSizes,rattle,size:0x3c74,head:0x3c68,root:0x2490,host:0x245c,member:0x244c,headTable:0x243c,rootBase:0x2784,hostBase:0x277c,auxiliary:0x2790})])));

export function createNativeWildWestFinds(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Wild West find requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const definition=module=>{const d=NATIVE_WILD_WEST_FINDS[module?.container];if(!d||module.sha256!==d.sha256)fail('verified original find module');return d;};
 const dispatch=(actor,table,slot,...args)=>{if(typeof invokeVirtual!=='function')fail('native virtual dispatch');return invokeVirtual(actor,table,slot,...args);};
 const virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const random=fn=>{const value=fn.call(world);if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
 function frame(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeWildWestFindStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes);try{const result=body(heap,raw,createNativeHeapRecordViews(heap,raw));heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function tail(actor){actor.execution.flag3667=1;actor.execution.flag365d=1;return actor;}
 function properties(actor,first,module=actor.execution.field0.module){
  const d=definition(module);if(!(Number(first)&255))return;
  for(const [index,value]of[[2,d.type],[6,0],[7,15]])virtual(actor,0x190,index,value);
  if(!d.randomSizes){virtual(actor,0x190,8,100);virtual(actor,0x190,9,100);}
  // One captured CRT callback; each root table is captured BEFORE its draw.
  const rand=world.nextRandom;if(typeof rand!=='function')fail('nextRandom');
  for(const [index,base,mod]of[...(d.randomSizes?[[8,15,11],[9,15,11]]:[]),[10,28,5],[26,15,11]]){const table=actor.execution.field0,value=base+random(rand)%mod;dispatch(actor,table,0x190,index,value);}
 }
 function foley(actor,event,flavor,module=actor.execution.field0.module){
  const d=definition(module),base=()=>createNativeAlpoEventSound(world,invokeVirtual).handle(actor,event,flavor);
  if(!d.rattle)return base();
  return frame(actor,20,(_heap,_raw,views)=>{
   if(event!==0&&event!==1&&event!==4)return base();
   if(event!==0)virtual(actor,0x2ac);
   const table=actor.execution.field0,rand=world.nextRandom;if(typeof rand!=='function')fail('nextRandom');
   dispatch(actor,table,0x2a4,views.record(0,20),random(rand)%7,0,100,0,0);
  });
 }
 // The caller supplies the existing ToySprite table/film/Alpo destructor;
 // this DLL owns the additional automatic actor slot around that body.
 function destroy(actor,destroyToy){return frame(actor,4,(heap,raw)=>{
  // The room borrows this raw pointer. Case admission can retire the find
  // before room exit; checkpoints and KillTemp must not read freed storage.
  const manager=world.global66a810;
  if(manager?.field38){
   const token=heap.token(actor),areas=nativeOberonSceneReferences(manager.field34);
   for(let i=0;i<manager.field38;i++){
    const area=areas[i].fieldc;if(area===null||area===0||!isNativeWildWestAreaTable(area.field0))continue;
    const bytes=heap.bytes(area,0xc90,4);
    if(new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true)===token)area.fieldc90=null;
   }
  }
  heap.writePointer(raw,0,actor);return destroyToy(actor,true);
 });}
 return{tail,properties,foley,destroy};
}
