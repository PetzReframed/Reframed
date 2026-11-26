import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetState62} from '../../web/petz/native-pet-state62.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {isNativeAlpoSharedSetUsedTable} from '../../web/petz/native-alpo-sprite-tables.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeGarmentFactory} from '../../web/petz/native-garment-factory.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from '../../web/petz/native-garment-resource-inventory.js';
import {nativeGarmentKind} from '../../web/petz/native-garment-sprite.js';
import {createNativePetStateToss} from '../../web/petz/native-pet-state-toss.js';

// Sprite_Cloc (EXE 5ad5ac) and its six modules (Bird Feeder, Cuckoo Clock, Art Deco Clock, School Clock, Cat and Paw
// Night Light), the five Sprite_Pict modules, Sprite_Dirt and Sprite_Clot_More (every More garment) keep
// AlpoSprite::SetUsed 4a88f0 at +274 (tests/petz/test_native_toy_update_pet_and_set_used_routes.py). StateSwatting62 asks
// the swatted toy's +274 through the toy update router; a cat swatting the Wild West's Bird Feeder stopped the game
// there (tests/petz/check_browser_native_wild_west_populated.py).
const CLOC_PICT=['Bird Feeder','Cuckoo Clock','Art Deco Clock','School Clock','Cat Night Light','Paw Night Light','Yellow Picture Frame','Blue Picture Frame','Brown Picture Frame','Green Picture Frame','Red Picture Frame'];
const stack=(_a,n)=>new Uint8Array(n);
function toys(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,getShlGlobals:()=>({field2ac:{field0:0,field8:1024}}),reportNativeDownloadNotFound:()=>{},global66a598:null,global66a59c:0,global66a5a0:0,global66a348:null,global66a34c:0,global66a350:0,global66a578:null,global66a57c:0,global66a580:0};
 for(const n of ['XmasTree','XmasDecoration','XmasBox','Stool','LegacyFeeder','BugBarn','CatnipPlant','MarbleVase','JackOLantern','PropellerPlane','LegacySnowGlobe','PaintBrush','PaintCan','PaintLifecycle','PaintModule','Surprise','LegacyVacuum','RedToyCar','LegacySkateboardBehavior','Skateboard','Flute','LegacySnowflake','FleaCircus','FishFood','GoldfishBowl','Goldfish','MedicineBottle','Dogbed','Carpet','SimpleClock','EasterBasket','EasterEgg'])world[`getNative${n}StackBytes`]=stack;
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430)),factory=createNativeFamilyRoomToyFactory(world,heap);info.field0=123;
 const make=(name,selector=0)=>{info.field308=selector;return factory.getSprite(NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${name}.toy`),info,null);};
 const head={};head.field4=head;head.field8=head;const pet={head,field130:{field4:0},execution:{field0:{address:0x5b88c0}}};
 Object.assign(world,{global66a338:{execution:{field3cbc:9000}},global66a088:constructNativeSpriteReference({})});const prior=world.resolveReferenceLinkHead;world.resolveReferenceLinkHead=(x,...r)=>x===pet?head:prior.call(world,x,...r);
 return {heap,world,info,factory,make,pet};
}

test('a cat swatting the Bird Feeder reaches the Feeder\'s inherited SetUsed 4a88f0',()=>{
 const t=toys(),feeder=t.make('Bird Feeder'),s=feeder.execution,random=[0,99],calls=[];
 assert.equal(s.field0.module.container,'Toyz/Bird Feeder.toy');assert.equal(s.field0.rva,0x38b0);
 s.field3ac4=6;s.field3acc=0;s.field3ae4=160; //adjectives: 0 physical, 2 not 32, 8 gives 100-80=20 push distance
 const traits=Array.from({length:9},()=>({field0:{address:0x5a95bc},field4:100}));
 const cat=t.world.allocateNativePetConstruction(8);cat.execution={field0:{address:0x5b88c0},field4b1c:feeder,field3068:128,field4940:0,field4948:0,field494c:1,flag4944:0,flag4b6c:0,field4b68:0,field4b64:{field9b0:{field0:traits}},field3d50:{field0:{address:0x5bf1ec},field14:[{field4:4}]}};cat.field130={field4:0};
 const head={};head.field4=head;head.field8=head;
 const world=Object.assign(Object.create(t.world),{getNativeState62StackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>({field30:{}}),resolveReferenceLinkHead:()=>head,nextRandom:()=>{const n=random.length?random.shift():99;calls.push(['rand',n]);return n*4;},newNativeState62:(a,n)=>calls.push(['state',n]),invokeNativeState62ManagerVirtual:(m,tb,slot,...args)=>{calls.push(['m',slot,...args]);if(slot===0xc)return m.field14[0];}});
 const real=createNativePetState62(Object.assign(Object.create(world),{invokeNativeState62Virtual:undefined})),seen=[];
 // The cat's own slots are this State's inputs; every Feeder slot runs through the real State62 router.
 world.invokeNativeState62Virtual=(a,tb,slot,...args)=>{if(a===feeder){seen.push(slot);return real.invoke(a,tb,slot,...args);}calls.push([slot,...args]);if(slot===0x4a0){args[0].field0=1;return 0;}if(slot===0x3d4){args[4].field0=0;return;}return 0;};
 createNativePetState62(world).execute(cat,0,0);
 assert.deepEqual(seen,[0x18c,0x18c,0x260,0x298,0x274,0x18c]);
 assert.equal(s.field3c4c.fieldc,cat,'4a88f0 without a UsedA film hands the Feeder to the swatting cat (+220 SetHolder(0, cat))');assert.equal(s.field3c2c.fieldc,null);
 assert.deepEqual(calls.at(-1),['state',62]);assert.deepEqual(t.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('the six Sprite_Cloc modules and five Sprite_Pict modules answer +274 with AlpoSprite::SetUsed through the router',()=>{
 const t=toys();
 for(const name of CLOC_PICT){
  const toy=t.make(name),s=toy.execution;assert.equal(isNativeAlpoSharedSetUsedTable(s.field0),true,name);
  createNativeToyUpdateVirtuals(t.world)(toy,s.field0,0x274,t.pet);
  assert.equal(s.field3c4c.fieldc,t.pet,name);assert.equal(s.field3c2c.fieldc,null,name);
 }
});

test('Sprite_Dirt and every More garment answer +274 with AlpoSprite::SetUsed; Sprite_Dirt +2a8 reaches PlayFoleySound',()=>{
 const t=toys(),UNROUTED=Symbol('unrouted');t.world.invokeUnknownNativeToyUpdateVirtual=(a,tb,slot)=>{throw Object.assign(Error(`+${slot.toString(16)}`),{unrouted:UNROUTED});};
 const router=createNativeToyUpdateVirtuals(t.world),dirt=createNativeAdoptionStarterToyConstruction(t.world).construct(t.world.allocateNativePetConstruction(0x3cb4),'dirt');
 router(dirt,dirt.execution.field0,0x274,t.pet);assert.equal(dirt.execution.field3c4c.fieldc,t.pet);
 // At speed 30 or more 4a88f0 also asks +2a8(1, -1); the PlayFoleySound port is reached and needs the sound loader this fixture leaves out.
 assert.throws(()=>router(dirt,dirt.execution.field0,0x2a8,1,-1),e=>e.unrouted!==UNROUTED&&/Alpo event sound/.test(e.message));
 const info=nativeLoadInfoStorage(t.world.allocateNativePetConstruction(0x430)),garments=createNativeGarmentFactory(t.world,t.heap);info.field0=15001;let more=0;
 for(const m of NATIVE_GARMENT_RESOURCE_INVENTORY){const g=garments.invokeExport(m,garments.getProcAddress(m,'GetSprite'),info,{});if(nativeGarmentKind(g.execution.field0)!=='more')continue;router(g,g.execution.field0,0x274,t.pet);assert.equal(g.execution.field3c4c.fieldc,t.pet,m.container);more++;}
 assert.equal(more,87);
});

const ALL_BALLS=[['star',['Rubber Star Ball','Hair Ball','Tennis Ball','Jingle Ball','Soccer Ball','Rubber Duo Ball','Red And Yellow Circus Ball']],['yarn',['Yarn Ball']],['chew',['Chewy Sneaker','Leprechaun','Wool Chew Doll']],['toss',['Green Flying Disk','Yellow Flying Disk']],['beach',['Beach Ball']],['ragdoll',['Scarecrow Ragdoll','Unicorn']],['boom',['Red Boomerang']],['crab',['Hermit Crab']],['bttl',['Green Message Bottle','Clear Message Bottle','Brown Message Bottle']],['plush',['Catz Plush','Dogz Plush','Parrot Plush']],['snwb',['Snowballz']],['flag',['Pirate Flag']],['fthr',['Blue Feather','Purple Feather','Red Feather']],['fbug',['Beetle','Blue Butterfly','Mosquito','Red Butterfly']]];
const SIZES=[0x3c74,0x3c7c,0x3c84,0x3c8c,0x3c94,0x3c9c,0x3ca4,0x3cac,0x3cb4,0x3cbc,0x3cc4,0x3ccc,0x3cd4,0x3cdc];
test('every factory-published toy and adoption ball reaches its own +274 through the toy update router',()=>{
 // The pet states that touch a toy (swat, pickup, toss, catch, steal, ledge, Case walk) ask its +274 here. A body that
 // needs resources this fixture does not load has been reached, which is all this checks.
 const t=toys();createNativeSharedWorldRouting(t.world,t.heap).install();
 const UNROUTED=Symbol('unrouted');t.world.invokeUnknownNativeToyUpdateVirtual=(a,tb,slot)=>{throw Object.assign(Error(`+${slot.toString(16)}`),{unrouted:UNROUTED});};
 const rows=[],run=(label,actor)=>{try{createNativeToyUpdateVirtuals(t.world)(actor,actor.execution.field0,0x274,t.pet);rows.push([label,'done']);}catch(e){rows.push([label,e.unrouted===UNROUTED?'UNROUTED '+e.message:'reached']);}};
 for(const module of NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY)for(const selector of [0,1,2,3,4]){t.info.field308=selector;let actor=null;try{actor=t.factory.getSprite(module,t.info,null);}catch{continue;}if(actor?.execution)run(`${module.container}#${selector}`,actor);}
 const balls=createNativeAdoptionBallConstruction(t.world);
 for(const [kind,names] of ALL_BALLS)for(const name of names){
  const module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===`Toyz/${name}.toy`);assert.ok(module,name);
  let actor=null;for(const size of SIZES){try{actor=balls.construct(t.world.allocateNativePetConstruction(size),kind,module);break;}catch{}}
  assert.ok(actor,`${name} constructs`);run(`${module.container} (${kind})`,actor);
 }
 assert.ok(rows.length>=180,`walked ${rows.length} constructed sprites`);
 assert.deepEqual(rows.filter(([,r])=>r.startsWith('UNROUTED')).map(r=>r.join(': ')),[]);
 for(const name of CLOC_PICT)assert.deepEqual(rows.find(([l])=>l===`Toyz/${name}.toy#0`),[`Toyz/${name}.toy#0`,'done'],name);
});

const STARTERS=[['bone','Bone'],['bone','Fish Bone'],['stick','Stick'],['stick','Driftwood'],['milk','Milk Bottle'],['tug','Tug Toy'],['autoroll','Auto-Rolling Ball']];
test('State 81 hands a caught toy of every ball module and every starter toy its own +274',()=>{
 // A dog that catches a toy in State 81 (4fb5d0) calls the toy's +274 through the toss states' own router. It used to
 // know only the Family Room toys, the Boxes and the Mouse, so a dog catching the Tennis Ball stopped the game at
 // invokeUnknownNativeTossStateVirtual. Each class reaches its body in the toy router (a body that needs resources
 // this fixture does not load has been reached, which is all the walk checks).
 const t=toys();createNativeSharedWorldRouting(t.world,t.heap).install();
 const UNROUTED=Symbol('unrouted'),unrouted=hook=>(a,tb,slot)=>{throw Object.assign(Error(`${hook} +${slot.toString(16)}`),{unrouted:UNROUTED});};
 t.world.invokeUnknownNativeToyUpdateVirtual=unrouted('toy update');t.world.invokeUnknownNativeTossStateVirtual=unrouted('toss state');
 const toss=createNativePetStateToss(t.world),balls=createNativeAdoptionBallConstruction(t.world),starters=createNativeAdoptionStarterToyConstruction(t.world),rows=[],made=new Map();
 const run=(label,toy)=>{made.set(label,toy);try{toss.invoke(toy,toy.execution.field0,0x274,t.pet);rows.push([label,'done']);}catch(e){rows.push([label,e.unrouted===UNROUTED?'UNROUTED '+e.message:'reached']);}};
 const module=name=>{const m=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===`Toyz/${name}.toy`);assert.ok(m,name);return m;};
 for(const [kind,names] of ALL_BALLS)for(const name of names){
  let actor=null;for(const size of SIZES){try{actor=balls.construct(t.world.allocateNativePetConstruction(size),kind,module(name));break;}catch{}}
  assert.ok(actor,`${name} constructs`);run(name,actor);
 }
 for(const [kind,name] of STARTERS)run(name,starters.construct(t.world.allocateNativePetConstruction(kind==='autoroll'?0x3d1c:0x3cb4),kind,module(name)));
 assert.deepEqual(rows.filter(([,r])=>r.startsWith('UNROUTED')).map(r=>r.join(': ')),[]);
 // AlpoSprite::SetUsed 4a88f0 with no UsedA strip lets go to the catcher: +220(0, catcher) leaves it pending.
 for(const name of ['Tennis Ball','Soccer Ball','Green Flying Disk','Bone','Stick','Auto-Rolling Ball']){
  assert.deepEqual(rows.find(([l])=>l===name),[name,'done'],name);assert.equal(made.get(name).execution.field3c4c.fieldc,t.pet,name);
 }
});
