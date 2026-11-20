import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzCat} from '../../web/oddballz/states.js';
import {createOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
import {readOddballzLnzModel,emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {reconstructOddballzAgeModel} from '../../web/oddballz/model.js';
import {initializeOddballzCatSchedules,applyOddballzPeriodicCalendar} from '../../web/oddballz/cat-calendar.js';

const text=value=>new TextEncoder().encode(value+'\0');
const schedule=(name,values)=>'['+name+' Times]\n'+values.join(', ')+'\n';
const walret=new URL('../../resources/oddballz/eggs/WALRET/odd/lnz/WA.lnz',import.meta.url);
test('Farminator Switches retain five signed parent words through partial overlays and ageing',()=>{
 const parent=emptyOddballzLnzModel(),young=emptyOddballzLnzModel(),active=emptyOddballzLnzModel();
 assert.deepEqual(Array.from(parent.farminatorSwitches),[0,0,0,0,0]);
 readOddballzLnzModel(text('[Farminator Switches]\n51, 13, 8, 28, 51'),parent);
 readOddballzLnzModel(text('[Farminator Switches]\n65535, 2, invalid'),parent);
 readOddballzLnzModel(text('[Farminator Switches]\n39, 40, 39, 40, 39'),young);
 reconstructOddballzAgeModel(active,parent,young,0,{next:()=>0});
 assert.deepEqual(Array.from(active.farminatorSwitches),[-1,2,8,28,51]);
 parent.farminatorSwitches[2]=0;assert.equal(active.farminatorSwitches[2],8);
});
test('Clumsiness inherits the signed model word through overlays and age reconstruction',()=>{
 const primary=emptyOddballzLnzModel(),little=emptyOddballzLnzModel(),active=emptyOddballzLnzModel();
 assert.equal(primary.clumsiness,0);
 readOddballzLnzModel(text('[Clumsiness]\n65532'),primary);
 readOddballzLnzModel(text('[Clumsiness]\nabsent'),primary);
 readOddballzLnzModel(text('[Clumsiness]\n81'),little);
 reconstructOddballzAgeModel(active,primary,little,50,{next:()=>0});
 assert.equal(active.clumsiness,-4);
});
function fixture(model,lights=1){
 const cat=createOddballzCat();cat.being={model};cat.sliders=createOddballzCatSliderBank(()=>0);
 initializeOddballzCatSchedules(cat);cat.field9455=1;
 const w={cat,debugWord:0,resolveSprite(id){assert.equal(id,26);return {field7f73:lights};}};
 return {cat,w};
}
test('Cat calendar uses authored Walret fasting in darkness and sleep in its five-minute band',{skip:!existsSync(walret)},()=>{
 const model=readOddballzLnzModel(readFileSync(walret)),active=emptyOddballzLnzModel();
 const little=readOddballzLnzModel(text(schedule('Sleeping',[3,0,0,0,0,0])));
 reconstructOddballzAgeModel(active,model,little,0,{next:()=>0});
 assert.deepEqual([...active.sleepingTimes],[10,0,0,0,0,0]);assert.notEqual(active.sleepingTimes,model.sleepingTimes);
 const {w,cat}=fixture(active,0);
 active.sleepingTimes[0]=5; // The Cat retains the six WORDs copied by 1a22.
 applyOddballzPeriodicCalendar(w,()=>new Date(2026,9,5,16,46));
 assert.deepEqual([cat.field9455,cat.sliders[4].value,cat.sliders[1].value,cat.field93e5],[0,100,0,1]);
});

test('Cat calendar preserves sscanf prefix writes and combines local hour, weekday and calendar date in native order',()=>{
 const model=emptyOddballzLnzModel();
 readOddballzLnzModel(text(schedule('Awake',[1,2,3,4,5,6])),model);
 readOddballzLnzModel(text('[Awake Times]\n9, 8, x'),model);
 assert.deepEqual([...model.awakeTimes],[9,8,3,4,5,6]);
 readOddballzLnzModel(text(schedule('Feeding',[1,0,0,0,0,0])+schedule('Fasting',[0,0,24,0,0,0])+
  schedule('Awake',[0,0,0,2,7,0])+schedule('Sleeping',[0,0,0,0,0,4])),model);
 const {w,cat}=fixture(model);cat.sliders[4].setValue(99);
 const writes=[];
 for(const i of [1,4]){
  const slider=cat.sliders[i],set=slider.setValue;
  slider.setValue=function(value){writes.push([i,value]);set.call(this,value);};
 }
 // Midnight on Sunday, 4 October. Daylight and light switch have separate keys.
 applyOddballzPeriodicCalendar(w,()=>new Date(2026,9,4,0,0));
 assert.deepEqual([...cat.events.slice(0,2)],[0xae,-1]);assert.equal(cat.field93e5,1);
 assert.deepEqual(writes,[[4,0],[4,100],[1,100],[1,100],[1,0]]);
});

test('Cat calendar hour event precedes slider priority and debug clears retained contact before returning',()=>{
 const {w,cat}=fixture(emptyOddballzLnzModel());cat.sliders[4].setValue(9);cat.sliders[1].setValue(4);
 applyOddballzPeriodicCalendar(w,()=>new Date(2026,10,4,11,0));
 assert.deepEqual([...cat.events.slice(0,3)],[0xae+11,0xa5,-1]);
 cat.targetType=24;applyOddballzPeriodicCalendar(w,()=>new Date(2026,10,4,11,1));assert.equal(cat.events[2],0xa6);
 w.debugWord=1;cat.field93e5=7;cat.field9455=1;
 applyOddballzPeriodicCalendar(w,()=>assert.fail('clock read in debug'));
 assert.deepEqual([cat.field9455,cat.field93e5,cat.events[3]],[0,7,-1]);
});
