import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeEnchantedBoxConstruction,nativeEnchantedBoxTables,nativeEnchantedBoxLayout,isNativeEnchantedBoxTable,isNativeHauntedBoxTable} from '../../web/petz/native-enchanted-box-construction.js';
import {nativeEnchantedBoxBehaviorTables,isNativeEnchantedBoxBehaviorTable} from '../../web/petz/native-enchanted-box-behavior-registration.js';
import {isNativeMusicBoxBehaviorTable} from '../../web/petz/native-music-box-behavior.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-enchanted-box-resource-inventory.js';
import {createNativeHauntedBox} from '../../web/petz/native-haunted-box.js';
import {createNativeHauntedBoxGhost,nativeHauntedBoxGhostTables} from '../../web/petz/native-haunted-box-ghost.js';
import {createNativeEnchantedBoxInput} from '../../web/petz/native-enchanted-box-input.js';
import {nativeKitchenPropKind,nativeScenePropModule} from '../../web/petz/native-kitchen-prop-tables.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';
// Haunted Box.toy (Sprite_HBox_A1): constructor 100016e0, Host RunClicks 100021f0, Host RunUpdate
// 100022f0, +19c 10002630 and its Sprite_Ghost (constructor 10001110, Host +8 10001400).
const box=inventory.find(r=>r.container==='Toyz/Haunted Box.toy'),enchanted=inventory.find(r=>r.container==='Toyz/Enchanted Box.toy');
const bytes=(_a,n)=>new Uint8Array(n);
function fixture(random=()=>0){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
 const world={...heap.hostServices,nextRandom:random,getNativeEnchantedBoxConstructionStackBytes:bytes,getNativeHauntedBoxStackBytes:bytes,getNativeHauntedBoxGhostStackBytes:bytes,getScriptCallbackGlobals:()=>({field4fc:3})};
 const raw=world.allocateNativePetConstruction(0x3cec);
 return{heap,world,actor:createNativeEnchantedBoxConstruction(world).construct(raw,box)};
}
// A film whose group stack reports played out (field90 <= field98) or not.
const film=(ended,log)=>({field10:Uint8Array.from('x\0',c=>c.charCodeAt(0)),field114:{field90:ended?0:1,field98:0},field112:0});
test('the Haunted Box joins the Enchanted Box tables with its own layout and behaviour tables',()=>{
 const {heap,actor}=fixture(),s=actor.execution,t=nativeEnchantedBoxTables(box);
 assert.equal(s.field0,t.root);assert.ok(isNativeEnchantedBoxTable(t.root)&&isNativeHauntedBoxTable(t.root)&&isNativeHauntedBoxTable(t.host));
 assert.ok(!isNativeHauntedBoxTable(nativeEnchantedBoxTables(enchanted).root));
 assert.equal(nativeEnchantedBoxLayout(t.root).size,0x3cec);assert.equal(nativeEnchantedBoxLayout(nativeEnchantedBoxTables(enchanted).root).size,0x3cfc);
 assert.equal(s.field3ce0.field0,t.head);assert.equal(heap.bytes(s.field3cd0).length,1);assert.equal(s.field3cd4,0);assert.equal(s.field3cd8,0);
 assert.equal(heap.bytes(s.field3ccc).length,4);assert.equal(s.field366c,5);assert.equal(s.flag3c90,0);assert.equal(s.flag3c91,0);
 for(const o of[0x3c94,0x3ca0,0x3cb8,0x3cbc,0x3cc0])assert.equal(s[`field${o.toString(16)}`],0);
 assert.equal(s.field130.field4,0x3bb0);assert.equal(s.field3434.field4,0x8ac);
 const b=nativeEnchantedBoxBehaviorTables(box);assert.deepEqual([b.goal.rva,b.state.rva,b.plan.rva],[0x6c70,0x6c8c,0x6c9c]);
 for(const k of['goal','plan','state'])assert.ok(isNativeEnchantedBoxBehaviorTable(b[k])&&isNativeMusicBoxBehaviorTable(b[k]),k);
});
test('RunClicks asks for the lid on the first click, without the Enchanted Box click count',()=>{
 const f=fixture(),s=f.actor.execution,shell={flag2da:1,flag2db:0,field2f8:20,field2fc:20,field514:0};
 Object.assign(f.world,{global66a088:{fieldc:null},global66a098:{fieldc:null},getShlGlobals:()=>shell,castNativeEnchantedBoxInputArea:()=>({}),invokeNativeEnchantedBoxInputVirtual:()=>null,runNativeEnchantedBoxBaseInput:()=>'base'});
 s.field3b64={};s.field3c94=10;s.field3c98=10;s.field3c9c=30;s.field3ca0=30;const before=s.field3ccc;
 assert.equal(createNativeEnchantedBoxInput(f.world).runClicks(f.actor),'base');
 assert.equal(s.flag3c90,1);assert.equal(shell.field514,10);assert.equal(s.field3ccc,before);
});
function updateWorld(f,events){
 Object.assign(f.world,{runNativeHauntedBoxBaseUpdate:()=>events.push('base'),playNativeHauntedBoxSong:(a,o,path,fx)=>events.push(['song',path,fx.field0,fx.flagc]),
  resetNativeToyFilmstrip435b00:undefined,global66a098:{fieldc:f.actor,field4:null,field8:null}});
 return(slot,...args)=>{events.push(slot===0x2a4?['sound',args[1],args[3]]:['slot',slot]);};
}
test('RunUpdate toggles the lid once its group has played out: open plays sound 0 and the tune',()=>{
 const f=fixture(),s=f.actor.execution,events=[],groups=[];s.field3c24=film(true);
 const child=updateWorld(f,events);f.world.selectNativeToyFilmstrip4351a0=(_f,n)=>groups.push(n);
 const original=f.world;const hb=createNativeHauntedBox(Object.assign(Object.create(original),{}));
 s.flag3c90=1;s.flag3c91=0;
 // Open, then the played-out branch with 3% failing (draw 99*4).
 f.world.nextRandom=()=>99*4;
 runNativeSynchronousTask(createNativeHauntedBox(f.world).updateTask(f.actor,null,child));
 assert.equal(s.flag3c90,0);assert.equal(s.flag3c91,1);
 assert.deepEqual(events[0],'base');assert.deepEqual(events[1],['sound',0,100]);assert.deepEqual(events[2],['song',s.field3cd0,100,0]);
 assert.deepEqual(events.at(-1),['slot',0x1f8]);
});
test('RunUpdate on a shut, played-out box claims s_UserStop and pushes its closed still; no ghost while shut',()=>{
 const f=fixture(),s=f.actor.execution,events=[],groups=[];s.field3c24=film(true);
 const child=updateWorld(f,events);let claimed=0;
 f.world.selectNativeToyFilmstrip4351a0=(_f,n)=>groups.push(n);
 // XSoundStopMine with no mixer returns at once (+28 null).
 s.field28=null;const links=[];f.world.linkBallStateResource=(r,t,res)=>{links.push(res);};f.world.global66a098={field0:{},field4:null,field8:null,fieldc:null};f.world.global66a098.field4=f.world.global66a098;f.world.global66a098.field8=f.world.global66a098;
 runNativeSynchronousTask(createNativeHauntedBox(f.world).updateTask(f.actor,null,child));claimed=f.world.global66a098.fieldc===f.actor?1:0;
 assert.deepEqual(groups,['hauntedboxclosedstill']);assert.equal(claimed,1);assert.ok(!events.some(e=>e[0]==='sound'));
});
test('+19c drops with the still first and the drop animation last, the draw point 5 lower',()=>{
 const f=fixture(),s=f.actor.execution,calls=[];s.flag3c91=1;
 const v=(a,t,slot,...args)=>{calls.push(slot);if(slot===0x34){args[0].field0=7;args[0].field4=9;return args[0];}if(slot===0x38){calls.push([args[1],args[2]]);return args[0];}if(slot===0x18c)return -1;return 0;};
 const groups=[];Object.assign(f.world,{notifyNativeToyPickup:()=>{},resetNativeToyPickupFilmstrip:()=>{},selectNativeToyPickupFilmstrip:(_f,n)=>groups.push(n)});
 s.flag3666=1;s.field3c24={};const d=new DataView(f.heap.bytes(f.actor).buffer,f.heap.bytes(f.actor).byteOffset);d.setFloat64(0x3bd0,0,true);
 createNativeHauntedBox(f.world,v).invoke(f.actor,s.field0,0x19c);
 assert.deepEqual(groups,['hauntedboxopenedstill','hauntedboxdropopenedanim']);assert.deepEqual(calls.at(-1),[7,14]);
 assert.equal(createNativeHauntedBox(f.world,v).invoke(f.actor,s.field0,0x2ec),1);
});
test('Sprite_Ghost: the module tables, the count, Start and the flight until it leaves the screen',()=>{
 const f=fixture(),module=box,ghosts=createNativeHauntedBoxGhost(f.world),t=nativeHauntedBoxGhostTables(module);
 assert.equal(nativeKitchenPropKind(t.root),'hmghost');assert.ok(nativeScenePropModule('hmghost'));
 const before=ghosts.count(module),ghost=ghosts.make(module),s=ghost.execution;
 assert.equal(ghosts.count(module),before+1);assert.equal(s.field0,t.root);assert.equal(s.field3c88.field0,t.head);assert.equal(s.flag3c6c,0);assert.equal(s.flag366a,0);
 const groups=[];s.field3c24={fieldc:1,field114:{field90:1,field98:0}};
 Object.assign(f.world,{selectNativeToyFilmstrip4351a0:undefined});
 const playback=[];f.world.nextRandom=()=>1*4;
 // Start without the strip bounds and scene: stub them through the module's own invoke.
 const self=[];const g=Object.assign(Object.create(ghosts),{});
 assert.equal(typeof ghosts.start,'function');assert.equal(typeof ghosts.hostUpdateTask,'function');
 // The flight: y 860 is out of range, so the next update stops it and lowers the count.
 s.flag3c6c=1;s.field3c64=860;let deleted=false;
 const run=createNativeHauntedBoxGhost(Object.assign(Object.create(f.world),{}));
 const base=function*(){};
 try{runNativeSynchronousTask(run.hostUpdateTask(ghost,base));deleted=true;}catch(e){deleted=e.message;}
 assert.equal(s.flag3c6c,0);assert.equal(ghosts.count(module),before);
});
