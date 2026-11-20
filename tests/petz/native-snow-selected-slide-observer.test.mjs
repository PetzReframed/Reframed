import test from 'node:test';import assert from 'node:assert/strict';
import{createProbe,syncProbe,taskProbe}from'./native-snow-selected-slide-observer.mjs';
test('sync recorder forwards exact return and native fault once without marking fault complete',()=>{const p=createProbe({}, {}, {}),result={},error={nativeCode:1};let calls=0;assert.equal(syncProbe(p,'x',()=>0,()=>{calls++;return result;}),result);assert.equal(calls,1);assert.throws(()=>syncProbe(p,'x',()=>0,()=>{calls++;throw error;}),e=>e===error);assert.equal(calls,2);assert.equal(p.rows[1].completed,false);assert.deepEqual(p.depth,[]);});
test('metadata failure and cap overflow still delegate original body once',()=>{const p=createProbe({}, {}, {},{limit:1});let n=0;assert.equal(syncProbe(p,'x',()=>{throw Error('metadata');},()=>++n),1);assert.ok(p.error);syncProbe(p,'x',()=>0,()=>++n);assert.equal(syncProbe(p,'x',()=>0,()=>++n),3);assert.ok(p.overflow);});
test('generator next throw return and nested calls preserve original finally and no abandoned success',()=>{const p=createProbe({}, {}, {}),error={nativeCode:7};let finished=0;function* body(){try{yield{kind:'original'};return 42;}finally{finished++;}}const a=taskProbe(p,'a',()=>0,body);assert.deepEqual(a.next(),{value:{kind:'original'},done:false});assert.equal(a.next().value,42);const b=taskProbe(p,'b',()=>0,body);b.next();assert.throws(()=>b.throw(error),e=>e===error);const c=taskProbe(p,'c',()=>0,body);c.next();assert.deepEqual(c.return(9),{value:9,done:true});assert.equal(finished,3);assert.deepEqual(p.rows.map(r=>r.completed),[true,false,false]);assert.deepEqual(p.depth,[]);});
import {completedEpisode} from './native-snow-selected-slide-observer.mjs';
function successfulTrace(){const p=createProbe({}, {}, {execution:{field3c60:55}});p.episodes=[{generation:1,request:1,producer:1,delivery:1,outcome:'terminal',terminalCompleted:true}];p.episode=p.episodes[0];p.producers=[{id:1,completed:true}];p.deliveries=[{id:1,producer:1,dispatched:true}];p.requests=[{id:1,delivery:1,completed:true}];p.rows=[
 {id:1,kind:'goal',completed:true,input:{status:0},output:{generation:1,action:460,plan:55}},
 {id:2,kind:'state',completed:true,input:{generation:1,state:88,registeredState:88,cues:1<<27,sliding:0},output:{sliding:1,speed:9}},
 {id:3,kind:'state',completed:true,input:{generation:1,state:88,registeredState:88,sliding:1,speed:9,rect:[0,0,10,10]},output:{speed:8,rect:[1,0,11,10]}},
 {id:4,kind:'plan',completed:true,input:{phase:8,generation:1}},
 {id:5,parent:4,kind:'owner',completed:true,input:{generation:1,slot:0x8a8,args:['utility','empty',1,0]}},
 {id:6,parent:4,kind:'manager',completed:true,input:{generation:1,slot:0x54,terminal:true}},
 {id:7,parent:2,kind:'exit-test',completed:true,input:{generation:1,reason:'cue27',value:true}}
 ];return p;}
test('natural terminal action launch movement and effects cannot satisfy selected-only acceptance',()=>{assert.equal(completedEpisode(successfulTrace()),false);for(const alter of[
 p=>p.rows[0].output.action=459,p=>p.rows[6].input.value=false,p=>p.rows[1].input.state=35,p=>p.rows[2].output.rect=[0,0,10,10],p=>p.rows[3].completed=false,p=>p.rows[4].parent=1,p=>p.rows[4].input.generation=2,p=>p.rows[5].completed=false,p=>p.episodes[0].outcome='deleted/recreated',p=>p.requests[0].completed=false,p=>p.error='metadata',p=>p.nativeFault='native execution failed',p=>p.overflow=true
 ]){const p=successfulTrace();alter(p);assert.equal(completedEpisode(p),false);}});

test('natural generations remain ineligible even with all same-generation terminal evidence',()=>{
 const p=successfulTrace();p.episodes[0].outcome='duplicate replaced';p.episodes.push({generation:2,request:2,producer:2,delivery:2,outcome:'terminal',terminalCompleted:true});p.requests.push({id:2,delivery:2,completed:true});p.producers.push({id:2,completed:true});p.deliveries.push({id:2,producer:2,dispatched:true});
 for(const r of p.rows.filter(r=>['plan','owner','manager'].includes(r.kind)))r.input.generation=2;
 assert.equal(completedEpisode(p),false);
 // Even complete natural B evidence is ineligible without the single controlled selection.
 p.rows[0].output.generation=2;p.rows[1].input.generation=2;p.rows[2].input.generation=2;p.rows[6].input.generation=2;assert.equal(completedEpisode(p),false);
 p.requests[1].completed=false;assert.equal(completedEpisode(p),false);
});

import {exitValue,exitTask} from './native-snow-selected-slide-observer.mjs';
test('exit scalar capture preserves values and scoped owner; faults or caps cannot suppress native delegation',()=>{
 const w={},a={},p=globalThis.__snowSlideProbe=createProbe(w,a,{});let calls=0;
 try{assert.equal(exitValue(w,a,'zero',0),0);assert.equal(exitValue({},a,'foreign',1),1);assert.equal(p.rows.length,1);
  p.limit=1;const iterator=exitTask(w,a,'floor',(function*(){calls++;return 17;})());assert.deepEqual(iterator.next(),{value:17,done:true});assert.equal(calls,1);assert.equal(p.overflow,true);
  p.limit=20;Object.defineProperty(p,'shell',{get(){throw Error('metadata');}});assert.equal(exitValue(w,a,'script',false),false);assert.match(p.error,/metadata/);
  const next=exitTask(w,a,'script',(function*(){calls++;return 18;})());assert.deepEqual(next.next(),{value:18,done:true});assert.equal(calls,2);
 }finally{delete globalThis.__snowSlideProbe;}
});
