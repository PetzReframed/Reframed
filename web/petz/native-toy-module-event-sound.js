import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';

// Module-local PlayFoleySound (+2a8) overrides. Each plays from the toy's own
// sound list through +2a4(out,id,0,100,0,0) and forwards other events to 4a8ce0.
// Rows are [automatic frame size, body]; play offsets are frame-relative.
// Fish Bone and Yarn Ball publish the 4a8ce0 thunk itself.
// Both Circus balls' 10001260 only forward their arguments to it.
const base=new Set(['Toyz/Gold Hoop.toy','Toyz/Silver Hoop.toy','Toyz/Mosquito.toy','Toyz/Beetle.toy','Toyz/Blue Butterfly.toy','Toyz/Red Butterfly.toy','Toyz/Purple Feather.toy','Toyz/Red Feather.toy','Toyz/Blue Feather.toy','Toyz/Fish Bone.toy','Toyz/Yarn Ball.toy','Toyz/Red And Yellow Circus Ball.toy','Toyz/Striped Circus Ball.toy','Toyz/Hermit Crab.toy']); //the Hermit Crab's 100011e0 forwards too
const bodies={
 'Toyz/Milk Bottle.toy':[0x3c,(event,f)=>{ //10001250, jump table events0..5
  if(event===0)return f.play(0x14,3,0);
  if(event===1||event===4){f.surface();return f.play(0,3,3);}
  if(event===5)return f.play(0x28,0,6);
  return f.base();
 }],
 'Toyz/Bone.toy':[0x14,(event,f)=>event===2?f.play(0,13,0):f.base()], //10001250
 'Toyz/Rubber Star Ball.toy':[0x14,(event,f)=>{if(event===1||event===4){f.surface();return f.play(0,0,0);}return f.base();}], //100012f0
 'Toyz/Hair Ball.toy':[0x28,(event,f)=>{ //10001280
  if(event===0)return f.play(0x14,2,2);
  if(event===1||event===4){f.surface();return f.play(0,2,0);}
  return f.base();
 }],
 'Toyz/Tug Toy.toy':[0x14,(event,f)=>{if(event===1){f.surface();return f.play(0,0,0);}return f.base();}], //10001240
 // Stick/Driftwood10001260: events1/4 play only on area surface type3 or above speed 10.
 'Toyz/Stick.toy':[0x30,(event,f)=>{
  if(event===0)return f.play(0x1c,4,4);
  if(event===1||event===4){f.surface();if(f.areaType(0)===3||f.speed()>10)f.play(8,4,0);return;}
  return f.base();
 }]
};
bodies['Toyz/Driftwood.toy']=bodies['Toyz/Stick.toy'];
// Tennis10001280 and Rubber Duo100012f0 are byte-identical to Rubber Star's body.
bodies['Toyz/Tennis Ball.toy']=bodies['Toyz/Rubber Duo Ball.toy']=bodies['Toyz/Rubber Star Ball.toy'];
bodies['Toyz/Jingle Ball.toy']=[0x28,(event,f)=>{ //10001240: event1 falls into event5 after +2ac
  if(event===4)return f.play(0,2,0);
  if(event===1||event===5){if(event===1)f.surface();return f.play(0x14,4,2);}
  return f.base();
}];
bodies['Toyz/Soccer Ball.toy']=[0x28,(event,f)=>{ //10001280, jump table events0..4
  if(event===0||event===2)return f.play(0x14,2,0);
  if(event===1||event===4){f.surface();return f.play(0,2,2);}
  return f.base();
}];
// Beach Ball100016d0 is byte-for-byte Soccer's jump table and bodies at other RVAs.
bodies['Toyz/Beach Ball.toy']=bodies['Toyz/Soccer Ball.toy'];
// Sprite_Chew modules play no surface sound; Sneaker10001240 and Leprechaun/Wool10001240.
bodies['Toyz/Chewy Sneaker.toy']=[0x28,(event,f)=>{if(event===0)return f.play(0x14,2,2);if(event===1||event===5)return f.play(0,2,0);return f.base();}];
bodies['Toyz/Leprechaun.toy']=[0x14,(event,f)=>event===0||event===5?f.play(0,8,0):f.base()];
bodies['Toyz/Wool Chew Doll.toy']=[0x14,(event,f)=>event===0||event===5?f.play(0,2,0):f.base()];
// Flying Disk10001220 (Green and Yellow identical): event6 is the throw, event1 lands.
bodies['Toyz/Green Flying Disk.toy']=bodies['Toyz/Yellow Flying Disk.toy']=[0x44,(event,f)=>{
 if(event===0)return f.play(0x30,0,3);
 if(event===1){f.surface();if(f.areaType(0)===3)f.play(0x10,3,0);return;}
 if(event===6)return f.play(8,2,4);
 return f.base();
}];
// Red Boomerang 10001a30 (jump table 10001bac, events 0..7): 0 a pick-up sound (0..1), 1 the
// surface sound and, on area surface type 3, a landing (2..5), 5 the whoosh as it turns back
// (12..13), 6 the throw (6..7), 7 a flying sound (8..9); 2..4 go to 4a8ce0. Sounds 10 and 11
// (boom_fly05, boom_fly06) are listed but never played.
bodies['Toyz/Red Boomerang.toy']=[0x6c,(event,f)=>{
 if(event===0)return f.play(8,2,0);
 if(event===1){f.surface();if(f.areaType(0)===3)f.play(0x1c,4,2);return;}
 if(event===5)return f.play(0x58,2,12);
 if(event===6)return f.play(0x30,2,6);
 if(event===7)return f.play(0x44,2,8);
 return f.base();
}];
// Scarecrow Ragdoll10001680 (events0..5) and Unicorn100016d0 (events0..4).
bodies['Toyz/Scarecrow Ragdoll.toy']=[0x3c,(event,f)=>{
 if(event===0)return f.play(0x14,0,0);
 if(event===1||event===4){f.surface();return f.play(0,0,1);}
 if(event===2||event===5)return f.play(0x28,0,2);
 return f.base();
}];
bodies['Toyz/Unicorn.toy']=[0x28,(event,f)=>{
 if(event===0||event===2)return f.play(0x14,2,1);
 if(event===1||event===4){f.surface();return f.play(0,0,0);}
 return f.base();
}];
// Water Spray Bottle100013c0: event1 plays after +2ac; other events go to 4a8ce0.
bodies['Toyz/Water Spray Bottle.toy']=[0x14,(event,f)=>{if(event===1){f.surface();return f.play(0,0,0);}return f.base();}];
// Flea Spray Bottle100013e0 plays sound 0 the same way; Perfume Spray Bottle100013b0
// and Love Potion Bottle10001bb0 draw rand%2 between their two spray sounds.
bodies['Toyz/Flea Spray Bottle.toy']=bodies['Toyz/Water Spray Bottle.toy'];
bodies['Toyz/Perfume Spray Bottle.toy']=[0x14,(event,f)=>{if(event===1){f.surface();return f.play(0,2,0);}return f.base();}];
bodies['Toyz/Love Potion Bottle.toy']=bodies['Toyz/Perfume Spray Bottle.toy'];
export const isNativeToyModuleEventSoundTable=table=>Boolean(table?.module&&(Object.hasOwn(bodies,table.module.container)||base.has(table.module.container)));
export function createNativeToyModuleEventSound(world,invokeVirtual){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native toy module event sound requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native toy module event sound requires synchronous ${name}.`);return value;};
 function handle(actor,table,event,material){
  const container=table?.module?.container;
  if(base.has(container))return createNativeAlpoEventSound(world,invokeVirtual).handle(actor,event,material);
  if(!Object.hasOwn(bodies,container))throw Error('Native toy module event sound requires a verified module table.');
  const [size,body]=bodies[container],heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeAlpoEventSoundStackBytes',actor,size);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native toy module event sound requires exact automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution;
  const frame={
   // The receiver table is captured before rand, as each body loads it first.
   play(offset,divisor,add){const captured=s.field0;let id=add;if(divisor){const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native toy module event sound requires MSVCRT rand.');id=((n>>2)%divisor+add)|0;}invokeVirtual(actor,captured,0x2a4,views.record(offset,20),id,0,100,0,0);},
   surface:()=>invokeVirtual(actor,s.field0,0x2ac),
   // g_Oberon+10 is the current area; its table is captured before the toy's +34.
   areaType(offset){const area=world.global66a820,areaTable=area.field0,point=invokeVirtual(actor,s.field0,0x34,views.record(offset,8));return createNativeAlpoEventSound(world,invokeVirtual).areaVirtual(area,areaTable,0xb8,point);},
   speed:()=>invokeVirtual(actor,s.field0,0x27c),
   base:()=>createNativeAlpoEventSound(world,invokeVirtual).handle(actor,event,material)
  };
  try{body(event,frame);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  heap.releaseStackStorage(raw);
 }
 return{handle};
}
