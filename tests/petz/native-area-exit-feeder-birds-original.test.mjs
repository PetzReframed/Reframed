import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {nativeKitchenPropKind} from '../../web/petz/native-kitchen-prop-tables.js';
const ansi=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));

// Leaving a room while the Bird Feeder hangs there. Hung by real presses in the Family Room's hanging region (Area
// region 3), the feeder makes its two birds and moves them into the room (MoveAlpoToHere 4cdec0). Area::RealExit
// 4af3c0 asks every sprite still in the room for +1b0, +10, +1c and +20; the birds' table (Bird Feeder.toy 3520)
// answers AlpoSprite::FixSound 4098f0 and XSprite 4b2670 (false) for the three tests, so they stay in the room
// (pinned in tests/petz/test_native_area_activation.py). Before, the port's exit list had no answer for the birds and the
// room change stopped the game at the first bird ("Native Area activation requires virtual +1b0 for Toyz/Bird
// Feeder.toy:3520", here through the scene lifecycle's dispatcher). The birds are still there on the way back.
test('Family Room: going to another room while the Bird Feeder hangs with its birds',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,step,settle}=owners,manager=world.global66a810;
 const missing=[];world.reportNativeDownloadNotFound=(_address,path)=>missing.push(String.fromCharCode(...path.subarray(0,path.indexOf(0))));world.postMessageA??=()=>1;
 const scene=await installOriginalScene(owners,'backYard',{toys:['Bird Feeder']});settle(50);
 const here=()=>manager.field4.fieldc,family=here(),inRoom=area=>[...Array(area.field114).keys()].map(i=>heap.readPointer(area.field110,i*4));
 const feeder=createNativeHostToyInitialization(world).initialize(family,ansi('Bird Feeder'),0,{field0:450,field4:400}),s=feeder.execution;
 for(let i=0;i<30;i++)step(`land${i}`,{x:20,y:20},false);
 const point={x:(s.field140+s.field148)>>1,y:(s.field144+s.field14c)>>1},mount={x:450,y:55};
 step('press',point,{left:true});assert.equal(world.global66a088.fieldc,feeder,'the press picks up the feeder');
 for(let i=1;i<=8;i++)step(`drag${i}`,{x:point.x+Math.trunc((mount.x-point.x)*i/8),y:point.y+Math.trunc((mount.y-point.y)*i/8)},{left:true});
 for(let i=0;i<3;i++)step(`hold${i}`,mount,{left:true});
 step('release',mount,{});step('after',mount,{});step('away',{x:20,y:20},{});
 assert.equal(s.flag3669,0,'the release hangs the feeder');
 const birds=[s.field3c9c,s.field3ca0];assert.ok(birds.every(b=>b&&nativeKitchenPropKind(b.execution.field0)==='feederbird'),'hanging makes both birds');
 for(let i=0;i<40;i++)step(`fly${i}`,{x:20,y:20},false);
 assert.deepEqual(birds.map(b=>inRoom(family).includes(b)),[true,true],'both birds are in the room');
 scene.travel();for(let n=0;n<20&&here()!==scene.room;n++)step(`travel${n}`,{x:900,y:100},false);
 assert.equal(here(),scene.room,'the Back Yard is entered');
 assert.deepEqual(birds.map(b=>inRoom(family).includes(b)),[true,true],'the birds stay in the Family Room');
 for(let i=0;i<10;i++)step(`yard${i}`,{x:20,y:20},false);
 createNativeOberonInitialization(world).request(manager,ansi('Family Room'));
 for(let n=0;n<20&&here()!==family;n++)step(`back${n}`,{x:900,y:100},false);
 assert.equal(here(),family,'the Family Room is entered again');
 for(let i=0;i<20;i++)step(`again${i}`,{x:20,y:20},false);
 assert.deepEqual([s.field3c9c,s.field3ca0],birds,'the hanging feeder keeps its birds');
 context.diagnostic(JSON.stringify({birds:2,firstFillMissing:missing.length}));
}));
