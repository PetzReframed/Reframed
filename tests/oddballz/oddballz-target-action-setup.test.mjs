//10f0:4e6e and10e8:3b96. Real Cat/slider/script owners; tiny script bytes.
//No public global7 substitute, native assets, clock sleeps or renderer setup.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as states from '../../web/oddballz/states.js';
import * as scripts from '../../web/oddballz/script.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
const OP=scripts.ODDBALLZ_OPCODES;
function fixture(){
 const events=[],trace=[];let draws=[],calls=0;const random={next(){events.push('rng');calls++;return draws.length?draws.shift():0;}};
 const cat=states.createOddballzCat(),sprite=scripts.createOddballzScriptSprite(random),state=new Int16Array(0x5cc);
 const body={state,ballCount:1,defaultGlue:0,stage:{width:640,height:480},frameFlags:()=>0,alignedFrame(){},endOfUpdate(){}};
 const library={states:1,start:0,any:0,actions:Array.from({length:152},()=>({count:1,start:0,end:0,glue:0,transition:0,offset:0})),pool:Int16Array.from([4,OP.startPos,0,OP.endPos])};
 scripts.loadOddballzScripts(sprite,library,body);sprite.trace=trace;
 const push=trace.push;trace.push=function(...rows){for(const row of rows)if(row[0]==='play')events.push(`play:${row[1]}`);return push.apply(this,rows);};
 //Observe real writes, not function entries: mode1/2 clears write loopDepth
 //once at entry and again in their common stack-reset tail.
 let depth=sprite.loopDepth;Object.defineProperty(sprite,'loopDepth',{get(){return depth;},set(value){events.push(`loopDepth:${value}`);depth=value;}});
 cat.being={sprite,body,state};Object.assign(cat.middle,{x:100,y:100});cat.baseSize={width:40,height:40};
 cat.sliders=createOddballzCatSliderBank(()=>0);for(const slider of cat.sliders)slider.setValue(0);
 for(const index of [0,2,3,7]){
  const slider=cat.sliders[index];let value=slider.value;
  Object.defineProperty(slider,'value',{get(){events.push(`slider:${index}`);if(f.onRead)f.onRead(index);return value;},set(next){value=next;}});
 }
 const approach={target:-1,action:-1,repeats:55,mode:66};cat.approach=new Proxy(approach,{set(owner,key,value){events.push([key,value]);owner[key]=value;return true;}});
 const w={cat,random,stage:body.stage,retail:true,resolveSprite(type){events.push(`resolve:${type}`);if(type!==8)throw Error('unexpected owner');return cat;}};
 const f={w,cat,sprite,body,library,events,trace,approach,onRead:null,setRandom(...values){draws=values;calls=0;events.length=0;},calls:()=>calls,
  setValues(values){for(const [index,value]of Object.entries(values))cat.sliders[index].setValue(value);events.length=0;},plays:()=>trace.filter(row=>row[0]==='play').map(row=>row[1])};
 f.setRandom();return f;
}
const setup=(f,target=5,action=147,choose=1)=>states.setupOddballzTargetAction(f.w,target,action,choose);

test('navigation search entry evaluates the full selector before turning and requesting action 732',()=>{
 const f=fixture();f.cat.being.middle=f.cat.middle;f.cat.being.state[9]=97;
 for(const id of [135,334,732])f.library.actions[id]=f.library.actions[0];
 f.setRandom(100,100,100);states.initializeOddballzNavigationSearch(f.w);
 assert.deepEqual([f.cat.field93a3,f.cat.field93e7,f.cat.field93e9,f.cat.field94df,f.cat.field93f9],[0,0,1,0,1]);
 assert.deepEqual(f.plays(),[135,334,732]);assert.equal(f.calls(),3);assert.equal(f.sprite.updates,0);
});

test('navigation search entry samples signed stage coordinates and corrects identical targets after both draws',()=>{
 const f=fixture();f.cat.being.middle=f.cat.middle;f.cat.field93e5=0;
 f.setValues({2:50,3:50});f.approach.mode=1;f.w.stage.width=0;
 f.setRandom(100,100,99,-1,0,-50,19);states.initializeOddballzNavigationSearch(f.w);
 assert.deepEqual([f.cat.field94df,f.cat.field93f9,f.cat.field93e9],[1,0,0]);
 assert.deepEqual([f.cat.field93f1,f.cat.field93f3,f.cat.field93f5,f.cat.field93f7],[0,-1,1,0]);
 assert.equal(f.approach.mode,2);assert.equal(f.calls(),7);assert.deepEqual(f.plays(),[]);
});

test('navigation search entry keeps only the initial three stores if the predicate draw fails',()=>{
 const f=fixture(),failure=Error('predicate draw');f.cat.field94df=70;f.cat.field93f9=80;
 f.w.random={next(){throw failure;}};
 assert.throws(()=>states.initializeOddballzNavigationSearch(f.w),e=>e===failure);
 assert.deepEqual([f.cat.field93a3,f.cat.field93e7,f.cat.field93e9,f.cat.field94df,f.cat.field93f9],[0,0,1,70,80]);
 assert.deepEqual(f.plays(),[]);
});

test('navigation search leave resets head cock then clears the look target through the local machine',()=>{
 const f=ordinarySearch(),{cat,sprite}=f,destination=createOddballzSprite(6);
 const bank=sprite.fudgers,resolve=f.w.resolveSprite;
 f.w.resolveSprite=type=>type===6?destination:resolve(type);
 f.body.lookPoint=()=>cat.middle;f.library.actions[216]=f.library.actions[0];
 cat.gs.state=7;cat.sm.state=23;cat.approach.mode=4;cat.approach.target=5;
 Object.assign(cat,{field93a5:140,field93a7:120,field94b1:0,field94b5:0,field94bb:0});
 bank[5].setDrift(3);sprite.targetSprite=cat;sprite.lookSprite=cat;
 const aims=[];f.body.aimAtTarget=point=>aims.push({...point});f.body.targetRectangle=()=>cat.rect;
 f.setRandom(0,99);states.stepOddballzGlobalNavigation(f.w,1,0);
 assert.equal(cat.approach.target,0);assert.notEqual(bank[5].mode,2);
 assert.equal(sprite.targetSprite,cat);assert.deepEqual(aims,[cat.middle]);assert.equal(f.body.state[0x2f],1);
 assert.equal(cat.sm.state,24);assert.equal(cat.approach.mode,1);
 assert.equal(sprite.lookSprite,destination);assert.deepEqual(destination.middle,{x:140,y:120});
 assert.deepEqual(f.plays(),[216]);assert.equal(sprite.updates,1);assert.equal(f.calls(),2);
});

function ordinarySearch(){
 const f=fixture();Object.assign(f.cat.rect,{left:80,top:80,right:120,bottom:120});
 f.cat.being.middle=f.cat.middle;f.cat.being.scriptBounds=f.cat.rect;
 f.cat.being.model={headLimits:{tilt:[-33,33]}};f.cat.approach.mode=1;
 f.w.shell={navigationRect:{left:0,top:0,right:0,bottom:0},leftDouble:[0]};
 f.w.afterScript=()=>f.events.push('after script');f.sprite.fudgers=createOddballzScriptFudgers();
 f.library.pool=Int16Array.from([8,OP.startPos,30,31,32,33,34,OP.endPos]);
 f.library.actions[732]=f.library.actions[0];f.cat.sliders[10].setValue(90);
 return f;
}

test('moving navigation search samples its gaze rectangle, repeats the action, then queues action 152',()=>{
 const f=ordinarySearch(),{cat,sprite,body}=f;
 f.library.actions[152]=f.library.actions[0];cat.approach.action=147;cat.approach.repeats=1;
 Object.assign(cat,{field94df:1,field93e9:0,field93e7:0,field93f9:0,field93f1:100,field93f3:120,field93f5:108,field93f7:132});
 body.lookPoint=()=>cat.middle;cat.sliders[7].setValue(52);
 f.setRandom(30,74,9,14,69,15,99);
 states.stepOddballzNavigationSearch(f.w);
 assert.deepEqual([cat.field93e7,cat.field93e9,cat.field93a5,cat.field93a7],[1,15,101,122]);
 assert.equal(sprite.fudgers[5].target,5);assert.equal(sprite.updates,2);assert.deepEqual(f.plays(),[147]);
 sprite.levels[0].top=sprite.levels[0].pos=0;cat.field93e7=5;
 f.setRandom(99,89);states.stepOddballzNavigationSearch(f.w);
 assert.deepEqual([cat.field93e9,cat.field93f9,sprite.updates],[14,1,3]);assert.deepEqual(f.plays(),[147,152]);assert.equal(f.calls(),2);
});

test('approach search follows the moving hand between gaze decisions',()=>{
 const f=ordinarySearch(),{cat,sprite,body}=f,hand={middle:{x:140,y:120}};
 const resolve=f.w.resolveSprite;let handLookups=0;
 f.w.resolveSprite=type=>{if(type!==5)return resolve(type);handLookups++;return hand;};
 body.lookPoint=()=>cat.middle;
 cat.approach.mode=3;cat.approach.action=147;cat.approach.repeats=3;
 Object.assign(cat,{field94df:1,field93e9:0,field93e7:0,field93f9:0});
 f.setRandom(2,99,99);
 states.stepOddballzNavigationSearch(f.w);
 assert.equal(sprite.lookSprite,hand);assert.equal(handLookups,1);
 assert.deepEqual([sprite.fudgers[10].target,sprite.fudgers[11].target],[4,2]);
 // Between decisions the interpreter samples the same owner's current point.
 hand.middle={x:60,y:90};
 f.setRandom(99);states.stepOddballzNavigationSearch(f.w);
 assert.deepEqual([sprite.fudgers[10].target,sprite.fudgers[11].target],[-4,-1]);
 assert.equal(handLookups,1);assert.equal(cat.field93e9,10);assert.equal(f.calls(),1);
});

test('ordinary navigation search immediately runs its first frame then consumes the slider 10 roll',()=>{
 const f=ordinarySearch();f.setRandom(100,100,100,18);
 states.setOddballzGlobal(f.w,7);
 assert.deepEqual([f.cat.gs.state,f.cat.sm.state,f.cat.field94df,f.cat.field93a3],[7,23,0,0]);
 assert.deepEqual(f.plays(),[732]);assert.equal(f.sprite.updates,1);assert.equal(f.calls(),4);
 assert.deepEqual(f.events.slice(-3),['after script','resolve:8','rng']);
});

test('ordinary navigation search completion changes to idle after the signed decision rolls and cleans up both machines',()=>{
 const f=ordinarySearch();f.setRandom(100,100,100,18);states.setOddballzGlobal(f.w,7);
 f.sprite.levels[0].top=f.sprite.levels[0].pos=0;f.cat.sliders[7].setValue(50);
 f.setRandom(18,49,0);states.stepOddballzNavigationSearch(f.w,0,0);
 assert.deepEqual([f.cat.gs.state,f.cat.sm.state,f.cat.field93a3,f.cat.approach.target],[5,21,1,0]);
 assert.equal(f.sprite.fudgers[4].min,-33);assert.equal(f.calls(),3);assert.equal(f.sprite.updates,2);
});

test('ordinary navigation search rolls below the slider threshold and plays its real layered low-mood action',()=>{
 const f=ordinarySearch();f.cat.field920d=-1;f.cat.trace=f.trace;f.cat.being.model.extraSounds=0;
 f.cat.sliders[1].setValue(50);f.cat.sliders[11].setValue(10);
 f.library.actions[0x2f9]=f.library.actions[0];
 f.setRandom(100,100,100,17,69,2,100);
 states.setOddballzGlobal(f.w,7);
 assert.ok(f.trace.some(row=>row[0]==='emotion'&&row[1]===30));
 assert.equal(f.sprite.layerAction[0],0x2f9);assert.deepEqual([f.sprite.fudgers[8].target,f.sprite.fudgers[9].target],[-40,-40]);
 assert.equal(f.calls(),7);assert.equal(f.cat.sm.state,23);
});

test('navigation search double-click chooses flight, attack, hand approach or affection in original roll order',()=>{
 const scenarios=[
  {rolls:[49,49,50],flee:true,route:['local',24]},
  {rolls:[49,50,49,49],route:['global',1]},
  {rolls:[50,49,50,49],route:['local',24]},
  {rolls:[50,50,50],active:1,route:['local',24]},
  {rolls:[50,50,50],route:['global',13]}
 ];
 for(const {rolls,flee,active=0,route} of scenarios){
  const f=ordinarySearch(),{cat,w}=f,hand=createOddballzSprite(5),seen=[];
  hand.middle={x:20,y:450};w.resolveSprite=id=>{assert.ok(id===8||id===5);return id===5?hand:cat;};
  f.library.actions[0x246]=f.library.actions[0];
  f.setValues({7:50,3:50,0:50});cat.field93a3=1;cat.field94df=active;
  cat.targetType=23;cat.field94b5=16;cat.approach.repeats=4;w.shell.leftDouble[0]=1;
  f.setRandom(...rolls);
  states.stepOddballzNavigationSearch(w,0,0,id=>seen.push(['local',id]),id=>seen.push(['global',id]));
  assert.deepEqual(seen,[route]);
  assert.deepEqual([cat.field93e7,cat.field93e9,cat.approach.mode],[4,0,flee?1:3]);
  assert.equal(f.calls(),rolls.length);
  if(flee){
   assert.ok(f.plays().includes(0x246));
   assert.deepEqual([cat.targetType,cat.field94b5,cat.field94b1,cat.field93a5,cat.field93a7,cat.field929f],[5,0,1,620,40,64]);
  }else if(route[0]==='local')assert.deepEqual([cat.targetType,cat.field94b5],[23,5]);
  else assert.deepEqual([cat.targetType,cat.field94b5],[route[1]===1?5:23,16]);
 }
});

test('global seven enters local 24 directly from mode four and writes only its three flags',()=>{
 const f=fixture();f.approach.mode=4;f.cat.field973d=9;
 states.stepOddballzGlobalNavigation(f.w,1,1,(state,shell)=>{
  assert.equal(state,24);assert.equal(shell,f.w.shell);
  assert.deepEqual([f.approach.mode,f.cat.field9737,f.cat.field9739,f.cat.field973b,f.cat.field973d],[1,15,15,15,9]);
 },()=>assert.fail('unexpected global change'));
 assert.equal(f.calls(),0);
});

test('global seven inside-stage shell gate uses signed draw, classification and action 21 tilt limit in order',()=>{
 for(const [rectWord,draw,x,action,expected,rolls] of [
  [0,0,100,21,'local23',0],[8,-1,100,21,'global5',1],[8,75,100,21,'local23',1],[8,74,-1,147,'local23',1]
 ]){
  const f=fixture();Object.assign(f.cat.rect,{left:50,right:60,top:50,bottom:60});f.cat.middle.x=x;
  f.w.shell={navigationRect:{left:0,top:0,right:0,bottom:rectWord}};f.approach.action=action;f.setRandom(draw);
  f.sprite.fudgers=createOddballzScriptFudgers();f.sprite.fudgers[4].setLimits(-44,97);const changes=[];
  states.stepOddballzGlobalNavigation(f.w,1,0,n=>changes.push('local'+n),n=>changes.push('global'+n));
  assert.deepEqual(changes,[expected]);assert.equal(f.calls(),rolls);
  assert.deepEqual([f.sprite.fudgers[4].min,f.sprite.fudgers[4].max],[expected==='local23'&&action===21?0:-44,97]);
  assert.equal(f.events.includes('resolve:8'),rectWord!==0&&draw<75);
 }
});

test('global seven leaves through the registered state machine and resets controller banks before reading model tilt',()=>{
 const f=fixture();f.cat.gs.state=7;f.cat.being.scriptBounds={left:0,top:0,right:20,bottom:20};
 const bank=f.sprite.fudgers=createOddballzScriptFudgers();
 for(const controller of bank)controller.setDrift(91);
 const ids=bank.map((_,i)=>i).filter(i=>i>=40&&i<=48||i>=52&&i<=74);
 Object.defineProperty(f.cat.being,'model',{get(){
  for(const i of ids)assert.notEqual(bank[i].mode,2);
  for(const i of [39,49,50,51,75])assert.equal(bank[i].mode,2);
  return{headLimits:{tilt:[65503,44]}};
 }});
 bank[4].setLimits(-7,77);states.setOddballzGlobal(f.w,0);
 assert.deepEqual([bank[4].min,bank[4].max],[-33,77]);assert.equal(f.cat.gs.state,0);assert.equal(f.calls(),0);
});

test('stage redirect keeps inclusive 25-pixel contact without reading point, clearing scripts or dispatching',()=>{
 const f=fixture();Object.assign(f.cat.rect,{left:615,right:635,top:455,bottom:470});
 Object.defineProperty(f.cat,'middle',{get(){assert.fail('unneeded point');}});
 const unused=()=>assert.fail('unneeded redirect');
 assert.equal(states.redirectOddballzOutsideStage(f.w,unused,unused),0);
 Object.assign(f.cat.rect,{left:-3,right:25,top:-7,bottom:25});
 assert.equal(states.redirectOddballzOutsideStage(f.w,unused,unused),0);assert.deepEqual(f.events,[]);
});
test('stage redirect stores the adjusted destination then clears the real script and dispatches global seven or debug 21',()=>{
 for(const [rect,debug,target,point] of [
  [[616,620,456,470],0,7,[575,415]], [[-10,24,-8,24],1,21,[65,65]],
  [[620,630,28,45],0,7,[575,100]], [[32,43,459,465],0,7,[100,415]]
 ]){
  const f=fixture(),[left,right,top,bottom]=rect;Object.assign(f.cat.rect,{left,right,top,bottom});
  const shell={};Object.defineProperty(f.w,'shell',{get(){calls.push('shell');return shell;}});
  const calls=[];const readDebug=()=>{assert.ok(f.events.includes('loopDepth:0'));calls.push('debug');return debug;};
  const changeGlobal=(next,currentShell)=>{calls.push(next);assert.equal(currentShell,shell);assert.deepEqual([f.cat.field93a5,f.cat.field93a7],point);
   assert.deepEqual([f.cat.field94b5,f.cat.field94b1,f.cat.field94bb,f.cat.approach.mode],[0,0,1,4]);};
  assert.equal(states.redirectOddballzOutsideStage(f.w,readDebug,changeGlobal),1);assert.deepEqual(calls,['debug','shell',target]);
 }
});
test('stage redirect retains the corrected target and cleared script when the native debug read fails',()=>{
 const f=fixture(),error=Error('debug read');Object.assign(f.cat.rect,{left:616,right:620,top:50,bottom:60});
 f.cat.middle.y=-7;f.cat.baseSize.width=-32768;
 assert.throws(()=>states.redirectOddballzOutsideStage(f.w,()=>{throw error;},()=>assert.fail('global dispatch')),e=>e===error);
 assert.deepEqual([f.cat.field93a5,f.cat.field93a7,f.cat.approach.mode],[-32153,-7,4]);assert.ok(f.events.includes('loopDepth:0'));
});

test('flag0 clears real script before ordered WORD stores and signed RNG division, without other owners',()=>{
 const f=fixture();delete f.w.resolveSprite;delete f.w.stage;delete f.cat.sliders;delete f.cat.baseSize;
 const identity=f.cat.approach;f.setRandom(-7);setup(f,65541,65535,65536);
 assert.equal(f.cat.approach,identity);assert.deepEqual(f.approach,{target:5,action:-1,repeats:0,mode:1});
 assert.deepEqual(f.events,['loopDepth:0','loopDepth:0',['target',5],['action',-1],'rng',['repeats',0],['mode',1]]);
 assert.ok(f.sprite.levels[0].top>0);assert.deepEqual(f.plays(),[]);
});

test('outside classification uses the resolved stored point, then skips all slider reads',()=>{
 const f=fixture();f.cat.middle.x=-1;f.cat.being.middle={x:100,y:100};delete f.cat.sliders;
 f.setRandom(2);setup(f);assert.deepEqual(f.approach,{target:5,action:147,repeats:3,mode:1});
 assert.equal(f.calls(),1);assert.ok(f.events.includes('resolve:8'));assert.deepEqual(f.plays(),[]);
});

test('inner and outer inclusive borders both permit mode3, while WORD overflow can admit the inner rectangle first',()=>{
 for(const point of [{x:0,y:0},{x:640,y:480},{x:20,y:20},{x:620,y:460}]){
  const f=fixture();Object.assign(f.cat.middle,point);f.setRandom(0);setup(f);assert.equal(f.approach.mode,3);assert.equal(f.calls(),1);
 }
 const f=fixture();f.w.stage.width=32767;f.w.stage.height=32767;f.cat.baseSize={width:-2,height:-2};Object.assign(f.cat.middle,{x:-1,y:-1});
 //left/top=-1; right/bottom=WORD(32767-(-1))=-32768: inner cannot admit.
 f.setRandom(0);setup(f);assert.equal(f.approach.mode,1);
 const g=fixture();g.cat.baseSize={width:-40,height:-40};Object.assign(g.cat.middle,{x:-10,y:-10});
 g.setRandom(0);setup(g);assert.equal(g.approach.mode,3,'expanded inner rectangle is checked before outer rectangle');
 for(const [size,edge]of [[-3,-1],[-32768,-16384]]){
  const h=fixture();h.cat.baseSize={width:size,height:size};Object.assign(h.cat.middle,{x:edge,y:edge});
  h.setRandom(0);setup(h);assert.equal(h.approach.mode,3,`CWD/SUB/SAR signed half of ${size}`);
 }
});

test('classification snapshots point before stage and repeated captured-size reads',()=>{
 const f=fixture(),reads=[];f.cat.middle={get x(){reads.push('x');return 100;},get y(){reads.push('y');return 100;}};
 f.w.stage={get width(){reads.push('width');f.cat.middle={x:-100,y:-100};return 640;},get height(){reads.push('height');return 480;}};
 let widths=0;f.cat.baseSize={get width(){reads.push('baseWidth');return ++widths===1?40:60;},get height(){reads.push('baseHeight');return 40;}};
 f.setRandom(0);setup(f);assert.equal(f.approach.mode,3);assert.deepEqual(reads,['x','y','width','height','baseWidth','baseWidth','baseHeight','baseHeight']);
});

test('two successful overrides are independent: play150 then151, with later action and repeats replacing earlier values',()=>{
 const f=fixture();f.setValues({7:50,0:50,2:50,3:50});f.setRandom(2,79,2,79,1);setup(f);
 assert.equal(f.calls(),5);assert.deepEqual(f.plays(),[150,151]);assert.deepEqual(f.approach,{target:5,action:21,repeats:3,mode:3});
 assert.deepEqual(f.events,['loopDepth:0','loopDepth:0',['target',5],['action',147],'rng',['repeats',3],'resolve:8',['mode',3],'slider:7','rng','loopDepth:0','loopDepth:0','play:150',['action',131],'rng',['repeats',4],'slider:0','slider:2','slider:3','rng','loopDepth:0','loopDepth:0','play:151',['action',21],'rng',['repeats',3]]);
});

test('fear threshold, retail gate and roll80 retain precise short-circuit draws',()=>{
 for(const [fear,retail,answers,plays,draws]of [[49,true,[2],[],1],[50,false,[2],[],1],[50,true,[2,80],[],2],[50,true,[2,79,1],[150],3]]){
  const f=fixture();f.setValues({7:fear});f.w.retail=retail;f.setRandom(...answers);setup(f);
  assert.equal(f.calls(),draws);assert.deepEqual(f.plays(),plays);assert.equal(f.approach.mode,3);
 }
});

test('second branch reads actual slider0 then2 then3 with inclusive50 thresholds and live callback changes',()=>{
 for(const [values,reads,draws]of [[{0:49},['slider:7','slider:0'],1],[{0:50,2:49},['slider:7','slider:0','slider:2'],1],[{0:50,2:50,3:49},['slider:7','slider:0','slider:2','slider:3'],1],[{0:50,2:50,3:50},['slider:7','slider:0','slider:2','slider:3'],2]]){
  const f=fixture();f.setValues(values);f.setRandom(0,80);setup(f);assert.deepEqual(f.events.filter(row=>typeof row==='string'&&row.startsWith('slider:')),reads);assert.equal(f.calls(),draws);assert.deepEqual(f.plays(),[]);
 }
 const f=fixture();f.setValues({0:50,2:50});f.onRead=index=>{if(index===2)f.cat.sliders[3].setValue(50);};f.setRandom(0,79,0);setup(f);assert.deepEqual(f.plays(),[151]);
});

test('missing reached slider fails after mode3, while lazy dependencies are untouched by flag0',()=>{
 const f=fixture();f.cat.sliders[7]=undefined;f.setRandom(0);
 assert.throws(()=>setup(f),error=>error.name==='Error'&&/slider/i.test(error.message));assert.deepEqual(f.approach,{target:5,action:147,repeats:1,mode:3});assert.equal(f.calls(),1);
 const g=fixture();g.cat.sliders[7]=50;g.setRandom(0);assert.throws(()=>setup(g),error=>error.name==='Error'&&/slider/i.test(error.message));
});

test('initial RNG failure preserves target/action stores and previous repeat/mode fields',()=>{
 const f=fixture(),failure=Error('RNG failed');f.w.random={next(){assert.deepEqual(f.approach,{target:5,action:147,repeats:55,mode:66});throw failure;}};
 assert.throws(()=>setup(f),error=>error===failure);assert.deepEqual(f.approach,{target:5,action:147,repeats:55,mode:66});assert.deepEqual(f.events,['loopDepth:0','loopDepth:0',['target',5],['action',147]]);
});

test('real clear failure precedes target stores, and real play failure precedes replacement action/repeats',()=>{
 const f=fixture(),failure=Error('glue read failed');Object.defineProperty(f.body,'defaultGlue',{get(){throw failure;}});
 assert.throws(()=>setup(f),error=>error===failure);assert.deepEqual(f.approach,{target:-1,action:-1,repeats:55,mode:66});assert.equal(f.calls(),0);
 const g=fixture();g.setValues({7:50});delete g.library.actions[150];g.setRandom(2,79);
 assert.throws(()=>setup(g),error=>error.name==='Error'&&/action150|action 150/i.test(error.message));
 assert.deepEqual(g.approach,{target:5,action:147,repeats:3,mode:3});assert.equal(g.events.filter(row=>row==='loopDepth:0').length,4);assert.equal(g.calls(),2);
});

test('repeat RNG failure after real play retains new action and previous repeat count',()=>{
 const f=fixture(),failure=Error('repeat RNG failed');f.setValues({7:50});let calls=0;
 f.w.random={next(){calls++;if(calls===3)throw failure;return calls===1?2:79;}};
 assert.throws(()=>setup(f),error=>error===failure);assert.deepEqual(f.plays(),[150]);assert.deepEqual(f.approach,{target:5,action:131,repeats:3,mode:3});
});
