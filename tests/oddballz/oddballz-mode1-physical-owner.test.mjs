//1068:10d0 operates on the existing1130 Sprite;1070 tail dispatches its actual+4.
//Tiny real body/controllers/script, no food state, fake physics or dirty callback.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createUnloadedOddballzMode1Body} from '../../web/oddballz/creature.js';
import {createOddballzSprite,setOddballzSpriteRect} from '../../web/oddballz/egg.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {loadOddballzScripts,stepOddballzScript,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
const stage={width:640,height:480},zero=()=>({left:0,top:0,right:0,bottom:0});
const library=()=>({states:2,start:1,any:0,actions:[{count:1,start:1,end:1,glue:0,transition:0,offset:0}],pool:Int16Array.of(4,OP.startPos,0,OP.endPos)});
function fixture(){
 let draws=0,reads=0;const random={next(){return ++draws;}},physicalOwner=createOddballzSprite(9);
 setOddballzSpriteRect(physicalOwner,{left:100,top:120,right:120,bottom:140},stage);
 const model=emptyOddballzLnzModel(),header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const animation=new Uint8Array(29),v=new DataView(animation.buffer);v.setUint32(0,29,true);v.setUint16(4,11,true);
 v.setInt16(21,20,true);v.setInt16(23,-10,true);v.setInt16(25,5,true);
 const args={physicalOwner,model,ballz:createOddballzBallz(header,model),header,animations:n=>{assert.equal(n,0);reads++;return animation;},random,stage,scene:null};
 return{args,physicalOwner,draws:()=>draws,reads:()=>reads};
}
const make=f=>createUnloadedOddballzMode1Body(f.args);
function start(c){
 loadOddballzScripts(c.sprite,library(),c.body);
 c.sprite.fudgers[17].setNow(0);c.sprite.fudgers[18].setNow(0);
 c.sprite.fudgers[12].setDrift(0);c.sprite.fudgers[13].setDrift(0);
 return stepOddballzScript(c.sprite,c.body);
}

test('mode1 body is attached to the actual physical Sprite without cloning or resetting its geometry',()=>{
 const f=fixture(),owner=f.physicalOwner,r=owner.rect,p=owner.middle,clamp=owner.clampRect;owner.field7e67=9;
 const c=make(f);assert.ok(c===owner,'body uses the same actual physical owner');assert.equal(c.rect,r);assert.equal(c.middle,p);assert.equal(c.clampRect,clamp);
 assert.deepEqual(r,{left:100,top:120,right:120,bottom:140});assert.deepEqual(p,{x:110,y:130});assert.equal(c.field7e67,9);
 assert.deepEqual(c.publishedRect,r);assert.notEqual(c.publishedRect,r);assert.equal(c.type,9);assert.equal(c.bodyMode,1);
 assert.equal(f.draws(),150);assert.equal(f.reads(),0);assert.ok(c.drawn.every(v=>v===0));assert.equal(c.state[0x2f],1);
});

test('actual mode1 interpretation publishes into the same physical geometry and retires the optional rectangle',()=>{
 const f=fixture(),owner=f.physicalOwner,r=owner.rect,p=owner.middle,clamp=owner.clampRect,c=make(f);
 Object.assign(clamp,{left:1,top:2,right:3,bottom:4});owner.offStage=1;owner.field7e67=7;
 assert.equal(start(c)&1,1);
 assert.ok(c===owner,'body uses the same actual physical owner');assert.equal(c.rect,r);assert.equal(c.middle,p);assert.equal(c.clampRect,clamp);
 assert.deepEqual(clamp,zero());assert.equal(owner.offStage,0);assert.equal(owner.field7e67,7);
 assert.deepEqual(c.publishedRect,r);assert.deepEqual(c.drawn,c.state);assert.equal(f.reads(),1);assert.equal(f.draws(),151);
 assert.notDeepEqual(r,{left:100,top:120,right:120,bottom:140},'the real body changed geometry');
});

test('unchanged body keeps the optional rectangle but a changed pose key still invokes physical publication',()=>{
 const f=fixture(),c=make(f);start(c);const r=c.rect,p=c.middle;
 Object.assign(c.clampRect,{left:10,top:20,right:30,bottom:40});
 c.body.endOfUpdate(0);assert.deepEqual(c.clampRect,{left:10,top:20,right:30,bottom:40});
 c.state[0x28]=1;c.body.endOfUpdate(0);
 assert.deepEqual(c.clampRect,zero());assert.equal(c.rect,r);assert.equal(c.middle,p);assert.deepEqual(c.publishedRect,r);
});

test('prediction restores physical inline owners and values but retains actual frame-cache work',()=>{
 const f=fixture(),c=make(f);assert.ok(c===f.physicalOwner,'body uses the same actual physical owner');start(c);
 Object.assign(c.clampRect,{left:1,top:2,right:3,bottom:4});c.offStage=1;
 const r=c.rect,p=c.middle,clamp=c.clampRect,published=c.publishedRect,bounds=c.scriptBounds;
 const before={rect:{...r},point:{...p},published:{...published},bounds:{...bounds},state:c.state.slice(),drawn:c.drawn.slice()};
 const saved=c.body.capturePrediction(),loaded=c.frames.loaded[0],draws=f.draws();
 c.sprite.fudgers[12].setDrift(4);c.sprite.fudgers[13].setDrift(-3);c.body.endOfUpdate(0);
 assert.deepEqual(clamp,zero());assert.equal(c.offStage,0);assert.notDeepEqual(r,before.rect);
 c.clampRect={left:8,top:8,right:8,bottom:8};c.body.restorePrediction(saved);
 assert.equal(c.rect,r);assert.equal(c.middle,p);assert.equal(c.clampRect,clamp);assert.equal(c.publishedRect,published);assert.equal(c.scriptBounds,bounds);
 assert.deepEqual(r,before.rect);assert.deepEqual(p,before.point);assert.deepEqual(clamp,{left:1,top:2,right:3,bottom:4});assert.equal(c.offStage,1);
 assert.deepEqual(published,before.published);assert.deepEqual(bounds,before.bounds);assert.deepEqual(c.state,before.state);assert.deepEqual(c.drawn,before.drawn);
 assert.ok(c.frames.loaded[0]===loaded,'loaded frame cache stays external');assert.equal(f.draws(),draws);
});

test('physical publication failure preserves clear prefix before drawn and comparison-snapshot publication',()=>{
 const f=fixture(),c=make(f);assert.ok(c===f.physicalOwner,'body uses the same actual physical owner');start(c);
 const failure=Error('physical clear right'),published={...c.publishedRect},drawn=c.drawn.slice();
 const clamp={left:1,top:2,get right(){return 3;},set right(value){throw failure;},bottom:4};c.clampRect=clamp;
 c.state[0x28]=1;
 assert.throws(()=>c.body.endOfUpdate(0),error=>error===failure);
 assert.equal(clamp.left,0);assert.equal(clamp.top,0);assert.equal(clamp.right,3);assert.equal(clamp.bottom,4);
 assert.deepEqual(c.publishedRect,published);assert.deepEqual(c.drawn,drawn);assert.equal(c.state[0x28],1);
});

test('incomplete physical storage fails before table RNG or body attachment rather than allocating replacement owners',()=>{
 for(const field of ['rect','middle','clampRect']){
  const f=fixture(),owner=f.physicalOwner;delete owner[field];
  assert.throws(()=>make(f),error=>error.name==='Error'&&/physical|rectangle|owner/i.test(error.message));
  assert.equal(f.draws(),0);assert.equal(f.reads(),0);assert.equal(owner.body,undefined);assert.equal(owner[field],undefined);
 }
});
