import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetzProfile,NATIVE_PETZ_PROFILE_DIALOG,NATIVE_IMPORT_CONFIRM_DIALOG} from '../../web/petz/native-petz-profile.js';
const put=(b,s)=>b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0))),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function fixture(count=2){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),rows=heap.hostServices.allocateNativePetConstruction(count*0x430);
 for(let i=0;i<count;i++)put(heap.bytes(rows,i*0x430+2,256),'Pet'+i);
 const shell={field518:{module:true},field540:{window:'main'},field550:0},life={field34:0};
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getPetLifecycleGlobals:()=>life,global66aa00:rows,global66aa04:count};
 return {heap,rows,shell,life,world,profile:createNativePetzProfile(world)};
}
test('415650 opens dialog 0xb7 with 4140d0 for an adopted index while no Shell modal is open',()=>{
 const f=fixture(),task=f.profile.runTask(1),step=task.next();
 assert.deepEqual(step.value,{kind:'dialog',module:f.shell.field518,id:0xb7,parent:f.shell.field540,procedure:NATIVE_PETZ_PROFILE_DIALOG,param:1});
 assert.equal(f.shell.field550,1);assert.equal(f.life.field34,1);assert.equal(f.world.global6587ec,0);assert.equal(f.world.global6587ed,0);
 assert.equal(task.next(1).done,true);assert.equal(f.shell.field550,0);assert.equal(f.life.field34,1);
 assert.equal(f.profile.runTask(2).next().done,true);f.shell.field550=1;assert.equal(f.profile.runTask(0).next().done,true);assert.equal(f.life.field34,1);
});
test('a pending Petz II import confirmation (LoadInfo +314 & 0xc00) opens dialog 167 (4c5980) first, owned by the main window',()=>{
 const f=fixture();new DataView(f.rows.buffer,f.rows.byteOffset+0x430+0x314,4).setUint32(0,0x401,true);new DataView(f.rows.buffer,f.rows.byteOffset+0x430+0x310,4).setInt32(0,1,true);
 const step=f.profile.runTask(1).next();assert.deepEqual([step.value.kind,step.value.id,step.value.parent,step.value.procedure],['dialog',0xa7,f.shell.field540,NATIVE_IMPORT_CONFIRM_DIALOG]);
 assert.equal(text(f.heap.bytes(f.heap.readPointer(step.value.param,0))),'Pet1');assert.equal(f.heap.bytes(step.value.param,4,1)[0],1);assert.equal(f.shell.field550,1);assert.equal(f.life.field34,1);
});
test('4e5050 copies both Case slot pets\' LoadInfo names into their actors (+3696)',()=>{
 const f=fixture(),a=f.world.allocateNativePetConstruction(0x3800),b=f.world.allocateNativePetConstruction(0x3800);put(f.heap.bytes(a,0x3696,256),'Stale name');
 f.profile.refreshCaseNames({execution:{field3da4:a,field3db8:1,field3db4:null,field3dbc:0}});assert.equal(text(f.heap.bytes(a,0x3696,256)),'Pet1');assert.equal(f.heap.bytes(b,0x3696,1)[0],0);
 f.profile.refreshCaseNames({execution:{field3da4:null,field3db8:-1,field3db4:b,field3dbc:0}});assert.equal(text(f.heap.bytes(b,0x3696,256)),'Pet0');
});
test('413f70 MatchStatus mixes the id digits with four rand() draws',()=>{
 const f=fixture(),draws=[400,800,1200,1600];f.world.nextRandom=()=>draws.shift();const out=new Uint8Array(0x200);
 f.profile.matchStatus(1010100908,out);assert.equal(text(out),'52A7-3994-6251');assert.equal(draws.length,0);
 // Zero leading digits add nothing; the walk starts at digit 2 and ends on the last digit.
 const zero=[0,0,0,0];f.world.nextRandom=()=>zero.shift();f.profile.matchStatus(5,out);assert.equal(text(out),'1111-1111-1116');
});
