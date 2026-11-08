import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyLogicalResidents,createLogicalResidentObserver} from './native-logical-residency-fixture.mjs';
function fixture(){
 const area={},other={},mother={},baby={},rows=new Map();
 const make=id=>({id,live:true,host:area,ownHost:{},carrier:null,carried:null,holder:null,state:1,ownUpdates:id*10});
 rows.set(mother,make(100));rows.set(baby,make(101));
 const actors=[mother,baby],expected=actors.map(actor=>({actor,id:rows.get(actor).id}));
 const run=()=>classifyLogicalResidents({actors,area,expected,read:a=>rows.get(a)});
 const carry=()=>{const m=rows.get(mother),b=rows.get(baby);m.carried=baby;b.carrier=mother;b.holder=mother;b.host=m.ownHost;b.state=9;};
 return{area,other,mother,baby,rows,actors,expected,run,carry};
}
test('direct and carried family members remain distinct and preserve per-actor update counters',()=>{
 const f=fixture();assert.deepEqual(f.run().mix,{direct:2,held:0});f.carry();
 for(const row of f.rows.values())Object.freeze(row);
 const before=JSON.stringify([...f.rows.values()]);const r=f.run();assert.equal(r.valid,true);assert.deepEqual(r.mix,{direct:1,held:1});
 assert.deepEqual(r.members.find(x=>x.id===101),{id:101,mode:'held',carrierId:100,depth:1,state:9,ownUpdates:1010});
 assert.equal(JSON.stringify([...f.rows.values()]),before);
});
test('State9 or biological family ID alone cannot establish logical residency',()=>{
 const f=fixture(),b=f.rows.get(f.baby);b.state=9;b.host=f.other;b.biologicalMother=100;
 assert.equal(f.run().valid,false);assert.match(f.run().failures[0].reason,/detached/);
});
test('held child requires all three actual carry/holder/Host relationships',()=>{
 for(const change of [f=>f.rows.get(f.mother).carried=null,f=>f.rows.get(f.baby).holder={},f=>f.rows.get(f.baby).host={}]){
  const f=fixture();f.carry();change(f);assert.equal(f.run().valid,false);
 }
});
test('out-of-room carrier, arrival/departure and retired actors are rejected',()=>{
 for(const change of [f=>f.rows.get(f.mother).host=f.other,f=>f.rows.get(f.mother).state=13,f=>f.rows.get(f.baby).live=false]){
  const f=fixture();f.carry();change(f);assert.equal(f.run().valid,false);
 }
});
test('deleted or detached expected actor is rejected without dereferencing an unregistered identity',()=>{
 const f=fixture();f.carry();f.actors.splice(1,1);f.rows.delete(f.baby);
 assert.equal(f.run().valid,false);
 const g=fixture();g.rows.get(g.baby).host=null;assert.equal(g.run().valid,false);
});
test('same-ID replacement does not substitute for the captured live actor',()=>{
 const f=fixture(),replacement={};f.rows.set(replacement,{...f.rows.get(f.baby)});f.actors[1]=replacement;
 const r=f.run();assert.equal(r.valid,false);assert.deepEqual(r.unexpected,[101]);
});
test('carrier cycles terminate and reject rather than treating registration as room membership',()=>{
 const f=fixture(),m=f.rows.get(f.mother),b=f.rows.get(f.baby);f.carry();
 m.host=b.ownHost;m.carrier=f.baby;m.holder=f.baby;b.carried=f.mother;
 const r=f.run();assert.equal(r.valid,false);assert.ok(r.failures.every(x=>x.reason==='carrier-cycle'));
});
test('additional logical residents reject the sample; unrelated off-room actors do not',()=>{
 const f=fixture(),extra={};f.rows.set(extra,{id:102,live:true,host:f.other,ownHost:{},carrier:null,carried:null,holder:null,state:1,ownUpdates:3});f.actors.push(extra);
 assert.equal(f.run().valid,true);f.rows.get(extra).host=f.area;assert.equal(f.run().valid,false);
});
test('stale carried-child reference rejects even an otherwise direct resident parent',()=>{
 const f=fixture();f.rows.get(f.mother).carried={};assert.equal(f.run().valid,false);
});
test('runtime adapter uses exact native fields, rejects freed allocations and room travel',()=>{
 const area={},other={},table={},freed=new Set();
 const make=id=>({execution:{field0:table,field3694:id,flag1c8:0,field3b58:{fieldc:area},field3430:{},field3ed8:{fieldc:null},field3ee8:{fieldc:null},field3c2c:{fieldc:null},field3d04:1,field3e1c:77}});
 const mother=make(7),child=make(8),m=mother.execution,c=child.execution;
 c.field3b58.fieldc=m.field3430;c.field3ed8.fieldc=mother;c.field3c2c.fieldc=mother;c.field3d04=9;m.field3ee8.fieldc=child;
 const world={global66a820:area},manager={actors:[mother,child],actorCount:2};
 const R={owners:{world,manager,heap:{bytes(a){if(freed.has(a))throw Error('freed');return new Uint8Array(1);}}}};
 const observer=createLogicalResidentObserver(R,[7,8],t=>t===table);
 assert.equal(observer.snapshot().valid,true);assert.equal(observer.snapshot().members[1].ownUpdates,77);
 freed.add(child);assert.equal(observer.snapshot().valid,false);freed.clear();
 world.global66a820=other;assert.equal(observer.snapshot().failures[0].reason,'current-area-changed');
});

test('extra direct arrivals and malformed current-room Host chains reject workload',()=>{
 for(const state of [13,15,16]){
  const f=fixture(),extra={};f.rows.set(extra,{...f.rows.get(f.baby),id:102,state,carrier:{},holder:{}});f.actors.push(extra);
  const r=f.run();assert.equal(r.valid,false);assert.deepEqual(r.unexpected,[102]);
 }
 const f=fixture(),extra={};f.rows.set(extra,{...f.rows.get(f.baby),id:102,state:15,host:f.rows.get(f.mother).ownHost,carrier:null,holder:null});f.actors.push(extra);
 assert.deepEqual(f.run().unexpected,[102]);
});
