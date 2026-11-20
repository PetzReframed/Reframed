import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/flute-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const {createNativeFlute,NATIVE_FLUTE_SHA256}=await import('../../web/petz/native-flute.js');
const {createNativeToySnakeBasket}=await import('../../web/petz/native-toy-snake-basket.js');
// Flute.toy Sprite_Flte_X1: constructor 10001110, InitToyExtraCode 100012d0,
// RunClicksGrabbed 10001370, LookForNearbySnakeBasket 10001570, Host RunUpdate 10001890.
const module=inventory.find(m=>m.container==='Toyz/Flute.toy'),basketModule=inventory.find(m=>m.container==='Toyz/Snake Basket.toy');
const draws=list=>{const queue=[...list];return()=>{if(!queue.length)throw Error('unexpected rand');return queue.shift()*4;};};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],events=[],groups=[],calls=[],sprite=[],pickups=[];
 const world={...heap.hostServices,nextRandom:()=>0,getNativeNullSprite:()=>null,global66acf8:null,global66a094:null,global66a810:{field4c:null,field50:0},global66a820:{scene:true},getShlGlobals:()=>({flag2d:1}),
  getNativeFluteStackBytes:(_a,n)=>{frames.push(n);return new Uint8Array(n).fill(0xa5);},getRawMemoryErrorState:()=>({}),reportRawMemoryDiagnostic:()=>{},
  selectNativeFluteGroup:(film,name)=>groups.push([film,name]),notifyNativeFluteEvent:(...a)=>events.push(a),
  notifyNativeToyPickup:(...a)=>pickups.push(['notify',...a]),resetNativeToyPickupFilmstrip:(film,v)=>pickups.push(['reset',v]),selectNativeToyPickupFilmstrip:(film,name)=>pickups.push(['select',name])};
 const make=m=>{const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10145;const a=createNativeFamilyRoomToyFactory(world,heap).getSprite(m,info,null);world.freeNativePetConstruction(info);return a;};
 const flute=make(module),s=flute.execution,adjectives=[];let chance=0;
 const place=(a,x,y,w=10)=>{const t=a.execution;t.field140=x-w;t.field148=x+w;t.field144=y-w;t.field14c=y+w;};
 const v=(actor,table,slot,...args)=>{calls.push(slot);if(slot===0x2a4){calls.push(['sound',args[1],args.slice(2)]);return args[0];}if(slot===0x2b8){calls.push(['chance',args[0]]);return chance<args[0]?1:0;}if(slot===0x190){adjectives.push([args[0],args[1]]);return args[1];}
  if(slot===0x28)return{field0:actor.execution.field140,field4:actor.execution.field144,field8:actor.execution.field148,fieldc:actor.execution.field14c};
  if(slot===0x34){const t=actor.execution;args[0].field0=(t.field140+t.field148)>>1;args[0].field4=(t.field144+t.field14c)>>1;return args[0];}if(slot===0x18c)return -1;if(slot===0x21c)return actor.execution.field3c38;};
 return{heap,world,flute,s,frames,events,groups,calls,sprite,pickups,adjectives,make,place,v,setChance:n=>{chance=n;},api:()=>createNativeFlute(world,v)};
}
test('original module identity and inventory: the Flute is a Family Room ToySprite kind',()=>{
 assert.equal(module.sha256,NATIVE_FLUTE_SHA256);assert.deepEqual(module.resources.map(r=>r.type+':'+r.name),['SPR:FLTE_X1','SPR:FLTE_X1_AWAY','TXT:BEVENT_FLTE_X1','TXT:SOUNDS_FLTE_X1','WAV:FLUTE01','WAV:FLUTE02','WAV:FLUTE03','WAV:FLUTE04','6:1','6:63','10:1003']);
});
test('GetSprite builds 0x3c74 bytes with the module tables, head 3c68 and constructor flags; selectors 1..4 are XDownloads; deletion balances owners',()=>{
 const f=fixture(),{s,flute,heap}=f;
 assert.equal(heap.bytes(flute).length,0x3c74);assert.equal(nativeFamilyRoomToyKind(s.field0),'flute');
 assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field3c68.field0.rva],[0x34c0,0x348c,0x347c,0x346c]);
 assert.equal(s.field130.rva,0x37b4);assert.equal(s.field3434.rva,0x37ac);assert.equal(s.field130.field4+0x130,0x3c68);assert.equal(s.field3434.field4+0x3434,0x3c68);
 assert.deepEqual([0x3669,0x365d,0x365c,0x365e,0x3660,0x366a,0x3667].map(o=>heap.bytes(flute)[o]),[1,1,0,0,0,1,1]);assert.equal(s.field366c,4);assert.equal(s.field3c60,null);
 const factory=createNativeFamilyRoomToyFactory(f.world,heap),info=nativeLoadInfoStorage(f.world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);
 for(let selector=1;selector<=4;selector++){info.field308=selector;const aux=factory.getSprite(module,info,null);assert.equal(heap.bytes(aux).length,8);assert.equal(aux.field0.rva,0x37c4);assert.equal(factory.castDownload(aux),null);f.world.freeNativePetConstruction(aux);}
 info.field308=5;assert.equal(factory.getSprite(module,info,null),null);f.world.freeNativePetConstruction(info);
 assert.deepEqual(f.frames,[]);createNativeActorDeletion(f.world).invoke(flute,s.field0,0,1);assert.deepEqual(f.frames,[4]);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
});
test('InitToyExtraCode sets adjectives 2, 6, 7, 8 and 33, draws 9 and 10, only on first fill',()=>{
 const f=fixture();f.world.nextRandom=draws([12,7]);f.api().properties(f.flute,1);
 assert.deepEqual(f.adjectives,[[2,67],[6,4],[7,13],[8,100],[33,50],[9,51],[10,52]]);f.adjectives.length=0;f.api().properties(f.flute,0);assert.deepEqual(f.adjectives,[]);
});
test('pickup runs ToySprite RunClicksGrabbed, then one of four tunes, Playing and event 8; a lost 15% roll queries nothing',()=>{
 const f=fixture();f.s.flag3666=1;f.s.field3c24={film:true};f.world.nextRandom=draws([6]);f.setChance(99);f.world.enumerateNativeFluteHostList=()=>assert.fail('no pet query');
 f.api().grabbed(f.flute,null);
 assert.deepEqual(f.pickups.map(p=>p[0]==='notify'?['notify',p[1]]:p),[['notify',2],['reset',1],['select','GrabbedA']]);
 assert.deepEqual(f.calls.filter(c=>Array.isArray(c)),[['sound',2,[0,100,0,0]],['chance',15]]);
 assert.deepEqual(f.groups,[[f.s.field3c24,'Playing']]);assert.deepEqual(f.events,[[8,f.flute,null,0]]);assert.deepEqual(f.frames,[0x3c]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('a won roll charms every listed pet closer than 200: catnip byte 3ed4 and EyesClosed; the vector and PetzMatch are released',()=>{
 const f=fixture(),pet=()=>createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),near=pet(),far=pet(),edge=pet(),seen=[];f.s.field3c24={};f.setChance(0);
 for(const t of[near,far,edge])t.execution.flag3ed4=0;
 f.place(f.flute,300,300);f.place(near,450,300);f.place(far,500,300);f.place(edge,300,500);
 f.world.enumerateNativeFluteHostList=(scene,vector,predicate,flags)=>{assert.equal(scene,f.world.global66a820);assert.equal(predicate.field0.address,0x5a76e0);assert.equal(predicate.fieldc,0);assert.equal(flags,0);
  f.world.freeNativePetConstruction(vector.field0);vector.field0=f.world.allocateNativePetConstruction(12);
  [near,far,edge].forEach((pet,i)=>f.heap.writePointer(vector.field0,i*4,pet));vector.field4=3;vector.field8=3;return 3;};
 f.world.invokeNativeFluteSpriteVirtual=(target,table,slot,...args)=>{seen.push([target,slot]);if(slot===0x10)return 1;if(slot===0x34)return f.v(target,table,0x34,...args);if(slot===0x3bc)return;assert.fail('slot '+slot);};
 const before=f.heap.diagnostics().heapAllocations;f.api().grabbed(f.flute,null);
 assert.deepEqual([near,far,edge].map(t=>t.execution.flag3ed4),[1,0,0]);assert.deepEqual(seen.filter(x=>x[1]===0x3bc).map(x=>x[0]),[near]);
 assert.deepEqual(seen.map(x=>x[1]),[0x10,0x34,0x3bc,0x10,0x34,0x10,0x34]);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Host RunUpdate looks for a basket only while the strip has played out and something holds the flute',()=>{
 for(const[busy,held,expected]of[[true,true,0],[false,false,0],[false,true,1]]){
  const f=fixture(),trace=[];f.s.field3c24={field114:{field90:busy?5:3,field98:3}};let looked=0;
  f.world.enumerateNativeFluteHostList=(_s,vector)=>{looked++;vector.field4=0;return 0;};
  f.api().runUpdate(f.flute,a=>trace.push('base'),(a,slot)=>{trace.push(slot);return slot===0x21c?(held?{}:null):undefined;});
  assert.equal(looked,expected);assert.deepEqual(trace,busy?['base',0x1f8]:['base',0x21c,0x1f8]);assert.deepEqual(f.frames,expected?[0x68]:[]);
 }
});
test('a held flute over a Snake Basket arms its CSnakeBasket countdown, plays and rolls 30%; others and itself are skipped',()=>{
 const f=fixture(),basket=f.make(basketModule),apart=f.make(basketModule),b=basket.execution;f.s.field3c24={};
 assert.equal(nativeFamilyRoomToyKind(b.field0),'snkb');assert.equal(b.field3c68.rva,0x245c);assert.equal(b.field3c68.module,basketModule);assert.equal(b.field3c6c,-1);
 b.field3c24={field114:{field90:2,field98:2}};apart.execution.field3c24=b.field3c24;
 f.place(f.flute,300,300,20);f.place(basket,330,310,20);f.place(apart,400,400,20);
 f.world.enumerateNativeFluteHostList=(scene,vector,predicate)=>{if(predicate.field0.address===0x5a76e0){vector.field4=0;return 0;}assert.equal(predicate.field0.address,0x5a79b8);f.world.freeNativePetConstruction(vector.field0);vector.field0=f.world.allocateNativePetConstruction(12);[f.flute,apart,basket].forEach((a,i)=>f.heap.writePointer(vector.field0,i*4,a));vector.field4=3;vector.field8=3;return 3;};
 const order=[];f.world.invokeNativeFluteSpriteVirtual=(target,table,slot)=>{order.push([target===basket?'basket':target===apart?'apart':'flute',slot]);if(slot===0x20)return 1;if(slot===0x28)return f.v(target,table,0x28);assert.fail('slot '+slot);};
 f.world.nextRandom=draws([0,5,3]);f.setChance(0);f.api().lookForNearbySnakeBasket(f.flute);
 assert.deepEqual(order,[['apart',0x20],['apart',0x28],['basket',0x20],['basket',0x28]]);assert.equal(b.field3c6c,29);assert.equal(apart.execution.field3c6c,-1);
 assert.deepEqual(f.calls.filter(c=>Array.isArray(c)),[['sound',3,[0,100,0,0]],['chance',30]]);assert.deepEqual(f.events,[[8,f.flute,null,0]]);assert.deepEqual(f.groups.map(g=>g[1]),['Playing']);assert.deepEqual(f.frames,[0x68]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('CSnakeBasket +0 is always true; +4 arms 24..33 on an even draw once the strip is done, else keeps the countdown',()=>{
 const world={nextRandom:draws([1])},api=createNativeToySnakeBasket(world),actor={execution:{field3c6c:-1,field3c24:{field114:{field90:1,field98:1}}}};
 assert.equal(api.canCharm(actor),1);assert.equal(api.charm(actor),0);assert.equal(actor.execution.field3c6c,-1);
 world.nextRandom=draws([2,9]);assert.equal(api.charm(actor),1);assert.equal(actor.execution.field3c6c,33);
 actor.execution.field3c24.field114.field90=4;world.nextRandom=()=>assert.fail('no draw while the strip plays');assert.equal(api.charm(actor),1);assert.equal(actor.execution.field3c6c,33);
});
