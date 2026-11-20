import test from 'node:test';
import assert from 'node:assert/strict';
import {createNeglectIntervalLedger} from '../../web/petz/native-neglect-protection.js';
const day=86400;
function fixture(){
 let time=10*day,putAway=false,offline=false,active=false;
 const values=new Map(),info={},row={key:'pet',info,minimum:0};
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const options={storage,key:'test',now:()=>time*1000,snapshot:()=>[{...row,active}],policies:()=>({putAway,offline})};
 return{info,options,values,setTime:x=>time=x,policy:(p,o)=>{putAway=p;offline=o;},active:x=>active=x,make:()=>createNeglectIntervalLedger(options)};
}
for(const putAway of [false,true])for(const offline of [false,true])test(`independent put-away=${putAway} offline=${offline} credits`,()=>{
 const f=fixture();f.policy(putAway,offline);const first=f.make();first.start();
 f.setTime(12*day);first.close();f.setTime(15*day);const second=f.make();second.start();
 assert.equal(second.elapsedSeconds(f.info,10*day,12*day),putAway?0:2*day);
 assert.equal(second.elapsedSeconds(f.info,12*day,15*day),offline?0:3*day);
 assert.equal(second.elapsedSeconds(f.info,10*day,15*day),(putAway?0:2*day)+(offline?0:3*day));
});
test('active time is not put-away time; admission, toggles and refresh retain earlier credits',()=>{
 const f=fixture();f.policy(true,false);f.active(true);const api=f.make();api.start();
 f.setTime(11*day);f.active(false);api.checkpoint();
 f.setTime(12*day);f.policy(false,false);api.checkpoint();
 f.setTime(13*day);api.close();f.setTime(14*day);const loaded=f.make();loaded.start();
 assert.equal(loaded.elapsedSeconds(f.info,10*day,11*day),day,'active interval');
 assert.equal(loaded.elapsedSeconds(f.info,11*day,12*day),0,'put-away interval before toggle');
 assert.equal(loaded.elapsedSeconds(f.info,12*day,14*day),2*day,'disabled and offline intervals');
});
test('mixed timeline subtracts overlap independently on either side of a native deadline',()=>{
 const f=fixture();f.policy(true,false);const api=f.make();api.start();f.setTime(12*day);f.policy(false,false);api.checkpoint();
 f.setTime(15*day);api.tick();
 assert.equal(api.elapsedSeconds(f.info,9*day,11*day),day);
 assert.equal(api.elapsedSeconds(f.info,11*day,15*day),3*day);
 assert.equal(api.elapsedSeconds(f.info,8*day,9*day),day);
});
test('first tracking start does not invent protected history for an imported pet',()=>{
 const f=fixture();f.policy(true,true);const api=f.make();api.start();
 assert.equal(api.elapsedSeconds(f.info,day,10*day),9*day);
});
test('removed pets are dropped and expired spans are pruned without writing every tick',()=>{
 const f=fixture();f.policy(true,false);let rows=[{key:'pet',info:f.info,active:false,minimum:0}];f.options.snapshot=()=>rows;
 const api=f.make();api.start();f.setTime(11*day);api.checkpoint();
 rows=[{...rows[0],minimum:12*day}];f.setTime(12*day);api.checkpoint();
 assert.deepEqual(JSON.parse(f.values.get('test')).pets.pet.spans,[]);
 rows=[];api.checkpoint();assert.deepEqual(JSON.parse(f.values.get('test')).pets,{});
});

test('malformed persisted spans are discarded rather than credited or throwing',()=>{
 for(const spans of [null,{},[[1]],[[2,1]],[[1,4],[3,5]],[[1,'2']]]){
  const f=fixture();f.values.set('test',JSON.stringify({version:1,checkpoint:day,offline:true,pets:{pet:{spans}}}));
  const api=f.make();api.start();assert.equal(api.elapsedSeconds(f.info,day,10*day),9*day);
 }
});
