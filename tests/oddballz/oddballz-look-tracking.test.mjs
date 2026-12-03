// ScriptSprite +ac (1068:7230..7628), look verbs and pre-layer continuation.
// Fixed independent axis/3-4-5 arithmetic oracles, actual interpreter and banks.
// No original resources; the body supplies the already-projected neck point.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzScriptSprite,stepOddballzScript,lookAtPoint,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import {x87Chop,x87Double,x87Int,x87Mul,x87Sqrt} from '../../web/oddballz/raster.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {stepOddballzLocomotion} from '../../web/oddballz/locomotion.js';
const indices=[3,4,10,11],values=f=>indices.map(i=>f.bank[i].target);
function fixture(words,point={x:100,y:100}){
 let draws=0;const sprite=createOddballzScriptSprite({next(){draws++;return 7;}});draws=0;
 sprite.library={states:2,start:1,any:0,actions:[{end:1}]};sprite.current=sprite.planned=1;sprite.any=0;
 const bank=sprite.fudgers=createOddballzScriptFudgers(),stack=sprite.levels[0];stack.words.set([...words,0,0]);stack.top=stack.most=words.length+2;
 const events=[],body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:6,stage:{width:640,height:480},
  lookPoint(){events.push('point');return point;},prepareSwing(){events.push('swing');},endOfUpdate(){events.push('body');}};
 return{sprite,bank,body,events,draws:()=>draws,run:()=>stepOddballzScript(sprite,body)};
}

test('tracking near integer distance boundaries matches the extended-precision calculation',()=>{
 const point={x:0,y:0},f=fixture([],point),calls=[];
 for(const i of indices)f.bank[i].setTarget=n=>calls.push([i,n]);
 for(const k of [1,4,21,64,127]){
  const edge=2*k*k+1;
  // Squared distances are edge^2-1, edge^2 and edge^2+1. The final case reaches 2^31.
  for(const [dx,dy] of [[edge-1,2*k],[edge,0],[edge,1],[-32768,-32768]]){
   for(const reverse of [0,1]){
    point.x=dx;point.y=dy;f.sprite.reverseTrack=reverse;
    const divisor=edge%3===0?edge/3:edge;f.sprite.acuteness=divisor;
    const x=reverse?-dx:dx,y=reverse?-dy:dy,angle=Math.atan2(y,x);
    const radius=Math.min(64,Math.trunc(x87Chop(x87Sqrt(x87Int(x*x+y*y)))/divisor));
    const component=trig=>x87Chop(x87Mul(x87Int(radius),x87Double(trig(angle))));
    calls.length=0;lookAtPoint(f.sprite,f.body,{x:0,y:0});
    assert.deepEqual(calls.slice(-2),[[3,component(Math.cos)],[4,component(Math.sin)]]);
   }
  }
 }
});

test('look forward resets only head rotation/tilt and eye targets in native order without posing',()=>{
 const f=fixture([OP.lookFoward]),calls=[];
 f.bank.forEach((b,i)=>{b.setTarget(17);const set=b.setTarget;b.setTarget=function(n){calls.push([i,n]);return set.call(this,n);};});
 f.sprite.lookSprite={middle:{x:0,y:0}};f.body.state[0x20]=7;f.run();
 assert.deepEqual(calls,[[3,0],[4,0],[10,0],[11,0]]);assert.equal(f.bank[5].target,17);
 assert.deepEqual(f.events,['swing','body']);assert.equal(f.sprite.lookSprite,0);assert.equal(f.body.state[0x2f],1);assert.equal(f.body.state[0x20],0);
});

test('look at user negates the signed pan and leaves eye targets and head cock untouched',()=>{
 const f=fixture([OP.lookAtUser]);f.body.state[9]=-32768;f.bank[10].setTarget(13);f.bank[11].setTarget(-7);f.bank[5].setTarget(12);
 const calls=[];for(const i of [3,4]){const set=f.bank[i].setTarget;f.bank[i].setTarget=function(n){calls.push([i,n]);return set.call(this,n);};}
 f.run();assert.deepEqual(calls,[[3,-32768],[4,0]]);assert.deepEqual(values(f),[0,0,13,-7]);assert.equal(f.bank[5].target,12);
 assert.equal(f.body.state[0x2f],2);assert.deepEqual(f.events,['swing','body']);
});

test('location tracking uses projected neck and integer distance/acuteness before trigonometry',()=>{
 const f=fixture([OP.lookAtLocation,70,60]);f.run();
 // (30,40): radius50 /4 =>12; trunc(12*3/5)=7, trunc(12*4/5)=9.
 assert.deepEqual(values(f),[7,9,-3,-4]);assert.deepEqual(f.events,['point','swing','body']);
 assert.equal(f.body.state[0x2f],1);assert.equal(f.bank[5].target,0);
});

test('reverse tracking flips both deltas and signed-word eye division retains the -32768 edge',()=>{
 const f=fixture([OP.setReverseHeadTrack,1,OP.lookAtLocation,70,60]);f.run();assert.deepEqual(values(f),[-7,-9,3,4]);
 const wrapped=fixture([OP.lookAtLocation,-1,0],{x:32767,y:0});wrapped.run();
 assert.deepEqual(values(wrapped),[-64,0,-3276,0]);
});

test('zero displacement skips body-pan subtraction, while nonzero displacement obeys track mode and limits',()=>{
 const zero=fixture([OP.lookAtLocation,100,100]);zero.body.state[9]=77;zero.run();assert.deepEqual(values(zero),[0,0,0,0]);
 const right=fixture([OP.lookAtLocation,-156,100]);right.body.state[9]=-80;right.run();assert.deepEqual(values(right),[80,0,-25,0]);
 const left=fixture([OP.lookAtLocation,356,100]);left.body.state[9]=80;left.run();assert.deepEqual(values(left),[-80,0,25,0]);
 const mode=fixture([OP.setHeadTrackMode,1,OP.lookAtLocation,-156,100]);mode.body.state[9]=80;mode.run();assert.deepEqual(values(mode),[-16,0,-25,0]);
});

test('look reset uses default acuteness; direct per-frame sprite tracking retains the current divisor',()=>{
 const reset=fixture([OP.setHeadTrackAcuteness,10,OP.lookAtLocation,60,100]);reset.sprite.acutenessDefault=5;reset.run();assert.equal(reset.bank[3].target,8);
 const f=fixture([OP.setHeadTrackAcuteness,10]);f.sprite.lookSprite={middle:{x:60,y:100}};f.run();assert.equal(f.bank[3].target,4);
 const invalid=fixture([]);invalid.sprite.lookSprite={middle:{x:60,y:100}};invalid.sprite.acuteness=0;assert.throws(()=>invalid.run(),/acuteness|divisor/i);
});

test('random-point tracking preserves exactly two live random draws and passes the generated location',()=>{
 const f=fixture([OP.lookAtRandomPt],{x:47,y:7});f.run();assert.equal(f.draws(),2);assert.deepEqual(values(f),[10,0,-4,0]);
});

test('look sprite retains the resolved owner and re-reads its stored point before swing and layer sounds',()=>{
 const f=fixture([OP.lookAtSprite,5]),owner={middle:{x:60,y:100}},resolved=[];
 f.body.resolveSprite=type=>{resolved.push(type);return owner;};
 f.sprite.layerFirst[0]=0;f.sprite.layerRepeat[0]=1;const layer=f.sprite.layers[0];layer.words.set([30045,7,0]);layer.top=layer.most=3;
 f.sprite.trace={push(event){if(event[0]==='sound')f.events.push(['sound',...values(f)]);}};
 f.run();assert.equal(f.sprite.lookSprite,owner);assert.deepEqual(resolved,[5]);
 assert.deepEqual(f.events,['point','swing',['sound',10,0,-4,0],'body']);
 owner.middle.x=20;f.events.length=0;f.run();assert.deepEqual(values(f),[20,0,-8,0]);assert.deepEqual(resolved,[5]);
});

test('look sprite zero clears tracking, null resolution tries cursor, and unknown point owners fail explicitly',()=>{
 const cleared=fixture([OP.lookAtSprite,0]);cleared.sprite.lookSprite={middle:{x:0,y:0}};cleared.bank[3].setTarget(12);cleared.run();
 assert.equal(cleared.sprite.lookSprite,0);assert.equal(cleared.bank[3].target,12);assert.deepEqual(cleared.events,['swing','body']);
 const fallback=fixture([OP.lookAtSprite,99]),calls=[],cursor={middle:{x:60,y:100}};
 fallback.body.resolveSprite=type=>{calls.push(type);return type===5?cursor:null;};fallback.run();assert.deepEqual(calls,[99,5]);assert.equal(fallback.sprite.lookSprite,cursor);
 const missing=fixture([OP.lookAtSprite,5]);missing.body.resolveSprite=()=>({type:5});assert.throws(()=>missing.run(),/look.*point|tracking.*point/i);
});

test('tracking snapshots both stored point words before the pose callback can mutate their owner',()=>{
 const f=fixture([]),owner={middle:{x:60,y:100}};f.sprite.lookSprite=owner;
 f.body.lookPoint=()=>{owner.middle.y=900;return{x:100,y:100};};f.run();assert.deepEqual(values(f),[10,0,-4,0]);
});

test('layered look and fudger verbs keep native skip semantics with live controller banks',()=>{
 const f=fixture([]),layer=f.sprite.layers[0];f.sprite.layerFirst[0]=0;f.sprite.layerRepeat[0]=1;
 layer.words.set([OP.lookAtLocation,70,60,OP.setFudgerTarget,3,99,1]);layer.top=layer.most=7;f.run();
 assert.deepEqual(values(f),[0,0,0,0]);assert.deepEqual(f.events,['swing','body']);assert.equal(f.body.state[0x46],1);
});

test('targetSprite4 resolves its owner once and checks its live position after aiming each frame',()=>{
 const f=fixture([OP.targetSprite,26,15,19,3]),point={x:41,y:32};
 const owner={get middle(){f.events.push('read position');return point;}};
 f.body.resolveSprite=type=>{f.events.push(['resolve',type]);return owner;};
 f.body.aimAtTarget=p=>{point.x=12;point.y=8;f.events.push(['aim',p.x,p.y]);};
 f.body.targetRectangle=(width,height,divisor)=>{
  f.events.push(['rect',width,height,divisor]);
  return {left:12,top:0,right:35,bottom:8};
 };
 assert.equal(f.run(),2,'the second position lies on the left and bottom edges');
 assert.equal(f.sprite.targetSprite,owner);
 assert.deepEqual(f.events,[['resolve',26],'read position',['aim',41,32],['rect',15,19,3],'read position','swing','body']);
 f.events.length=0;f.body.aimAtTarget=()=>{point.x=11;};
 assert.equal(f.run(),1,'a completed script can still have its target just outside');
 assert.deepEqual(f.events,['read position',['rect',15,19,3],'read position','swing','body']);
});

test('targetSprite4 stores the owner before reading randomized dimensions and keeps dimensions when cleared',()=>{
 const f=fixture([OP.targetSprite,26,OP.rand,4,4,OP.rand,8,8,OP.rand,3,3,0,OP.targetSprite,0,OP.rand,1,1,2,3]);
 const owner={middle:{x:2,y:2}},reads=[];
 f.body.resolveSprite=()=>owner;f.body.aimAtTarget=()=>{};
 f.body.targetRectangle=()=>({left:0,right:6,top:0,bottom:6});
 const {sprite}=f;
 sprite.random.next=()=>{reads.push([sprite.targetSprite,sprite.targetWidth,sprite.targetHeight]);return 0;};
 assert.equal(f.run(),2);assert.equal(f.run(),0);
 assert.deepEqual(reads,[[owner,0,0],[owner,4,0],[owner,4,8],[0,4,8]]);
 assert.deepEqual([sprite.targetSprite,sprite.targetWidth,sprite.targetHeight,sprite.targetDivisor],[0,4,8,3]);
});

test('leaving a walk keeps aiming at the moving toy until the queued target clear plays',()=>{
 const f=fixture([OP.targetSprite,16,15,19,3,1]),toy={middle:{x:11,y:12}},aim=[];
 f.body.resolveSprite=type=>{assert.equal(type,16);return toy;};
 f.body.aimAtTarget=p=>aim.push([p.x,p.y]);
 f.body.targetRectangle=()=>({left:10,top:10,right:25,bottom:20});
 assert.equal(f.run(),2);
 const cat={being:{sprite:f.sprite,body:f.body},field94b1:1};
 f.sprite.lookSprite=toy;
 stepOddballzLocomotion({cat},0,1,assert.fail,assert.fail);
 assert.equal(f.sprite.lookSprite,0);assert.equal(cat.field94b1,0);
 toy.middle.x=20;
 assert.equal(f.run(),2,'the pending walking frame still contacts the moving toy');
 assert.equal(f.run(),2);
 assert.equal(f.run(),1,'the queued clear stops movement targeting');
 assert.deepEqual(aim,[[11,12],[20,12],[20,12]]);
});

test('partial live banks fail but legacy trace-only bodies need no spatial callbacks',()=>{
 const partial=fixture([OP.lookFoward]);delete partial.bank[11];assert.throws(()=>partial.run(),/fudger 11/i);
 const legacy=fixture([OP.lookAtLocation,70,60,OP.lookAtSprite,5,OP.lookAtUser,OP.lookFoward]);delete legacy.sprite.fudgers;delete legacy.body.lookPoint;
 legacy.run();assert.deepEqual(legacy.events,['swing','body']);assert.equal(legacy.sprite.lookSprite,0);
});
