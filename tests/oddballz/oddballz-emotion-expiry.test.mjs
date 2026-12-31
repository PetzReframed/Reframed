//1110:007e/010d/0345/12e5 base-effect expiration with real controller banks.
//No browser, asset, brain callback stand-in, or positive-strength emotion request.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import * as states from '../../web/oddballz/states.js';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {createOddballzPopBoxJukeboxControl,oddballzPopBoxTells} from '../../web/oddballz/pop-box.js';
import {oddballzMindToy} from '../../web/oddballz/toy-copies.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzScriptSprite,ODDBALLZ_OPCODES,playOddballzAction,pushOddballzScript,readOddballzScripts} from '../../web/oddballz/script.js';
import {createOddballzBrain,readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
function fixture(){
 let calls=0,answer=100;const cat=states.createOddballzCat(),banks=createOddballzScriptFudgers(),reads=[];
 cat.sm.state=0x15;cat.field946d=0;cat.field9273=-1;cat.sliders=createOddballzCatSliderBank(()=>0);cat.sliders[14].setValue(18);cat.being={sprite:{fudgers:banks},model:{ballScale:256,scale:100}};
 cat.scaleBounds={ball:[100,400],model:[20,200]};cat.timedEmotions=new Int16Array(20);for(let i=0;i<20;i+=2)cat.timedEmotions[i]=-1;
 cat.emotionCooldown=0;cat.learningCooldown=0;
 const tools=new Map([[12,{sm:{state:1}}],[13,{sm:{state:1}}]]);
 const w={cat,shapePercentages:new Int16Array(179).fill(55),random:{next(){calls++;return answer;}},resolveSprite(type){reads.push(type);return tools.get(type);}};
 for(const bank of banks)bank.setTarget(77);
 return{w,cat,banks,tools,reads,calls:()=>calls,setRandom(value){answer=value;calls=0;},queue(...pairs){cat.timedEmotions.fill(0);for(let i=0;i<20;i+=2)cat.timedEmotions[i]=-1;pairs.forEach(([id,ticks],i)=>{cat.timedEmotions[i*2]=id;cat.timedEmotions[i*2+1]=ticks;});}};
}
const expire=(f,id)=>states.expireOddballzBaseEmotion(f.w,id),tick=f=>states.tickOddballzEmotionTimers(f.w);
test('transformation selection uses the authored five slots, bounded retries and the original RNG on expiry',()=>{
 const cat={field920d:9227,farminatorSwitches:Int16Array.of(51,13,8,28,51)};
 function select(id,strength,draws,expected){
  let used=0;
  const actual=states.selectOddballzTransformation(cat,id,strength,{next(){assert.ok(used<draws.length);return draws[used++];}});
  assert.deepEqual([actual,used],[expected,draws.length]);
 }
 for(let id=102;id<=152;id++)select(id,100,[],9200+id-102);
 select(154,100,[3,3,0],9250);select(155,100,Array(10).fill(3),9227);
 select(153,100,[27],9228);cat.field920d=9250;select(153,100,[50],9200);
 cat.farminatorSwitches[0]=0;select(155,100,[0],0);
 select(153,-100,[27],0);select(154,-100,[],0);select(155,-100,[],0);
});
test('response 153 expiry in the egg or demo retires the original timer without entering transformation',()=>{
 for(const [local,retail] of [[0x54,true],[0x15,false]]){
  const f=fixture();f.w.retail=retail;f.cat.sm.state=local;f.queue([153,7],[7,20]);
  expire(f,153);
  assert.deepEqual(Array.from(f.cat.timedEmotions.slice(0,4)),[7,20,-1,0]);
  assert.equal(f.cat.gs.state,0);assert.equal(f.calls(),0);
 }
});
test('a failed selected-egg model read retains response 153 after the two scale changes and transformation action',()=>{
 const f=fixture(),{cat,w}=f,sprite=createOddballzScriptSprite({next:()=>0});
 const action={start:sprite.any,end:sprite.any,count:1,offset:0};
 sprite.library={actions:Array(217).fill(action),pool:[4,30000,1,30064]};
 sprite.fudgers=f.banks;Object.assign(cat.being,{sprite,scriptBounds:cat.rect,body:{state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0}});
 cat.field920d=0x2401;w.retail=true;f.queue([153,1],[5,12]);
 w.applySelectedCatTransformation=form=>{assert.equal(form,0);throw Error('selected egg read failed');};
 assert.throws(()=>expire(f,153),/selected egg read failed/);
 assert.deepEqual(cat.transformationPacket,[5,-1,153,-100,-1,-1,0]);
 assert.equal(cat.field9273,-1);assert.deepEqual([cat.gs.state,cat.sm.state,cat.field94df,cat.field93e7],[35,92,1,0]);
 assert.deepEqual([w.shapePercentages[8],w.shapePercentages[6],sprite.history[0],f.calls()],[100,50,147,1]);
 assert.deepEqual(Array.from(cat.timedEmotions.slice(0,4)),[153,1,5,12]);
});
test('all four post-restoration responses enter local 79 with their authored action and stored look target',()=>{
 for(const [id,action,target] of [[191,710,5],[192,711,30],[188,862,0],[210,346,-1]]){
  const f=fixture(),{cat,w}=f,sprite=createOddballzScriptSprite({next:()=>0});
  const row={start:sprite.any,end:sprite.any,count:1,offset:0};
  sprite.library={actions:Array(863).fill(row),pool:[8,30000,10,11,12,13,14,30064]};
  sprite.fudgers=f.banks;cat.being.sprite=sprite;cat.being.scriptBounds=cat.rect;
  cat.being.body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,lookPoint:()=>({x:40,y:40}),endOfUpdate(){},alignedFrame(){}};
  const hand=createOddballzSprite(5),tips=createOddballzSprite(30),eye=createOddballzSprite(12);
  f.tools.set(12,eye);
  w.list=[hand,eye];w.secondarySprites=[tips];w.afterScript=()=>{};
  cat.responsePacket[0]=target;cat.field9273=id;playOddballzAction(sprite,147,-1,cat.being.body);
  states.setOddballzGlobal(w,26);
  assert.deepEqual([cat.gs.state,cat.sm.state,sprite.history[0]],[26,79,action]);
  assert.ok(sprite.lookSprite===(target===5?hand:target===30?tips:target===0?eye:0));
  assert.equal(f.calls(),id===188?1:0);
  cat.being.model.field7881=1;states.setOddballzGlobal(w,5);
  assert.equal(cat.being.model.field7881,0);
 }
});

// One shipped section-1 row per newly recovered +588 → local79 case.
const stockEmotionActions=[
 ['GRINNZ','GZ',4,229,864],['DYNAROO','DI',29,232,885],['102','DA',24,233,701],
 ['DYNAROO','DI',34,235,545],['DYNAROO','DI',129,247,943],['SKORCH','PF',154,248,1035],
 ['MODVARK','AE',150,287,989],['102','DA',10,288,990],['GRINNZ','GZ',110,292,994],
 ['GRINNZ','GZ',109,293,995],['JESTER','JE',7,296,998],
];
const originalEggs=new URL('../../resources/oddballz/eggs/',import.meta.url);
for(const [name,folder,code,event,source,choice,id,action,priority] of [
 ['retail Lips Atomic Ball burst enters local 79 for response 97 only in its original form','LIPS','LP',107,19,100,97,1014,50],
 ['retail Dynaroo swallowing a Lollipop enters local 79 for response 98 even when transformed','DYNAROO','DI',94,25,0,98,734,75],
])test(name,{skip:!existsSync(originalEggs)},()=>{
 const defaults=readFileSync(new URL('../program/native/brain-defaults.bin',originalEggs));
 const tables=readOddballzSpeciesBrain(readFileSync(new URL(folder+'/odx/text/'+code+'.rdb',originalEggs)),{
  events:defaults.subarray(0,3960),responses:defaults.subarray(3960,4676),groups:defaults.subarray(4676)});
 const library=readOddballzScripts(readFileSync(new URL(folder+'/odd/scripts/'+code+'.json',originalEggs)));
 assert.ok(library.actions[action].count>0);
 if(id===98)assert.deepEqual([library.actions[action].start,library.actions[action].count],[133,2]);
 for(const form of [-1,9227]){
  const f=fixture(),{w,cat}=f,draws=[choice,0];
  w.brain=createOddballzBrain(tables,{next:()=>draws.shift()});w.afterScript=()=>{};
  const sprite=createOddballzScriptSprite({next:()=>0}),row={start:sprite.any,end:sprite.any,count:1,offset:0};
  sprite.library={actions:Array(1015).fill(row),pool:[8,30000,10,11,12,13,14,30064]};
  sprite.fudgers=f.banks;
  Object.assign(cat.being,{sprite,scriptBounds:cat.rect,body:{state:new Int16Array(0x5cc),ballCount:67,
   defaultGlue:0,endOfUpdate(){},alignedFrame(){}}});
  cat.field920d=form;playOddballzAction(sprite,147,-1,cat.being.body);
  cat.events.fill(-1);cat.events[0]=event;processOddballzCatEvents(w);
  assert.deepEqual(draws,[]);assert.equal(w.brain.history[0][2],id);assert.equal(f.calls(),1);
  if(id===98||form===-1){
   assert.deepEqual(cat.responsePacket,[source,event,id,100,-1,priority,112]);
   assert.deepEqual([cat.gs.state,cat.sm.state,sprite.history[0]],[26,79,action]);
  }else{
   assert.deepEqual([cat.gs.state,cat.sm.state,cat.field9273,sprite.history[0]],[0,21,-1,147]);
  }
  assert.equal(sprite.lookSprite,0);
 }
});
test('shipped egg event rows reference each recovered action-only response',{skip:!existsSync(originalEggs)},()=>{
 for(const [directory,code,event,id] of stockEmotionActions){
  const text=readFileSync(new URL(directory+'/odx/text/'+code+'.rdb',originalEggs),'latin1');
  const lines=text.split('DTB Section 2')[0].split(/\r?\n/);
  const row=lines.map(line=>line.trim().split(/\s+/).map(Number)).find(words=>words.length===11&&words[0]===event);
  assert.ok(row&&[row[2],row[5],row[8]].includes(id),code+' event '+event+' lacks response '+id);
 }
});

for(const [name,event,source,cases] of [
 ['action-only response dispatch preserves gaze and sliders for all eleven recovered stock actions',119,20,
  stockEmotionActions.map(row=>[row[3],row[4],true])],
 ['both Lips Pop Box spring responses play their authored action without changing mood, fear or gaze',119,20,[[286,988,true],[291,993,true]]],
 ['returning hatch response 230 selects the edition-specific action without changing mood, fear or gaze',43,14,[[230,1022,true],[230,1042,false]]],
])test(name,()=>{
 for(const [id,action,retail] of cases){
  const f=fixture(),{w,cat}=f,sprite=createOddballzScriptSprite({next:()=>0});
  w.retail=retail;
  const row={start:sprite.any,end:sprite.any,count:1,offset:0};
  sprite.library={actions:Array(action+1).fill(row),pool:[8,30000,10,11,12,13,14,30064]};
  sprite.fudgers=f.banks;w.afterScript=()=>{};
  Object.assign(cat.being,{sprite,scriptBounds:cat.rect,body:{state:new Int16Array(0x5cc),ballCount:67,
   defaultGlue:0,endOfUpdate(){},alignedFrame(){}}});
  const gaze=sprite.lookSprite;cat.sliders[11].setValue(63);cat.sliders[7].setValue(21);
  playOddballzAction(sprite,147,-1,cat.being.body);
  cat.events.fill(-1);cat.events[0]=event;
  w.brain={pendingCount:0,chooseEvent:event=>[0,event,id,-1,-1,75,0]};
  processOddballzCatEvents(w);
  assert.deepEqual(cat.responsePacket.slice(0,3),[source,event,id]);
  assert.deepEqual([cat.gs.state,cat.sm.state,sprite.history[0],cat.sliders[11].value,cat.sliders[7].value],[26,79,action,63,21]);
  assert.equal(sprite.lookSprite,gaze);
 }
});

test('retail Lips Shelf Info response 243 sets mood and fear before conditionally playing action 944 and showing tip 9115',{skip:!existsSync(originalEggs)},()=>{
 const defaults=readFileSync(new URL('../program/native/brain-defaults.bin',originalEggs));
 const tables=readOddballzSpeciesBrain(readFileSync(new URL('LIPS/odx/text/LP.rdb',originalEggs)),{
  events:defaults.subarray(0,3960),responses:defaults.subarray(3960,4676),groups:defaults.subarray(4676)});
 const library=readOddballzScripts(readFileSync(new URL('LIPS/odd/scripts/LP.json',originalEggs)));
 for(const [roll,accepted] of [[65,false],[66,true]]){
  const f=fixture(),{w,cat}=f,draws=[50,0],tips=[];
  w.brain=createOddballzBrain(tables,{next:()=>draws.shift()});
  const sprite=createOddballzScriptSprite({next:()=>0}),body={state:new Int16Array(0x5cc),ballCount:67,
   defaultGlue:0,endOfUpdate(){},alignedFrame(){}};
  // Enter from the authored starting pose so transition search is independent
  // of this test of the special receiver.
  Object.assign(sprite,{library,fudgers:f.banks,states:library.states,any:library.any,start:library.start,
   current:library.actions[944].start,planned:library.actions[944].start});
  Object.assign(cat.being,{sprite,body,scriptBounds:cat.rect});
  w.retail=true;w.afterScript=()=>{};
  cat.sliders[14].setValue(6);cat.sliders[7].setValue(80);cat.sliders[11].setValue(25);
  f.tools.set(30,{showTip(id){tips.push([id,sprite.history[0]]);}});
  pushOddballzScript(sprite,[11,12,ODDBALLZ_OPCODES.actionDone],body);
  f.setRandom(roll);cat.events.fill(-1);cat.events[0]=11;
  processOddballzCatEvents(w);
  assert.deepEqual(draws,[]);assert.equal(f.calls(),1);
  assert.deepEqual(cat.responsePacket.slice(0,6),[1,11,243,-1,-1,50]);
  assert.deepEqual([cat.sliders[11].value,cat.sliders[7].value,cat.gs.state,cat.sm.state],[100,30,26,79]);
  assert.equal(sprite.history.includes(944),accepted);
  assert.deepEqual(tips,accepted?[[9115,944]]:[]);
 }
});

test('missing OddLove response 244 accepts resistance equality before showing tip 9115',()=>{
 for(const [age,draw,accepted] of [[1,99,false],[1,100,true],[6,65,false],[6,66,true],[18,0,true]]){
  const f=fixture(),{w,cat}=f,sprite=createOddballzScriptSprite({next:()=>0});
  const row={start:sprite.any,end:sprite.any,count:1,offset:0},tips=[];
  sprite.library={actions:Array(1025).fill(row),pool:[8,30000,10,11,12,13,14,30064]};
  cat.being.sprite=sprite;cat.being.body={state:new Int16Array(0x5cc)};
  f.tools.set(30,{showTip(id){tips.push([id,sprite.history[0]]);}});
  cat.sliders[14].setValue(age);f.setRandom(draw);
  states.playOddballzMissingPartnerAction(w);
  assert.equal(f.calls(),1);
  assert.deepEqual(f.reads,accepted?[30]:[]);
  assert.deepEqual(tips,accepted?[[9115,1024]]:[]);
  assert.equal(sprite.history.includes(1024),accepted);
 }
});

test('response 231 tracks its source before setting slider one and playing action 939',()=>{
 const f=fixture(),{w,cat}=f,sprite=createOddballzScriptSprite({next:()=>0}),dropper=createOddballzSprite(23);
 w.list=[dropper];w.secondarySprites=[];w.afterScript=()=>{};
 const row={start:sprite.any,end:sprite.any,count:1,offset:0};
 sprite.library={actions:Array(940).fill(row),pool:[8,30000,10,11,12,13,14,30064]};
 sprite.fudgers=f.banks;
 Object.assign(cat.being,{sprite,scriptBounds:cat.rect,body:{state:new Int16Array(0x5cc),ballCount:67,
  defaultGlue:0,lookPoint:()=>({x:40,y:40}),endOfUpdate(){},alignedFrame(){}}});
 const calls=[];
 for(const index of [3,4]){
  const bank=sprite.fudgers[index],set=bank.setRate.bind(bank);
  bank.setRate=value=>{calls.push([index,value]);set(value);};
 }
 const slider=cat.sliders[1],set=slider.setValue.bind(slider);
 slider.setValue(64);slider.setValue=value=>{calls.push([1,value,sprite.lookSprite===dropper,sprite.history[0]]);set(value);};
 playOddballzAction(sprite,147,-1,cat.being.body);
 cat.events.fill(-1);cat.events[0]=160;
 w.brain={pendingCount:0,chooseEvent:event=>[0,event,231,-1,-1,99,0]};
 processOddballzCatEvents(w);
 assert.deepEqual(cat.responsePacket.slice(0,3),[23,160,231]);
 assert.deepEqual(calls,[[3,2500],[4,2500],[1,10,true,147]]);
 assert.deepEqual([slider.value,cat.gs.state,cat.sm.state,sprite.history[0]],[10,26,79,939]);
});

test('stock Zott Pop Box response 182 sets energy before action 704 and fear after it', {skip:!existsSync(originalEggs)},()=>{
 const defaults=readFileSync(new URL('../program/native/brain-defaults.bin',originalEggs));
 const tables=readOddballzSpeciesBrain(readFileSync(new URL('ZOTT/odx/text/AN.rdb',originalEggs)),{
  events:defaults.subarray(0,3960),responses:defaults.subarray(3960,4676),groups:defaults.subarray(4676)});
 for(const event of [119,null]){
  const f=fixture(),{w,cat}=f,sprite=createOddballzScriptSprite({next:()=>0}),box=createOddballzSprite(20);
  f.tools.set(20,box);w.list=[box];w.secondarySprites=[];w.afterScript=()=>{};
  const row={start:sprite.any,end:sprite.any,count:1,offset:0};
  sprite.library={actions:Array(705).fill(row),pool:[8,30000,10,11,12,13,14,30064]};
  sprite.fudgers=f.banks;
  Object.assign(cat.being,{sprite,scriptBounds:cat.rect,body:{state:new Int16Array(0x5cc),ballCount:67,
   defaultGlue:0,lookPoint:()=>({x:40,y:40}),endOfUpdate(){},alignedFrame(){}}});
  cat.sliders[11].setValue(63);cat.sliders[1].setValue(42);cat.sliders[7].setValue(21);
  playOddballzAction(sprite,147,-1,cat.being.body);
  const writes=[];
  for(const i of [1,7]){
   const slider=cat.sliders[i],set=slider.setValue.bind(slider);
   slider.setValue=value=>{writes.push([i,value,sprite.history[0]]);return set(value);};
  }
  if(event!==null){
   cat.events.fill(-1);cat.events[0]=event;
   w.brain=createOddballzBrain(tables,{next:()=>0});processOddballzCatEvents(w);
   assert.deepEqual(cat.responsePacket.slice(0,3),[20,event,182]);
  }else{
   cat.responsePacket[0]=20;cat.field9273=182;states.setOddballzGlobal(w,26);
  }
  assert.equal(sprite.lookSprite,box);
  assert.deepEqual(writes,event===null?[[7,100,704]]:[[1,100,147],[7,100,704]]);
  assert.equal(cat.sliders[11].value,event===null?63:0);
 }
});

test('pausing the second Pop Box leaves the creature singing to the first until its own tune stops',()=>{
 const f=fixture(),{cat,w}=f,sprite=createOddballzScriptSprite({next:()=>0});
 const row={start:sprite.any,end:sprite.any,count:1,offset:0};
 sprite.library={actions:Array(0x3c3).fill(row),pool:[8,30000,10,11,12,13,14,30064]};
 sprite.fudgers=f.banks;w.afterScript=()=>{};
 Object.assign(cat.being,{sprite,scriptBounds:cat.rect,body:{state:new Int16Array(0x5cc),ballCount:67,
  defaultGlue:0,lookPoint:()=>({x:40,y:40}),endOfUpdate(){},alignedFrame(){}}});
 const boxes=Array.from({length:2},()=>Object.assign(createOddballzSprite(20),{holder:null,field7fc7:0,
  field7fc9:0,field7fcb:0,field7fd1:0,field7fd3:0,field7fd5:0,
  sound:{requestDefaults:{field3c:0,field40:0,field44:0},stop(){},clear(){},admit(){}}}));
 const [a,b]=boxes;w.toys=new Map([[20,boxes]]);w.copiedToys=1;w.list=boxes;w.secondarySprites=[];
 f.tools.set(20,a);cat.sound={stop(){}};w.retail=true;
 w.shell={popBoxSongLength:1,popBoxTunes:[{filename:'one.wav',selected:true}]};
 w.brain={pendingCount:0,chooseEvent:n=>[0,n,n===117?250:180,-1,-1,80,0]};
 w.event=n=>{
  if(oddballzPopBoxTells(cat,w.toyTurn,n)){
   oddballzMindToy(cat,w.toyTurn);states.queueOddballzEvent(cat,n,w.toyTurn);
  }
 };
 const first=createOddballzPopBoxJukeboxControl(a,w),second=createOddballzPopBoxJukeboxControl(b,w);
 playOddballzAction(sprite,147,-1,cat.being.body);
 // Both songs start before the Brain scores them. A lookup by type now returns the other box.
 f.tools.set(20,b);
 first.command('play');second.command('play');processOddballzCatEvents(w);
 assert.deepEqual([cat.sm.state,sprite.history[0],sprite.lookSprite===a],[79,0x3c2,true]);
 second.command('pause');processOddballzCatEvents(w);
 assert.deepEqual([a.field7fc7,b.field7fc7,cat.gs.state,cat.sm.state],[1,0,26,79]);
 first.command('pause');processOddballzCatEvents(w);
 assert.equal(cat.gs.state,5);
});

test('Lollipop pickup response 192 adjusts both sliders and looks at the toy during action 711',()=>{
 const f=fixture(),{w,cat}=f,sprite=createOddballzScriptSprite({next:()=>0});
 const toy=createOddballzSprite(25);f.tools.set(25,toy);w.list=[toy];w.secondarySprites=[];
 const row={start:sprite.any,end:sprite.any,count:1,offset:0};
 sprite.library={actions:Array(712).fill(row),pool:[8,30000,10,11,12,13,14,30064]};
 sprite.fudgers=f.banks;w.afterScript=()=>{};
 Object.assign(cat.being,{sprite,scriptBounds:cat.rect,body:{state:new Int16Array(0x5cc),ballCount:67,
  defaultGlue:0,lookPoint:()=>({x:40,y:40}),endOfUpdate(){},alignedFrame(){}}});
 cat.sliders[7].setValue(80);cat.sliders[11].setValue(10);
 cat.events.fill(-1);cat.events[0]=88;
 w.brain={pendingCount:0,chooseEvent:n=>[0,n,192,-1,-1,80,0]};
 playOddballzAction(sprite,147,-1,cat.being.body);
 processOddballzCatEvents(w);
 assert.deepEqual([cat.gs.state,cat.sm.state,sprite.history[0],cat.sliders[11].value,cat.sliders[7].value],[26,79,711,100,30]);
 assert.equal(sprite.lookSprite,toy);
});
test('Dropper favorite and poison shelf events enter local 79 with the original age-dependent script choice',()=>{
 for(const [event,id,action,roll,scriptLookups] of [[13,240,1018,0,1],[14,241,1017,99,0],[14,241,1017,100,1]]){
  const f=fixture(),{w,cat}=f,sprite=createOddballzScriptSprite({next:()=>0});
  const row={start:sprite.any,end:sprite.any,count:1,offset:0};
  sprite.library={actions:Array(1019).fill(row),pool:[8,30000,10,11,12,13,14,30064]};
  Object.assign(cat.being,{sprite,scriptBounds:cat.rect,body:{state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,endOfUpdate(){},alignedFrame(){}}});
  sprite.fudgers=f.banks;w.afterScript=()=>{};
  cat.sliders[14].setValue(0);f.setRandom(roll);
  cat.events.fill(-1);cat.events[0]=event;
  w.brain={pendingCount:0,chooseEvent:n=>[0,n,id,-1,-1,25,0]};
  playOddballzAction(sprite,147,-1,cat.being.body);
  const previous=sprite.tableIndex;
  processOddballzCatEvents(w);
  assert.deepEqual([cat.targetType,cat.gs.state,cat.sm.state,sprite.history[0]],[23,26,79,action]);
  assert.deepEqual(cat.learningPacket,[23,event,id,-1,-1,25,280]);assert.equal(cat.emotionCooldown,112);
  assert.equal(f.calls(),event===14?1:0);assert.equal(sprite.tableIndex-previous,scriptLookups);
  assert.equal(sprite.lookSprite,0);
 }
});
test('Seismo-Ball hit response 92 checks each available eye at the strict half threshold before action 1019',()=>{
 for(const [left,right,draws] of [[1,1,[8,50,50]],[2,1,[8,50]],[1,2,[8,50]],[2,2,[8]]]){
  const f=fixture(),{cat,w}=f,sprite=createOddballzScriptSprite({next:()=>0}),seen=[];
  sprite.current=sprite.planned=24;sprite.any=0;sprite.fudgers=f.banks;
  sprite.library={actions:Array(1020).fill({start:24,end:24,count:1,offset:0,glue:0}),pool:[5,30000,10,11,30064]};
  const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:0,alignedFrame(){},endOfUpdate(){}};
  Object.assign(cat.being,{sprite,body,scriptBounds:cat.rect});cat.being.model.extraFuzz=new Int16Array(350);
  for(const [type,state] of [[12,left],[13,right]]){
   const eye=createOddballzSprite(type);eye.sm={get state(){seen.push(type);return state;}};f.tools.set(type,eye);
  }
  Object.assign(cat,{field9737:0,field9739:0,field973b:0,field973d:0});
  for(const i of [0,2,3,5])cat.sliders[i].setCenter(50);
  w.list=[f.tools.get(12),f.tools.get(13)];w.secondarySprites=[];w.afterScript=()=>{};
  w.random.next=()=>{assert.ok(draws.length,'unexpected hit roll');return draws.shift();};
  playOddballzAction(sprite,147,-1,body);
  states.applyOddballzBaseResponse(w,[17,74,92,100,-1,100,0]);
  assert.deepEqual([cat.gs.state,cat.sm.state,sprite.history[0],cat.field9273],[26,79,1019,92]);
  assert.deepEqual(seen,[12,13]);assert.deepEqual(draws,[]);
  assert.deepEqual(Array.from(cat.timedEmotions.slice(0,2)),[96,252]);
  assert.equal(cat.being.model.extraFuzz[0],5);assert.equal(cat.being.model.extraFuzz[14],0);
 }
});
test('base expiry configures actual scalar and angular banks, clears only its shared percentage and leaves unrelated owners',()=>{
 for(const [id,index] of [[0,14],[12,34],[26,39],[27,40],[61,74],[62,0],[63,1],[64,2],[68,10],[69,11],[82,29]]){
  const f=fixture();f.queue([id,5],[2,20]);expire(f,id);const b=f.banks[index];
  assert.equal(b.target,0);assert.equal(b.mode,1);assert.equal(b.steps,1);assert.equal(b.maxSpeed,10);assert.equal(b.acceleration,10);assert.equal(b.damping,0.9);assert.equal(b.lookahead,0);
  assert.equal(f.w.shapePercentages[id],0);assert.equal(f.w.shapePercentages[2],55);
  assert.deepEqual(Array.from(f.cat.timedEmotions.slice(0,4)),[2,20,-1,0]);
  for(let i=0;i<76;i++)if(i!==index)assert.equal(f.banks[i].target,77,`ID${id} unrelated bank${i}`);
 }
});
test('base grouped effects select the native bank sets in ascending selected-slot order',()=>{
 for(const [id,indices] of [[10,[19,20]],[74,[21,22]],[76,[23,24]],[78,[25,26]],[80,[27,28]],[84,[21,22,23,24]],[86,[25,26,27,28]]]){
  const f=fixture(),seen=[];for(let i=0;i<76;i++){const original=f.banks[i].setTarget;f.banks[i].setTarget=function(v){seen.push(i);return original.call(this,v);};}
  expire(f,id);assert.deepEqual(seen,indices);for(const i of indices)assert.equal(f.banks[i].target,0);
 }
});
test('scale expiry uses parsed absolute bounds minus native base and preserves state5c upper-bound exception',()=>{
 const f=fixture();f.cat.scaleBounds={ball:[300,400],model:[20,80]};expire(f,9);expire(f,7);
 assert.equal(f.banks[17].target,44);assert.equal(f.banks[18].target,-20);
 const g=fixture();g.cat.scaleBounds.model=[20,80];g.cat.sm.state=0x5c;expire(g,7);assert.equal(g.banks[18].target,0);
 const h=fixture();h.cat.scaleBounds.model=[120,80];h.cat.sm.state=0x5c;expire(h,7);assert.equal(h.banks[18].target,20,'lower comparison still runs first');
});
test('age resistance consumes one draw, uses strict threshold and still removes a skipped expired record',()=>{
 for(const [age,random,reset] of [[0,99,false],[0,100,true],[6,65,false],[6,66,true],[12,32,false],[12,33,true],[18,0,true],[-6,99,false]]){
  const f=fixture();f.cat.sliders[14].setValue(age);f.queue([27,0]);f.setRandom(random);expire(f,27);
  assert.equal(f.calls(),1);assert.equal(f.banks[40].target,reset?0:77);assert.equal(f.w.shapePercentages[27],reset?0:55);assert.equal(f.cat.timedEmotions[0],-1);
 }
 for(const id of [36,37,38]){const f=fixture();f.cat.sliders[14].setValue(0);expire(f,id);assert.equal(f.calls(),0);assert.equal(f.w.shapePercentages[id],0);}
});
test('base remapping resolves tool12 then13 before mutation and applies the selected native alternative',()=>{
 for(const [id,state12,state13,mapped,indices] of [[10,1,1,10,[19,20]],[10,2,1,72,[19]],[10,1,2,70,[20]],[11,2,1,73,[19]],[11,1,2,71,[20]],[70,2,1,72,[19]],[71,2,1,73,[19]],[72,1,2,70,[20]],[73,1,2,71,[20]]]){
  const f=fixture();f.tools.get(12).sm.state=state12;f.tools.get(13).sm.state=state13;f.queue([id,0]);expire(f,id);
  assert.deepEqual(f.reads,[12,13]);assert.equal(f.w.shapePercentages[mapped],0);for(const i of indices)assert.equal(f.banks[i].target,0);assert.equal(f.cat.timedEmotions[0],-1);
  if(mapped!==id)assert.equal(f.w.shapePercentages[id],55,'remapping changes effect identity but removes the original queued ID');
 }
});
test('both unavailable tool states suppress the effect but expiration still removes its original record',()=>{
 const f=fixture();f.tools.get(12).sm.state=2;f.tools.get(13).sm.state=2;f.queue([10,0]);expire(f,10);
 assert.deepEqual(f.reads,[12,13]);assert.equal(f.cat.timedEmotions[0],-1);assert.ok(f.w.shapePercentages.every(v=>v===55));assert.ok(f.banks.every(b=>b.target===77));assert.equal(f.calls(),0);
});
test('missing remap owners fail before percentage, controller and queue changes',()=>{
 for(const missing of [12,13]){const f=fixture();f.tools.delete(missing);f.queue([10,0]);assert.throws(()=>expire(f,10),/emotion.*(?:owner|sprite|tool)/i);assert.equal(f.cat.timedEmotions[0],10);assert.ok(f.w.shapePercentages.every(v=>v===55));assert.ok(f.banks.every(b=>b.target===77));}
});
test('prehandler decrements in place and skips the entry shifted into an expired slot',()=>{
 const f=fixture();f.queue([0,1],[2,1],[4,1]);f.cat.emotionCooldown=2;f.cat.learningCooldown=1;tick(f);
 assert.deepEqual(Array.from(f.cat.timedEmotions.slice(0,4)),[2,1,-1,0]);assert.equal(f.banks[14].target,0);assert.equal(f.banks[15].target,77);assert.equal(f.banks[16].target,0);
 assert.equal(f.cat.emotionCooldown,1);assert.equal(f.cat.learningCooldown,0);tick(f);assert.equal(f.cat.timedEmotions[0],-1);assert.equal(f.banks[15].target,0);assert.equal(f.cat.emotionCooldown,0);
});
test('timers retain signed-word wrap, inactive records untouched and only positive cooldowns decrement',()=>{
 const f=fixture();f.queue([0,-32768],[2,0],[-1,7],[4,2]);f.cat.emotionCooldown=-1;f.cat.learningCooldown=0;tick(f);
 assert.equal(f.cat.timedEmotions[1],32767);assert.equal(f.cat.timedEmotions[2],-1);assert.equal(f.cat.timedEmotions[3],7);
 assert.equal(f.cat.timedEmotions[4],4);assert.equal(f.cat.timedEmotions[5],1);assert.equal(f.cat.emotionCooldown,-1);assert.equal(f.cat.learningCooldown,0);
});
test('expiration removes the first matching ID, retains order and leaves the last timer word historical',()=>{
 const f=fixture();f.queue([2,10],[0,20],[2,30]);f.cat.timedEmotions[19]=123;expire(f,2);
 assert.deepEqual(Array.from(f.cat.timedEmotions.slice(0,4)),[0,20,2,30]);assert.equal(f.cat.timedEmotions[18],-1);assert.equal(f.cat.timedEmotions[19],123);
});
test('CatOut rejection removes expired records without controller changes or unnecessary owner/RNG reads',()=>{
 const f=fixture();f.cat.sm.state=0x54;f.queue([10,1]);tick(f);assert.equal(f.cat.timedEmotions[0],-1);assert.deepEqual(f.reads,[]);assert.equal(f.calls(),0);assert.ok(f.banks.every(b=>b.target===77));
});
test('nonbase effects stop explicitly without fake expiry and before later cooldown decrements',()=>{
 const f=fixture();f.queue([0x57,1]);f.cat.emotionCooldown=2;assert.throws(()=>tick(f),/emotion.*(?:base|not ported)/i);
 assert.equal(f.cat.timedEmotions[0],0x57);assert.equal(f.cat.timedEmotions[1],0);assert.equal(f.cat.emotionCooldown,2);assert.ok(f.w.shapePercentages.every(v=>v===55));
});
