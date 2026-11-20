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
