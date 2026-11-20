import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionDoor,NATIVE_DOOR_TABLES} from '../../web/petz/native-adoption-door.js';
import {createNativeDoorUpdate} from '../../web/petz/native-door-update.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeAdoptionDoor(world).construct(world.allocateNativePetConstruction(0x3ca4)),s=actor.execution,events=[];
 world.getCursorSprite=()=>({});world.getNativeDoorUpdateStackBytes=(_actor,size)=>new Uint8Array(size).fill(0xa5);world.global663238={};
 s.field3c24={field114:{field90:0,field98:0}};
 const api=createNativeDoorUpdate(world,(host,slot)=>{assert.equal(host,s.field3430);events.push(['base',slot]);});
 return{heap,world,actor,s,events,api};
}
test('disabled Door phases skip children, shell, Filmstrip and scratch without granting foreign tables',()=>{
 const f=fixture();f.s.flag3c94=0;delete f.world.getNativeDoorUpdateStackBytes;
 f.api.invoke(f.actor,NATIVE_DOOR_TABLES.update,0);f.api.invoke(f.actor,NATIVE_DOOR_TABLES.update,8);assert.deepEqual(f.events,[]);
 assert.throws(()=>f.api.invoke(f.actor,{...NATIVE_DOOR_TABLES.update},8),/canonical captured/);
});
test('Door input preserves separate lock toggle captures across live shell mutation',()=>{
 const f=fixture(),mouse={field2f8:5,field2fc:5,flag2da:1,flag2db:0,flag3f2:0};f.s.field148=10;f.s.field14c=10;f.s.field3c80=10;f.s.field3c84=10;
 f.world.global66a088={fieldc:null};f.world.global66a098={fieldc:null};let reads=0;
 f.world.getShlGlobals=()=>{if(++reads===6)f.s.flag3c66=1;return mouse;};
 f.api.input(f.actor);assert.equal(reads,6);assert.equal(mouse.field514,10);assert.equal(mouse.flag3f2,1);assert.equal(f.s.flag3c66,0);assert.deepEqual(f.events,[['base',0]]);
});
test('Door lock animation captures sound table before RNG and publishes actual member bounds',()=>{
 const f=fixture(),original=f.s.field0,changed={};f.s.field3c88=1;f.s.field3c8c=0;f.s.field3c90=4;f.world.getShlGlobals=()=>({flag3f2:1});
 f.world.nextRandom=()=>{f.s.field0=changed;return 8;};
 f.world.invokeNativeDoorUpdateVirtual=(actor,table,slot,...args)=>{
  assert.equal(actor,f.actor);
  if(slot===0x2a4){assert.equal(table,original);assert.deepEqual(args.slice(1),[22,0,100,0,0]);assert.equal(f.heap.bytes(args[0]).length,20);assert.equal(f.heap.bytes(args[0]).byteOffset-f.heap.owner(args[0]).byteOffset,4);f.events.push('sound');return;}
  assert.equal(table,changed);if(slot===0x48){assert.equal(f.heap.bytes(args[0]).byteOffset-f.heap.bytes(actor).byteOffset,0x3c78);assert.equal(args[1],1);f.events.push('dirty');return;}
  assert.equal(slot,0x1f8);f.events.push('refresh');
 };
 f.api.run(f.actor);assert.equal(f.s.field3c88,2);assert.deepEqual(f.events,[['base',8],'sound','dirty','refresh']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Door auto-close reloads Filmstrip and resets live lock index after sound and cursor callbacks',()=>{
 const f=fixture(),foreign={};f.s.field3c60=1;f.s.field3c8c=3;f.world.getShlGlobals=()=>({flag3f2:0,flag2da:0});f.world.nextRandom=()=>0;
 f.world.selectNativeToyFilmstrip4351a0=(_strip,name)=>{f.events.push(name);};
 f.world.invokeNativeDoorUpdateVirtual=(_actor,_table,slot)=>{if(slot===0x2a4){f.events.push('sound');f.s.field0=foreign;return;}assert.equal(slot,0x1f8);f.events.push('refresh');};
 f.world.setNativeDoorCursor=(manager,value)=>{assert.equal(manager,f.world.global663238);assert.equal(value,0);f.s.field3c8c=9;};
 f.api.run(f.actor);assert.equal(f.s.field3c60,0);assert.equal(f.s.field3c88,9);assert.deepEqual(f.events,[['base',8],'ShutForwA','DoorA','sound','refresh']);
});
test('Door native sound exception unwinds scratch after prior frame changes; host failure preserves prefix',()=>{
 for(const native of [true,false]){const f=fixture();f.s.field3c88=1;f.s.field3c90=4;f.world.getShlGlobals=()=>({flag3f2:1});const error=Object.assign(Error('rng'),native?{nativeCode:7}:{});f.world.nextRandom=()=>{throw error;};assert.throws(()=>f.api.run(f.actor),value=>value===error);assert.equal(f.s.field3c88,2);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});
import {NativeSoundNameError} from '../../web/petz/native-sound-names.js';
test('Door animation captures opening flag before old index and parent gate captures its reloaded Host',()=>{
 const f=fixture(),foreign={},first={field10c:0},second={field10c:3},third={field10c:0},reads=[];let afterIdle=false,afterDirty=false,hostReads=0;
 f.s.field0=foreign;f.s.field3c88=2;f.s.field3c90=4;f.world.getShlGlobals=()=>({flag3f2:1});
 Object.defineProperty(f.s.field3c24.field114,'field98',{get(){afterIdle=true;return 0;}});
 f.actor.execution=new Proxy(f.s,{get(target,name,receiver){if(afterIdle&&(name==='flag3c66'||name==='field3c88'))reads.push(name);if(afterDirty&&name==='field3b64')return [first,second,third][hostReads++];return Reflect.get(target,name,receiver);}});
 f.world.invokeNativeDoorUpdateVirtual=(_actor,_table,slot)=>{if(slot===0x48){afterDirty=true;return;}assert.equal(slot,0x1f8);};
 f.world.castNativeHost=(_actor,host,type)=>{assert.equal(type,'AlpoSprite');assert.equal(host,first);return f.actor;};
 f.api.run(f.actor);assert.deepEqual(reads.slice(0,2),['flag3c66','field3c88']);assert.equal(hostReads,2);assert.equal(f.s.field3c88,3);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('actual Exceptf from sound unwinds Door automatic storage without rolling back prior animation',()=>{
 const f=fixture();f.s.field3c88=1;f.s.field3c90=4;f.world.getShlGlobals=()=>({flag3f2:1});f.world.nextRandom=()=>0;const error=new NativeSoundNameError('native sound failure');f.world.invokeNativeDoorUpdateVirtual=()=>{throw error;};assert.throws(()=>f.api.run(f.actor),e=>e===error);assert.equal(f.s.field3c88,2);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('canonical Door update sound reaches inherited playback and clears its real five-word output',()=>{const f=fixture();f.s.flag18=0;f.world.getNativeFamilyRoomPhaseStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);const out=f.world.allocateNativePetConstruction(20);out.fill(0xff);assert.equal(f.api.virtual(f.actor,NATIVE_DOOR_TABLES.root,0x2a4,out,8,0,100,0,0),out);assert.deepEqual(Array.from(out),Array(20).fill(0));assert.equal(f.heap.stackDiagnostics().frames,0);assert.throws(()=>f.api.virtual(f.actor,{...NATIVE_DOOR_TABLES.root},0x2a4,out,8,0,100,0,0),/invokeNativeDoorUpdateVirtual/);});
