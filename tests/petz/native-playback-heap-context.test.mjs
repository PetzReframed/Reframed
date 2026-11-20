import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePlaybackContext} from '../../web/petz/native-playback-context.js';
import {createNativeStackControllerCommands} from '../../web/petz/native-stack-controller-commands.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),raw=heap.hostServices.allocateNativePetConstruction(0x4be4),actor=createNativeActorStorage(heap,raw,'pet');return {heap,raw,actor};}
test('requested Fudgers are original59 live pointer words and controller selection writes actual receivers',()=>{
 const f=fixture(),context=createNativePlaybackContext(f.actor,{});context.updateRequestedFudgerList(59);
 for(let i=0;i<59;i++)assert.equal(f.heap.readPointer(f.actor,0x2c48+i*4),i===6||i===7?f.actor.fudgers[`0x${(0x1e0+i*0xb8).toString(16)}`]:null);
 const command=createNativeStackControllerCommands(f.actor,{});assert.equal(command.execute(0x4000000f,()=>59),true);
 assert.equal(f.raw[0x630+0x34],0);assert.equal(f.raw[0x6e8+0x34],0);assert.equal(f.raw[0x630+0x35],165);assert.equal(f.raw[0x578+0x34],165);
});
test('capturedValues preserve signed raw WORD-stream DWORDs in original100-cell array',()=>{
 const f=fixture(),data=new DataView(f.raw.buffer,f.raw.byteOffset,f.raw.length);
 f.actor.stackReset.capturedValues[0]=-123;f.actor.stackReset.capturedValues[99]=0x40000001;
 assert.equal(data.getInt32(0x2df8,true),-123);assert.equal(data.getInt32(0x2df8+99*4,true),0x40000001);
 data.setInt32(0x2df8+4,29,true);assert.equal(f.actor.stackReset.capturedValues[1],29);assert.equal(f.raw[0x2df8+400],165);
});
