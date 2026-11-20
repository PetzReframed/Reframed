//10c0:25eb. Real expiry/pickup/hit components; tiny synthetic pose only.
//Public stage ordering is exercised with the Walret hatch fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import {pointOddballzCreature} from '../../web/oddballz/pointer.js';
import {createOddballzCat,applyOddballzBaseResponse} from '../../web/oddballz/states.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzFudger} from '../../web/oddballz/fudger.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';

function fixture(){
 const cat=createOddballzCat(),limbo=createOddballzSprite(4),trace=[],state=new Int16Array(0x5cc),positions=new Int16Array(67*3);
 state[7]=100;positions[108]=1000;positions[109]=1000;
 const rect={left:90,top:90,right:110,bottom:110},pose={positions,radii:new Int16Array(67).fill(5),bounds:{left:0,top:0,right:20,bottom:20}};
 const being={state,rect:{...rect},publishedRect:rect,ballz:{balls:67,added:0},drawState:{order:Int16Array.from({length:67},(_,i)=>i)},
  model:{scale:100,omitted:new Uint8Array(67),drawOmitted:new Uint8Array(67)},sprite:{fudgers:[]},
  poseOf(words){assert.equal(words,state);trace.push('pose');return pose;}};
 Object.assign(cat,{being,holder:null,held:0,field7e53:0,field9273:-1,active:0,out:1});cat.sm.state=0x15;cat.gs.state=5;
 const w={cat,held:0,shapePercentages:new Int16Array(179),random:{next(){assert.fail('this fixture must not draw RNG');}},
  shell:{left:[0,0],right:[0,0],x:[92,92],y:[92,92]},resolveSprite(type){trace.push(['resolve',type]);assert.equal(type,4);return limbo;}};
 return{w,cat,being,limbo,trace,pose,point:()=>pointOddballzCreature(w)};
}
const press=f=>{f.w.shell.left=[1,0];};
const coatBall=i=>i<67&&![14,15,27,28,37,65,66].includes(i);
test('response 96 changes the selected coat balls at strength fifty and expires before pointer pickup',()=>{
 for(const [strength,on] of [[49,0],[50,5]]){
  const f=fixture(),model=emptyOddballzLnzModel();f.being.model=model;model.extraFuzz.fill(9);
  f.cat.field946d=0;f.w.random.next=()=>0;
  applyOddballzBaseResponse(f.w,[5,-1,96,strength,-1,100,0]);
  assert.equal(f.cat.field946d,1);assert.deepEqual([...f.cat.timedEmotions.slice(0,2)],[96,140]);
  assert.ok(model.extraFuzz.every((n,i)=>n===(coatBall(i)?on:9)));
  f.cat.timedEmotions[1]=1;f.point();
  assert.ok(model.extraFuzz.every((n,i)=>n===(coatBall(i)?0:9)));
  assert.equal(f.cat.timedEmotions[0],-1);assert.equal(f.cat.active,1);assert.deepEqual(f.trace,[['resolve',4]]);
 }
});
test('response 96 expiry rereads the live model and a failed coat write stops before timer removal or input',()=>{
 const f=fixture(),first=emptyOddballzLnzModel(),next=emptyOddballzLnzModel(),error=Error('third coat store');
 first.extraFuzz.fill(6);next.extraFuzz.fill(7);const before=first.extraFuzz,after=next.extraFuzz;
 first.extraFuzz=new Proxy(before,{set(a,k,v){a[k]=v;f.being.model=next;return true;}});
 next.extraFuzz=new Proxy(after,{set(a,k,v){if(k==='2')throw error;a[k]=v;return true;}});
 f.being.model=first;f.cat.active=9;f.cat.emotionCooldown=3;f.cat.timedEmotions.set([96,1]);
 assert.throws(f.point,e=>e===error);
 assert.deepEqual([...before.slice(0,3)],[0,6,6]);assert.deepEqual([...after.slice(0,3)],[7,0,7]);
 assert.deepEqual([...f.cat.timedEmotions.slice(0,2)],[96,0]);assert.equal(f.cat.active,9);
 assert.equal(f.cat.emotionCooldown,3);assert.deepEqual(f.trace,[]);
});
test('response 96 finishes coat stores before dispatching the shared secondary response',()=>{
 const f=fixture(),model=emptyOddballzLnzModel();model.extraFuzz.fill(9);f.being.model=model;
 f.being.sprite.fudgers[14]=createOddballzFudger();f.cat.field946d=0;
 f.being.sprite.fudgers[14].setTarget=()=>assert.equal(model.extraFuzz[64],5);
 applyOddballzBaseResponse(f.w,[5,-1,96,50,0,-1,0]);
 assert.equal(f.w.shapePercentages[0],50);assert.equal(f.cat.timedEmotions[0],-1);assert.equal(f.cat.field946d,0);
});
test('prehandler runs before active publication but excludes the three held states and CatOut false',()=>{
 for(const [state,out,ran]of [[0x15,1,true],[0x23,1,false],[0x24,1,false],[0x25,1,false],[0x52,1,false],[0x54,1,false],[0x55,1,false],[0x53,0,false],[0x53,1,true]]){
  const f=fixture();f.cat.sm.state=state;f.cat.out=out;f.cat.timedEmotions.set([0,5]);f.cat.emotionCooldown=4;f.point();
  assert.equal(f.cat.timedEmotions[1],ran?4:5);assert.equal(f.cat.emotionCooldown,ran?3:4);assert.deepEqual(f.trace,[['resolve',4]]);
 }
});
test('expiry callbacks finish before CatOut and global gates are read again',()=>{
 for(const mutate of [f=>{f.cat.sm.state=0x54;},f=>{f.cat.gs.state=0x19;}]){
  const f=fixture(),bank=createOddballzFudger();f.being.sprite.fudgers[14]=bank;f.cat.timedEmotions.set([0,1]);
  const target=bank.setTarget;bank.setTarget=function(value){target.call(this,value);f.trace.push('expired');mutate(f);};
  f.w.shell.right=[1,0];f.point();assert.equal(f.cat.active,0);assert.equal(f.cat.timedEmotions[0],-1);assert.deepEqual(f.trace,['expired',['resolve',4]]);
 }
});
test('active gates preserve global state exclusions and exact emotional reason words',()=>{
 for(const [global,reason,active]of [[5,-1,1],[0x19,-1,0],[0x23,-1,0],[0x1a,0x5b,0],[0x1a,0x5f,0],[0x1a,0x5c,0],[0x1a,0x5a,1]]){
  const f=fixture();f.cat.gs.state=global;f.cat.field9273=reason;f.point();assert.equal(f.cat.active,active);
 }
});
test('Limbo identity excludes both left claiming and releasing without conflating other holder objects',()=>{
 const a=fixture();press(a);a.cat.holder=a.limbo;a.point();assert.equal(a.w.held,0);assert.deepEqual(a.trace,[['resolve',4]]);
 const b=fixture();b.cat.holder=b.limbo;b.cat.field7e53=1;b.w.held=1;b.w.shell.left=[0,1];b.point();assert.equal(b.w.held,1);assert.equal(b.cat.field7e53,1);
 const c=fixture();press(c);c.cat.holder=createOddballzSprite(4);c.point();assert.equal(c.w.held,1,'native comparison is identity, not type equality');
});
test('left claims use unfiltered body hits including iris balls65 and66',()=>{
 for(const front of [65,66]){
  const f=fixture();press(f);f.being.drawState.order.set(Array.from({length:67},(_,i)=>i));
  [f.being.drawState.order[front],f.being.drawState.order[66]]=[f.being.drawState.order[66],f.being.drawState.order[front]];
  f.point();assert.equal(f.w.held,1);assert.equal(f.cat.field7e53,1);assert.equal(f.cat.held,0);assert.equal(f.cat.sm.state,0x15);
 }
});
test('inclusive sprite admission still uses strict raw ball edges and rejects omitted hits',()=>{
 const a=fixture();press(a);a.w.shell.x[0]=111;a.point();assert.equal(a.w.held,0);assert.equal(a.trace.includes('pose'),false);
 const b=fixture();press(b);b.w.shell.x[0]=95;b.point();assert.equal(b.w.held,0,'strict ball right edge');assert.equal(b.trace.includes('pose'),true);
 const c=fixture();press(c);c.being.model.omitted.fill(1);c.point();assert.equal(c.w.held,0);
 const d=fixture();press(d);d.w.shell.x[0]=90;d.w.shell.y[0]=90;d.point();assert.equal(d.w.held,1,'sprite boundary is inclusive');
});
test('capture reads receiver rectangle then global admission rectangle and preserves captured point through pose',()=>{
 const f=fixture();press(f);let reads=0;
 Object.defineProperty(f.being,'publishedRect',{get(){f.trace.push('rect');return ++reads===1?{left:90,top:90,right:110,bottom:110}:{left:80,top:80,right:120,bottom:120};}});
 f.being.rect={left:500,top:500,right:520,bottom:520};
 const poseOf=f.being.poseOf;f.being.poseOf=function(words){f.w.shell.x[0]=999;f.w.shell.y[0]=999;return poseOf.call(this,words);};
 f.point();assert.equal(f.w.held,1);assert.deepEqual(f.trace,[['resolve',4],'rect','rect','pose']);assert.equal(reads,2);
});
test('right pickup check precedes the left branch and both query actual current pose independently',()=>{
 const f=fixture();press(f);f.w.shell.right=[1,0];f.point();
 assert.equal(f.w.held,1);assert.equal(f.cat.held,0,'faraway ball36 rejects the right pickup');assert.equal(f.cat.field7e53,1);
 assert.deepEqual(f.trace,['pose',['resolve',4],'pose']);
});
test('left release is outside active gates and clears only its own flag',()=>{
 const f=fixture();f.cat.sm.state=0x54;f.cat.field7e53=1;f.cat.held=1;f.w.held=1;f.w.shell.left=[0,1];f.point();
 assert.equal(f.cat.active,0);assert.equal(f.w.held,0);assert.equal(f.cat.field7e53,0);assert.equal(f.cat.held,1);assert.deepEqual(f.trace,[['resolve',4]]);
 for(const left of [[0,0],[1,1],[1,0]]){const g=fixture();g.cat.field7e53=1;g.w.held=1;g.w.shell.left=left;g.point();assert.equal(g.w.held,1);assert.equal(g.cat.field7e53,1);}
});
test('prehandler failure stops before active writes, resolver calls and later input work',()=>{
 const f=fixture();f.cat.active=7;f.cat.timedEmotions.set([87,1]);assert.throws(f.point,/outside.*base expiry/i);
 assert.equal(f.cat.active,7);assert.equal(f.cat.timedEmotions[1],0);assert.deepEqual(f.trace,[]);
});
test('missing native owners and a distinct receiver remain explicit component boundaries',()=>{
 const a=fixture();a.w.resolveSprite=()=>null;assert.throws(a.point,/Limbo/i);
 const b=fixture();press(b);delete b.being.publishedRect;assert.throws(b.point,/published.*rectangle/i);
 const c=fixture();c.cat.gs.state=0x1a;delete c.cat.field9273;assert.throws(c.point,/9273|reason/i);
 const d=fixture();assert.throws(()=>pointOddballzCreature(d.w,createOddballzCat()),/receiver|multiple|single/i);assert.deepEqual(d.trace,[]);
});
