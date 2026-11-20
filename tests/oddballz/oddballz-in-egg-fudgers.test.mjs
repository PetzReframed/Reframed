//10d8:0386 entry with a real one-ball body and real world release owner.
//No startup-body substitute, assets, browser, sound or profile-save acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzWorld} from '../../web/oddballz/world.js';
import {setOddballzGlobal,tickOddballzCat,ODDBALLZ_GLOBAL as G} from '../../web/oddballz/states.js';
import {createOddballzCreature} from '../../web/oddballz/creature.js';
import {createOddballzBallz} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
const long=(w,i)=>(w[i]&65535)|(w[i+1]<<16);
function fixture(){
 let calls=0;const random={next(){calls++;return 100;}},stage={width:640,height:480};
 const base={left:0,top:0,right:200,bottom:100,width:200,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const w=createOddballzWorld({shelf:{named:n=>n==='ShlfA'?base:small},eggs:[],creatures:new Map()},stage,random);
 const model=emptyOddballzLnzModel(),animation=new Uint8Array(29),v=new DataView(animation.buffer);
 v.setUint32(0,29,true);v.setUint16(4,11,true);
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const library={states:2,start:1,any:0,actions:[{count:1,start:1,end:1,glue:0,transition:0,offset:0}],pool:Int16Array.of(4,OP.startPos,0,OP.endPos)};
 const c=createOddballzCreature({model,ballz:createOddballzBallz(header,model),header,animations:()=>animation,library,random,stage,frame:0,scene:null});
 c.sprite.fudgers=createOddballzScriptFudgers();w.cat.being=c;w.catSprite=c.sprite;w.cat.scaleBounds=model.scaleBounds;
 const held=createOddballzSprite(16),other=createOddballzSprite(17);held.holder='cat';held.shown=0;other.holder='shelf';w.list.push(held,other);
 w.cat.tray=9;w.cat.slot=8;w.shell.eggTray=2;w.shell.eggSlot=3;w.shapePercentages.fill(55);
 w.cat.timedEmotions.set([4,123,6,456]);w.cat.emotionCooldown=7;w.cat.learningCooldown=8;
 c.sprite.lookSprite={type:99};c.sprite.acuteness=17;c.state[0x20]=25;
 calls=0;return{w,c,banks:c.sprite.fudgers,held,other,calls:()=>calls};
}
const enter=f=>setOddballzGlobal(f.w,G.egg);

test('inEgg resets base effects and scale one-shots before real release, metadata, null look and empty-script body tail',()=>{
 const f=fixture(),events=[],{w,c,banks}=f;
 const configure=banks[14].configure;banks[14].configure=function(...args){events.push(['base',w.cat.shown,w.cat.holder]);return configure.apply(this,args);};
 for(const i of [17,18]){const now=banks[i].setNow;banks[i].setNow=function(n){events.push(['now',i,n,w.cat.timedEmotions[0]]);return now.call(this,n);};}
 const release=w.releaseCatContents;w.releaseCatContents=()=>{events.push(['release',banks[17].once,banks[18].once,w.cat.tray,w.cat.slot]);release();};
 const reset=banks[3].reset;banks[3].reset=function(){events.push(['look',f.held.holder,w.cat.tray,w.cat.slot]);return reset.call(this);};
 const update=c.body.endOfUpdate;c.body.endOfUpdate=function(...args){const stack=c.sprite.levels[c.sprite.level];events.push(['body',banks[17].once,banks[18].once,c.sprite.lookSprite,stack.pos===stack.top]);return update.apply(this,args);};
 enter(f);
 assert.deepEqual(events,[['base',0,'egg'],['base',0,'egg'],['now',17,-130,-1],['now',18,-100,-1],['now',17,-100,-1],['now',18,-100,-1],['release',true,true,9,8],['look',null,2,3],['body',true,true,0,true]]);
 assert.deepEqual([long(c.state,0x15),long(c.state,7)],[30,0]);assert.equal(banks[17].once,false);assert.equal(banks[18].once,false);
 assert.ok(c.scriptBounds,'empty script still reaches the real body publication tail');
 assert.equal(f.held.holder,null);assert.equal(f.held.shown,1);assert.equal(f.other.holder,'shelf');
 assert.deepEqual([c.state[0x2f],c.state[0x20],c.sprite.acuteness],[1,0,c.sprite.acutenessDefault]);assert.equal(f.calls(),1);
 assert.deepEqual(Array.from(w.cat.timedEmotions).filter((_,i)=>i%2===0),Array(10).fill(-1));
 assert.deepEqual([w.cat.timedEmotions[1],w.cat.timedEmotions[3],w.cat.emotionCooldown,w.cat.learningCooldown],[123,456,7,8]);
 assert.equal(w.shapePercentages[7],100);assert.equal(w.shapePercentages[9],100);assert.equal(w.shapePercentages[86],0);assert.equal(w.shapePercentages[87],55);
});

test('ordinary inEgg updates do not repeat entry resets or release',()=>{
 const f=fixture();enter(f);f.w.cat.timedEmotions[0]=3;f.w.shapePercentages[7]=42;
 f.w.releaseCatContents=()=>assert.fail('entry release repeated');const updates=f.c.sprite.updates;tickOddballzCat(f.w);
 assert.equal(f.w.cat.timedEmotions[0],3);assert.equal(f.w.shapePercentages[7],42);assert.equal(f.c.sprite.updates,updates+1);assert.equal(f.calls(),2);
});

test('missing release owner fails after scale reset but before metadata, look and body update',()=>{
 const f=fixture(),updates=f.c.sprite.updates;delete f.w.releaseCatContents;
 assert.throws(()=>enter(f),/release.*not ported/i);assert.equal(f.banks[17].target,-100);assert.equal(f.banks[17].once,true);
 assert.deepEqual([f.w.cat.tray,f.w.cat.slot],[9,8]);assert.equal(f.c.sprite.lookSprite.type,99);assert.equal(f.c.sprite.updates,updates);assert.equal(f.calls(),0);
});

test('loaded legacy body without banks preserves its explicit no-controller boundary',()=>{
 const f=fixture();delete f.c.sprite.fudgers;delete f.w.releaseCatContents;enter(f);
 assert.deepEqual([long(f.c.state,0x15),long(f.c.state,7)],[130,100]);assert.equal(f.w.shapePercentages[7],55);assert.equal(f.w.cat.timedEmotions[0],4);
 assert.equal(f.held.holder,'cat');assert.deepEqual([f.w.cat.tray,f.w.cat.slot],[2,3]);assert.equal(f.calls(),1);
});

test('public no-body startup remains without installed controllers or scale consumption',()=>{
 const f=fixture();f.w.cat.being=null;delete f.w.catSprite.fudgers;enter(f);
 assert.equal(f.w.cat.being,null);assert.equal(f.w.catSprite.fudgers,undefined);assert.equal(f.w.shapePercentages[7],55);assert.equal(f.held.holder,'cat');assert.equal(f.calls(),1);
});

test('global egg re-centers a tilted hidden body after the in-egg entry and requires each used bank',()=>{
 for(const missing of [false,true]){
  const f=fixture(),{w,c,banks}=f;
  // The wobble gate is read immediately after the in-egg interpreter step.
  w.random.next=()=>{
   c.body.state[10]=19;c.body.state[11]=-7;c.sprite.swing=1;
   banks[2].setNow(19);banks[1].setNow(-7);
   if(missing)delete banks[1];
   return 100;
  };
  if(missing)assert.throws(()=>enter(f),TypeError);else enter(f);
  assert.equal(w.cat.sm.state,84);assert.equal(c.sprite.swing,0);
  assert.deepEqual([banks[2].alignmentValue,banks[2].alignmentFrames,banks[2].mode],[0,5,3]);
  if(!missing)assert.deepEqual([banks[1].alignmentValue,banks[1].alignmentFrames,banks[1].mode],[0,5,3]);
 }
});
