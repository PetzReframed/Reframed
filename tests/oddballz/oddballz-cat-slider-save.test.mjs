//10c0:257d only: fixed15 slider getters followed by1118:2812 writes.
//1913's selected-slot guard, learning/body saves and profile storage are separate.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
const api=()=>import('../../web/oddballz/cat-sliders.js');
function bank(){const result=createOddballzCatSliderBank(()=>assert.fail('saving must not read the clock'));for(let i=0;i<15;i++)result[i].setValue(i+11);return result;}
const diagnostic=()=>assert.fail('unexpected invalid-slot diagnostic');

test('slider save writes all15 current values to IDs6 through20 without configuring or updating owners',async()=>{
 const {saveOddballzCatSliderValues:save}=await api(),owners=bank(),before=owners.map(s=>({...s})),writes=[];
 save(owners,{tray:2,slot:3,writeProfileInt(...args){writes.push(args);},onInvalidProfileSlot:diagnostic});
 assert.deepEqual(writes,Array.from({length:15},(_,i)=>[i+6,i+11,2,3]));
 for(let i=0;i<15;i++)assert.deepEqual(owners[i],before[i]);
});

test('each save captures slot then tray before its value getter and observes callback changes on the next row',async()=>{
 const {saveOddballzCatSliderValues:save}=await api(),owners=bank(),events=[];let tray=1,slot=2;
 for(let i=0;i<15;i++)Object.defineProperty(owners[i],'value',{get(){events.push(['value',i]);if(i===0){tray=3;slot=4;}return i+11;}});
 const context={get slot(){events.push(['slot',slot]);return slot;},get tray(){events.push(['tray',tray]);return tray;},
  writeProfileInt(...args){events.push(['write',...args]);if(args[0]===6){tray=5;slot=6;}},onInvalidProfileSlot:diagnostic};
 save(owners,context);
 assert.deepEqual(events,Array.from({length:15},(_,i)=>[
  ['slot',i===0?2:6],['tray',i===0?1:5],['value',i],['write',i+6,i+11,i===0?1:5,i===0?2:6]]).flat());
});

test('direct257d calls with negative slots still read each slider and diagnose each write rather than applying1913 guard',async()=>{
 const {saveOddballzCatSliderValues:save}=await api();
 for(const [tray,slot]of [[-1,0],[0,-1],[-2,0],[0,-2]]){
  const owners=bank(),events=[];
  for(let i=0;i<15;i++)Object.defineProperty(owners[i],'value',{get(){events.push(['value',i]);return i;}});
  save(owners,{tray,slot,writeProfileInt(){assert.fail('negative slots cannot write');},onInvalidProfileSlot(){events.push(['diagnostic']);}});
  assert.deepEqual(events,Array.from({length:15},(_,i)=>[['value',i],['diagnostic']]).flat());
 }
});

test('an invalid-slot diagnostic may change live selection for the following row',async()=>{
 const {saveOddballzCatSliderValues:save}=await api(),owners=bank(),events=[];
 const context={tray:-2,slot:0,writeProfileInt(...args){events.push(['write',...args]);},
  onInvalidProfileSlot(){events.push(['diagnostic']);context.tray=4;context.slot=5;}};
 save(owners,context);
 assert.deepEqual(events,[['diagnostic'],...Array.from({length:14},(_,i)=>['write',i+7,i+12,4,5])]);
});

test('writer failure propagates unchanged after prior writes and prevents subsequent value reads',async()=>{
 const {saveOddballzCatSliderValues:save}=await api(),owners=bank(),events=[],failure=Error('write failed');
 for(let i=0;i<15;i++)Object.defineProperty(owners[i],'value',{get(){events.push(['value',i]);return i;}});
 assert.throws(()=>save(owners,{tray:0,slot:0,onInvalidProfileSlot:diagnostic,
  writeProfileInt(id,value){events.push(['write',id,value]);if(id===8)throw failure;}}),error=>error===failure);
 assert.deepEqual(events,[['value',0],['write',6,0],['value',1],['write',7,1],['value',2],['write',8,2]]);
});

test('value getter failure occurs after slot capture and prevents that row write',async()=>{
 const {saveOddballzCatSliderValues:save}=await api(),owners=bank(),events=[],failure=Error('value failed');
 Object.defineProperty(owners[0],'value',{get(){events.push(['value']);throw failure;}});
 assert.throws(()=>save(owners,{get slot(){events.push(['slot']);return 3;},get tray(){events.push(['tray']);return 2;},
  writeProfileInt(){assert.fail('getter failed');},onInvalidProfileSlot:diagnostic}),error=>error===failure);
 assert.deepEqual(events,[['slot'],['tray'],['value']]);
});

test('save narrows signedWORD operands and ignores an owner appended during the first value read',async()=>{
 const {saveOddballzCatSliderValues:save}=await api(),owners=bank(),writes=[];
 const extra={get value(){assert.fail('native embedded bank ends at15');}};
 Object.defineProperty(owners[0],'value',{get(){owners.push(extra);return 0x18000;}});
 Object.defineProperty(owners[1],'value',{get(){return 0x1ffff;}});
 save(owners,{tray:0x10002,slot:0x10003,writeProfileInt(...args){writes.push(args);},onInvalidProfileSlot:diagnostic});
 assert.equal(owners.length,16);assert.equal(owners[15],extra);
 assert.deepEqual(writes,Array.from({length:15},(_,i)=>[i+6,i===0?-32768:i===1?-1:i+11,2,3]));
});

test('missing or noninteger selection fails before any value read or profile write',async()=>{
 const {saveOddballzCatSliderValues:save}=await api();
 for(const [tray,slot]of [[undefined,0],[0,undefined],[0,0.5],[NaN,0]]){
  const owners=bank(),events=[];
  Object.defineProperty(owners[0],'value',{get(){events.push('value');return 50;}});
  assert.throws(()=>save(owners,{get slot(){events.push('slot');return slot;},get tray(){events.push('tray');return tray;},
   writeProfileInt(){events.push('write');},onInvalidProfileSlot(){events.push('diagnostic');}}),
  error=>error.name==='Error'&&/selection/i.test(error.message));
  assert.deepEqual(events,['slot','tray']);
 }
});
