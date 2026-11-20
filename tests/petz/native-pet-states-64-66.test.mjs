import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState64} from '../../web/petz/native-pet-state64.js';
import {createNativePetState66} from '../../web/petz/native-pet-state66.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

// State64 575cc0 (sprayed) and State66 575f00 (painted): virtual order, manager
// enable/end phases, the float32 fuzz ramp and the completed-script counters.
function fixture(kind,{pop=0,mask=0,flag=0}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
 const model=heap.hostServices.allocateNativePetConstruction(0x1e270),dw=(o,v)=>{const b=heap.bytes(model,o,4);const d=new DataView(b.buffer,b.byteOffset,4);if(v===undefined)return d.getInt32(0,true);d.setInt32(0,v,true);};
 dw(8,2);dw(0x10,1);dw(0xc,2);dw(0x74,0);dw(0x78,19);dw(0x7c,0);
 const manager={field0:{address:0x5bf1ec},flag20:1,field14:[{flag138:0,field4:-1}]};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager,field3080:{fieldc:{field184:model}},field4b1c:{},field4b30:412,field4b68:0,flag4b88:flag,flag4912:flag}};
 const api=kind===64?createNativePetState64({invokeNativeState64Virtual:(a,t,slot,...args)=>{events.push([slot,...args.map(x=>typeof x==='object'?'obj':x)]);if(slot===0x4a0){args[0].field0=mask;return pop;}if(slot===0x5c4)return api.resetFuzz(a);}})
  :createNativePetState66({callNativePetManagerVirtual:(m,slot,...args)=>events.push(['m',slot,...args]),invokeNativeState66Virtual:(a,t,slot,...args)=>{events.push([slot,...args.map(x=>typeof x==='object'?'obj':x)]);if(slot===0x4a0){args[0].field0=mask;return pop;}}});
 return{heap,model,dw,manager,actor,s:actor.execution,events,api};
}
test('state64 entry disables the goal manager before resetting, gazing and requesting +4b30',()=>{
 const f=fixture(64);f.manager.flag20=1;f.api.execute(f.actor,1,0);
 assert.deepEqual(f.events.slice(0,5),[[0x84,2,5],[0xbc],[0xdc,1,'obj',0,2500,0],[0x8b8,412],[0x4a0,'obj']]);assert.equal(f.manager.flag20,0);
});
test('state64 exit re-enables only a disabled manager, then resets fuzz through +5c4',()=>{
 const f=fixture(64);f.manager.flag20=0;f.manager.field14=[{flag138:0,field4:-1}];f.dw(0x1da70,9);f.api.execute(f.actor,0,1);
 assert.equal(f.manager.flag20,1);assert.deepEqual(f.events.at(-1),[0x5c4]);assert.equal(f.dw(0x1da70),0);
});
test('state64 fuzz ramp rises by trunc(n*3.333) and falls by 10-trunc((n-3)*1.667), skipping type19/20 balls',()=>{
 const values=[];for(let count=0;count<9;count++){const f=fixture(64,{flag:1});f.s.field4b68=count;f.api.execute(f.actor,0,0);values.push(f.dw(0x1da70));assert.equal(f.dw(0x1da74),0);assert.equal(f.s.field4b68,count+1);}
 assert.deepEqual(values,[0,3,6,9,9,7,6,4,2]);
 const nine=fixture(64,{flag:1});nine.s.field4b68=9;nine.api.execute(nine.actor,0,0);assert.ok(nine.events.some(e=>e[0]===0x5c4));assert.equal(nine.s.field4b68,9);
 const five=fixture(64,{flag:1});five.s.field4b68=4;five.api.execute(five.actor,0,0);assert.ok(five.events.some(e=>e[0]===0x3a0&&e[1]===100&&e[2]===666));
});
test('state64 completed script re-enables the manager; a pending script does not',()=>{
 for(const [pop,mask,enabled] of[[0,1,1],[1,1,0],[0,0,0]]){const f=fixture(64,{pop,mask});f.manager.flag20=0;f.manager.field14=[{flag138:0,field4:-1}];f.api.execute(f.actor,0,0);assert.equal(f.manager.flag20,enabled);}
});
test('state66 chooses action377 or378 by +4912 and ends the goal with3 after the third completed script',()=>{
 for(const flag of[0,1]){const f=fixture(66,{flag});f.api.execute(f.actor,1,0);assert.deepEqual(f.events[0],[0x8b8,flag?377:378]);if(flag)assert.deepEqual(f.events.slice(1,3),[[0x84,0,5],[0x8b8,377]]);}
 const exit=fixture(66);exit.api.execute(exit.actor,0,1);assert.deepEqual(exit.events,[]);
 const f=fixture(66,{mask:1});f.s.field4b68=1;f.api.execute(f.actor,0,0);assert.equal(f.s.field4b68,2);assert.deepEqual(f.events.at(-1),[0x8b8,378]);
 f.events.length=0;f.api.execute(f.actor,0,0);assert.equal(f.s.field4b68,3);assert.deepEqual(f.events.at(-1),['m',0x5c,3]);
});
