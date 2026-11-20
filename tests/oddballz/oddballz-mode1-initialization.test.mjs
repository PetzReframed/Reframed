//1068:1217..1247 mode1 ownership;13e5..1416 zero BallStates;4283 real reset.
//Real tiny geometry/controllers, no food owner, native resources or public input.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as creature from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzScriptSprite,loadOddballzScripts,stepOddballzScript,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
const long=(words,i)=>(words[i]&65535)|(words[i+1]<<16);
const zeroRect=()=>({left:0,top:0,right:0,bottom:0});
function fixture(){
 let draws=0,reads=0;const random={next(){return ++draws;}};
 const model=emptyOddballzLnzModel(),header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const animation=new Uint8Array(29),v=new DataView(animation.buffer);v.setUint32(0,29,true);v.setUint16(4,11,true);
 v.setInt16(21,20,true);v.setInt16(23,-10,true);v.setInt16(25,5,true);
 const args={model,ballz:createOddballzBallz(header,model),header,animations:n=>{assert.equal(n,0);reads++;return animation;},random,stage:{width:640,height:480},scene:null};
 return{args,model,random,draws:()=>draws,reads:()=>reads};
}
const make=f=>creature.createUnloadedOddballzMode1Body(f.args);
function supplied(f){const sprite=createOddballzScriptSprite(f.random,{levels:2,layers:2});sprite.fudgers=createOddballzScriptFudgers();f.args.sprite=sprite;return sprite;}
const library=()=>({states:2,start:1,any:0,actions:[{count:1,start:1,end:1,glue:0,transition:0,offset:0}],pool:Int16Array.of(4,OP.startPos,0,OP.endPos)});

test('generic mode1 initialization owns two5000-word stacks/two layers and exactly150 table draws',()=>{
 const f=fixture(),c=make(f),s=c.sprite;
 assert.equal(c.bodyMode,1);assert.equal(s.levels.length,2);assert.equal(s.layers.length,2);
 for(const stack of [...s.levels,...s.layers]){assert.equal(stack.words.length,5000);assert.equal(stack.pos,0);assert.equal(stack.top,0);}
 assert.deepEqual(Array.from(s.table),Array.from({length:150},(_,i)=>i+1));assert.equal(f.draws(),150);
 assert.equal(s.fudgers.length,76);assert.equal(s.library,null);assert.equal(c.library,null);assert.equal(f.reads(),0);
 assert.equal(s.throwDeceleration,6,'food +b8 setter belongs to later food setup, not generic mode1');
});

test('generic mode1 retains zero drawn/working history except the exact generic look-reset word',()=>{
 const f=fixture(),c=make(f),expected=new Int16Array(creature.ODDBALLZ_STATE_WORDS);expected[0x2f]=1;
 assert.deepEqual(c.state,expected);assert.ok(c.drawn.every(value=>value===0));assert.notEqual(c.state,c.drawn);
 assert.equal(long(c.state,7),0);assert.equal(long(c.state,0x15),0);assert.equal(c.pose,null);
 assert.deepEqual(c.rect,zeroRect());assert.deepEqual(c.publishedRect,zeroRect());assert.deepEqual(c.scriptBounds,zeroRect());assert.equal(c.middle,undefined);
 assert.equal(c.body.state,c.state);assert.equal(c.model,f.model);assert.equal(c.ballz,f.args.ballz);
 assert.ok(c.frames.loaded.every(row=>row===null));assert.equal(f.reads(),0);
 assert.deepEqual(Array.from(c.sprite.layerFirst),[-1,-1]);assert.deepEqual(Array.from(c.state.slice(0x41,0x4b)),Array(10).fill(0),'unused inline layer history is not filled with metadata sentinels');
});

test('supplied fresh mode1 owner keeps identities and resets all76 in order without consuming one-shot flags',()=>{
 const f=fixture(),s=supplied(f),owners=s.fudgers.slice(),levels=s.levels.slice(),layers=s.layers.slice(),events=[];
 s.loopDepth=2;s.quiet=1;s.lookSprite={};s.targetSprite={};s.level=1;s.levels[0].pos=2;s.levels[0].top=3;
 s.fudgers[17].setNow(23);s.fudgers[18].setNow(31);
 for(const [i,bank]of s.fudgers.entries()){const reset=bank.reset;bank.reset=function(){events.push(i);return reset.call(this);};}
 const c=make(f);assert.equal(c.sprite,s);assert.deepEqual(events,Array.from({length:76},(_,i)=>i));
 owners.forEach((owner,i)=>assert.equal(s.fudgers[i],owner));levels.forEach((owner,i)=>assert.equal(s.levels[i],owner));layers.forEach((owner,i)=>assert.equal(s.layers[i],owner));
 assert.deepEqual([s.loopDepth,s.quiet,s.lookSprite,s.targetSprite,s.level,s.levels[0].pos,s.levels[0].top],[0,0,0,0,0,0,0]);
 for(const i of [17,18])assert.deepEqual([s.fudgers[i].once,s.fudgers[i].target],[true,0]);
 assert.equal(f.draws(),150);assert.equal(f.reads(),0);
});

test('explicit later library load reuses the body and zero drawn history without posing or consuming pending scale setters',()=>{
 const f=fixture(),c=make(f),s=c.sprite,words=c.state,drawn=c.drawn,body=c.body,lib=library();
 s.fudgers[17].setNow(130);s.fudgers[18].setNow(100);loadOddballzScripts(s,lib,body);
 assert.equal(s.library,lib);assert.equal(c.body,body);assert.equal(c.state,words);assert.equal(c.drawn,drawn);assert.ok(drawn.every(value=>value===0));
 assert.deepEqual([long(words,7),long(words,0x15)],[0,0]);assert.equal(f.draws(),151);assert.equal(f.reads(),0);
 assert.equal(s.tableIndex,1);assert.equal(s.current,1);assert.equal(s.levels.length,2);assert.equal(s.layers.length,2);
 for(const i of [17,18])assert.deepEqual([s.fudgers[i].once,s.fudgers[i].target],[true,0],'load reset changes target but keeps pending once');
});

test('first actual mode1 interpreter applies later scale overrides and common translation while preserving Cat-only pending state',()=>{
 const f=fixture(),c=make(f),s=c.sprite,banks=s.fudgers,calls=[];loadOddballzScripts(s,library(),c.body);
 banks[18].setNow(6);banks[17].setNow(5);banks[6].setNow(19);banks[13].setDrift(3);banks[12].setDrift(2);
 for(const [i,bank]of banks.entries()){const update=bank.update;bank.update=function(value){calls.push([i,value]);return update.call(this,value);};}
 const answer=stepOddballzScript(s,c.body);
 assert.equal(answer&1,1);assert.deepEqual(calls.map(([i])=>i),[0,1,2,17,18,13,12]);
 assert.deepEqual(calls.filter(([i])=>i===17||i===18),[[17,-130],[18,-100]]);
 assert.deepEqual([long(c.state,0x15),long(c.state,7)],[135,106],'component-only supplied values: common projection adds native base after the one-shot value');
 assert.equal(banks[17].once,false);assert.equal(banks[18].once,false);assert.equal(banks[6].once,true);assert.equal(c.state[0x1e],0);
 assert.deepEqual(c.drawn,c.state);assert.deepEqual(c.publishedRect,c.rect);assert.ok(Number.isInteger(c.middle.x)&&Number.isInteger(c.middle.y));
 assert.deepEqual(c.scriptBounds,{left:c.state[0x3a],top:c.state[0x3b],right:c.state[0x3c],bottom:c.state[0x3d]});
 assert.equal(f.reads(),1);assert.equal(f.draws(),151);
});

test('mode1 initializer rejects incompatible or loaded supplied script owners without changing their storage',()=>{
 for(const kind of ['cat','loaded','missing banks']){
  const f=fixture(),s=kind==='cat'?createOddballzScriptSprite(f.random):supplied(f);f.args.sprite=s;
  if(kind==='cat')s.fudgers=createOddballzScriptFudgers();if(kind==='loaded')s.library=library();if(kind==='missing banks')delete s.fudgers;
  const level=s.levels[0];level.top=2;level.words[0]=123;
  assert.throws(()=>make(f),error=>error.name==='Error'&&/mode.?1|fresh|controller|fudger/i.test(error.message));assert.equal(level.top,2);assert.equal(level.words[0],123);assert.equal(f.draws(),150);assert.equal(f.reads(),0);
 }
});
