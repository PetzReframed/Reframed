import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCheatOptions,runBrowserCheatOperation} from '../web/browser-cheat-options.js';
function fixture(){
 const calls=[],state={state:'initialized',phase:2},rows=[{id:'pet-1',name:'Mittens'}],gates={allowed:true,busy:false};
 const inventory={snapshot:()=>({toys:{available:8,total:110}}),apply:r=>{calls.push(['inventory',r]);return 'Toys unlocked.';}},pets={snapshot:()=>rows,apply:r=>{calls.push(['pet',r]);return 'Pet updated.';}};
 const boundary={run:async operation=>{calls.push('enter');try{return await operation();}finally{calls.push('leave');}}};
 const api=createBrowserCheatOptions({runtimeSnapshot:()=>state,isBusy:()=>gates.busy,allowed:()=>gates.allowed,run:op=>boundary.run(op),inventory,pets,commit:()=>calls.push('commit')});
 return{api,state,rows,calls,gates,boundary,pets,inventory};
}
test('cheat snapshots are detached and do not mutate; inventory commits inside the exclusive boundary',async()=>{
 const f=fixture(),snapshot=await f.api.snapshot();snapshot.pets[0].name='Changed';assert.equal(f.rows[0].name,'Mittens');assert.deepEqual(f.calls,['enter','leave']);
 f.calls.length=0;const result=await f.api.apply({action:'unlock-toys'});assert.equal(result.message,'Toys unlocked.');assert.deepEqual(f.calls,['enter',['inventory',{action:'unlock-toys'}],'commit','leave']);
 f.calls.length=0;await f.api.apply({action:'heal',petId:'pet-1'});assert.deepEqual(f.calls,['enter',['pet',{action:'heal',petId:'pet-1'}],'leave']);
});
test('deployment, busy and inactive game gates prevent mutations',async()=>{
 const f=fixture();f.gates.allowed=false;await assert.rejects(f.api.apply({action:'unlock-rooms'}),/disabled/);f.gates.allowed=true;f.gates.busy=true;await assert.rejects(f.api.snapshot(),/busy/);assert.deepEqual(f.calls,[]);
 f.gates.busy=false;f.state.state='closed';const status=await f.api.snapshot();assert.equal(status.ready,false);assert.deepEqual(status.pets,[]);await assert.rejects(f.api.apply({action:'heal',petId:'pet-1'}),/Start the game/);assert.ok(!f.calls.some(Array.isArray));
});
test('invalid or ambiguous action arguments never enter the runtime',()=>{
 const f=fixture();for(const request of[null,[],{}, {action:'execute'}, {action:'heal'}, {action:'heal',petId:1}, {action:'unlock-toys',petId:'pet-1'}, {action:'set-age',petId:'pet-1',value:1.5}, {action:'set-age',petId:'pet-1',value:Infinity}])assert.throws(()=>f.api.apply(request),TypeError);assert.deepEqual(f.calls,[]);
});
test('queued requests copy their target, reject overlapping actions and recheck live readiness',async()=>{
 const f=fixture();let release;f.boundary.run=op=>new Promise(resolve=>{release=()=>resolve(op());});const request={action:'set-age',petId:'pet-1',value:10},first=f.api.apply(request);request.petId='pet-2';request.value=20;
 await assert.rejects(f.api.apply({action:'unlock-toys'}),/busy/);release();await first;assert.deepEqual(f.calls,[['pet',{action:'set-age',petId:'pet-1',value:10}]]);
 const second=f.api.apply({action:'heal',petId:'pet-1'});f.state.state='closing';release();await assert.rejects(second,/Start the game/);assert.equal(f.calls.length,1);
});
test('failed mutations and failed commits release the action gate and report failure',async()=>{
 const f=fixture();f.pets.apply=()=>{throw Error('Pet is no longer available.');};await assert.rejects(f.api.apply({action:'heal',petId:'pet-1'}),/no longer available/);assert.equal((await f.api.snapshot()).ready,true);
 const api=createBrowserCheatOptions({runtimeSnapshot:()=>f.state,run:op=>op(),inventory:f.inventory,pets:f.pets,commit:()=>{throw Error('Storage full');}});await assert.rejects(api.apply({action:'unlock-toys'}),/Storage full/);assert.equal((await api.snapshot()).ready,true);
});
test('retained native failures fail the runtime before releasing the boundary; validation errors remain recoverable',async()=>{
 for(const frames of [0,2]){
  const failure=Error('cheat operation failed'),events=[];let held=true;
  try{await assert.rejects(runBrowserCheatOperation(async()=>{throw failure;},{stackDiagnostics:()=>({frames}),onFailure:error=>{assert.equal(held,true);assert.equal(error,failure);events.push('failed');}}),e=>e===failure);}
  finally{held=false;events.push('released');}
  assert.deepEqual(events,frames?['failed','released']:['released']);
 }
});
