import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserPetAutosave} from '../../web/petz/browser-pet-autosave.js';
import {createBrowserPetAutosaveSettings} from '../../web/petz/browser-pet-autosave-settings.js';

function fixture(options={}){
 let time=0,safe=true,calls=0,ticks=42;const events=[],settings=createBrowserPetAutosaveSettings();
 const owner=createBrowserPetAutosave({settings,now:()=>time,tick:()=>ticks,canSave:()=>safe,runWhenIdle:f=>f(),save:async()=>{calls++;return{saved:1,failed:0,error:null};},onStatus:s=>events.push(s),...options});
 return{owner,settings,events,get calls(){return calls;},at:n=>{time=n;},safe:value=>{safe=value;},tick:n=>{ticks=n;}};
}
test('one-minute default uses elapsed time, coalesces attempts, and records completed save duration',async()=>{
 let done;const f=fixture({save:()=>new Promise(resolve=>{done=resolve;})});f.owner.poll();assert.equal(f.owner.snapshot().nextDueAt-f.owner.snapshot().armedAt,60000);f.at(59999);assert.equal(f.owner.poll(),null);
 f.at(60000);const pending=f.owner.poll();assert.equal(f.owner.poll(),pending);assert.equal(f.owner.snapshot().attempts,1);
 f.at(60035);done({saved:2,failed:0,error:null});await pending;
 assert.equal(f.owner.snapshot().durationMs,35);assert.equal(f.owner.snapshot().saved,2);assert.equal(f.owner.snapshot().completed,1);
 assert.deepEqual([f.owner.snapshot().tickBefore,f.owner.snapshot().tickAfter],[42,42]);f.at(120034);assert.equal(f.owner.poll(),null);f.owner.dispose();
});
test('paused, held-input and modal safe-point gates retain one due request without attempting saves',async()=>{
 const f=fixture();f.owner.poll();f.safe(false);f.at(120000);for(let i=0;i<20;i++)assert.equal(f.owner.poll(),null);
 assert.equal(f.calls,0);f.safe(true);await f.owner.poll();assert.equal(f.calls,1);assert.equal(f.owner.poll(),null);f.owner.dispose();
});
test('queued work rechecks disable and disposal before invoking native save',async()=>{
 for(const cancel of['disable','dispose','unsafe']){
  let run,release;const f=fixture({runWhenIdle:operation=>new Promise(resolve=>{run=operation;release=resolve;})});f.owner.poll();f.at(60000);const pending=f.owner.poll();
  if(cancel==='disable')f.settings.update({enabled:false});else if(cancel==='dispose')f.owner.dispose();else f.safe(false);
  release(await run());await pending;assert.equal(f.calls,0);assert.equal(f.owner.snapshot().attempts,0);f.owner.dispose();
 }
});
test('partial save failures remain visible and suppress unattended retries until recovery',async()=>{
 const f=fixture({save:async()=>({saved:1,failed:1,error:'quota'})});f.owner.poll();f.at(60000);await f.owner.poll();
 assert.equal(f.owner.snapshot().state,'failed');assert.equal(f.owner.snapshot().completed,0);assert.equal(f.owner.snapshot().saved,1);
 f.at(600000);assert.equal(f.owner.poll(),null);f.owner.manualSaved({saved:0,cancelled:1});assert.equal(f.owner.poll(),null);
 f.owner.manualSaved({saved:2,cancelled:0});assert.equal(f.owner.snapshot().error,null);f.at(660000);await f.owner.poll();assert.equal(f.owner.snapshot().attempts,2);f.owner.dispose();
});
test('an exception is reported once and a changed setting allows a later attempt',async()=>{
 const f=fixture({save:async()=>{throw Error('storage unavailable');}});f.owner.poll();f.at(60000);await f.owner.poll();
 assert.equal(f.owner.snapshot().error,'storage unavailable');f.at(120000);assert.equal(f.owner.poll(),null);
 f.settings.update({intervalSeconds:120});f.at(239999);assert.equal(f.owner.poll(),null);f.at(240000);await f.owner.poll();assert.equal(f.owner.snapshot().attempts,2);f.owner.dispose();
});
test('manual success resets the deadline and settings changes do not create timers',async()=>{
 const f=fixture();f.owner.poll();f.at(59000);f.owner.manualSaved({saved:1,cancelled:0});f.at(60000);assert.equal(f.owner.poll(),null);
 f.settings.update({intervalSeconds:30});f.at(89999);assert.equal(f.owner.poll(),null);f.at(90000);await f.owner.poll();assert.equal(f.calls,1);
 f.owner.dispose();f.at(1000000);assert.equal(f.owner.poll(),null);
});
test('a leave request makes the save due at once and the next poll runs it at the safe boundary',async()=>{
 const f=fixture();f.owner.poll();f.at(20000);assert.equal(f.owner.poll(),null);
 assert.equal(f.owner.requestNow(),true);assert.equal(f.owner.snapshot().nextDueAt,20000);assert.equal(f.calls,0,'the request itself saves nothing');
 await f.owner.poll();assert.equal(f.calls,1);assert.equal(f.owner.snapshot().state,'saved');
 assert.equal(f.owner.snapshot().nextDueAt,80000,'the ordinary interval follows the leave save');
 f.at(79999);assert.equal(f.owner.poll(),null);f.at(80000);await f.owner.poll();assert.equal(f.calls,2);f.owner.dispose();
});
test('a hidden and shown flicker saves once: a running save, a waiting request and a recent save refuse another',async()=>{
 let done;const f=fixture({save:()=>new Promise(resolve=>{done=resolve;})});f.owner.poll();f.at(30000);
 assert.equal(f.owner.requestNow(),true);assert.equal(f.owner.requestNow(),false,'one request waits');
 const pending=f.owner.poll();assert.equal(f.owner.requestNow(),false,'a save is running');assert.equal(f.owner.requestNow(false),false);
 f.at(30010);done({saved:1,failed:0,error:null});await pending;assert.equal(f.owner.snapshot().attempts,1);
 for(const at of[30011,32000,35009]){f.at(at);assert.equal(f.owner.requestNow(false),false);assert.equal(f.owner.requestNow(),false,'within the gap after a save');assert.equal(f.owner.poll(),null);}
 assert.equal(f.owner.snapshot().nextDueAt,90010);assert.equal(f.owner.snapshot().attempts,1);
 f.at(35010);assert.equal(f.owner.requestNow(),true);f.owner.dispose();
});
test('a leave request waits for a safe point while hidden and is withdrawn when the page is shown again',async()=>{
 const f=fixture();f.owner.poll();f.at(20000);f.safe(false);
 assert.equal(f.owner.requestNow(),true);for(let i=0;i<5;i++)assert.equal(f.owner.poll(),null);assert.equal(f.calls,0);
 assert.equal(f.owner.requestNow(false),false);assert.equal(f.owner.snapshot().nextDueAt,60000,'the deadline it replaced is back');
 f.safe(true);assert.equal(f.owner.poll(),null);assert.equal(f.calls,0,'shown again: the ordinary interval');
 f.at(25000);f.safe(false);assert.equal(f.owner.requestNow(),true);f.at(26000);f.safe(true);await f.owner.poll();assert.equal(f.calls,1,'still hidden: saved at the first safe point');
 assert.equal(f.owner.requestNow(false),false);assert.equal(f.owner.snapshot().nextDueAt,86000,'a served request leaves nothing to withdraw');f.owner.dispose();
});
test('a leave request is refused while autosaving is off, after disposal, and gives a failed save one new attempt',async()=>{
 const off=fixture();off.settings.update({enabled:false});off.at(20000);assert.equal(off.owner.requestNow(),false);assert.equal(off.owner.poll(),null);assert.equal(off.calls,0);
 off.owner.dispose();off.settings.update({enabled:true});assert.equal(off.owner.requestNow(),false);
 let fail=true;const f=fixture({save:async()=>fail?{saved:0,failed:1,error:'quota'}:{saved:1,failed:0,error:null}});f.owner.poll();f.at(60000);await f.owner.poll();
 assert.equal(f.owner.snapshot().state,'failed');f.at(200000);assert.equal(f.owner.poll(),null,'no unattended retry');
 assert.equal(f.owner.requestNow(),true);assert.equal(f.owner.requestNow(false),false);assert.equal(f.owner.poll(),null,'withdrawn: still held back');
 fail=false;assert.equal(f.owner.requestNow(),true);await f.owner.poll();assert.equal(f.owner.snapshot().state,'saved');assert.equal(f.owner.snapshot().attempts,2);f.owner.dispose();
});
