import test from 'node:test';
import assert from 'node:assert/strict';
import {createProbe} from './native-music-box-viewport-observer.mjs';
function fixture(){
 const actor={execution:{field3030:100006,field3084:2},stateMachine:{field4:123}},owner={},target={token:11},other={token:12},heap={owner:a=>{assert.equal(a,actor);return owner;},token:x=>x.token};
 const p=createProbe(actor,heap),plan={field4:110,field38:13,field34:2,field14:target};
 function complete(t=target){plan.field14=t;const row=p.begin(actor,plan);p.geometry(row,{field0:10,field4:10,field8:60,fieldc:60},{left:0,top:0,right:100,bottom:100},10,10,60,60);p.complete(row,actor,plan);return row;}
 return{p,actor,plan,target,other,complete};
}
test('matching state and plan cannot accept a different Music Box target',()=>{const f=fixture();f.complete(f.other);assert.equal(f.p.accepted(110,123,11),false);assert.equal(f.p.accepted(110,123,12),true);f.complete(f.target);assert.equal(f.p.accepted(110,123,11),true);});
test('incomplete phase13 and later native faults cannot accept older success',()=>{const f=fixture();const r=f.complete();r.complete=false;assert.equal(f.p.accepted(110,123,11),false);r.complete=true;assert.equal(f.p.accepted(110,123,11),true);const error=Error('native failure');f.p.fault(null,error);assert.equal(f.p.accepted(110,123,11),false);assert.match(f.p.nativeFault,/native failure/);});
test('metadata errors and bounded recorder overflow invalidate success',()=>{const f=fixture();f.complete();f.p.geometry({},null,{},0,0,50,50);assert.ok(f.p.error);assert.equal(f.p.accepted(110,123,11),false);const g=fixture();g.complete();for(let i=0;i<2400;i++)g.p.begin(g.actor,g.plan);assert.equal(g.p.overflow,true);assert.equal(g.p.accepted(110,123,11),false);});
