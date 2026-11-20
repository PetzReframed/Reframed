// Cat +41410b8:0c83/+4100ea0, layer admission1068:6a37 and LNZ1058:2051.
// Real script stacks/table/live RNG and interpreter; synthetic action frames only.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as scripts from '../../web/oddballz/script.js';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
const OP=scripts.ODDBALLZ_OPCODES,text=value=>new TextEncoder().encode(value+'\n\0');
const MAP=[-1,0x2df,0x30d,0x2e0,0x2e1,0x2e2,0x2e3,0x2e4,0x2e5,0x2e6,0x2e7,0x2e8,0x2e9,0x2ea,0x2eb,0x2ec,
 0x2ed,0x2ee,0x2ef,0x2f0,0x2f1,0x347,0x2f2,0x2f3,0x2f4,0x2f5,0x2f6,0x2f7,0x348,0x2f8,0x2f9,0x2fa,
 0x2fb,0x2fc,0x2fd,0x2fe,0x2ff,0x300,0x301,0x302,0x303,0x304,0x305,0x306,-1,0x370,0x406,0x407];
function fixture(extra=0,variants={}){
 let calls=0,answers=[];const random={next(){calls++;return answers.length?answers.shift():100;}};
 const sprite=scripts.createOddballzScriptSprite(random),pool=[],actions=Array.from({length:0x408},(_,action)=>{
  const offset=pool.length,rows=variants[action]??[[action]];
  for(const words of rows)pool.push(words.length+3,OP.startPos,...words,OP.endPos);
  return{count:rows.length,start:1,end:1,glue:0,word8:0,transition:0,offset};
 });
 sprite.library={states:2,start:1,any:0,actions,pool:Int16Array.from(pool)};sprite.current=sprite.planned=1;sprite.any=0;
 sprite.table.fill(0);sprite.tableIndex=0;const main=sprite.levels[0];main.words.set([1,2,3,4]);main.top=main.most=4;
 const body={state:new Int16Array(0x5cc),ballCount:67,defaultGlue:6,stage:{width:640,height:480},frameFlags:()=>3,endOfUpdate(){}};
 const model=readOddballzLnzModel(text(`[Extra Sounds]\n${extra}`)),cat={sm:{state:0x23},being:{sprite,body,model}},trace=[];
 sprite.trace=trace;calls=0;
 return{cat,sprite,body,trace,layer:sprite.layers[0],calls:()=>calls,setRandom(...values){answers=values;calls=0;},
  play:id=>scripts.playOddballzEmotionAnimation(cat,id),step:()=>scripts.stepOddballzScript(sprite,body)};
}
const queued=f=>Array.from(f.layer.words.subarray(f.layer.pos,f.layer.top));
const plays=f=>f.trace.filter(e=>e[0]==='layer play').map(e=>e.slice(1));
function busy(f,words=[700],pos=0){f.layer.words.set(words);f.layer.pos=pos;f.layer.top=f.layer.most=words.length;f.sprite.layerFirst[0]=700;f.sprite.layerAction[0]=700;f.sprite.layerRepeat[0]=3;}

test('Extra Sounds has the native zero default and inherited first-line signed-word parsing',()=>{
 assert.equal(emptyOddballzLnzModel().extraSounds,0);
 const model=readOddballzLnzModel(text('[Extra Sounds]\n30 comment\n99'));
 assert.equal(model.extraSounds,30);assert.equal(readOddballzLnzModel(text('[Other]\n5'),model),model);assert.equal(model.extraSounds,30);
 for(const line of ['',';comment','invalid']){readOddballzLnzModel(text(`[Extra Sounds]\n${line}\n90`),model);assert.equal(model.extraSounds,30);}
 readOddballzLnzModel(text('[Extra Sounds]\n75\n[Extra Sounds]\n90'),model);assert.equal(model.extraSounds,75);
 readOddballzLnzModel(text('[Extra Sounds]\n65535'),model);assert.equal(model.extraSounds,-1);
});

test('ordinary emotion IDs map to the native layer0 actions and consume table and live randomness separately',()=>{
 for(let id=1;id<MAP.length;id++)if(id!==44){
  const f=fixture();f.play(id);
  assert.deepEqual(queued(f),[OP.startPos,MAP[id]],`emotion${id}`);assert.deepEqual(plays(f),[[0,MAP[id],0,1]]);
  assert.equal(f.calls(),1);assert.equal(f.sprite.tableIndex,1);assert.equal(f.sprite.layerFirst[0],MAP[id]);
  assert.equal(f.sprite.layerRepeat[0],1);assert.equal(f.sprite.layerAction[0],MAP[id]);assert.deepEqual(Array.from(f.sprite.levels[0].words.subarray(0,4)),[1,2,3,4]);
 }
});

test('Extra Sounds uses strict rand modulo101 comparison without clamping the native probability',()=>{
 for(const [threshold,roll,extra]of [[0,0,false],[30,29,true],[30,30,false],[100,100,false],[101,100,true],[-1,0,false],[30,130,true]]){
  const f=fixture(threshold);f.setRandom(roll);f.play(1);
  assert.deepEqual(queued(f),[OP.startPos,0x2df,...(extra?[OP.startPos,0x370]:[])],`${threshold}/${roll}`);
  assert.equal(f.calls(),1);assert.equal(f.sprite.tableIndex,extra?2:1);
 }
});

test('both appended actions use the real variant table and execute their layer frames in order',()=>{
 const f=fixture(101,{[0x2df]:[[20],[21]],[0x370]:[[30],[31]]});f.sprite.table[0]=3;f.sprite.table[1]=2;f.setRandom(100);f.play(1);
 assert.deepEqual(plays(f),[[0,0x2df,1,1],[0,0x370,0,1]]);assert.deepEqual(queued(f),[OP.startPos,21,OP.startPos,30]);
 assert.equal(f.sprite.layerFirst[0],21);assert.equal(f.sprite.layerAction[0],0x370);
 f.step();assert.deepEqual([f.body.state[0x41],f.body.state[0x46]],[21,21]);
 f.step();assert.deepEqual([f.body.state[0x41],f.body.state[0x46]],[21,30]);
 f.step();assert.deepEqual([f.body.state[0x41],f.body.state[0x46]],[-1,-1]);
});

test('an occupied layer rejects ordinary requests without table/probability draws or stack mutation',()=>{
 for(const [state,emotion] of [[0x23,1],[84,12]]){
  const f=fixture(101);f.cat.sm.state=state;busy(f,[700,701],1);f.layer.saved.push(9);
  const before=queued(f);f.play(emotion);
  assert.deepEqual(queued(f),before);assert.equal(f.layer.pos,1);assert.deepEqual(f.layer.saved,[9]);assert.equal(f.calls(),0);assert.equal(f.sprite.tableIndex,0);assert.deepEqual(plays(f),[]);
 }
});

test('the five native priority IDs replace only layer0, including while petting',()=>{
 for(const id of [24,30,32,38,41]){
  const f=fixture();busy(f);f.cat.sm.state=0x30;f.body.state[0x46]=999;
  const other=f.sprite.layers[1];other.words.set([90]);other.top=1;f.sprite.layerFirst[1]=90;f.sprite.layerRepeat[1]=2;
  f.play(id);assert.deepEqual(queued(f),[OP.startPos,MAP[id]]);assert.equal(f.sprite.layerRepeat[0],1);assert.equal(f.body.state[0x46],999);
  assert.equal(other.top,1);assert.equal(other.words[0],90);assert.equal(f.sprite.layerFirst[1],90);assert.equal(f.sprite.layerRepeat[1],2);
 }
});

test('busy lookahead evaluates only standalone rand and restores read position while preserving the RNG draw',()=>{
 const f=fixture(101);busy(f,[999,OP.cueCode,OP.rand,1,1,OP.rand,8,8,9],1);f.setRandom(7);f.layer.saved.push(13);
 f.play(1);assert.equal(f.calls(),1);assert.equal(f.layer.pos,1);assert.deepEqual(f.layer.saved,[13]);assert.equal(f.sprite.tableIndex,0);
 assert.deepEqual(queued(f),[OP.cueCode,OP.rand,1,1,OP.rand,8,8,9]);assert.deepEqual(plays(f),[]);
});

test('verbs-only unread layer is not busy and remains ahead of the newly appended action',()=>{
 const f=fixture();busy(f,[999,OP.soundStop],1);f.play(1);
 assert.deepEqual(queued(f),[OP.soundStop,OP.startPos,0x2df]);assert.equal(f.calls(),1);assert.equal(f.layer.pos,0);
 assert.equal(f.trace.some(e=>e[0]==='sound'),false,'lookahead does not execute sounds');
 f.step();assert.equal(f.trace.some(e=>e[0]==='sound'&&e[1]==='soundStop0'),true);assert.equal(f.body.state[0x46],0x2df);
});

test('RNG inside queued first-frame lookahead precedes the extra-sound probability read',()=>{
 const f=fixture(30,{[0x2df]:[[OP.rand,20,20]]});f.setRandom(90,29,80);f.play(1);
 // First append draws90 for the first frame, then probability29 admits extra;
 // the second append looks ahead through the same first rand again (80).
 assert.equal(f.calls(),3);assert.equal(f.sprite.tableIndex,2);assert.deepEqual(plays(f),[[0,0x2df,0,1],[0,0x370,0,1]]);
 assert.deepEqual(queued(f),[OP.startPos,OP.rand,20,20,OP.startPos,0x370]);assert.equal(f.sprite.layerFirst[0],20);
});

test('lookahead restores its saved position on malformed operands without guessing a frame',()=>{
 const f=fixture();busy(f,[OP.cueCode,OP.rand,1]);f.layer.saved.push(4);
 assert.throws(()=>f.play(1),/emotion.*(?:truncated|operand)|layer.*(?:truncated|operand)/i);
 assert.equal(f.layer.pos,0);assert.deepEqual(f.layer.saved,[4]);assert.equal(f.calls(),0);assert.deepEqual(plays(f),[]);
});

test('emotion 44 queues action 841 before admitting its transformed Cat sound with the persistent request',()=>{
 for(const [transform,id] of [[0,91],[0x23f0,137],[0x2400,91],[0x2401,101],[0x240d,295],[0x2420,314],[0x2422,18]]){
  const f=fixture(),request={marker:1},shell={};let admitted=false;
  f.cat.field920d=transform;f.cat.responseSoundRequest=request;
  f.cat.sound={requestDefaults:{field3a:1,field3c:-5,field40:80,field44:60},admit(value,liveShell){
   assert.equal(liveShell,shell);assert.equal(value,request);assert.deepEqual(queued(f),[OP.startPos,841]);
   assert.deepEqual(value,{marker:1,loop:1,pan:-5,pitch:80,volume:60,filenameFlag:0,id});admitted=true;
  }};
  scripts.playOddballzEmotionAnimation(f.cat,44,{shell});
  assert.ok(admitted);assert.equal(f.calls(),0);
  scripts.playOddballzEmotionAnimation(f.cat,44);assert.equal(f.calls(),0);
 }
});
test('an idle petting layer admits ordinary emotion actions',()=>{
 const idle30=fixture();idle30.cat.sm.state=0x30;idle30.play(1);assert.deepEqual(queued(idle30),[OP.startPos,0x2df]);
});

test('busy petting emotion admission uses the shared tick counter and the original strict chance',()=>{
 for(const [roll,counter,accepted] of [[20,8,false],[19,7,false],[19,8,true],[0,0xffff,false]]){
  const f=fixture();busy(f);f.cat.sm.state=0x30;f.cat.field94e1=counter;
  f.setRandom(roll,100);f.play(1);
  assert.deepEqual(queued(f),accepted?[OP.startPos,0x2df]:[700]);
  assert.equal(f.cat.field94e1,accepted?0:counter);
  assert.equal(f.calls(),accepted?2:1);
 }
});

test('unsupported emotion IDs and missing model fields fail explicitly instead of inventing metadata',()=>{
 for(const id of [0,-1,48]){const f=fixture();assert.throws(()=>f.play(id),/emotion/i);}
 const f=fixture();delete f.cat.being.model.extraSounds;assert.throws(()=>f.play(1),/extra sounds|extrasounds/i);
});
