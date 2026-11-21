// The two contexts the response sweep fixture owes the original program:
// the hatched egg's own transformation forms (1020:14fc searches the egg's
// module before the shared ones) and the playpen pattern that response 172
// reads without a test (1110:0345 case ac, SpriteMgr +3a -> +42).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {processOddballzCatEvents} from '../../web/oddballz/cat-events.js';
import {ODDBALLZ_UPDATE_MS} from '../../web/oddballz/creature.js';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {expireOddballzBaseEmotion} from '../../web/oddballz/states.js';
import {loadStockOddballzTransformResolver} from './oddballz-stock-transform-fixture.mjs';
import {hatchSweepCreature,sweepEggPresent,sweepTree,sweepTreePresent} from './oddballz-response-sweep-fixture.mjs';

const read=path=>readFileSync(new URL(path,sweepTree));
const downloads=[['NORVIL','NV','Norvil'],['JESTER','JE','Jester'],['SNOWBO','SM','Snowbo'],['SKORCH','PF','Skorch'],['102','DA','102'],['GRINNZ','GZ','Grinnz']];
const skip=(directory,code,name)=>!sweepTreePresent()?{skip:'Original Oddballz assets are unavailable'}:
 {skip:!sweepEggPresent(directory,code)&&`Original ${name} egg is unavailable`};
const ownSwitchForms=(directory,code)=>{
 const master=readOddballzLnzModel(read('common/base/lnz/MASTER.lnz'));
 const model=readOddballzLnzModel(read('eggs/'+directory+'/odd/lnz/'+code+'.lnz'),master);
 // 10f8:02f4: responses 154 and 155 pick one of the five [Farminator Switches] words, plus 9199.
 return [...new Set(Array.from(model.farminatorSwitches,word=>9199+word))];
};
// The gates of 1110:1af4 and 10e0:2e37 that no response passes (as the sweep).
const hardLocals=new Set([30,35,36,37,101,0x52,0x53,0x54,0x55]);
const receptive=cat=>!!cat.shown&&!cat.inEgg&&!cat.held&&![27,28,41].includes(cat.gs.state)&&!hardLocals.has(cat.sm.state)&&
 !(cat.gs.state===26&&[91,92,95].includes(cat.field9273));
function clock(t){
 let elapsed=0;
 t.mock.method(performance,'now',()=>elapsed);
 return ()=>{elapsed+=ODDBALLZ_UPDATE_MS;};
}
// One authored row, as the sweep drives it: empty queue, no cooldown, the row's response forced.
function dispatch(stage,event,response){
 const {w}=stage,{cat,brain}=w;
 for(let i=0;i<64&&!receptive(cat);i++)stage.step();
 assert.ok(receptive(cat),'the creature must accept a response');
 cat.events.fill(-1);brain.pendingCount=0;cat.emotionCooldown=0;
 brain.forced=response;w.event(event);
 processOddballzCatEvents(w);
 assert.equal(brain.forced,-1,`event ${event} must select response ${response}`);
}

for(const [directory,code,name] of downloads){
 test(`Oddballz sweep fixes: every Transformer form of ${name} (${code}) resolves in its own egg`,skip(directory,code,name),async()=>{
  const resolve=await loadStockOddballzTransformResolver({[code]:directory}),forms=ownSwitchForms(directory,code);
  assert.ok(forms.length&&forms.every(form=>form>=9200&&form<=9250),code+' switches name forms 9200 to 9250: '+forms);
  for(const form of forms){
   const source=resolve(code,form);
   assert.ok(source?.model?.valid,`${code} form ${form} must have a model`);
   for(let slot=0;slot<50&&source.model.textureList[slot].name;slot++){
    assert.ok(source.textures(slot),`${code} form ${form} texture ${source.model.textureList[slot].name}`);
   }
  }
 });
}

test('Oddballz sweep fixes: a hatched Norvil takes one of its own forms from the second Transformer response',skip('NORVIL','NV','Norvil'),async t=>{
 const stage=await hatchSweepCreature({directory:'NORVIL',code:'NV',edition:'RDB',seed:1,beforeStep:clock(t)});
 const {w}=stage,own=ownSwitchForms('NORVIL','NV'),forms=[],apply=w.applySelectedCatTransformation;
 w.applySelectedCatTransformation=form=>{forms.push(form);return apply(form);};
 // brain-defaults.bin row 65 slot 1 is response 155. 10f8:00af lets one ray in ten misfire before any form is chosen.
 for(let attempt=0;attempt<6&&!forms.length;attempt++)dispatch(stage,65,155);
 assert.equal(forms.length,1,'one transformation was applied');
 assert.ok(own.includes(forms[0]),`form ${forms[0]} is one of Norvil's switches ${own}`);
 for(let i=0;i<8;i++)stage.step();
});

test('Oddballz sweep fixes: Walret response 172 takes the playpen pattern and its expiry clears it',skip('WALRET','WA','Walret'),async t=>{
 const stage=await hatchSweepCreature({directory:'WALRET',code:'WA',edition:'RDB',seed:1,beforeStep:clock(t)});
 const {w}=stage,{ballz}=w.cat.being,{tile}=w.scene;
 assert.ok(tile?.width>0&&tile.height>0,'the stock stage has the PLAY tile');
 assert.equal(ballz.textureOverride,null);
 dispatch(stage,119,172); // WA.rdb section 1 row 119 slot 2
 // 1060:0d48: the tile repeated (256 / size + 1) times each way.
 const width=(Math.trunc(256/tile.width)+1)*tile.width,height=(Math.trunc(256/tile.height)+1)*tile.height;
 const coat=ballz.textureOverride;
 assert.deepEqual([coat?.stride,coat?.left,coat?.top,coat?.right,coat?.bottom,coat?.add,coat?.pixels.length],[width,0,0,width,height,0,width*height]);
 expireOddballzBaseEmotion(w,172);
 assert.equal(ballz.textureOverride,null);
 for(let i=0;i<8;i++)stage.step();
});
