// Return to the egg: native 10d8:01a8 and 1158:1010, with the real script interpreter.
// Synthetic filmstrip/library only; no assets, browser, timer, or native game run.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as eggs from '../../web/oddballz/egg.js';
import {createOddballzWorld} from '../../web/oddballz/world.js';
import {applyOddballzBaseResponse,createOddballzCat,setOddballzGlobal,stepOddballzJumpInFunnel,tickOddballzCat,ODDBALLZ_GLOBAL as G,ODDBALLZ_STATE as S} from '../../web/oddballz/states.js';
import {createOddballzShell} from '../../web/oddballz/input.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzScriptSprite,loadOddballzScripts,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';

function strip(){
 const frames=[
  {name:'GrabbedA',left:0,top:0,right:6,bottom:8,flags:4},
  {name:'IntoEggA',left:-4,top:-2,right:4,bottom:6,flags:0},
  {name:'',left:-3,top:-1,right:3,bottom:5,flags:4},
  {name:'WobblesA',left:0,top:0,right:6,bottom:8,flags:4},
 ];
 return{frames,named:name=>frames.find(f=>f.name===name)};
}
function fixture(parity=0){
 let calls=0,answers=[];const random={next(){calls++;return answers.length?answers.shift():100;}};
 const stage={width:100,height:80},shell=createOddballzShell(stage),cat=createOddballzCat(),egg=eggs.createOddballzEgg();
 egg.player=eggs.createOddballzFilmstripPlayer(strip());egg.code='WA';
 eggs.setOddballzSpriteRect(egg,{left:10,top:12,right:16,bottom:20},stage);
 const sprite=createOddballzScriptSprite(random),trace=[],body={state:new Int16Array(0x5cc),ballCount:1,defaultGlue:0,stage,
  frameFlags:()=>0,alignedFrame(frame){this.state[0]=frame;},endOfUpdate(){trace.push(['frame',this.state[0]]);}};
 const library={states:2,start:1,any:0,actions:Array.from({length:0x3f2},()=>({count:1,start:1,end:1,glue:0,transition:0,offset:0})),
  pool:Int16Array.from([8,OP.startPos,10,OP.cueCode,0,11,12,OP.endPos])};
 loadOddballzScripts(sprite,library,body);sprite.trace=trace;
 Object.assign(cat,{inEgg:0,shown:1,holder:null,being:{sprite,body,scriptBounds:{left:0,top:0,right:20,bottom:20},rect:{left:30,top:20,right:50,bottom:40}},trace});
 cat.gs.state=G.idling;cat.sm.state=S.passTheTime;shell.eggTray=1;shell.eggSlot=6;
 const w={cat,egg,stage,shell,random,crate:{out:[{tray:1,slot:6}]},grabWait:0,screenSaver:false,retail:true,
  cursorGo(){},cursorReset(){},cursorRun(){},note(...event){trace.push(event);},canHatch:()=>false,
  centreCat(x,y){const r=cat.being.rect,dx=x-Math.trunc((r.left+r.right)/2),dy=y-Math.trunc((r.top+r.bottom)/2);r.left+=dx;r.right+=dx;r.top+=dy;r.bottom+=dy;},
  afterScript(){trace.push(['after script']);},releaseCatContents(){trace.push(['release contents']);}};
 const before=calls;answers=[parity];return{w,cat,egg,sprite,trace,calls:()=>calls-before};
}
test('fear response 100 copies its packet and starts enterEgg once without requesting a funnel walk',()=>{
 const {w,cat,egg}=fixture();cat.field946d=0;cat.field9273=-1;
 const packet=[8,170,100,100,-1,25,undefined];
 applyOddballzBaseResponse(w,packet);
 const saved=cat.transformationPacket;
 assert.deepEqual(saved,packet);assert.notEqual(saved,packet);
 assert.deepEqual([cat.gs.state,cat.sm.state,cat.request,egg.takeable],[G.egg,S.enterEgg,0,0]);
 for(const local of [S.enterEgg,S.inEgg]){
  cat.sm.state=local;applyOddballzBaseResponse(w,[5,7,100,100,-1,50,undefined]);
  assert.equal(cat.transformationPacket,saved);assert.equal(cat.field946d,1);
 }
});
for(const parity of [0,1])test(`enterEgg selects the native action for rand parity ${parity}, blocks pickup, and waits for cue zero`,()=>{
 const f=fixture(parity),{w,cat,egg,sprite}=f;
 setOddballzGlobal(w,G.egg);
 assert.equal(cat.sm.state,S.enterEgg);assert.equal(sprite.history[0],parity?0x3f1:0x2d1);assert.equal(f.calls(),1);
 assert.equal(egg.takeable,0);assert.equal(cat.inEgg,0);assert.equal(egg.shown,0);assert.equal(sprite.cues,0);
 assert.equal(cat.being.body.state[0],10,'the entering handler also runs the interpreter once');
 tickOddballzCat(w);assert.equal(sprite.cues,1);assert.equal(cat.inEgg,0,'cue is observed before the next interpreter step');
 tickOddballzCat(w);assert.equal(cat.inEgg,1);assert.equal(egg.shown,1);assert.equal(egg.holder,null);
 assert.deepEqual(egg.rect,{left:36,top:26,right:44,bottom:34});assert.equal(f.calls(),1);
 assert.deepEqual(egg.player.words,[1,2,3,3,3,0]);
});
test('enterEgg forms the visible shell at the published Cat point when the working rectangle differs',()=>{
 const {w,cat,egg,sprite}=fixture();
 cat.being.middle={x:63,y:47};
 setOddballzGlobal(w,G.egg);tickOddballzCat(w);
 assert.equal(sprite.cues&1,1);assert.equal(egg.shown,0);
 assert.deepEqual(cat.being.rect,{left:30,top:20,right:50,bottom:40});
 tickOddballzCat(w);
 assert.deepEqual(egg.rect,{left:59,top:43,right:67,bottom:51});
 assert.deepEqual(egg.middle,{x:63,y:47});assert.equal(egg.shown,1);
});
test('enterEgg completion follows the egg, releases contents, clamps it on leaving, and enters hidden inEgg',()=>{
 const f=fixture(),{w,cat,egg,trace}=f;setOddballzGlobal(w,G.egg);tickOddballzCat(w);tickOddballzCat(w);
 cat.fieldb1=cat.fieldb3=0;
 eggs.moveOddballzSprite(egg,-3,-2,w.stage);tickOddballzCat(w);
 assert.deepEqual([cat.fieldb1,cat.fieldb3],[1,1],'going back into the loose egg invalidates the last visible body pose');
 assert.equal(cat.sm.state,S.inEgg);assert.equal(cat.shown,0);assert.equal(cat.holder,'egg');assert.equal(egg.takeable,1);
 assert.deepEqual(egg.rect,{left:0,top:0,right:8,bottom:8});assert.deepEqual([cat.tray,cat.slot],[1,6]);
 assert.equal(trace.filter(e=>e[0]==='release contents').length,1);assert.equal(f.calls(),2,'inEgg immediately runs its existing random gate');
 assert.deepEqual(w.crate.out,[{tray:1,slot:6}],'forming an egg does not return its slot to the shelf');
});
test('leaving enterEgg before its cue restores pickup and keeps the existing egg inside',()=>{
 const{w,cat,egg}=fixture();setOddballzGlobal(w,G.egg);eggs.moveOddballzSprite(egg,101,82,w.stage);
 setOddballzGlobal(w,G.idling);assert.equal(egg.takeable,1);assert.equal(cat.inEgg,0);assert.equal(cat.sm.state,S.passTheTime);
 assert.deepEqual(egg.rect,{left:94,top:72,right:100,bottom:80});
});
test('egg formation appends exact native runs without clearing pending filmstrip work',()=>{
 const egg=eggs.createOddballzEgg(),stage={width:100,height:80};egg.player=eggs.createOddballzFilmstripPlayer(strip());
 eggs.queueOddballzFilmstrip(egg.player,'GrabbedA');eggs.formOddballzEgg(egg,{x:31,y:27},stage);
 assert.deepEqual(egg.player.words,[0,1,2,3,3,3,0]);assert.deepEqual(egg.rect,{left:27,top:23,right:35,bottom:31});
 assert.equal(egg.shown,0,'the state separately takes the formed egg out of the shelf');assert.equal(egg.player.current,0);
});
test('the egg global consumes an unknown request without changing the local state',()=>{
 const{w,cat}=fixture();cat.request=2;setOddballzGlobal(w,G.egg);
 assert.equal(cat.request,0);assert.equal(cat.sm.state,S.passTheTime);
});
test('a voluntary funnel jump retries a moved Shelf and abandons a completed action above its lip',()=>{
 for(const moved of [true,false]){
  const {w,cat,sprite}=fixture();
  w.resolveSprite=id=>{assert.equal(id,1);return {rect:{left:0,right:220,top:40,bottom:60}};};
  cat.field93a5=moved?19:20;cat.field93a7=40;cat.sm.state=85;cat.gs.state=28;
  cat.out=1;cat.rect.top=40;w.shapePercentages=new Int16Array(179).fill(66);
  sprite.fudgers=createOddballzScriptFudgers();
  const boundary=Error('next global'),selected=moved?28:5;
  Object.defineProperty(cat.gs,'next',{get(){return 28;},set(value){assert.equal(value,selected);throw boundary;}});
  assert.throws(()=>stepOddballzJumpInFunnel(w,moved,0),error=>error===boundary);
  assert.deepEqual([cat.request,w.shapePercentages[1],w.shapePercentages[5]],moved?[1,66,66]:[0,0,0]);
  assert.equal(w.crate.out.length,1);
 }
});
test('enterEgg finishes an uninterruptible action before aligning its return script',()=>{
 const f=fixture(),{w,cat,sprite,egg}=f;sprite.action=0;sprite.interruptible=0;sprite.frameCount=2;
 const stack=sprite.levels[0];stack.words.set([20,OP.actionDone]);stack.pos=0;stack.top=2;
 setOddballzGlobal(w,G.egg);assert.equal(f.calls(),1);assert.equal(egg.takeable,0);
 assert.equal(cat.being.body.state[0],20,'the pending action frame is retained');assert.equal(cat.inEgg,0);
 tickOddballzCat(w);assert.equal(cat.being.body.state[0],11,'the return script first aligns frame 10');assert.equal(sprite.cues,1);
 tickOddballzCat(w);assert.equal(cat.inEgg,1);assert.equal(egg.shown,1);
});
test('the real world releases only owned carryable types at the funnel, preserving excluded and unrelated owners',()=>{
 const base={left:0,top:0,right:200,bottom:100,width:200,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const scene={shelf:{named:name=>name==='ShlfA'?base:small},eggs:[],creatures:new Map()},stage={width:640,height:480};
 const w=createOddballzWorld(scene,stage,{next:()=>100}),make=(type,holder)=>{
  const s=eggs.createOddballzSprite(type);s.holder=holder;s.shown=0;s.z=321;s.fraction={x:7,y:9};eggs.setOddballzSpriteRect(s,{left:5,top:6,right:9,bottom:10},stage);return s;
 };
 const carried=make(16,'cat'),second=make(18,w.cat),excluded=[7,9,10,11,12,13,38].map(type=>make(type,w.cat)),other=make(19,'shelf');
 w.list.push(second,...excluded,other,carried);w.releaseCatContents();
 const shelf=eggs.oddballzCrateRects(w.crate,w.place).shelf;
 for(const s of [carried,second]){assert.ok(s.holder===null,'type '+s.type+' must leave the Cat');assert.equal(s.shown,1);assert.equal(s.z,321);
  assert.deepEqual(s.middle,{x:eggs.oddballzFunnelX(shelf),y:shelf.top});assert.equal(s.speed,40);assert.equal(s.angle,-Math.PI/2);assert.deepEqual(s.fraction,{x:0,y:9});}
 for(const s of [...excluded,other]){assert.equal(s.shown,0);assert.deepEqual(s.middle,{x:7,y:8});assert.equal(s.speed,0);}
 assert.equal(other.holder,'shelf');assert.ok(excluded.every(s=>s.holder===w.cat));assert.deepEqual(w.crate.out,[]);
});

test('a hatchling jumping below the funnel lip dirties the returned egg shelf before entering its egg',()=>{
 const {w,cat,sprite}=fixture(),shelf={rect:{left:0,right:220,top:40,bottom:60},fieldb1:0,fieldb3:0};
 cat.sm.state=85;cat.gs.state=28;cat.out=1;cat.rect.top=41;cat.fieldb1=cat.fieldb3=0;
 sprite.fudgers=createOddballzScriptFudgers();
 w.resolveSprite=id=>{assert.equal(id,1);return shelf;};
 w.refreshPlaypenTitle=()=>{
  assert.deepEqual(w.crate.out,[]);
  assert.deepEqual([cat.shown,cat.inEgg,cat.fieldb1,cat.fieldb3],[0,1,1,1]);
  assert.deepEqual([shelf.fieldb1,shelf.fieldb3],[0,0]);
 };
 const boundary=Error('in egg');
 Object.defineProperty(cat.sm,'next',{get(){return 85;},set(value){
  assert.equal(value,S.inEgg);assert.deepEqual([shelf.fieldb1,shelf.fieldb3],[1,1]);throw boundary;
 }});
 assert.throws(()=>stepOddballzJumpInFunnel(w,0,0),error=>error===boundary);
});
