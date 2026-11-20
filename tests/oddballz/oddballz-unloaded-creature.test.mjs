//Initial Cat body before1408: genuine one-ball geometry and controllers,
//constructor-default model and frame0, no script library or original assets.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as creature from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzScriptSprite,clearOddballzScript,stepOddballzScript,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
import {initializeOddballzCatFudgers,resetOddballzBaseEffects,resetOddballzEggScaleFudgers} from '../../web/oddballz/states.js';
const long=(words,i)=>(words[i]&65535)|(words[i+1]<<16);
const zeroRect=()=>({left:0,top:0,right:0,bottom:0});
function fixture(){
 let draws=0,reads=0;const events=[],random={next(){draws++;events.push('rng');return 100;}},sprite=createOddballzScriptSprite(random);
 sprite.fudgers=createOddballzScriptFudgers();draws=0;events.length=0;
 const model=emptyOddballzLnzModel(),header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const animation=new Uint8Array(29),v=new DataView(animation.buffer);v.setUint32(0,29,true);v.setUint16(4,11,true);
 v.setInt16(21,20,true);v.setInt16(23,-10,true);v.setInt16(25,5,true);
 const args={model,ballz:createOddballzBallz(header,model),header,animations:n=>{assert.equal(n,0);reads++;events.push('animation');return animation;},random,sprite,stage:{width:640,height:480},scene:null};
 return{args,sprite,banks:sprite.fudgers,model,events,draws:()=>draws,reads:()=>reads};
}
const make=f=>creature.createUnloadedOddballzCreature(f.args);
function enterEgg(f,c){
 const percentages=new Int16Array(179),timed=new Int16Array(20);
 initializeOddballzCatFudgers(f.sprite,f.model);
 clearOddballzScript(f.sprite,2,c.body);
 resetOddballzBaseEffects(f.sprite,f.model,0x54,percentages,timed);
 resetOddballzEggScaleFudgers(f.sprite,f.model,0x54,percentages);
 return{percentages,timed};
}

test('unloaded body retains zero drawn state and native working defaults without posing, loading scripts or drawing RNG',()=>{
 const f=fixture(),c=make(f);
 assert.equal(c.sprite,f.sprite);assert.equal(c.model,f.model);assert.equal(c.ballz,f.args.ballz);assert.equal(c.library,null);assert.equal(c.sprite.library,null);
 assert.equal(c.state.length,creature.ODDBALLZ_STATE_WORDS);assert.notEqual(c.state,c.drawn);assert.ok(c.drawn.every(v=>v===0));
 const expected=new Int16Array(creature.ODDBALLZ_STATE_WORDS);expected[7]=100;expected[0x15]=130;expected[0x2f]=1;
 assert.deepEqual(c.state,expected);assert.equal(c.state[0],0);assert.equal(c.pose,null);
 assert.deepEqual(c.rect,zeroRect());assert.deepEqual(c.publishedRect,zeroRect());assert.deepEqual(c.scriptBounds,zeroRect());
 assert.equal(c.middle,undefined,'native stored point is not established until a rectangle is actually published');
 assert.ok(c.frames.loaded.every(row=>row===null));assert.equal(f.reads(),0);assert.equal(f.draws(),0);
 assert.equal(c.body.state,c.state);assert.equal(c.body.ballCount,1);assert.equal(c.body.defaultGlue,0);assert.equal(c.body.stage,c.stage);
 for(const name of ['frameFlags','lookPoint','prepareSwing','alignedFrame','endOfUpdate'])assert.equal(typeof c.body[name],'function');
});

test('unloaded setup invokes the real generic reset on the same76 owners and fresh script stacks',()=>{
 const f=fixture(),events=[],owners=f.banks.slice();
 f.sprite.loopDepth=3;f.sprite.lookSprite={};f.sprite.targetSprite={};f.sprite.quiet=1;f.sprite.level=2;
 f.sprite.levels[0].pos=2;f.sprite.levels[0].top=4;f.sprite.alignGoal=1;f.sprite.alignBall.set=1;f.sprite.acuteness=99;f.sprite.interruptible=0;
 f.banks[17].setNow(23);
 for(const [i,bank]of f.banks.entries()){const reset=bank.reset;bank.reset=function(){events.push(i);return reset.call(this);};}
 const c=make(f);assert.deepEqual(events,Array.from({length:76},(_,i)=>i));f.banks.forEach((bank,i)=>assert.equal(bank,owners[i]));
 assert.deepEqual([f.sprite.loopDepth,f.sprite.lookSprite,f.sprite.targetSprite,f.sprite.quiet,f.sprite.level,f.sprite.levels[0].pos,f.sprite.levels[0].top,f.sprite.alignGoal,f.sprite.alignBall.set],[0,0,0,0,0,0,0,0,0]);
 assert.equal(f.sprite.acuteness,4);assert.equal(f.sprite.interruptible,1);assert.equal(c.state[0x2f],1);
 assert.deepEqual([f.banks[17].once,f.banks[17].target],[true,0],'generic reset retains override flag but resets the default target');
 assert.equal(f.reads(),0);assert.equal(f.draws(),0);
});

test('real clear2 and inEgg reset helpers feed the first actual frame0 interpreter and publish its geometry',()=>{
 const f=fixture(),c=make(f),{percentages,timed}=enterEgg(f,c),stack=f.sprite.levels[0];
 assert.deepEqual(Array.from(stack.words.slice(0,stack.top)),[OP.disableFudgeAim,0,OP.glueScriptsBall,0]);
 assert.equal(f.reads(),0);assert.equal(f.banks[17].once,true);assert.equal(f.banks[18].once,true);
 const answer=stepOddballzScript(f.sprite,c.body);
 assert.equal(answer&1,1);assert.equal(f.reads(),1);assert.equal(f.draws(),0);assert.equal(c.state[0],0);
 assert.deepEqual([long(c.state,0x15),long(c.state,7)],[30,0]);assert.equal(f.banks[17].once,false);assert.equal(f.banks[18].once,false);
 assert.deepEqual([c.state[0x1e],c.state[0x1f]],[16,16],'the actual eyelid controllers advance with the hidden body');
 assert.deepEqual(c.drawn,c.state);assert.deepEqual(c.publishedRect,c.rect);assert.ok(Number.isInteger(c.middle.x)&&Number.isInteger(c.middle.y));
 assert.deepEqual(c.scriptBounds,{left:c.state[0x3a],top:c.state[0x3b],right:c.state[0x3c],bottom:c.state[0x3d]});
 assert.equal(percentages[7],100);assert.equal(percentages[9],100);assert.equal(percentages[10],0);
 assert.deepEqual(Array.from(timed).filter((_,i)=>i%2===0),Array(10).fill(-1));assert.equal(c.sprite.library,null);
});

test('later hidden interpreter steps preserve real controller history and reuse the same lazy animation',()=>{
 const f=fixture(),c=make(f),owners=f.banks.slice();enterEgg(f,c);
 stepOddballzScript(f.sprite,c.body);const velocity=f.banks[6].velocity;assert.ok(velocity>0);
 stepOddballzScript(f.sprite,c.body);
 assert.deepEqual([c.state[0x1e],c.state[0x1f]],[30,30]);assert.equal(f.banks[6].velocity,0);
 assert.deepEqual([long(c.state,0x15),long(c.state,7)],[30,0]);assert.equal(f.reads(),1);assert.equal(f.draws(),0);assert.equal(f.sprite.frameCount,2);
 f.banks.forEach((bank,i)=>assert.equal(bank,owners[i]));assert.equal(c.body.state,c.state);assert.equal(c.sprite.library,null);
});

test('unloaded factory requires the existing script owner and leaves animation validation at its first real use',()=>{
 const f=fixture();delete f.args.sprite;
 assert.throws(()=>make(f),error=>error.name==='Error'&&/script.*sprite|sprite.*owner/i.test(error.message));assert.equal(f.draws(),0);
 const g=fixture();g.args.animations=()=>Uint8Array.of(0);const c=make(g);enterEgg(g,c);
 assert.throws(()=>stepOddballzScript(g.sprite,c.body),/BDT|frame/i);assert.equal(g.draws(),0);
});

test('loaded factory retains library-load RNG, initial pose, centered rectangle and copied drawn-state behavior',()=>{
 const f=fixture(),library={states:2,start:1,any:0,actions:[],pool:new Int16Array()},c=creature.createOddballzCreature({...f.args,library,frame:0});
 assert.equal(c.library,library);assert.equal(c.sprite.library,library);assert.deepEqual(f.events,['rng','animation']);
 assert.equal(f.draws(),1);assert.equal(f.reads(),1);assert.ok(c.pose);assert.equal(c.state[0],0);
 assert.deepEqual([long(c.drawn,7),long(c.drawn,0x15),c.drawn[0x2f]],[100,130,1]);
 assert.deepEqual(c.publishedRect,c.rect);assert.equal(c.middle.x,320);assert.equal(c.middle.y,240);
 assert.equal(c.body.state,c.state);assert.equal(c.scriptBounds,undefined,'loaded factory keeps its existing first-publication boundary');
});
