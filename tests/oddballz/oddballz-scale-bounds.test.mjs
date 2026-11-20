// Native LNZ scalar readers1058:239b..24ab and constructor01ea. Synthetic text,
// one-ball BDT and one-action SCP only; no assets, browser or native game run.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzWorld} from '../../web/oddballz/world.js';
import {ODDBALLZ_SCRIPT_TEXT,ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';
const text=s=>new TextEncoder().encode(s+'\n\0');
const master='[MinBallScale]\n45\n[MaxBallScale]\n150\n[MinMasterScale]\n46\n[MaxMasterScale]\n151\n';

test('native scale bounds default to four independent zero words, without inferring ranges from default scales',()=>{
 const a=emptyOddballzLnzModel(),b=emptyOddballzLnzModel();
 assert.deepEqual(a.scaleBounds,{ball:[0,0],model:[0,0]});assert.notEqual(a.scaleBounds,b.scaleBounds);
 assert.notEqual(a.scaleBounds.ball,b.scaleBounds.ball);assert.notEqual(a.scaleBounds.model,b.scaleBounds.model);
 a.scaleBounds.ball[0]=7;assert.equal(b.scaleBounds.ball[0],0);
 const parsed=readOddballzLnzModel(text('[Default Scales]\n125\n118'));
 assert.deepEqual(parsed.scaleBounds,{ball:[0,0],model:[0,0]});assert.deepEqual([parsed.scale,parsed.ballScale],[125,118]);
});

for(const [section,kind,index] of [['MinBallScale','ball',0],['MaxBallScale','ball',1],['MinMasterScale','model',0],['MaxMasterScale','model',1]])
 test(`${section} independently overrides its inherited word, keeps model identity, and leaves all other bounds intact`,()=>{
  const model=readOddballzLnzModel(text(master)),bounds=model.scaleBounds,ball=bounds?.ball,scale=bounds?.model;
  const result=readOddballzLnzModel(text(`[${section}]\n72 comment\n99\n[Default Scales]\n90\n110`),model);
  const expected={ball:[45,150],model:[46,151]};expected[kind][index]=72;
  assert.deepEqual(result.scaleBounds,expected);assert.equal(result,model);assert.equal(result.scaleBounds,bounds);
  assert.equal(result.scaleBounds.ball,ball);assert.equal(result.scaleBounds.model,scale);
  assert.deepEqual([result.scale,result.ballScale],[90,110]);
 });

test('missing, blank and nonnumeric first lines preserve inherited bounds; comments are not skipped and duplicates use the first section',()=>{
 const model=readOddballzLnzModel(text(master));
 readOddballzLnzModel(text('[MinBallScale]\n;comment\n9\n[MaxBallScale]\n\n8\n[MinMasterScale]\nno\n7\n[MaxMasterScale]\n60\n[MaxMasterScale]\n99'),model);
 assert.deepEqual(model.scaleBounds,{ball:[45,150],model:[46,60]});
 readOddballzLnzModel(text('[Ballz Info]\n\n'),model);assert.deepEqual(model.scaleBounds,{ball:[45,150],model:[46,60]});
});

test('bounds are signed16 sscanf results without sorting, positivity clamps or color fixups',()=>{
 const model=readOddballzLnzModel(text('[MinBallScale]\n65535\n[MaxBallScale]\n32768\n[MinMasterScale]\n+70000\n[MaxMasterScale]\n-65537'));
 assert.deepEqual(model.scaleBounds,{ball:[-1,-32768],model:[4464,-1]});
});

test('separately inherited creatures own separate bounds arrays and do not rewrite the source bytes',()=>{
 const bytes=text(master),before=Uint8Array.from(bytes),a=readOddballzLnzModel(bytes),b=readOddballzLnzModel(bytes);
 readOddballzLnzModel(text('[MinBallScale]\n20'),a);
 assert.deepEqual(a.scaleBounds,{ball:[20,150],model:[46,151]});assert.deepEqual(b.scaleBounds,{ball:[45,150],model:[46,151]});
 assert.notEqual(a.scaleBounds.ball,b.scaleBounds.ball);assert.notEqual(a.scaleBounds.model,b.scaleBounds.model);assert.deepEqual(bytes,before);
});

function library(){
 const label=text(ODDBALLZ_SCRIPT_TEXT).subarray(0,ODDBALLZ_SCRIPT_TEXT.length),bytes=new Uint8Array(label.length+1+8+16+4+8),v=new DataView(bytes.buffer);
 bytes.set(label);let at=label.length+1;const word=n=>{v.setInt16(at,n,true);at+=2;};
 for(const n of [2,1,0,1,1,1,1,0,0,0])word(n);v.setUint32(at,0,true);at+=4;v.setUint32(at,4,true);at+=4;
 for(const n of [4,OP.startPos,0,OP.endPos])word(n);return bytes;
}
function world(models){
 const base={left:0,top:0,right:200,bottom:100,width:200,height:100},small={left:0,top:0,right:8,bottom:8,width:8,height:8};
 const animation=new Uint8Array(29),v=new DataView(animation.buffer);v.setUint32(0,29,true);v.setUint16(4,11,true);
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const scene={shelf:{named:name=>name==='ShlfA'?base:small},eggs:[],header,animations:()=>animation,standFrame:0,drawing:{},
  creatures:new Map(models.map((model,i)=>[String(i),{name:'test'+i,model,scripts:library(),textures:[]}]))};
 return createOddballzWorld(scene,{width:640,height:480},{next:()=>100});
}

test('real world reload updates the owned active LNZ bounds without borrowing either source model',()=>{
 const a=readOddballzLnzModel(text(master)),b=readOddballzLnzModel(text('[MinBallScale]\n22\n[MaxMasterScale]\n170'));
 const w=world([a,b]),being=w.cat.being,model=being.model,bounds=model.scaleBounds;w.loadCreature('0');assert.ok(a.scaleBounds,'the parsed bounds must exist');
 assert.equal(w.cat.scaleBounds,bounds);assert.equal(w.cat.being.model,model);assert.notEqual(model,a);assert.notEqual(bounds,a.scaleBounds);assert.deepEqual(bounds,a.scaleBounds);assert.equal(w.cat.being.state[21],130);assert.equal(w.cat.being.state[7],100);
 w.loadCreature('1');assert.equal(w.cat.being,being);assert.equal(w.cat.being.model,model);assert.equal(w.cat.scaleBounds,bounds);assert.notEqual(bounds,b.scaleBounds);assert.notEqual(bounds.ball,b.scaleBounds.ball);assert.notEqual(bounds.model,b.scaleBounds.model);
 assert.deepEqual(w.cat.scaleBounds,{ball:[22,0],model:[0,170]});assert.deepEqual(a.scaleBounds,{ball:[45,150],model:[46,151]});
});
