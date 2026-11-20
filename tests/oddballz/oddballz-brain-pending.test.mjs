//1120:1e33/1f99/1faa; synthetic learned-pattern tables, not original scripts.
//Original defaults have25 inactive [-1,100,-1,...] templates. This component
//does not load learned files, learn new patterns or dispatch Cat events.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzBrain} from '../../web/oddballz/brain.js';
const put=(bytes,word,value)=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).setInt16(word*2,value,true);
function defaults(){
 const tables={events:new Uint8Array(3960),responses:new Uint8Array(716),groups:new Uint8Array(600)};
 for(let row=0;row<25;row++)for(let word=0;word<12;word++)put(tables.groups,row*12+word,word===1?100:-1);
 return tables;
}
function group(tables,row,response,strength,pairs){
 put(tables.groups,row*12,response);put(tables.groups,row*12+1,strength);
 pairs.forEach(([event,detail],i)=>{put(tables.groups,row*12+2+i*2,event);put(tables.groups,row*12+3+i*2,detail);});
}
const create=(data=defaults())=>createOddballzBrain(data,{next(){assert.fail('pending patterns must not use RNG');}});
const words=value=>Array.from(value);
const pending=(response,strength,secondaryResponse)=>[0,-2,response,strength,secondaryResponse,100,undefined];
const empty=[0,-1,-1,-1,-1,-1,undefined];
const five=[[5,50],[4,40],[3,30],[2,20],[1,10]];
const firstFour=brain=>{for(let i=1;i<5;i++)assert.equal(brain.recordEvent(i,i*10),0);};

test('empty consumption returns six initialized words plus unknown padding and independent packets',()=>{
 const brain=create(),a=brain.takePending(),b=brain.takePending();
 assert.deepEqual(words(a),empty);assert.deepEqual(words(b),empty);assert.notEqual(a,b);
 a[0]=22;a[6]=91;assert.deepEqual(words(brain.takePending()),empty);assert.equal(brain.pendingCount,0);
});

test('recording shifts exactly five recent WORD pairs without weighted-selection or history work',()=>{
 const brain=create(),owners=brain.recent.slice(),history=brain.history.map(words);
 for(let i=1;i<=6;i++)assert.equal(brain.recordEvent(i,i*10),0);
 assert.deepEqual(brain.recent,[[6,60],[5,50],[4,40],[3,30],[2,20]]);
 assert.ok(brain.recent.every((pair,i)=>pair===owners[i]));
 assert.equal(brain.recordEvent(65537,-65537),0);assert.deepEqual(brain.recent[0],[1,-1]);
 assert.deepEqual(brain.history.map(words),history);assert.equal(brain.lastSelected,-1);assert.equal(brain.entries[0].id,-1);
});

test('a newest-first two-pair pattern publishes its own strength/secondary response and priority100',()=>{
 const data=defaults();group(data,3,12,91,[[7,70],[8,80]]);put(data.responses,25,-8);
 const brain=create(data),history=brain.history.map(words);
 assert.equal(brain.recordEvent(8,80),0);assert.equal(brain.recordEvent(7,70),1);assert.equal(brain.pendingCount,1);
 assert.deepEqual(words(brain.takePending()),pending(12,91,-8));assert.equal(brain.pendingCount,0);
 assert.deepEqual(brain.history.map(words),history);assert.deepEqual(words(brain.takePending()),empty);
});

test('both event and detail must match; terminators inspect only the next event word',()=>{
 const data=defaults();group(data,0,6,71,[[7,70]]);put(data.groups,5,1234);
 const brain=create(data);assert.equal(brain.recordEvent(7,71),0);assert.equal(brain.pendingCount,0);
 assert.equal(brain.recordEvent(7,70),1);assert.deepEqual(words(brain.takePending()),pending(6,71,0));
});

test('the first matching group wins even when a later group has another response/strength',()=>{
 const data=defaults();group(data,2,8,11,[[7,70]]);group(data,3,9,99,[[7,70]]);
 const brain=create(data);assert.equal(brain.recordEvent(7,70),1);assert.deepEqual(words(brain.takePending()),pending(8,11,0));
});

test('nonmatches retain the pending packet, while a new match replaces the one-slot request',()=>{
 const data=defaults();group(data,0,4,41,[[1,10]]);group(data,1,5,51,[[2,20]]);
 const brain=create(data);assert.equal(brain.recordEvent(1,10),1);assert.equal(brain.recordEvent(9,90),0);
 assert.equal(brain.pendingCount,1);const first=brain.takePending();assert.deepEqual(words(first),pending(4,41,0));
 assert.equal(brain.recordEvent(1,10),1);assert.equal(brain.recordEvent(2,20),1);
 const second=brain.takePending();assert.deepEqual(words(second),pending(5,51,0));assert.deepEqual(words(first),pending(4,41,0));
 second[2]=77;brain.pendingCount=1;assert.deepEqual(words(brain.takePending()),pending(5,51,0));
});

test('reset clears count/recent but preserves pending storage; every nonzero WORD count is consumed',()=>{
 const data=defaults();group(data,0,3,55,[[4,40]]);const brain=create(data);
 assert.equal(brain.recordEvent(4,40),1);brain.reset();assert.equal(brain.pendingCount,0);
 assert.deepEqual(brain.recent,Array.from({length:5},()=>[-1,-1]));assert.deepEqual(words(brain.takePending()),empty);
 brain.pendingCount=-1;assert.deepEqual(words(brain.takePending()),pending(3,55,0));assert.equal(brain.pendingCount,0);
});

test('a five-pair group accepts only when the following row response is the next-event sentinel',()=>{
 for(const nextResponse of [-1,7]){
  const data=defaults();group(data,0,4,51,five);put(data.groups,12,nextResponse);const brain=create(data);
  firstFour(brain);assert.equal(brain.recordEvent(5,50),nextResponse===-1?1:0);
  assert.deepEqual(words(brain.takePending()),nextResponse===-1?pending(4,51,0):empty);
 }
});

for(const flag of [-1,0])test(`the last five-pair group reads initialized history word0=${flag} after the table`,()=>{
 const data=defaults();group(data,24,9,72,five);const brain=create(data);brain.history[0][0]=flag;
 firstFour(brain);assert.equal(brain.recordEvent(5,50),flag===-1?1:0);
 assert.deepEqual(words(brain.takePending()),flag===-1?pending(9,72,0):empty);
});

test('an unwritten last-group sentinel fails after recent insertion without clearing an earlier pending request',()=>{
 const data=defaults();group(data,0,3,44,[[9,90]]);group(data,24,9,72,five);const brain=create(data);
 assert.equal(brain.recordEvent(9,90),1);firstFour(brain);
 assert.throws(()=>brain.recordEvent(5,50),/uninitialized|unwritten/i);
 assert.deepEqual(brain.recent,five);assert.equal(brain.pendingCount,1);
 assert.deepEqual(words(brain.takePending()),pending(3,44,0));
});

for(const [response,secondaryResponse]of [[-1,-765],[220,-1]])test(`pending response ${response} retains native metadata indexing without special resampling`,()=>{
 const data=defaults();group(data,0,response,61,[[4,40]]);put(data.events,1979,-765);const brain=create(data);
 assert.equal(brain.recordEvent(4,40),1);assert.deepEqual(words(brain.takePending()),pending(response,61,secondaryResponse));
 assert.equal(brain.lastSelected,-1);assert.equal(brain.entries[0].id,-1);
});
