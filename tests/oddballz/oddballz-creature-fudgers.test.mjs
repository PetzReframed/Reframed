// 1070:2d8a..353c: supplied controller application and translated rectangle.
// Controllers are explicitly configured synthetic inputs, not a native constructor claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as creature from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzFudger} from '../../web/oddballz/fudger.js';
import {ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
const putLong=(w,i,n)=>{w[i]=n;w[i+1]=n>>16;},getLong=(w,i)=>(w[i]&65535)|(w[i+1]<<16);
function fixture(added=[]){
 const model=emptyOddballzLnzModel();model.added=added;model.groupCount=added.length?Math.max(...added.map(row=>row.group))+1:0;
 const animation=new Uint8Array(29),v=new DataView(animation.buffer);v.setUint32(0,29,true);v.setUint16(4,11,true);
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const library={states:2,start:1,any:0,actions:[{count:1,start:1,end:1,glue:0,word8:0,transition:0,offset:0}],pool:Int16Array.of(4,OP.startPos,0,OP.endPos)};
 const c=creature.createOddballzCreature({model,ballz:createOddballzBallz(header,model),header,animations:()=>animation,library,
  random:{next:()=>7},stage:{width:640,height:480},frame:0,scene:null});
 c.sprite.fudgers=Array.from({length:76},()=>createOddballzFudger({defaultTarget:0}));return c;
}
const apply=c=>creature.applyOddballzCreatureFudgers(c);

test('native controller application order keeps bank30 twice and excludes absent added groups',()=>{
 const c=fixture(),calls=[];c.sprite.fudgers.forEach((b,i)=>{const update=b.update;b.update=function(n){calls.push([i,n]);return update.call(this,n);};});
 apply(c);
 assert.deepEqual(calls.map(([i])=>i),[0,1,2,17,18,3,4,5,9,8,7,6,10,11,14,15,16,
  30,31,32,33,34,35,36,37,38,75,19,20,21,22,23,24,25,26,27,28,29,30]);
 assert.equal(calls.every(([,n])=>n===0),true);
});

test('master and ball scales use model-relative inputs then signed-word outputs; axes narrow before long stores',()=>{
 const c=fixture(),b=c.sprite.fudgers,seen=[];putLong(c.state,0x15,70000);putLong(c.state,7,-80000);
 for(const i of [17,18]){const update=b[i].update;b[i].update=function(n){seen.push(n);return update.call(this,n);};}
 b[17].setNow(65530);b[18].setNow(-32760);b[14].setNow(32769);b[15].setNow(65535);b[16].setNow(-65535);
 apply(c);assert.deepEqual(seen,[69870,-80100]);
 assert.deepEqual([getLong(c.state,0x15),getLong(c.state,7),getLong(c.state,1),getLong(c.state,3),getLong(c.state,5)],[124,-32660,-32767,-1,1]);
});

test('head, lids, look offsets and eye growth use the original asymmetric bank-to-word mapping',()=>{
 const c=fixture(),pairs=[[3,0x17],[4,0x18],[5,0x19],[9,0x1a],[8,0x1b],[7,0x1f],[6,0x1e],[10,0x2d],[11,0x2e],[19,0x1d],[20,0x1c]];
 for(const [bank] of pairs)c.sprite.fudgers[bank].setNow(bank+10);apply(c);
 for(const [bank,word] of pairs)assert.equal(c.state[word],bank+10,`bank ${bank}`);
});

test('bank30 receives shape and body-area inputs separately, while Morph advances from its retained value',()=>{
 const c=fixture(),b=c.sprite.fudgers;c.state[0xc]=5;c.state[0x39]=17;b[30].setDrift(2);
 b[75].setNow(20);b[75].update(0);b[75].setDrift(3);apply(c);
 assert.deepEqual([c.state[0xc],c.state[0x39],b[30].value,b[75].value],[7,19,19,23]);
});

test('added groups update only when present and their current percentage differs from target',()=>{
 const row={base:0,x:20,y:0,z:0,colour:45,outline:244,speckle:-1,fuzz:0,extraFuzz:0,outlineType:1,size:20,area:0,group:1,texture:-1};
 const c=fixture([row]),b=c.sprite.fudgers;let calls=0;const update=b[40].update;
 b[40].update=function(n){calls++;return update.call(this,n);};b[40].setNow(50);apply(c);
 assert.equal(calls,1);assert.equal(c.ballz.groups[1],50);assert.equal(c.ballz.sizes[1],10);assert.equal(c.ballz.offsets[0],10);
 b[40].setNow(50);apply(c);assert.equal(calls,1,'equal target skips even a pending override');assert.equal(b[40].once,true);
 b[41].setNow(100);apply(c);assert.equal(b[41].once,true,'unused group2 never advances');
});

test('real creature body applies Y then X translation after bounds alignment and before publication',()=>{
 const c=fixture(),before={...c.rect},calls=[];
 for(const [i,delta] of [[13,5],[12,7]]){const b=c.sprite.fudgers[i];b.setDrift(delta);const update=b.update;
  b.update=function(n){calls.push([i,n]);assert.equal(c.scriptBounds,undefined);return update.call(this,n);};}
 c.body.endOfUpdate(-1);
 assert.deepEqual(calls,[[13,0],[12,0]]);assert.deepEqual(c.rect,{left:before.left+7,right:before.right+7,top:before.top+5,bottom:before.bottom+5});
 assert.deepEqual(c.scriptBounds,{left:c.state[0x3a],top:c.state[0x3b],right:c.state[0x3c],bottom:c.state[0x3d]});
});

test('body dispatch reads a later controller and its signed input after the preceding callback',()=>{
 const c=fixture(),banks=c.sprite.fudgers,seen=[];
 banks[3].update=()=>{
  c.state[0x18]=-32768;
  banks[4]={update(input){seen.push([this===banks[4],input]);return input-1;}};
  return 65535;
 };
 apply(c);
 assert.deepEqual(seen,[[true,-32768]]);
 assert.deepEqual([c.state[0x17],c.state[0x18]],[-1,32767]);
});

test('translated edges narrow to signed words before the existing stage constraints',()=>{
 const c=fixture();c.rect={left:32760,right:32766,top:2,bottom:10};c.sprite.fudgers[12].setDrift(10);c.sprite.fudgers[13].setDrift(-20);
 c.body.endOfUpdate(-1);assert.deepEqual(c.rect,{left:-6,right:0,top:-8,bottom:0});
});

test('missing controllers fail explicitly; legacy trace-only bodies retain their original rectangle update',()=>{
 const c=fixture();delete c.sprite.fudgers[75];assert.throws(()=>apply(c),/fudger 75/i);
 delete c.sprite.fudgers;const before={...c.rect};c.body.endOfUpdate(-1);assert.deepEqual(c.rect,before);
});

test('real body publishes stored swing point to roll then tilt before either controller updates',()=>{
 const c=fixture(),target={type:5,middle:{x:-32768,y:32767}},calls=[];c.sprite.swing=target;
 for(const i of [1,2]){const b=c.sprite.fudgers[i],set=b.setSwing,update=b.update;
  b.setSwing=function(value){calls.push(['set',i,value]);return set.call(this,value);};
  b.update=function(value){calls.push(['update',i,value]);return update.call(this,value);};}
 c.body.prepareSwing();c.body.endOfUpdate(-1);
 assert.deepEqual(calls,[['set',1,-32768],['set',2,32767],['update',1,0],['update',2,0]]);
 assert.equal(c.sprite.swing,target);assert.deepEqual(target.middle,{x:-32768,y:32767});
});

test('a resolved swing owner without its native stored point fails instead of using a live pointer',()=>{
 const c=fixture();c.sprite.swing={type:5};assert.throws(()=>c.body.prepareSwing(),/swing.*point/i);
});

test('swing preparation snapshots both native point words before calling either controller',()=>{
 const c=fixture(),point={x:20,y:30},calls=[];c.sprite.swing={middle:point};
 c.sprite.fudgers[1].setSwing=value=>{calls.push(value);point.y=999;};
 c.sprite.fudgers[2].setSwing=value=>calls.push(value);
 c.body.prepareSwing();assert.deepEqual(calls,[-20,30]);
});

test('look point projects the current neck from the published rectangle, not the working rectangle or middle',()=>{
 const c=fixture();c.model.keyBalls.neck=0;c.middle.x=-999;c.middle.y=-999;
 const expected=creature.oddballzCreatureBallPoint(c,0);assert.deepEqual(c.body.lookPoint(),expected);
 c.rect.left+=12;c.rect.top-=9;assert.deepEqual(c.body.lookPoint(),expected);
 creature.publishOddballzCreatureRect(c);assert.deepEqual(c.body.lookPoint(),{x:expected.x+12,y:expected.y-9});
 c.model.keyBalls.neck=-1;assert.throws(()=>c.body.lookPoint(),/ball -1/i);
});

test('aligned look-at-user corrects head target only outside the native six-unit facing boundary',()=>{
 for(const [delta,look,pan,expected]of [[7,true,0,-7],[-7,true,0,7],[6,true,0,null],[-6,true,0,null],[7,false,0,null],[7,true,32767,-6]]){
  const c=fixture(),calls=[];c.state[9]=c.drawn[9]=pan;c.frames.facing=frame=>frame===1?delta:0;
  c.poseOf=()=>({positions:Int16Array.of(0,0,0),bounds:{left:0,top:0,right:20,bottom:20}});
  const target=c.sprite.fudgers[3].setTarget;c.sprite.fudgers[3].setTarget=function(value){calls.push(value);return target.call(this,value);};
  c.body.alignedFrame(1,look);assert.deepEqual(calls,expected===null?[]:[expected],`${delta}/${look}/${pan}`);
  assert.equal(c.drawn[9],c.state[9]);assert.equal(c.drawn[0],1);
 }
 const legacy=fixture();delete legacy.sprite.fudgers;legacy.frames.facing=frame=>frame===1?7:0;
 legacy.poseOf=()=>({positions:Int16Array.of(0,0,0),bounds:{left:0,top:0,right:20,bottom:20}});
 legacy.body.alignedFrame(1,true);assert.equal(legacy.state[9],7);
});
