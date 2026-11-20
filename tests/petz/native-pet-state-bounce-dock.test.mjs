import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetStateBounceDock} from '../../web/petz/native-pet-state-bounce-dock.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,calls=[];
 Object.assign(s,{field0:{address:0x5b88c0},field3c7c:-1,field3c80:32,field3c84:3,field3c88:4,field3c6c:74,field3cb0:-1,field4b1c:actor,field4b2c:actor,field3cc4:103,field3cc8:124,field4b70:110,field4b74:130,field3c70:0,field4b30:70});s.field3d50={};
 const controls={target:[100,120],foot:[110,130],rect:[10,20,30,40],ground:100,shelf:0,above:0,skip:1,status:1,rotation:32};
 const world={getNativeBounceDockStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>({field30:null}),nextRandom:()=>0,global66a820:{field0:{}}},api=createNativePetStateBounceDock(world);
 const write=(p,v)=>{for(let i=0;i<v.length;i++)p['field'+(i*4).toString(16)]=v[i];return p;};
 world.invokeNativeBounceDockAreaVirtual=(a,t,slot,p)=>{assert.equal(a,world.global66a820);assert.equal(slot,0xbc);calls.push(['floor',p.field0,p.field4]);return controls.ground;};
 world.invokeNativeBounceDockVirtual=(a,table,slot,...args)=>{
  calls.push([slot,...args]);
  if(slot===0x4cc||slot===0x318)return write(args[0],controls.target);
  if(slot===0x328)return write(args[0],controls.rect);
  if(slot===0x350)return controls.shelf;
  if(slot===0x354)return args[0]===actor?0:1;
  if(slot===0x368)return controls.above;
  if(slot===0x26c)return 0;
  if(slot===0x374)return controls.rotation;
  if(slot===0x31c)return 15;
  if(slot===0x488)return 1;
  if(slot===0x8bc)return args[0]+1000;
  if(slot===0xe8)return args[0];
  if(slot===0x8f8||slot===0xf8)return write(args[0],controls.foot);
  if(slot===0x4a0){args[0].field0=controls.status;return controls.skip;}
  if([0x90,0x8b8,0x2c,0x274].includes(slot))return;
  if(slot===0x18c)return 22;
  throw Error(`unhandled${slot.toString(16)}`);
 };
 world.callNativePetManagerVirtual=(m,slot,phase)=>{assert.equal(m,s.field3d50);assert.equal(slot,0x5c);calls.push(['complete',phase]);};
 return{heap,actor,s,calls,controls,world,api,write};
}
test('native rectangle setter receives the live DWORD view after auxiliary bounds clear',()=>{
 const f=fixture();delete f.world.invokeNativeBounceDockVirtual;
 Object.assign(f.s,{field3bb0:10,field3bb4:20,field3bb8:30,field3bbc:40});
 const source={get field0(){return f.s.field3bb0;},field4:25,field8:35,fieldc:45},calls=[];
 f.world.dispatchNativeAlpoDrawPoint=(a,t,slot,...args)=>calls.push([slot,...args]);
 f.api.invoke(f.actor,f.s.field0,0x2c,source);
 assert.deepEqual([f.s.field140,f.s.field144,f.s.field148,f.s.field14c],[0,25,35,45]);assert.deepEqual(calls,[[0x4c,1],[0x208]]);
});
test('Case target trait callback reads the canonical live adjective instead of requiring a Pet table',()=>{
 const f=fixture();delete f.world.invokeNativeBounceDockVirtual;
 f.s.field0=NATIVE_CASE_TABLES.root;f.s.field3acc=22;
 assert.equal(f.api.invoke(f.actor,f.s.field0,0x18c,2),22);f.s.field3acc=11;assert.equal(f.api.invoke(f.actor,f.s.field0,0x18c,2),11);
});
test('entry preserves pending call arguments and reloads queued point before saving',()=>{
 const f=fixture(),first=f.s.field0,second={address:7},third={address:8},base=f.world.invokeNativeBounceDockVirtual;let predicted,feet=0;
 f.world.invokeNativeBounceDockVirtual=(a,t,slot,...args)=>{
  if(slot===0x8bc){assert.deepEqual(args,[74]);assert.equal(t,first);f.s.field0=second;}
  if(slot===0xe8){assert.equal(t,second);if(++feet===2)f.s.field0=third;}
  if(slot===0x8f8){assert.equal(t,first);assert.deepEqual(args.slice(1),[6,1074,-1,32,103,124,-1]);predicted=args[0];}
  if(slot===0x90){assert.equal(t,second);assert.deepEqual(args,[0x40000039,0,2000,0x4000003a,0,32,0x40000004,6,110,130,0x40000063]);predicted.field0=111;predicted.field4=131;}
  return base(a,t,slot,...args);
 };
 f.api.execute(f.actor,1,0);assert.deepEqual([f.s.field4b70,f.s.field4b74,f.s.field4b30,f.s.flag4920],[111,131,70,0]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('entry keeps captured RNG for action choice after age callback replaces the source',()=>{
 const f=fixture(),base=f.world.invokeNativeBounceDockVirtual;let draws=0;f.world.getShlGlobals=()=>({field30:{}});f.world.nextRandom=()=>{draws++;return 200;};
 f.world.invokeNativeBounceDockVirtual=(a,t,slot,...args)=>{if(slot===0x488){f.world.nextRandom=()=>{throw Error('reloaded action RNG');};return 0;}return base(a,t,slot,...args);};
 f.api.execute(f.actor,1,1);assert.equal(f.s.field4b30,69);assert.equal(draws,2);assert.equal(f.s.flag4920,1);assert.equal(f.calls.some(x=>x[0]===0x4a0),false);
});
test('blocked horizon selects action1 without prediction and still executes exit',()=>{const f=fixture();f.controls.above=1;f.api.execute(f.actor,1,1);assert.equal(f.s.field4b30,1);assert.equal(f.s.flag4920,1);assert.equal(f.calls.some(x=>x[0]===0x8f8),false);assert.deepEqual(f.calls.at(-1),[0x8b8,1]);});
test('near floor chooses side-specific inclusive headings with current shared RNG',()=>{
 for(const [rotation,sample,angle]of[[0,0,96],[95,124,127],[-1,0,-127],[-95,124,-96],[96,0,96],[-96,0,-96]]){const f=fixture();f.s.field3c80=-999;f.controls.rotation=rotation;let n=0;f.world.nextRandom=()=>n++===0?0:sample;f.api.execute(f.actor,1,1);assert.equal(f.calls.find(x=>x[0]===0x8f8)[5],angle);assert.equal(n,Math.abs(rotation)<96?2:1);}
});
test('event0 aligns the live rectangle and invokes the target use callback before completion',()=>{const f=fixture();f.controls.skip=0;f.controls.status=0;f.controls.foot=[105,125];f.s.field3068=1;let rect;const base=f.world.invokeNativeBounceDockVirtual;f.world.invokeNativeBounceDockVirtual=(a,t,slot,...args)=>{if(slot===0x2c)rect=[args[0].field0,args[0].field4,args[0].field8,args[0].fieldc];return base(a,t,slot,...args);};f.api.execute(f.actor,0,0);assert.deepEqual(rect,[15,25,35,45]);assert.deepEqual(f.calls.at(-1),[0x274,f.actor]);assert.equal(f.calls.some(x=>x[0]==='complete'),false);});
test('completion keeps inclusive target and fifteen-pixel foot thresholds',()=>{
 for(const [target,foot,action,phase]of[[[100,120],[125,130],70,3],[[100,120],[126,130],70,4],[[101,120],[110,130],70,4],[[100,120],[110,130],1,4]]){const f=fixture();f.controls.skip=0;f.controls.target=target;f.controls.foot=foot;f.s.field4b30=action;f.api.execute(f.actor,0,0);assert.deepEqual(f.calls.at(-1),['complete',phase]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}
});
test('target point raises floor overlap only when the rectangle reaches that floor',()=>{
 for(const [ground,bottom,y]of[[119,130,120],[121,120,120],[121,121,122]]){const f=fixture();f.controls.ground=ground;f.controls.rect[3]=bottom;const out={};assert.equal(f.api.targetPoint(f.actor,out,f.actor,-1),out);assert.deepEqual(out,{field0:100,field4:y});assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}
});
test('target selector29 reads utility sprite while another selector uses target ball output',()=>{const f=fixture(),utility={},out={};f.s.field4aec=utility;f.api.targetPoint(f.actor,out,f.actor,29);assert.equal(f.calls.at(-1)[0],0x318);assert.equal(f.calls.at(-1)[2],utility);f.api.targetPoint(f.actor,out,f.actor,6);assert.equal(f.calls.at(-1)[0],0xf8);assert.deepEqual(out,{field0:110,field4:130});});
test('native callback failure retains earlier stores and retires automatic cells',()=>{const f=fixture();f.world.invokeNativeBounceDockVirtual=()=>{throw{nativeCode:4};};assert.throws(()=>f.api.execute(f.actor,1,0),e=>e.nativeCode===4);assert.deepEqual([f.s.field4b30,f.s.flag4920],[70,0]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});

test('prediction executes exactly two aligned frames and restores before publishing output',()=>{
 const f=fixture(),snapshot={},base=f.world.invokeNativeBounceDockVirtual,out={};let pops=0;
 f.world.captureFrameRequestState=(a,flag)=>{assert.equal(a,f.actor);assert.equal(flag,0);return snapshot;};
 f.world.restoreFrameRequestState=(a,p)=>{assert.equal(p,snapshot);assert.equal(Object.keys(out).length,0);};f.world.releaseFrameRequestState=(a,p,flag)=>{assert.equal(p,snapshot);assert.equal(flag,1);};
 f.world.popNativeBounceDockScript=()=>{pops++;return 1;};
 f.world.invokeNativeBounceDockVirtual=(a,t,slot,...args)=>{if([0xdc,0x84,0xbc,0xac].includes(slot)){f.calls.push([slot,...args]);return;}if(slot===0xf8)return f.write(args[0],args[1]===6?[20,30]:[10,15]);return base(a,t,slot,...args);};
 assert.equal(f.api.predict(f.actor,out,6,100,200,32,50,60,8),out);assert.deepEqual(out,{field0:60,field4:75});assert.equal(pops,2);assert.deepEqual(f.calls,[[0xdc,0,0,0,2500,0],[0x84,2,5],[0xbc],[0xac,100,-1,0],[0xac,200,-1,0]]);assert.equal(f.s.field32ec,null);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('non-aligned prediction stops on bit1 or the original100-frame limit and skips absent actions',()=>{
 for(const doneAt of [1,7,101]){const f=fixture(),out={};let pops=0;f.world.captureFrameRequestState=()=>null;f.world.popNativeBounceDockScript=()=>++pops===doneAt?1:2;f.world.invokeNativeBounceDockVirtual=(a,t,slot,...args)=>{f.calls.push([slot,...args]);if(slot===0xf8)return f.write(args[0],[4,5]);};f.api.predict(f.actor,out,6,-1,-1,-32,99,88,-1);assert.equal(pops,Math.min(doneAt,100));assert.deepEqual(out,{field0:4,field4:5});assert.deepEqual(f.calls.slice(0,2),[[0xdc,0,0,0,2500,0],[0x84,0,5]]);assert.equal(f.calls.length,3);}
});
test('prediction failure keeps snapshot ownership and prior rotation stores',()=>{const f=fixture(),saved={};f.world.captureFrameRequestState=()=>saved;f.world.invokeNativeBounceDockVirtual=()=>{};f.world.popNativeBounceDockScript=()=>{throw{nativeCode:8};};assert.throws(()=>f.api.predict(f.actor,{},6,-1,-1,50,0,0,-1),e=>e.nativeCode===8);assert.equal(f.s.field32ec,saved);assert.equal(f.s.field31f8,50);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('a caught MouseSprite keeps Alpo SetUsed 4a88f0, SetHolder 4a86e0 and the RET8 sound event (5b7124 +274/+220/+2a8)',()=>{
 const f=fixture();delete f.world.invokeNativeBounceDockVirtual;const unknown=[];
 f.world.invokeUnknownNativeBounceDockVirtual=(a,t,slot)=>{unknown.push(slot);throw Error('unknown slot');};
 f.s.field0={address:0x5b7124};f.s.field3c24=null;
 assert.equal(f.api.invoke(f.actor,f.s.field0,0x2a8,1,-1),undefined);
 // Toy274 with no filmstrip calls +220 SetHolder(0, user) first; it needs the live cursor globals.
 assert.throws(()=>f.api.invoke(f.actor,f.s.field0,0x274,f.actor),/toy holder requires live cursor/);
 assert.throws(()=>f.api.invoke(f.actor,f.s.field0,0x8f8),/unknown slot/);assert.deepEqual(unknown,[0x8f8]);
});
// A pounce that lands on the Enchanted or Haunted Box marks it used: both modules' +274 is a bare
// RET 4 (Enchanted Box 10002300, Haunted Box 10002860), reached from StatePouncing's exit.
test('the Enchanted and Haunted Box SetUsed (+274) is the modules\' RET 4',async()=>{
 const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const api=createNativePetStateBounceDock({});
 for(const container of['Toyz/Enchanted Box.toy','Toyz/Haunted Box.toy']){const {sha256}=NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY.find(r=>r.container===container),table=nativeEnchantedBoxTables(Object.freeze({container,sha256})).root,box={execution:{field0:table}};assert.equal(api.invoke(box,table,0x274,{}),undefined,container);}
});
