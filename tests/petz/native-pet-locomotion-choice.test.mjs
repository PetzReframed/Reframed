import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetLocomotionChoice} from '../../web/petz/native-pet-locomotion-choice.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 const raw=heap.registerStackStorage(new Uint8Array(0x1f0)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(12);views.record(12,4).field0=actor;
 const data=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);data.setInt32(4,100,true);views.record(0x2c,4).field0=1;
 const traits=Array.from({length:8},()=>({field0:{address:0x5a95bc},field4:0}));s.field4b64={field9b0:{field0:traits},field5bb90:null};s.field3ef4=null;s.field4900=65535;
 const needs={0:50,1:50,2:50,3:50,5:50,8:50},shell={field30:1},events=[],random=[];
 world.getShell=()=>shell;world.nextRandom=()=>{events.push('random');return random.shift()??396;};
 let emotion=0,speed=0,near=false;
 const invoke=(a,slot,...args)=>{
  events.push([slot,...args]);
  if(slot===0x27c)return speed;if(slot===0x908)return null;if(slot===0x72c)return needs[args[1]];
  if(slot===0x8b4)return args[0];if(slot===0x2e8)return emotion;if(slot===0xe8)return args[0];if(slot===0x410)return 40;
  if([0x610,0x3c4,0x568,0x8c8].includes(slot))return;
  if(slot===0x94)return 0;
  throw Error(`Unexpected slot ${slot.toString(16)}`);
 };
 return{heap,world,actor,s,raw,views,data,traits,needs,shell,events,random,invoke,
  emotion:v=>{emotion=v;},speed:v=>{speed=v;},near:v=>{near=v;},
  run(callback=invoke){createNativePetLocomotionChoice(world).choose(actor,raw,views,5,near,callback);},
  aim:()=>new DataView(heap.bytes(actor).buffer,heap.bytes(actor).byteOffset+0x228,8).getFloat64(0,true)};
}

test('explicit movement modes choose native action and Fudger rate without random draws',()=>{
 for(const[mode,action,rate,flag]of[[3,12,6,0],[4,8,1,0],[5,6,1,1],[6,6,1,1],[7,31,1,0],[8,21,8,0]]){
  const f=fixture();f.s.field3d84=mode;f.run();assert.equal(f.s.field3dc0,action);assert.equal(f.aim(),rate);assert.equal(f.raw[3],flag);assert.equal(f.events.includes('random'),false);
 }
});

test('viewport3 chooses its marked walk before movement mode unless climbing or special',()=>{
 const f=fixture();f.views.record(0x2c,4).field0=3;f.s.field3d84=4;f.run();assert.equal(f.s.field3dc0,12);assert.equal(f.raw[3],1);
 f.raw[9]=1;f.run();assert.equal(f.s.field3dc0,8);
});

test('moving-target fast path compares speed5 and uses strict energy30 with live local byte',()=>{
 for(const[energy,expected]of[[30,20],[31,19]]){
  const f=fixture();f.s.flag3d73=1;f.speed(5);f.needs[8]=energy;f.run();assert.equal(f.s.field3dc0,expected);assert.equal(f.aim(),8);
 }
 const f=fixture();f.s.flag3d73=1;f.speed(5);f.run((a,slot,...args)=>{if(slot===0x72c)f.raw[2]=1;return f.invoke(a,slot,...args);});assert.equal(f.s.field3dc0,20);
});

test('carrying gate uses current goal25 exception before mode selection',()=>{
 const f=fixture();f.s.field3ef4={};f.s.field3d50={field0:{address:0x5bf1ec},field14:[{field4:94}]};f.s.field3d84=8;
 f.run();assert.equal(f.s.field3dc0,6);assert.equal(f.raw[3],1);
 f.s.field3d50.field14[0].field4=25;f.run();assert.equal(f.s.field3dc0,21);
});

test('trait5 special action applies proximity effect before publishing action407',()=>{
 const f=fixture();f.traits[5].field4=50;f.needs[5]=100;f.random.push(96);let effect=false;
 f.run((a,slot,...args)=>{if(slot===0x610){assert.equal(f.s.field3dc0,0);assert.deepEqual(args,[0]);effect=true;}return f.invoke(a,slot,...args);});
 assert.ok(effect);assert.equal(f.s.field3dc0,407);assert.equal(f.events.filter(x=>x==='random').length,1);
});

test('trait3 uses captured carried model ball and remains eligible when goal suppresses trait5',()=>{
 const f=fixture();f.traits[5].field4=100;f.traits[3].field4=50;f.needs[3]=100;f.s.field3310=9;f.random.push(0);
 f.run((a,slot,...args)=>{if(slot===0x908)return{flag17:1};if(slot===0xe8){f.s.field3310=3;return 3;}return f.invoke(a,slot,...args);});
 assert.equal(f.s.field3dc0,408);assert.equal(f.events.filter(x=>x==='random').length,1);
});

test('extreme need thresholds short circuit the second need and select action512 below3',()=>{
 const f=fixture();f.needs[1]=99;f.random.push(8);
 f.run((a,slot,...args)=>{if(slot===0x72c&&args[1]===2)throw Error('second need must be skipped');return f.invoke(a,slot,...args);});
 assert.equal(f.s.field3dc0,512);
});

test('long-distance running uses inclusive energy30 and excludes jumping phase',()=>{
 const f=fixture();f.data.setInt32(4,301,true);f.needs[8]=30;f.run();assert.equal(f.s.field3dc0,19);assert.equal(f.aim(),8);
 const g=fixture();g.data.setInt32(4,301,true);g.raw[11]=1;g.run();assert.equal(g.s.field3dc0,12);
});

test('angry walking chooses476 only after chance and emotion gates',()=>{
 const f=fixture();f.emotion(51);f.random.push(36);f.run();assert.equal(f.s.field3dc0,476);assert.equal(f.events.filter(x=>x==='random').length,1);
});

test('near low-activity walk updates gaze and layers action114 only with no remaining frames',()=>{
 const f=fixture();f.near(true);f.run();assert.equal(f.s.field3dc0,4);assert.equal(f.raw[3],1);assert.equal(f.aim(),1);
 const tail=f.events.filter(x=>Array.isArray(x)&&[0x3c4,0x568,0x94,0x8c8].includes(x[0]));
 assert.deepEqual(tail,[[0x3c4],[0x568],[0x94,1],[0x8c8,114,1,1]]);
});

test('pregnancy uses distance250 boundary and low energy can select marked alternate walk',()=>{
 for(const[distance,expected,rate]of[[249,9,1],[250,15,6]]){const f=fixture();f.s.field4b64.field5bb90={};f.data.setInt32(4,distance,true);f.run();assert.equal(f.s.field3dc0,expected);assert.equal(f.aim(),rate);}
 const f=fixture();f.needs[8]=29;f.random.push(396,0);f.run();assert.equal(f.s.field3dc0,17);assert.equal(f.raw[3],1);
});

test('failed long-distance gate reloads the distance local after virtual callbacks',()=>{
 const f=fixture();f.data.setInt32(4,301,true);f.s.field4b64.field5bb90={};
 f.run((a,slot,...args)=>{if(slot===0x410){f.data.setInt32(4,249,true);return 80;}return f.invoke(a,slot,...args);});
 assert.equal(f.s.field3dc0,9);
});

test('ordinary fallback commits actual marked walk and native rate',()=>{
 const f=fixture();f.run();assert.equal(f.s.field3dc0,12);assert.equal(f.raw[3],1);assert.equal(f.aim(),6);
});
