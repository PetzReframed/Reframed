//1110:0345 supported base-response graph, with actual banks, sliders,
//timed records and2640->1580 admission. No public brain activation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzBrain,readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';
import {processOddballzCatEvents,selectOddballzCatEvent} from '../../web/oddballz/cat-events.js';
import {createOddballzScriptSprite,readOddballzScripts} from '../../web/oddballz/script.js';
import {readOddballzBallzHeader,restoreOddballzPaint,saveOddballzPaint} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import * as states from '../../web/oddballz/states.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {createOddballzSoundSharedState,createOddballzSoundOwner} from '../../web/oddballz/sound-queue.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
const packet=(id,strength=100,secondary=-1,priority=100)=>[0,8,id,strength,secondary,priority,undefined];
const apply=(f,p)=>states.applyOddballzBaseResponse(f.w,p);
function fixture(){
 const cat=states.createOddballzCat(),banks=createOddballzScriptFudgers(),calls=[],sounds=[],resolved=[];
 //Explicitly reproduce the relevant1a22 stores on the actual Cat. The separate
 //constructor test pins unknown storage before setup; no runtime fallback.
 if(!cat.responsePacket)cat.responsePacket=new Array(7);
 cat.field946d=0;cat.field9273=-1;cat.sm.state=0x15;cat.gs.state=5;cat.out=1;
 cat.sliders=createOddballzCatSliderBank(()=>0);cat.sliders[14].setValue(18);
 cat.being={sprite:{fudgers:banks},model:{scale:100,ballScale:256}};
 cat.scaleBounds={model:[20,200],ball:[100,400]};
 const tools=new Map([12,13].map(type=>{const owner=createOddballzSprite(type);owner.sm=states.createOddballzStateMachine();owner.sm.state=1;return[type,owner];}));
 const f={cat,banks,calls,sounds,resolved,tools,draws:0,startOK:true};
 const random={next(){calls.push('rng');f.draws++;return f.onRandom?f.onRandom(f.draws):0;}};
 const shared=createOddballzSoundSharedState({resetCallbackCount(){}});Object.assign(shared,{field0d92:0,field0d94:0,field6a74:1});
 const shell={field214:1,field216:0,field432:1,field2da:1,field2d8:0,field444:0,field982:1};
 const platform={readMode:()=>0,hmiDriverReady:()=>1,hmiDriverHandle:()=>7,samplesPlaying:()=>0,getCallbackCount:()=>1,
  incrementCallbackCount(){},decrementCallbackCount(){},sampleCallback(){},sampleMemorySize:()=>64,
  loadSample(path,row){row.sample={field10:22000,field38:22000,fieldfc:1};return 0;},
  startSample(row,value){sounds.push(row.id);calls.push(`sound:${row.id}`);if(f.onStart)f.onStart(row,value);else if(f.startOK)row.field0=value.field20+1;}
 };
 cat.sound=createOddballzSoundOwner(shared,{platform,readTicks:()=>100,random,play(){assert.fail('no raw queue substitution');},onOverflow(){assert.fail('no raw queue insertion');}});
 const names=Array.from({length:129},(_,i)=>`n${i}.wav`);
 cat.sound.setup(new TextEncoder().encode('Sounds root path=SOUNDS\n'+names.join('\n')+'\n\n'),'ROOT');
 const w={cat,random,shapePercentages:new Int16Array(179).fill(77),readShell(){calls.push('shell');return shell;},resolveSprite(type){resolved.push(type);const value=tools.get(type);if(!value)throw Error('missing tool owner');return value;}};
 return Object.assign(f,{w,shared,platform,shell});
}

const lipsBank=new URL('../../resources/oddballz/eggs/LIPS/odx/text/LP.rdb',import.meta.url);
const dynarooBank=new URL('../../resources/oddballz/eggs/DYNAROO/odx/text/DI.rdb',import.meta.url);
const grinnzBank=new URL('../../resources/oddballz/eggs/GRINNZ/odx/text/GZ.rdb',import.meta.url);
for(const [name,folder,code,event,choice,id,selectors,indices,target] of [
 ['retail Honker swallowing the Atomic Ball drives both authored shape banks','HONKER','HK',106,50,173,[13,14],[31,32],100],
 ['retail Walret Atomic Ball burst drives both authored shape banks','WALRET','WA',107,0,178,[1,5],[14,16],-150],
])test(name,{skip:!existsSync(new URL('../../resources/oddballz/eggs/'+folder+'/odx/text/'+code+'.rdb',import.meta.url))},()=>{
 const read=path=>readFileSync(new URL('../../resources/oddballz/'+path,import.meta.url));
 const bytes=read('program/native/brain-defaults.bin');
 const tables=readOddballzSpeciesBrain(read('eggs/'+folder+'/odx/text/'+code+'.rdb'),{events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)});
 const f=fixture(),{w,cat}=f,brainRolls=[choice,0],rolls=[100,0,1,2,60,3],writes=[];
 w.brain=createOddballzBrain(tables,{next:()=>brainRolls.shift()});f.onRandom=()=>rolls.shift();
 for(const i of indices){
  const bank=f.banks[i],configure=bank.configure.bind(bank);
  bank.configure=(...args)=>{writes.push([i,...args]);configure(...args);};
 }
 cat.sound.admit=(request,shell)=>{assert.equal(shell,f.shell);writes.push([request.id,...indices.map(i=>f.banks[i].target)]);};
 cat.events.fill(-1);cat.events[0]=event;processOddballzCatEvents(w);
 assert.deepEqual(w.brain.history[0].slice(1,3),[event,id]);assert.deepEqual(brainRolls,[]);
 assert.deepEqual([...cat.timedEmotions.subarray(0,2)],[id,140]);
 assert.deepEqual(selectors.map(i=>w.shapePercentages[i]),[100,100]);
 for(let i=0;i<140;i++)states.tickOddballzEmotionTimers(w);
 assert.deepEqual(selectors.map(i=>w.shapePercentages[i]),[0,0]);
 const config=indices.map(i=>[i,1000,1,90,0]);
 assert.deepEqual(writes,[...config,[19,target,target],...config,[89,0,0]]);
 assert.equal(cat.timedEmotions[0],-1);assert.deepEqual(rolls,[]);
});
test('retail Grinnz reopening the Shelf grows ball and model scale and restores both on expiry',{skip:!existsSync(grinnzBank)},()=>{
 const f=fixture(),{cat,w}=f,bytes=readFileSync(new URL('../../resources/oddballz/program/native/brain-defaults.bin',import.meta.url));
 const tables=readOddballzSpeciesBrain(readFileSync(grinnzBank),{events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)});
 const picks=[50,0],rolls=[0,5,0,70,4],writes=[];
 w.brain=createOddballzBrain(tables,{next:()=>picks.shift()});f.onRandom=()=>rolls.shift();
 for(const bank of [17,18]){
  const owner=f.banks[bank],configure=owner.configure.bind(owner);
  owner.configure=(...args)=>{writes.push([bank,...args]);configure(...args);};
 }
 cat.sound.admit=(request,shell)=>{assert.equal(shell,f.shell);writes.push(['sound',request.id,f.banks[17].target,f.banks[18].target]);};
 cat.events.fill(-1);cat.events[0]=6;
 const p=selectOddballzCatEvent(cat,w.brain);assert.deepEqual(p.slice(0,6),[1,6,176,100,-1,75]);
 apply(f,p);
 assert.deepEqual([...cat.timedEmotions.subarray(0,2)],[176,140]);
 assert.deepEqual([w.shapePercentages[8],w.shapePercentages[6]],[100,100]);
 for(let i=0;i<140;i++)states.tickOddballzEmotionTimers(w);
 const configure=[[17,1000,1,90,0],[18,1000,1,90,0]];
 assert.deepEqual(writes,[...configure,['sound',9,144,100],...configure,['sound',87,0,0]]);
 assert.deepEqual([w.shapePercentages[8],w.shapePercentages[6],cat.timedEmotions[0]],[0,0,-1]);
 assert.deepEqual(picks,[]);assert.deepEqual(rolls,[]);
});
test('compound resize distinguishes Magnet shrink timer suppression and the fast response rate',()=>{
 for(const [id,source,target,rate,timed] of [[174,1,-75,1000,true],[174,18,-75,1000,false],[175,18,-75,100,false],[177,18,144,100,true]]){
  const f=fixture(),{cat,w}=f,rates=[];
  for(const owner of [f.banks[17],f.banks[18]]){
   const configure=owner.configure.bind(owner);
   owner.configure=(...args)=>{rates.push(args[0]);configure(...args);};
  }
  cat.sound.admit=()=>{};
  apply(f,[source,5,id,100,-1,75,0]);
  assert.deepEqual(rates,[rate,rate]);assert.equal(f.banks[17].target,target);
  assert.equal(f.banks[18].target,id===177?100:target);
  assert.equal(cat.timedEmotions[0],timed?id:-1);
  assert.equal(f.draws,timed?3:2);
 }
});
test('retail Dynaroo swallowing the Dropper protects the first coat until response 171 expires',{skip:!existsSync(dynarooBank)},()=>{
 const f=fixture(),{cat,w}=f,bytes=readFileSync(new URL('../../resources/oddballz/program/native/brain-defaults.bin',import.meta.url));
 const tables=readOddballzSpeciesBrain(readFileSync(dynarooBank),{events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)});
 w.brain=createOddballzBrain(tables,{next:()=>0});
 const model=emptyOddballzLnzModel(),ballz={balls:1,added:0,paintFlags:Int16Array.of(3),materialTextures:[null]};
 model.colours[0]=45;model.eyelidColour=47;Object.assign(cat.being,{ballz,model});
 const calls=[];let paint;cat.field9211=0;
 w.saveCatPaint=()=>{calls.push(['save',cat.field9211]);paint=saveOddballzPaint(ballz,model);};
 w.restoreCatPaint=()=>{calls.push(['restore',cat.field9211]);restoreOddballzPaint(ballz,paint,model,{});};
 cat.events.fill(-1);cat.events[0]=157;
 const p=selectOddballzCatEvent(cat,w.brain);
 assert.deepEqual(p.slice(0,6),[23,157,171,100,-1,100]);apply(f,p);
 assert.deepEqual([cat.field9211,ballz.field0dfa,cat.timedEmotions[0]],[1,1,171]);
 model.colours[0]=91;model.eyelidColour=95;ballz.paintFlags[0]=2;
 states.tickOddballzEmotionTimers(w);apply(f,p);
 assert.deepEqual(calls,[['save',1]]);assert.equal(cat.timedEmotions[1],140);
 for(let i=0;i<140;i++)states.tickOddballzEmotionTimers(w);
 assert.deepEqual([cat.field9211,ballz.field0dfa,model.colours[0],model.eyelidColour,ballz.paintFlags[0]],[0,0,45,47,3]);
 states.expireOddballzBaseEmotion(w,171);
 assert.deepEqual(calls,[['save',1],['restore',1]]);
});
test('retail Lips Atomic Ball burst selects the authored layer action without replacing its primary script',{skip:!existsSync(lipsBank)},()=>{
 const read=path=>readFileSync(new URL('../../resources/oddballz/'+path,import.meta.url));
 const bytes=read('program/native/brain-defaults.bin');
 const tables=readOddballzSpeciesBrain(readFileSync(lipsBank),{events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)});
 const library=readOddballzScripts(read('eggs/LIPS/odd/scripts/LP.json'));
 const header=readOddballzBallzHeader(read('common/base/animations/ODD.bhd'));
 const flags=new Uint8Array(header.frames);
 for(const {first,count} of header.animations)if(count){flags[first]|=1;flags[first+count-1]|=2;}
 for(const [choice,id,action,countRoll,repeats] of [[0,157,825,14,11],[50,169,820,0xfffd,4]]){
  const f=fixture(),{cat,w}=f,brainRolls=[choice,0];
  w.brain=createOddballzBrain(tables,{next:()=>brainRolls.shift()});
  const sprite=createOddballzScriptSprite({next:()=>0});
  sprite.library=library;sprite.layerRepeat.set([3,4,99,5,6]);
  const primary=sprite.levels[0],words=primary.words;
  words.set([21,22,23]);primary.pos=1;primary.top=3;
  const body={state:new Int16Array(0x5cc),frameFlags:frame=>flags[frame]};
  Object.assign(cat.being,{sprite,body});cat.events.fill(-1);cat.events[0]=107;
  f.onRandom=call=>{
   if(call===1){assert.equal(sprite.layerRepeat[2],99);return 100;} // source 19 diversion check precedes its ID comparison
   assert.equal(sprite.layerRepeat[2],0);assert.equal(body.state[0x43],-1);return countRoll;
  };
  processOddballzCatEvents(w);
  assert.deepEqual(w.brain.history[0].slice(1,3),[107,id]);
  assert.deepEqual(brainRolls,[]);assert.equal(f.draws,2);
  assert.equal(sprite.layerAction[2],action);assert.deepEqual([...sprite.layerRepeat],[3,4,repeats,5,6]);
  assert.ok(sprite.layerFirst[2]>=0&&sprite.layerFirst[2]<header.frames);
  assert.equal(sprite.levels[sprite.level],primary);assert.equal(primary.words,words);
  assert.deepEqual([primary.pos,primary.top],[1,3]);assert.deepEqual([...words.subarray(primary.pos,primary.top)],[22,23]);
  assert.equal(cat.timedEmotions[0],-1);
 }
});
test('retail Lips camera response 172 wears the current playpen pattern until its native timer expires',{skip:!existsSync(lipsBank)},()=>{
 const bytes=readFileSync(new URL('../../resources/oddballz/program/native/brain-defaults.bin',import.meta.url));
 const tables=readOddballzSpeciesBrain(readFileSync(lipsBank),{events:bytes.subarray(0,3960),responses:bytes.subarray(3960,4676),groups:bytes.subarray(4676)});
 for(const tipsEnabled of [1,0]){
  const f=fixture(),{w,cat}=f,draws=[160,0],order=[];
  w.brain=createOddballzBrain(tables,{next:()=>draws.shift()});
  w.shell=f.shell;w.scene={tile:{width:2,height:2,stride:2,pixels:Uint8Array.of(23,24,21,22)}};
  cat.being.ballz={textureOverride:null};
  f.tools.set(30,{field7f73:tipsEnabled,showTip(id){order.push([id,!!cat.being.ballz.textureOverride]);}});
  cat.sound.admit=(request,shell)=>{assert.equal(shell,f.shell);order.push([request.id,!!cat.being.ballz.textureOverride]);};
  cat.events.fill(-1);cat.events[0]=9;
  const selected=selectOddballzCatEvent(cat,w.brain);
  assert.deepEqual(selected.slice(0,6),[1,9,172,100,-1,50]);
  apply(f,selected);
  assert.deepEqual(draws,[]);assert.equal(w.brain.history[0][2],172);
  const tex=cat.being.ballz.textureOverride;
  assert.deepEqual([tex.stride,tex.right,tex.bottom,tex.add],[258,258,258,0]);
  assert.deepEqual([...tex.pixels.subarray(0,4)],[21,22,21,22]);
  assert.deepEqual([...tex.pixels.subarray(tex.stride,tex.stride+4)],[23,24,23,24]);
  assert.deepEqual([...cat.timedEmotions.slice(0,2)],[172,140]);assert.equal(f.draws,1);
  assert.deepEqual(order,tipsEnabled?[[13,false],[9107,true]]:[[13,false]]);
  for(let i=0;i<139;i++)states.tickOddballzEmotionTimers(w);
  assert.equal(cat.being.ballz.textureOverride,tex);
  states.tickOddballzEmotionTimers(w);
  assert.equal(cat.being.ballz.textureOverride,null);assert.equal(cat.timedEmotions[0],-1);
  assert.deepEqual(order.at(-1),[13,true]);assert.equal(f.draws,1);
 }
});

test('Cat constructor owns unknown response words and signed field aliases without inventing setup values',()=>{
 const cat=states.createOddballzCat();assert.equal(Array.isArray(cat.responsePacket),true);assert.equal(cat.responsePacket.length,7);
 assert.deepEqual(Object.keys(cat.responsePacket),[]);assert.equal(cat.field9273,undefined);assert.equal(cat.field946d,undefined);
 cat.field9273=65535;assert.equal(cat.responsePacket[2],-1);cat.responsePacket[2]=91;assert.equal(cat.field9273,91);
 cat.field946d=65535;assert.equal(cat.field946d,-1);
 const other=states.createOddballzCat();assert.notEqual(other.responsePacket,cat.responsePacket);assert.equal(other.field9273,undefined);
});

test('base response applies actual banks, timed insertion and real sound admission in source order',()=>{
 const f=fixture(),p=packet(0,30),before=p.slice();apply(f,p);
 assert.equal(f.cat.field946d,1);assert.equal(f.w.shapePercentages[0],30);assert.equal(f.banks[14].target,60);
 assert.deepEqual(Array.from(f.cat.timedEmotions.slice(0,2)),[0,140]);assert.deepEqual(f.sounds,[128]);
 assert.deepEqual(f.calls,['rng','rng','shell','sound:128']);assert.equal(f.cat.sound.secondaryId,128);
 assert.deepEqual(p,before);assert.deepEqual(Object.keys(f.cat.responsePacket),['2'],'dispatch does not overwrite the stored emotional-state request');
});

test('priority minus one and minus two retain distinct counter, insertion and sound behavior',()=>{
 for(const [priority,counter,draws,id]of [[-1,0,0,-1],[-2,1,1,0]]){
  const f=fixture();apply(f,packet(0,25,-1,priority));assert.equal(f.cat.field946d,counter);assert.equal(f.draws,draws);
  assert.equal(f.cat.timedEmotions[0],id);assert.deepEqual(f.sounds,[]);assert.equal(f.banks[14].target,50);
 }
});

test('CatOut and primary181 gates run before uninitialized later owners',()=>{
 const cat=states.createOddballzCat();cat.sm.state=0x54;
 assert.doesNotThrow(()=>states.applyOddballzBaseResponse({cat},packet(0)));
 Object.defineProperty(cat,'sm',{get(){assert.fail('primary181 returns before CatOut');}});
 assert.doesNotThrow(()=>states.applyOddballzBaseResponse({cat},packet(181)));
});

test('active processing requires counter and stored request only when their source reads are reached',()=>{
 const cat=states.createOddballzCat();cat.sm.state=0x15;
 for(const length of [6,8])assert.throws(()=>states.applyOddballzBaseResponse({cat},Array(length).fill(0)),error=>error.name==='Error'&&/seven-word/.test(error.message));
 assert.equal(cat.field946d,undefined);
 assert.throws(()=>states.applyOddballzBaseResponse({cat},packet(0)),error=>error.name==='Error'&&/946d|counter/i.test(error.message));
 cat.field946d=0;
 assert.throws(()=>states.applyOddballzBaseResponse({cat},packet(0,10,-1,-1)),error=>error.name==='Error'&&/9273|request/i.test(error.message));
 assert.equal(cat.field946d,0);
});

test('response counter uses signed WORD overflow and queues19 before its reset',()=>{
 const f=fixture();f.cat.field946d=32767;apply(f,packet(0,10,-1,-2));assert.equal(f.cat.field946d,-32768);assert.equal(f.cat.events[0],-1);
 const g=fixture();g.cat.field946d=5;apply(g,packet(0,10,-1,-2));assert.equal(g.cat.field946d,0);assert.equal(g.cat.events[0],19);
 const h=fixture(),failure=Error('event observation failed');h.cat.field946d=5;h.cat.heard={push(){throw failure;}};
 assert.throws(()=>apply(h,packet(0)),error=>error===failure);assert.equal(h.cat.field946d,6);assert.equal(h.cat.events[0],19);assert.equal(h.draws,0);
});

test('stored response9273 gates positive requests, not the local state number',()=>{
 const f=fixture();f.cat.responsePacket[2]=91;f.cat.gs.state=26;apply(f,packet(0));
 assert.equal(f.cat.field946d,1);assert.equal(f.w.shapePercentages[0],77);assert.equal(f.draws,0);
 apply(f,packet(0,-100,-1,-1));assert.equal(f.w.shapePercentages[0],0);
 const g=fixture();g.cat.sm.state=91;g.cat.gs.state=26;apply(g,packet(0,25,-1,-2));assert.equal(g.banks[14].target,50);
});

test('tool remapping precedes processing and equal-secondary suppression compares the mapped response',()=>{
 const f=fixture();f.tools.get(12).sm.state=2;const p=packet(10,100,72);apply(f,p);
 assert.deepEqual(f.resolved,[12,13]);assert.equal(f.w.shapePercentages[72],100);assert.equal(f.w.shapePercentages[10],77);
 assert.equal(f.cat.timedEmotions[0],72);assert.equal(f.cat.field946d,1);assert.deepEqual(f.sounds,[116]);assert.equal(p[2],10);assert.equal(p[4],72);
});

test('grouped response expires32 distinct effects before its own draw, insertion and sound',()=>{
 const f=fixture();f.cat.timedEmotions.set([27,5,36,6,28,7]);apply(f,packet(27,60));
 assert.equal(f.draws,35);assert.equal(f.cat.field946d,1);assert.deepEqual(f.sounds,[95]);
 for(let id=27;id<=61;id++)assert.equal(f.w.shapePercentages[id],id===27?60:id>=36&&id<=38?77:0,`effect ${id}`);
 assert.deepEqual(Array.from(f.cat.timedEmotions.slice(0,4)),[27,140,36,6]);
 const g=fixture();apply(g,packet(36,60));assert.equal(g.draws,2);assert.equal(g.w.shapePercentages[27],77);
});

test('group age gate draws first, then reads the actual live slider14 rather than compatibility age',()=>{
 const f=fixture();f.cat.age=0;f.cat.sliders[14].setValue(0);
 f.onRandom=()=>{f.cat.sliders[14].setValue(18);return 0;};apply(f,packet(27,50,-1,-1));
 assert.equal(f.draws,1);assert.equal(f.w.shapePercentages[27],50);assert.equal(f.banks[40].target,50);
 const g=fixture();g.cat.age=18;g.cat.sliders[14].setValue(0);apply(g,packet(27,50,-1,-1));assert.equal(g.draws,1);assert.equal(g.w.shapePercentages[27],77);
});

test('existing expiry routes through actual age owner and removes the original record after dispatch',()=>{
 const f=fixture();f.cat.age=0;f.cat.timedEmotions.set([27,1,36,2]);
 states.expireOddballzBaseEmotion(f.w,27);
 assert.equal(f.w.shapePercentages[27],0);assert.equal(f.draws,1);assert.deepEqual(Array.from(f.cat.timedEmotions.slice(0,4)),[36,2,-1,0]);
 assert.equal(f.cat.field946d,0);assert.deepEqual(f.sounds,[]);
});

test('a full timed queue expires its base tail through the real dispatcher before insertion',()=>{
 const f=fixture();for(let i=0;i<10;i++){f.cat.timedEmotions[2*i]=i+1;f.cat.timedEmotions[2*i+1]=100+i;}
 apply(f,packet(0,40,-1,-2));assert.equal(f.w.shapePercentages[10],0);assert.equal(f.w.shapePercentages[0],40);
 assert.deepEqual(Array.from(f.cat.timedEmotions.slice(0,6)),[0,140,1,100,2,101]);assert.equal(f.cat.field946d,1);assert.equal(f.draws,1);assert.deepEqual(f.sounds,[]);
});

test('secondary base response inherits strength and priority, with independent by-value recursion',()=>{
 const f=fixture(),p=packet(0,30,2),before=p.slice();apply(f,p);
 assert.equal(f.banks[14].target,60);assert.equal(f.banks[15].target,60);assert.equal(f.cat.field946d,2);
 assert.deepEqual(Array.from(f.cat.timedEmotions.slice(0,4)),[2,140,0,140]);assert.deepEqual(f.sounds,[128,128]);assert.equal(f.draws,4);assert.deepEqual(p,before);
});

test('ordinary admission status does not suppress secondary response, but thrown service failure does',()=>{
 const f=fixture();f.startOK=false;apply(f,packet(0,30,2));assert.deepEqual(f.sounds,[128,128]);assert.equal(f.banks[15].target,60);
 const g=fixture(),failure=Error('platform start failed');g.onStart=()=>{throw failure;};
 assert.throws(()=>apply(g,packet(0,30,2)),error=>error===failure);assert.equal(g.cat.field946d,1);assert.equal(g.banks[14].target,60);
 assert.equal(g.w.shapePercentages[2],77);assert.equal(g.cat.timedEmotions[0],0);assert.deepEqual(g.sounds,[128]);
});

test('an unavailable secondary eye leaves the primary effect intact and an unsupported eviction stops before replacement',()=>{
 const f=fixture();f.tools.get(12).sm.state=3;f.tools.get(13).sm.state=3;apply(f,packet(0,30,87));
 assert.equal(f.banks[14].target,60);assert.deepEqual(f.sounds,[128]);assert.equal(f.cat.timedEmotions[0],0);assert.equal(f.cat.field946d,2,'secondary counter precedes the missing-eye check');
 const g=fixture();for(let i=0;i<10;i++)g.cat.timedEmotions[2*i]=i===9?180:i+1;const before=g.cat.timedEmotions.slice();
 assert.throws(()=>apply(g,packet(0)),error=>error.name==='Error'&&/base|response|not ported/i.test(error.message));
 assert.deepEqual(g.cat.timedEmotions,before);assert.equal(g.w.shapePercentages[0],77);assert.equal(g.draws,0);assert.deepEqual(g.sounds,[]);
});

test('missing actual age is rejected after its source RNG draw without percentage or timer removal',()=>{
 const f=fixture();delete f.cat.sliders;f.cat.timedEmotions.set([27,3]);
 assert.throws(()=>states.expireOddballzBaseEmotion(f.w,27),error=>error.name==='Error'&&/age|slider/i.test(error.message));
 assert.equal(f.draws,1);assert.equal(f.w.shapePercentages[27],77);assert.equal(f.cat.timedEmotions[0],27);
});

test('secondary gaps skip recursion while special endpoints reach the special receiver after the completed primary',()=>{
 for(const secondary of [-32768,-2,179,180,302]){
  const f=fixture();apply(f,packet(0,30,secondary));
  assert.equal(f.cat.field946d,1);assert.equal(f.banks[14].target,60);assert.equal(f.draws,2);assert.deepEqual(f.sounds,[128]);
 }
 // 1110:10e2 hands a secondary from 181 to 301 to +588 in the copied packet. 181 returns at once there; 301 is
 // stored as the emotion reason, and with source 0 the shared tail changes no state.
 for(const secondary of [181,301]){
  const f=fixture();apply(f,packet(0,30,secondary));
  assert.equal(f.cat.field946d,1);assert.equal(f.banks[14].target,60);assert.equal(f.cat.timedEmotions[0],0);assert.deepEqual(f.sounds,[128]);
  assert.deepEqual([f.cat.field9273,f.cat.emotionCooldown,f.cat.gs.state],secondary===301?[301,112,5]:[-1,0,5]);
 }
 const f=fixture();f.cat.field9273=91;f.cat.gs.state=26;
 assert.doesNotThrow(()=>apply(f,packet(91,30)));assert.equal(f.cat.field946d,1,'known stored-request gate precedes unsupported switch');
});

test('wrapped packet WORDs narrow independently without changing the caller packet',()=>{
 const f=fixture(),p=packet(65536,65535,65538,65534),before=p.slice();apply(f,p);
 assert.equal(f.cat.field946d,2);assert.equal(f.w.shapePercentages[0],0);assert.equal(f.w.shapePercentages[2],0);
 assert.equal(f.banks[14].target,0);assert.equal(f.banks[15].target,0);assert.equal(f.draws,2);
 assert.deepEqual(Array.from(f.cat.timedEmotions.slice(0,4)),[2,140,0,140]);assert.deepEqual(f.sounds,[]);assert.deepEqual(p,before);
});
