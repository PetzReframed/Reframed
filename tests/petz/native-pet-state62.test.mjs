import {setNativeAlpoVelocity} from '../../web/petz/native-toy-update-virtuals.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState62} from '../../web/petz/native-pet-state62.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeCircusWagonShelves} from '../../web/petz/native-circus-wagon-shelves.js';
import {createNativeKitchenCabinet} from '../../web/petz/native-kitchen-cabinet.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeEnchantedBoxConstruction,allocateNativeEnchantedBox,nativeEnchantedBoxLayout} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY} from '../../web/petz/native-enchanted-box-resource-inventory.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=heap.hostServices.allocateNativePetConstruction(8),target={execution:{field0:{address:7},field3b64:null,field3694:22}},calls=[],random=[],traits=Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:100}));actor.execution={field0:{address:0x5b88c0},field4b1c:target,field3068:0,field4940:0,field4948:0,field494c:1,flag4944:0,flag4b6c:0,field4b68:0,field4b64:{field9b0:{field0:traits}},field3d50:{field0:{address:0x5bf1ec},field14:[{field4:4}]}};
const f={heap,actor,target,calls,random,traits,category:3,species:0,completed:1,near:0,held:0,pointFlag:0};const world={getNativeState62StackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>({field30:{}}),global66a338:{execution:{field3cbc:9000}},nextRandom:()=>{const n=random.length?random.shift():99;calls.push(['rand',n]);return n*4;},newNativeState62:(a,n)=>calls.push(['state',n]),invokeNativeState62ManagerVirtual:(m,t,s,...args)=>{calls.push(['m',s,...args]);if(s===0xc)return m.field14[0];},invokeNativeState62Virtual:(a,t,s,...args)=>{calls.push([s,...args]);if(s===0x4a0){args[0].field0=f.completed;return 0;}if(s===0x618)return f.category;if(s===0x18c)return a===actor?f.species:0;if(s===0x3d4){args[4].field0=f.pointFlag;return;}if(s===0x614)return f.near;if(s===0x348)return f.held;if(s===0x374)return 0;return 0;}};f.world=world;f.run=(enter=0,exit=0)=>createNativePetState62(world).execute(actor,enter,exit);return f;}
const balanced=f=>assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});

test('RF-CA12B4CA: swatting checks the Cat Dancer container rectangle through the native State13/locomotion fallback',()=>{
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container==='Toyz/Yellow Cat Dancer.toy'),table=nativeFamilyRoomToyTables(module).root;
 assert.equal(table.rva,0x38a8);
 for(const [x,y]of[[9,25],[20,19],[30,25],[20,40]]){
  const f=fixture(),container={execution:{field0:table,field140:10,field144:20,field148:30,field14c:40}},base=f.world.invokeNativeState62Virtual,fallback=createNativePetState62({});let rectangles=0;
  f.actor.execution.field3068=128;f.actor.execution.flag4944=1;f.target.execution.field3b64={};f.completed=0;
  f.world.castNativeState62Furniture=()=>container;
  f.world.invokeNativeState62Virtual=(a,t,slot,...args)=>{
   if(slot===0x358)return 1;
   if(slot===0xf8){args[0].field0=x;args[0].field4=y;return args[0];}
   if(slot===0x28){assert.equal(a,container);rectangles++;return fallback.invoke(a,t,slot,...args);}
   return base(a,t,slot,...args);
  };
  f.run();assert.equal(rectangles,1);assert.deepEqual(f.calls.at(-1),['state',63]);balanced(f);
 }
});
test('swatting entry captures RNG and target motion, resets counters even on exit',()=>{const f=fixture();f.random.push(0,99);f.world.global66a338=f.target;f.run(1,1);assert.deepEqual(f.calls.map(x=>x[0]),[0x330,'rand',0x3b0,'rand']);assert.deepEqual([f.actor.execution.field4940,f.actor.execution.field4948,f.actor.execution.field494c,f.actor.execution.field4b68],[1,0,1,0]);balanced(f);});
test('all cat and dog category tables retain direction and shared random consumption',()=>{for(const species of [0,1])for(const category of [1,2,3,4,5,6,7,8,9])for(const direction of [0,1]){const f=fixture();f.species=species;f.category=category;f.actor.execution.field4940=direction;f.run();const cats=[[91,92],[75,79],[74,78],[98,98],[101,101],[83,88],[243,244],[94,95]],expected=category===9?-1:species?(category<=2?[311,312]:[569,572])[direction]:cats[category-1][direction];assert.equal(f.calls.find(x=>x[0]===(species?0x8c4:0x8c0))[1],expected,`${species}/${category}/${direction}`);assert.equal(f.actor.execution.field4b68,category===8?2:1);balanced(f);}});
test('inactive shell category remapping and alternate stance preserve category6 distinction',()=>{for(const species of [0,1]){const f=fixture();f.category=6;f.species=species;f.world.getShlGlobals=()=>({field30:null});f.run();assert.equal(f.actor.execution.field4948,species?3:7);balanced(f);}const f=fixture();f.category=2;f.actor.execution.field494c=2;f.run();assert.equal(f.calls.find(x=>x[0]===0x8c0)[1],84);balanced(f);});
test('event7 contact gate toggles side once and transitions63 on repeated rejection',()=>{const f=fixture();f.actor.execution.field3068=128;f.near=51;f.completed=0;f.random.push(25,24);f.run();assert.equal(f.actor.execution.flag4944,1);assert.equal(f.actor.execution.field4940,1);assert.equal(f.calls.find(x=>x[0]===0x8b8)[1],98);f.calls.length=0;f.run();assert.deepEqual(f.calls.at(-1),['state',63]);balanced(f);});
test('successful contact with nonphysical target uses early completion and no action selection',()=>{const f=fixture();f.actor.execution.field3068=128;f.random.push(0,74);f.run();assert.equal(f.actor.execution.flag4b6c,1);assert.deepEqual(f.calls.at(-1),['m',0x5c,3]);assert.equal(f.calls.some(x=>x[0]===0x618),false);balanced(f);});
test('repeated category8 special action uses trait probability and manager phase4',()=>{const f=fixture();f.category=8;f.actor.execution.field4948=8;f.traits[8].field4=0;f.random.push(59,74);f.run();assert.equal(f.calls.find(x=>x[0]===0x8c0)[1],309);assert.deepEqual(f.calls.at(-1),['m',0x5c,4]);balanced(f);});
test('fatigue and partner state transitions skip final script update',()=>{for(const cause of ['fatigue','partner']){const f=fixture();if(cause==='fatigue'){f.actor.execution.field4b68=10;f.random.push(99,99,99,49);}else{f.target.stateMachine={field0:{address:0x5ab4b4},field4:1};const base=f.world.invokeNativeState62Virtual;f.world.invokeNativeState62Virtual=(a,t,s,...args)=>s===0x270?1:base(a,t,s,...args);}f.run();assert.deepEqual(f.calls.at(-1),['state',63]);assert.equal(f.calls.filter(x=>x[0]===0x4a0).length,1);balanced(f);}});
test('native child errors release automatic storage, host errors remain diagnostics',()=>{const f=fixture(),error=Object.assign(Error('native'),{nativeCode:12});f.world.invokeNativeState62Virtual=()=>{throw error;};assert.throws(f.run,e=>e===error);balanced(f);});
test('held Case motion and sound own distinct native references and unwind on sound failure',()=>{for(const failure of [false,true]){const f=fixture(),head={};head.field4=head;head.field8=head;const suitcase={field130:{field4:0},execution:{field0:{address:99}}};f.world.global66ab54=suitcase;f.world.resolveReferenceLinkHead=()=>head;f.actor.execution.field3068=128;f.held=1;const error=Object.assign(Error('sound'),{nativeCode:33}),base=f.world.invokeNativeState62Virtual;let moved=0,sounds=0;f.world.invokeNativeState62Virtual=(a,t,s,...args)=>{if(s===0x34c)return 1;if(s===0x298){assert.equal(a,suitcase);assert.notEqual(head.field4,head);moved++;return;}if(s===0x2a4){assert.equal(a,suitcase);assert.notEqual(head.field4,head);sounds++;if(failure)throw error;return;}return base(a,t,s,...args);};if(failure)assert.throws(f.run,e=>e===error);else f.run();assert.equal(moved,1);assert.equal(sounds,1);assert.equal(head.field4,head);assert.equal(head.field8,head);balanced(f);}});
test('cursor contact translates projected point then calls cursor movement and finishes contact',()=>{const f=fixture();f.actor.execution.field3068=128;f.world.global66a338=f.target;f.target.execution.field3cbc=0;f.random.push(0,99);const base=f.world.invokeNativeState62Virtual;f.world.invokeNativeState62Virtual=(a,t,s,...args)=>{if(s===0x318){args[0].field0=10;args[0].field4=20;return args[0];}return base(a,t,s,...args);};f.world.moveNativeState62Cursor45f250=(owner,p)=>{assert.deepEqual([p.field0,p.field4],[10,70]);};f.run();assert.deepEqual(f.calls.at(-1),['state',62]);balanced(f);});

test('physical target contact exposes the full16-byte double-POINT velocity return',()=>{
 const f=fixture(),target=f.heap.hostServices.allocateNativePetConstruction(0x3c60);target.execution={field0:{address:7},field3b64:null,field3694:102};f.target=target;f.actor.execution.field4b1c=target;f.actor.execution.field3068=128;f.random.push(0,99);const base=f.world.invokeNativeState62Virtual;let writes=0;
 f.world.invokeNativeState62Virtual=(a,t,s,...args)=>{if(a===target&&s===0x18c)return args[0]===0?6:0;if(s===0x298){assert.equal(a,target);assert.equal(f.heap.bytes(args[0]).length,16);setNativeAlpoVelocity(a,...args);const bytes=f.heap.bytes(args[0]),out=new DataView(bytes.buffer,bytes.byteOffset,16);assert.deepEqual([out.getFloat64(0,true),out.getFloat64(8,true)],[0,100]);writes++;return args[0];}return base(a,t,s,...args);};f.run();assert.equal(writes,1);assert.deepEqual(f.calls.at(-1),['state',62]);balanced(f);
});

// AsianTemple obstacle course: a cat swatted the Gold Hoop the player held. The hoop is an adoption-ball
// root (Sprite_Hoop_G1); its +298 is AlpoSprite::SetVelocity4a89e0 and +274 SetUsed4a88f0, which the
// State62 router must reach instead of the Case phase router. Hoop slots use the hook-free router.
function hoopContact(){
 const f=fixture(),w=f.heap.hostServices,module=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Gold Hoop.toy');
 const hoop=createNativeAdoptionBallConstruction(w).construct(w.allocateNativePetConstruction(0x3c74),'hoop',module),h=hoop.execution,head={};head.field4=head;head.field8=head;
 h.field3ac4=6;h.field3acc=0;h.field3ae4=160; //adjectives: 0 physical, 2 not 32, 8 gives 100-80=20 push distance
 f.actor.execution.field4b1c=hoop;f.actor.field130={field4:0};f.actor.execution.field3068=128;f.random.push(0,99);
 Object.assign(f.world,{global66a088:constructNativeSpriteReference({}),resolveReferenceLinkHead:()=>head});
 const real=createNativePetState62({...f.world,invokeNativeState62Virtual:undefined}),base=f.world.invokeNativeState62Virtual,seen=[];
 f.world.invokeNativeState62Virtual=(a,t,s,...args)=>{if(a===hoop){seen.push(s);return real.invoke(a,t,s,...args);}return base(a,t,s,...args);};
 return{f,hoop,h,real,seen};
}
const doubles=(heap,actor,offset)=>{const b=heap.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.byteLength);return[d.getFloat64(offset,true),d.getFloat64(offset+8,true)];};
test('contact with a real Gold Hoop reaches its own SetVelocity and SetUsed bodies, not the Case phases',()=>{
 const{f,hoop,h,seen}=hoopContact();f.run();
 assert.deepEqual(seen,[0x18c,0x18c,0x260,0x298,0x274,0x18c]);
 const[speed,angle]=doubles(f.heap,hoop,0x3bd0);assert.equal(speed,20);assert.ok(Number.isFinite(angle));
 assert.equal(h.field3c4c.fieldc,f.actor,'SetUsed4a88f0 without a UsedA film releases the hoop to the swatting pet');assert.equal(h.field3c2c.fieldc,null);
 assert.deepEqual(f.calls.at(-1),['state',62]);balanced(f);
});
test('State62 routes every toy root target slot, including the Case-shelf SpurtFromShelf, to the toy bodies',()=>{
 const{f,hoop,real}=hoopContact(),t=hoop.execution.field0,out=f.heap.hostServices.allocateNativePetConstruction(16),physics=[];
 assert.equal(real.invoke(hoop,t,0x298,out,3,-4),out);assert.deepEqual(doubles(f.heap,hoop,0x3bd0)[0],5);
 f.world.invokeNativeState62Physics=(a,captured,slot,arg)=>physics.push([a,captured,slot,arg,...doubles(f.heap,a,0x3bd0)]);
 const spurt=createNativePetState62({...f.world,invokeNativeState62Virtual:undefined});
 assert.equal(spurt.invoke(hoop,t,0x1f0,30,-100),undefined);assert.deepEqual(physics,[[hoop,t,0x2c0,1,30,-100]]); //4a9950: fild speed/angle, captured +2c0(1), ret8
});

// A toy sitting in a Circus Wagon shelf (Circus.env Sprite_WagonShelves root 6650) or a Kitchen cabinet cell
// (Sprite_Cabn, Kitchen.env root 61c0) is "in a container" (+358 IsSpriteInContainer1), so the contact pushes
// and uses the container: +298 SetVelocity4a89e0 (ordinal 6307) and +274 SetUsed4a88f0 (ordinal 6290).
const wagonModule={container:'Area/Circus.env',sha256:'3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768'},kitchenModule={container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256};
function containers(f){const w={...f.heap.hostServices,getRawMemoryErrorState:()=>({}),getNativeEnchantedBoxConstructionStackBytes:(_a,n)=>new Uint8Array(n)};
 return{w,wagon:createNativeCircusWagonShelves(w).construct(w.allocateNativePetConstruction(0x3cac),wagonModule),cabinet:createNativeKitchenCabinet(w).construct(w.allocateNativePetConstruction(0x3cd4),kitchenModule)};}
function references(f){const head={};head.field4=head;head.field8=head;f.actor.field130={field4:0};Object.assign(f.world,{global66a088:constructNativeSpriteReference({}),resolveReferenceLinkHead:()=>head});}
test('contact with a toy in a real Circus Wagon or Kitchen cabinet pushes and uses the container through its own bodies',()=>{
 for(const which of ['wagon','cabinet']){
  const f=fixture(),c=containers(f)[which],s=c.execution,seen=[];references(f);f.target.execution.field3b64=s.field3430;f.actor.execution.field3068=128;
  const real=createNativePetState62({...f.world,invokeNativeState62Virtual:undefined}),base=f.world.invokeNativeState62Virtual;
  f.world.castNativeState62Furniture=host=>{assert.equal(host,s.field3430);return c;};
  f.world.invokeNativeState62Virtual=(a,t,slot,...args)=>{
   if(a===c){seen.push(slot);if(slot===0x28)return{field0:0,field4:0,field8:10,fieldc:10};return real.invoke(a,t,slot,...args);}
   if(slot===0x358)return 1;if(slot===0xf8){args[0].field0=5;args[0].field4=5;return args[0];}return base(a,t,slot,...args);};
  f.run();
  assert.deepEqual(seen,[0x28,0x298,0x274],which);
  const[speed]=doubles(f.heap,c,0x3bd0);assert.ok(Math.abs(speed-10)<1,`${which} speed ${speed}`); //ProjectPoint(direction,10)
  assert.equal(s.field3c4c.fieldc,f.actor,`${which}: SetUsed4a88f0 SetGrabbing(0,pet) names the swatting pet`);assert.equal(s.field3c2c.fieldc,null);
  assert.deepEqual(f.calls.at(-1),['state',62]);balanced(f);
 }
});
test('a fast container SetUsed reaches the wagon PlayFoleySound4a8ce0 and the cabinet own 4e0530 (ordinal 5669)',()=>{
 const f=fixture(),{wagon,cabinet}=containers(f),out=f.heap.hostServices.allocateNativePetConstruction(16),sounds=[],loads=[];references(f);
 Object.assign(f.world,{getNativeKitchenCabinetStackBytes:(_a,n)=>new Uint8Array(n),playNativeKitchenCabinetSound4a8c90:(a,r,id,...rest)=>{sounds.push([a,id,...rest]);return r;},
  registerNativeExitHandler:()=>0,getNativeAlpoEventSoundStackBytes:(_a,n)=>new Uint8Array(n),loadNativeAlpoGlobalSound:(sound,path)=>{loads.push(path);return 0;}});
 createNativeAlpoEventSound(f.world).initialize(f.heap.hostServices.allocateNativePetConstruction(0x194));f.world.global66a0c0=0; //global sounds not yet loaded: 4a8ce0 tries the load first
 const real=createNativePetState62(Object.assign(Object.create(f.world),{invokeNativeState62Virtual:undefined}));f.random.push(5);
 for(const c of [wagon,cabinet]){assert.equal(real.invoke(c,c.execution.field0,0x298,out,30,40),out);assert.equal(doubles(f.heap,c,0x3bd0)[0],50);real.invoke(c,c.execution.field0,0x274,f.actor);}
 assert.deepEqual(loads,['\\Art\\AutoBuild\\Sounds_Global.txt'],'the wagon imports AlpoSprite::PlayFoleySound');
 assert.deepEqual(sounds,[[cabinet,5%3+4,0,100,0,0]],'Sprite_Cabn::PlayFoleySound(1) plays a shut sound 4..6');balanced(f);
});
// An Enchanted or Haunted Box held in the Case shelf gets the Case branch's +1f0 SpurtFromShelf4a9950 (ordinal 6351),
// +274 (its module's own ret 4 at 10002300/10002860) and, for adjective 2 == 32, +2a8 PlayFoleySound4a8ce0 (ordinal 5666).
test('State62 routes an Enchanted or Haunted Box in the Case shelf to SpurtFromShelf, its own SetUsed and PlayFoleySound',()=>{
 for(const module of NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY){
  const f=fixture(),{w}=containers(f),box=createNativeEnchantedBoxConstruction(w).construct(allocateNativeEnchantedBox(w,nativeEnchantedBoxLayout(module).size),module),t=box.execution.field0,physics=[],sounds=[],areas=[];
  box.execution.field3ae0=8; //adjective 7: material 8
  Object.assign(f.world,{invokeNativeState62Physics:(a,captured,slot,arg)=>physics.push([a,captured,slot,arg,...doubles(f.heap,a,0x3bd0)]),registerNativeExitHandler:()=>0,
   getNativeAlpoEventSoundStackBytes:(_a,n)=>new Uint8Array(n),invokeNativeAlpoEventSoundAreaVirtual:(_area,_t,slot)=>{areas.push(slot);return 0;},playNativeAlpoGlobalSound:(_a,_r,id)=>sounds.push(id),global66a820:{field0:{}}});
  createNativeAlpoEventSound(f.world).initialize(f.heap.hostServices.allocateNativePetConstruction(0x194));f.world.global66a0c0=1;f.random.push(7,9);
  const real=createNativePetState62(Object.assign(Object.create(f.world),{invokeNativeState62Virtual:undefined})); //keeps the sound loader's accessors
  assert.equal(real.invoke(box,t,0x1f0,30,-100),undefined);assert.deepEqual(physics,[[box,t,0x2c0,1,30,-100]],module.container);
  const before=Uint8Array.from(f.heap.bytes(box));assert.equal(real.invoke(box,t,0x274,f.actor),undefined);assert.deepEqual(f.heap.bytes(box),before,'+274 is ret 4');
  real.invoke(box,t,0x2a8,1,-1);assert.deepEqual(areas,[0xb8],'event 1 plays +2ac PlaySurfaceContactSound4a9320 first');assert.deepEqual(sounds,[7%7+79,9%3+29],module.container);balanced(f);
 }
});
