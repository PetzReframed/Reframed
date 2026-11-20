// Real state23/24/25 ->10b8:0c83 layer admission/action/Extra Sounds path.
// Tiny synthetic SCP/pose, actual interpreter, full banks and throw adapter.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import * as scripts from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzCrate,createOddballzEgg,createOddballzSprite} from '../../web/oddballz/egg.js';
const OP=scripts.ODDBALLZ_OPCODES;
function fixture(){
 let answers=[],calls=0;const trace=[],random={next(){calls++;const n=answers.length?answers.shift():100;trace.push(['random',n]);return n;}},stage={width:640,height:480};
 const cat=states.createOddballzCat(),sprite=scripts.createOddballzScriptSprite(random),state=new Int16Array(0x5cc),pool=[];
 const actions=Array.from({length:0x408},(_,i)=>{const offset=pool.length,frames=i<552?[10,11,12]:[i];pool.push(frames.length+3,OP.startPos,...frames,OP.endPos);return{count:1,start:2,end:2,glue:0,transition:0,offset};});
 actions[5].transition=1;actions[5].end=133;
 const body={state,ballCount:67,defaultGlue:0,stage,frameFlags:()=>3,alignedFrame(f){state[0]=f;},endOfUpdate(){trace.push(['body',state[0],state[0x46]]);}};
 const cursor={type:5,middle:{x:107,y:103}};body.resolveSprite=type=>{assert.equal(type,5);return cursor;};
 scripts.loadOddballzScripts(sprite,{states:134,start:1,any:0,actions,pool:Int16Array.from(pool)},body);sprite.current=sprite.planned=2;sprite.fudgers=createOddballzScriptFudgers();sprite.table.fill(0);sprite.tableIndex=0;sprite.trace=trace;
 const physicalPointer={x:Int16Array.from([100,92,88]),y:Int16Array.from([110,114,122])};body.throwMotion=scripts.createOddballzThrowMotion(sprite,physicalPointer);
 const sizes=new Int16Array(67),positions=new Int16Array(201);sizes[36]=20;positions[108]=7;positions[109]=3;state[7]=100;state[21]=256;
 const model={extraSounds:30,scale:100,ballScale:256,sizeDiffs:new Int16Array(67)},being={sprite,body,state,model,ballz:{balls:67,added:0,sizes},scriptBounds:{left:0,top:0,right:40,bottom:40},middle:{x:120,y:120},rect:{left:100,top:100,right:140,bottom:140},poseOf:()=>({positions,bounds:{left:0,top:0,right:40,bottom:40}})};
 Object.assign(cat,{being,inEgg:0,held:1,trace,sliders:new Int16Array(15).fill(50),baseSize:{width:40,height:40},scaleBounds:{ball:[100,400],model:[20,200]}});cat.gs.state=5;cat.sm.state=0x23;
 const shelf={left:0,top:0,right:400,bottom:80,width:400,height:80},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const crate=createOddballzCrate({named:name=>name==='ShlfA'?shelf:small},[]);crate.funnel=0;
 const w={cat,random,stage,physicalPointer,held:1,list:[9,10,11].map(type=>({type,field8235:0,holder:null,sm:{state:0}})),crate,egg:createOddballzEgg(),funnel:createOddballzSprite(2),place:{x:0,y:300},shell:{x:[107,107],y:[103,103],right:[1,0],eggTray:0,eggSlot:0},retail:true,shapePercentages:new Int16Array(179),cursor(){},cursorGo(){},afterScript(){trace.push(['after script']);}};
 trace.length=0;calls=0;return{w,cat,sprite,state,body,trace,calls:()=>calls,setRandom(...values){answers=values;calls=0;},
  done(){const stack=sprite.levels[sprite.level];stack.pos=stack.top=0;sprite.action=-1;},layers(){return trace.filter(e=>e[0]==='layer play').map(e=>e[2]);},plays(){return trace.filter(e=>e[0]==='play').map(e=>e[1]);}};
}
const held=(f,enter=0)=>states.stepOddballzDangling(f.w,enter);
test('held entry queues and executes emotion25 before action42 and puts Extra Sounds RNG before pan drift',()=>{
 const f=fixture();f.setRandom(777,29,49,1);held(f,1);
 assert.deepEqual(f.layers(),[0x2f5,0x370]);assert.deepEqual(f.plays(),[42]);assert.equal(f.calls(),4);assert.equal(f.sprite.fudgers[0].drift,2);
 assert.equal(f.state[0x46],0x2f5);assert.equal(f.sprite.layerFirst[0],0x2f5);
 const at=name=>f.trace.findIndex(e=>e[0]===name);assert.ok(at('sound stop')<at('emotion'));assert.ok(at('emotion')<at('layer play'));assert.ok(at('layer play')<at('play'));assert.ok(at('play')<at('body'));
 assert.deepEqual(f.trace.filter(e=>e[0]==='random').map(e=>e[1]),[777,29,49,1]);
});
test('held completion queues the ordinary animation after this update and executes it on the next real step',()=>{
 const f=fixture();f.cat.sliders[2]=0;f.cat.ticks=11;f.cat.being.model.extraSounds=101;f.done();f.setRandom(29,100);held(f);
 assert.deepEqual(f.layers(),[0x300,0x370]);assert.equal(f.calls(),2);assert.deepEqual(f.plays(),[224,136]);assert.equal(f.state[0x46],0,'an inactive layer preserves the initial displayed-frame word in this fixture');
 assert.ok(f.trace.findIndex(e=>e[0]==='after script')<f.trace.findIndex(e=>e[0]==='layer play'));
 held(f);assert.equal(f.state[0x46],0x300);
});
test('busy held animation refuses an ordinary emotion without consuming its Extra Sounds probability',()=>{
 const f=fixture();f.cat.sliders[2]=0;f.cat.ticks=11;f.done();const layer=f.sprite.layers[0];layer.words.set([700,701]);layer.pos=0;layer.top=layer.most=2;f.sprite.layerFirst[0]=700;f.sprite.layerRepeat[0]=1;
 f.setRandom(29);held(f);assert.deepEqual(f.layers(),[]);assert.equal(f.calls(),1);assert.equal(f.state[0x46],700);assert.equal(layer.words[layer.pos],701);assert.ok(f.trace.some(e=>e[0]==='emotion'&&e[1]===37));
});
test('post-dangling queues its chosen real layer before throw interpretation and keeps native draw order',()=>{
 const f=fixture();f.cat.sm.state=0x24;f.sprite.fudgers[1].value=15;f.setRandom(74,2,29);states.stepOddballzPostDangling(f.w,1);
 assert.deepEqual(f.plays(),[529]);assert.deepEqual(f.layers(),[0x2df,0x370]);assert.equal(f.calls(),3);assert.equal(f.state[0x46],0x2df);
 assert.ok(f.trace.findIndex(e=>e[0]==='play')<f.trace.findIndex(e=>e[0]==='emotion'));assert.ok(f.trace.findIndex(e=>e[0]==='layer play')<f.trace.findIndex(e=>e[0]==='body'));
 assert.equal(f.sprite.fudgers[12].mode,4);assert.equal(f.sprite.fudgers[13].mode,4);
});
test('funnel entry plays the selected priority emotion before spin RNG and five main actions',()=>{
 const f=fixture();f.cat.sm.state=0x25;f.w.crate.funnel=1;f.setRandom(4,29,49,9);states.stepOddballzSuckedIntoFunnel(f.w,1);
 assert.deepEqual(f.layers(),[0x301,0x370]);assert.deepEqual(f.plays(),[137,137,137,137,137]);assert.equal(f.calls(),4);assert.equal(f.sprite.fudgers[0].drift,19);assert.equal(f.state[0x46],0x301);
 assert.deepEqual(f.trace.filter(e=>e[0]==='random').map(e=>e[1]),[4,29,49,9]);assert.ok(f.trace.findIndex(e=>e[0]==='layer play')<f.trace.findIndex(e=>e[0]==='play'));
});
test('missing required emotion model metadata stops the state before later main-action and drift work',()=>{
 const f=fixture();delete f.cat.being.model.extraSounds;assert.throws(()=>held(f,1),/extra sounds/i);
 assert.deepEqual(f.plays(),[]);assert.equal(f.sprite.updates,0);assert.equal(f.sprite.fudgers[0].mode,0);
});