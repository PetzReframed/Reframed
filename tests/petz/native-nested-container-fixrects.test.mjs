// A toy entering (or leaving) a container whose own +3b64 parent is another AlpoSprite: the
// container's Host +28/+2c (AlpoSprite::AddAlpoExtraCode/RemAlpoExtraCode 4a7e00) casts that
// parent Host -> AlpoSprite and calls the parent's own +1ac FixRects(1). Every parent class must
// reach its ported FixRects (or the AlpoSprite/ToySprite 4ad580 RET4 default), never an unprovided
// service. Static per-class +1ac facts: tests/petz/test_native_nested_container_fixrects.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeCircusWagonShelves} from '../../web/petz/native-circus-wagon-shelves.js';
import {NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeOberonStorage} from '../../web/petz/native-oberon-construction.js';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {createNativeSceneMembership} from '../../web/petz/native-scene-membership.js';
import {constructNativeCursor} from '../../web/petz/native-cursor-construction.js';
import {createNativeFamilyRoomLair} from '../../web/petz/native-family-room-lair.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';

const toy=name=>inventory.find(m=>m.container===`Toyz/${name}.toy`);
// A production-shaped world: shared routing installed, no scene-child service and no cast stubbed.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const services={...heap.hostServices,global66a094:null,global66ab54:null,nextRandom:()=>0,nextUnixTime:()=>1,getNativeNullSprite:()=>null,getNativeApplicationGlobals:()=>({field24:null}),getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1,field2f8:100,field2fc:100}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)]};
 const world=new Proxy(services,{get:(t,k)=>k in t?t[k]:typeof k==='string'&&/^getNative.*StackBytes$/.test(k)?(...a)=>new Uint8Array(a.findLast(n=>typeof n==='number')):undefined});
 createNativeSharedWorldRouting(world,heap).install();
 const manager=createNativeOberonStorage(heap,heap.registerStaticStorage(new Uint8Array(0x64)));world.global66a810=manager;manager.field34=[];manager.field38=0;manager.field4.fieldc=null;manager.field14.fieldc=null;world.global66a088={fieldc:null};world.global66a338=null;
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));
 const sprite=(name,selector=0)=>{heap.bytes(info).fill(0);info.field308=selector;return factory.getSprite(toy(name),info,null);};
 const membership=createNativeSceneMembership(world),into=(child,container)=>membership.moveToArea(manager,child,container.execution.field3430,-1);
 const wagon=()=>createNativeCircusWagonShelves(world).construct(world.allocateNativePetConstruction(0x3cac),{container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256});
 const rect=(a,l,t,r,b)=>Object.assign(a.execution,{field140:l,field144:t,field148:r,field14c:b});
 return{heap,world,manager,sprite,membership,into,wagon,rect};
}

test('a Confetti Ball dropped into a Treasure Chest on the Circus Wagon shelves fixes the Wagon',()=>{
 const f=fixture(),wagon=f.wagon(),chest=f.sprite('Treasure Chest'),ball=f.sprite('Confetti Ball');
 assert.equal(f.world.invokeNativeSceneChildVirtual,undefined);
 f.into(chest,wagon);f.into(ball,chest);
 assert.equal(ball.execution.field3b64,chest.execution.field3430);assert.equal(chest.execution.field3b64,wagon.execution.field3430);
});

// The Chest's own FixRects (module 10001c90): when moved (+238), every child's centre is moved by
// the Chest's +3c74/+3c78 offset, on the arrival and again on the departure.
test('a toy entering a Wicker Basket inside a Treasure Chest runs the Chest FixRects 10001c90',()=>{
 const f=fixture(),chest=f.sprite('Treasure Chest'),basket=f.sprite('Wicker Basket'),ball=f.sprite('Confetti Ball');
 f.into(basket,chest);f.rect(basket,10,20,30,40);
 const s=chest.execution;s.flag3bcc=1;s.field3c74=5;s.field3c78=7;
 f.into(ball,basket);
 assert.equal(ball.execution.field3b64,basket.execution.field3430);
 assert.deepEqual([basket.execution.field140,basket.execution.field144,basket.execution.field148,basket.execution.field14c],[15,27,35,47]);
 f.membership.remove(basket.execution.field3430,ball);
 assert.deepEqual([basket.execution.field140,basket.execution.field144],[20,34]);
});

// Sprite_Bask::FixRects 493730(1): the forced pass recomputes the drop box +3c68..+3c74 from the
// basket's rectangle (top + 0x37, 0x28 high, for a basket that stands in no sprite).
test('a toy entering a Treasure Chest inside a Wicker Basket runs Sprite_Bask::FixRects 493730',()=>{
 const f=fixture(),basket=f.sprite('Wicker Basket'),chest=f.sprite('Treasure Chest'),ball=f.sprite('Confetti Ball');
 f.into(chest,basket);f.rect(basket,100,200,180,260);const s=basket.execution;s.field3c68=s.field3c6c=s.field3c70=s.field3c74=-1;
 f.into(ball,chest);
 assert.equal(ball.execution.field3b64,chest.execution.field3430);
 assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.field3c74],[100,255,180,295]);
});

// Sprite_Pres::FixRects 4a14b0 and the Circus Cannon's inherited 4ad580 RET4.
for(const outer of['Surprise','Circus Cannon'])test(`a toy entering a Treasure Chest inside the ${outer} reaches the ${outer}'s own FixRects`,()=>{
 const f=fixture(),parent=f.sprite(outer),chest=f.sprite('Treasure Chest'),ball=f.sprite('Confetti Ball');
 f.into(chest,parent);f.into(ball,chest);
 assert.equal(ball.execution.field3b64,chest.execution.field3430);assert.equal(chest.execution.field3b64,parent.execution.field3430);
 f.membership.remove(chest.execution.field3430,ball);assert.equal(ball.execution.field3b64,null);
});

// The cursor's grab is a reference (SetGrabbing 4a86e0 +3c2c), not membership: a held container
// stays in its Area, so its Host notification casts no AlpoSprite parent.
test('a toy dropped into a container the cursor holds stays a plain Area child notification',()=>{
 const f=fixture(),cursor=constructNativeCursor(f.heap,f.world.allocateNativePetConstruction(0x3cdc),f.world),wagon=f.wagon(),chest=f.sprite('Treasure Chest'),ball=f.sprite('Confetti Ball');
 f.world.global66a338=cursor;f.into(chest,wagon);chest.execution.field3c38=cursor;
 f.into(ball,chest);assert.equal(ball.execution.field3b64,chest.execution.field3430);
});

// A Mouse (Host +28 4a7e00) inside a Lair: the Lair's own FixRects 49ce20 recentres its children.
test('a toy entering a Mouse inside a Lair runs Sprite_Lair::FixRects 49ce20',()=>{
 const f=fixture(),lair=createNativeFamilyRoomLair(f.world).construct(f.world.allocateNativePetConstruction(0x3c6c)),mouse=createNativeMouseSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3dd4)),ball=f.sprite('Confetti Ball');
 f.into(mouse,lair);f.rect(lair,100,50,200,150);f.rect(mouse,0,0,20,30);
 f.into(ball,mouse);
 assert.equal(ball.execution.field3b64,mouse.execution.field3430);
 assert.deepEqual([mouse.execution.field140,mouse.execution.field144,mouse.execution.field148,mouse.execution.field14c],[140,85,160,115]);
});
