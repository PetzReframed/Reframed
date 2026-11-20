// Native 1030:4e80 cache bounds and 1070:0052 Sprite bounds publication.
// One synthetic base ball and two tiny frames; no assets or drawing tables.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCreature,publishOddballzCreatureRect} from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
function fixture(){
 const model=emptyOddballzLnzModel(),animation=new Uint8Array(51),v=new DataView(animation.buffer);
 v.setUint32(0,51,true);v.setUint16(4,11,true);v.setInt16(43,40,true);
 const header={balls:1,frames:2,sizes:Int16Array.of(20),animations:[{first:0,count:2}],offsets:Uint32Array.of(7,29)};
 const library={states:2,start:1,any:0,actions:[{count:1,start:1,end:1,glue:0,word8:0,transition:0,offset:0}],pool:Int16Array.of(4,OP.startPos,0,OP.endPos)};
 return createOddballzCreature({model,ballz:createOddballzBallz(header,model),header,animations:()=>animation,library,
  random:{next:()=>7},stage:{width:640,height:480},frame:0,scene:null});
}
const bounds=w=>({left:w[0x3a],top:w[0x3b],right:w[0x3c],bottom:w[0x3d]});

test('pose cache hits restore all four bounds in the caller state without including them in the key',()=>{
 const c=fixture(),pose=c.poseOf(c.state),copy=Int16Array.from(c.state);copy.fill(1234,0x3a,0x3e);
 assert.equal(c.poseOf(copy),pose);assert.deepEqual(bounds(copy),pose.bounds);
 assert.equal(c.poseOf(copy),pose,'writing cached bounds must not invalidate its key');
});

test('pose cache misses publish their new bounds and leave unrelated caller words untouched',()=>{
 const c=fixture(),copy=Int16Array.from(c.state);copy[0]=1;copy[0x28]=7;copy[0x40]=123;
 copy.fill(-999,0x3a,0x3e);const pose=c.poseOf(copy);
 assert.deepEqual(bounds(copy),pose.bounds);assert.equal(copy[0x40],123);assert.notDeepEqual(pose.bounds,c.pose.bounds);
});

test('advancing animation poses reuse four private BallState keys without changing old pose outputs',t=>{
 const c=fixture(),poses=[],original=Int16Array.from;
 let copies=0;
 t.mock.method(Int16Array,'from',function(source,...rest){
  if(source instanceof Int16Array&&source.length===0x3a)copies++;
  return Reflect.apply(original,this,[source,...rest]);
 });
 for(let i=1;i<=4;i++){c.state[0x28]=i;poses.push(c.poseOf(c.state));}
 const saved=poses.map(p=>({bounds:{...p.bounds},positions:p.positions.slice()}));
 copies=0;
 for(let i=5;i<=12;i++){
  c.state[0x28]=i;
  const next=c.poseOf(c.state);
  assert.equal(c.poseOf(c.state),next);
 }
 assert.equal(copies,0,'steady-state cache misses need no new private key copies');
 poses.forEach((p,i)=>{assert.deepEqual(p.bounds,saved[i].bounds);assert.deepEqual(p.positions,saved[i].positions);});
});

test('end-of-update publishes cached local bounds separately from the moving stage rectangle',()=>{
 const c=fixture();c.body.endOfUpdate(-1);
 assert.deepEqual(c.scriptBounds,bounds(c.state));assert.deepEqual(c.scriptBounds,bounds(c.drawn));
 assert.notDeepEqual(c.scriptBounds,c.rect,'native snapshot is the pose bounds, not screen placement');
 const before={...c.scriptBounds};c.state[0x28]=9;c.poseOf(c.state);
 assert.deepEqual(c.scriptBounds,before,'an intervening pose query does not republish Sprite dimensions');
 c.body.endOfUpdate(-1);assert.deepEqual(c.scriptBounds,bounds(c.state));assert.notDeepEqual(c.scriptBounds,before);
});

test('aligned-frame publication updates the same snapshot before later controller/body work',()=>{
 const c=fixture();c.state[0x28]=5;c.body.alignedFrame(1);
 assert.deepEqual(c.scriptBounds,bounds(c.state));assert.deepEqual(c.scriptBounds,bounds(c.drawn));
 assert.equal(c.state[0],1);const before={...c.scriptBounds};c.rect.top+=100;c.rect.bottom+=100;
 assert.deepEqual(c.scriptBounds,before);
});

test('creature stored point is published at construction and retained on unchanged interpreter updates',()=>{
 const c=fixture(),r=c.rect;
 assert.deepEqual(c.middle,{x:Math.trunc((r.left+r.right)/2),y:Math.trunc((r.top+r.bottom)/2)});
 const point=c.middle;c.middle.x=-123;c.middle.y=-456;
 c.body.endOfUpdate(-1);assert.strictEqual(c.middle,point);assert.deepEqual(c.middle,{x:-123,y:-456});
 c.state[0x40]=7;c.body.endOfUpdate(-1);assert.deepEqual(c.middle,{x:-123,y:-456},'words outside the native comparison do not force the rectangle setter');
});

test('a changed pose key republishes the stored point even when the rectangle is unchanged',()=>{
 const c=fixture(),r={...c.rect};c.middle={x:-1,y:-2};c.state[0x2f]^=1;
 c.body.endOfUpdate(-1);assert.deepEqual(c.rect,r);
 assert.deepEqual(c.middle,{x:Math.trunc((r.left+r.right)/2),y:Math.trunc((r.top+r.bottom)/2)});
});

test('rectangle setter narrows negative half-unit centers to native integer zero',()=>{
 const c=fixture();publishOddballzCreatureRect(c,{left:-1,right:0,top:-1,bottom:0});
 assert.deepEqual(c.middle,{x:0,y:0});assert.deepEqual(c.publishedRect,c.rect);
});

test('rectangle changes publish the stored point without needing a changed pose key',()=>{
 const c=fixture();c.rect.left+=13;c.rect.right+=13;c.rect.top-=7;c.rect.bottom-=7;
 const r={...c.rect};c.body.endOfUpdate(-1);
 assert.deepEqual(c.middle,{x:Math.trunc((r.left+r.right)/2),y:Math.trunc((r.top+r.bottom)/2)});
});

test('aligned frame keeps the old stored point until the final rectangle setter',()=>{
 const c=fixture(),point={...c.middle};c.state[0x28]=5;c.body.alignedFrame(1);
 assert.deepEqual(c.middle,point,'intermediate alignment changes local bounds, not the stored point');
 assert.notDeepEqual(c.publishedRect,c.rect);c.body.endOfUpdate(-1);
 const r=c.rect;assert.deepEqual(c.publishedRect,r);
 assert.deepEqual(c.middle,{x:Math.trunc((r.left+r.right)/2),y:Math.trunc((r.top+r.bottom)/2)});
});
