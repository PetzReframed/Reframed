// The growth ladder: every age a creature passes through from hatching to fully grown, the label Egg Info shows at
// each, and the model scales the age gives each of the thirteen creatures.
//  - 10c0:299b..2ab1: age 1 lasts 50,400 updates, every other age 1,209,600; each step adds 6 and stops at 100.
//  - 11b8:3f2f: the age label, strings 7100 to 7105.
//  - 10c0:380d and 1058:4ac3: the model between the Little one and the adult LNZ, weight 100 - age.
// The first two tests build their own sliders and page and need no game files. The third reads the LNZ pairs of the
// tree and skips without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createOddballzCatSliderBank,maintainOddballzCatAge} from '../../web/oddballz/cat-sliders.js';
import {createOddballzEggInfo} from '../../web/oddballz/egg-info.js';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {reconstructOddballzAgeModel} from '../../web/oddballz/model.js';

function aged(age){
 const bank=createOddballzCatSliderBank(()=>assert.fail('the age slider must not read a clock'));
 bank[14].configure(1,14);bank[14].setValue(age);
 return{owner:{ageTicks:0,lastAge:age},bank};
}
// One rung: the last update of the current age. Returns the updates that age lasted.
function climb(owner,bank,refreshed){
 const lasted=bank[14].value===1?50400:1209600;
 owner.ageTicks=lasted-1;
 maintainOddballzCatAge(owner,bank,()=>refreshed.push(bank[14].value));
 assert.equal(owner.ageTicks,0);
 return lasted;
}
const fromHatching=[1,7,13,19,25,31,37,43,49,55,61,67,73,79,85,91,97,100];

test('the ladder from a just hatched creature: 1, then 6 more at each step up to 97, then 100, with one model refresh a rung',()=>{
 const {owner,bank}=aged(1),refreshed=[],ages=[1],lasted=[];
 while(bank[14].value<100){lasted.push(climb(owner,bank,refreshed));ages.push(bank[14].value);}
 assert.deepEqual(ages,fromHatching);
 assert.deepEqual(refreshed,fromHatching.slice(1));
 assert.deepEqual(lasted,[50400,...Array(16).fill(1209600)]);
 // Fully grown: the timer still restarts, the age and the model stay.
 climb(owner,bank,refreshed);
 assert.deepEqual([bank[14].value,owner.lastAge,refreshed.length],[100,100,17]);
});

test('the ladder from age 0 goes by sixes to 96 and then to 100, every rung lasting 1,209,600 updates',()=>{
 const {owner,bank}=aged(0),refreshed=[],lasted=[];
 while(bank[14].value<100)lasted.push(climb(owner,bank,refreshed));
 assert.deepEqual(refreshed,[...Array.from({length:16},(_,i)=>6*(i+1)),100]);
 assert.deepEqual(lasted,Array(17).fill(1209600));
});

test('Egg Info names each rung of the live creature: one label below 1, then below 5, 30, 60 and 90, and one from 90',()=>{
 const {bank}=aged(0);
 const strings=new Map(Array.from({length:6},(_,band)=>[7100+band,'label '+band]));
 const entry={code:'WA',name:'creature',tray:1,slot:7,collected:true,description:'',defaultNotes:''};
 const world={cat:{sliders:bank},scene:{creatureProfiles:{}}};
 const book=createOddballzEggInfo(world,{strings,trayCount:1,entries:[entry],
  welcome:{description:'',defaultNotes:''},collection:{description:'',defaultNotes:''}},'WA');
 const expected=new Map([[0,0],[1,1],[4,1],[5,2],[7,2],[13,2],[19,2],[25,2],[29,2],[30,3],[31,3],[37,3],[43,3],[49,3],[55,3],[59,3],
  [60,4],[61,4],[67,4],[73,4],[79,4],[85,4],[89,4],[90,5],[91,5],[97,5],[100,5]]);
 for(const age of fromHatching)assert.ok(expected.has(age),'rung '+age+' has an expected label');
 for(const [age,band] of expected){
  bank[14].setValue(age);
  assert.equal(book.page.age,'label '+band,'age '+age);
 }
});

// An independent writing of the blend: signed words, a 32-bit product, a division that truncates toward zero.
const word=value=>BigInt.asIntN(16,BigInt(value));
function weighted(adult,little,age){
 const first=word(adult),weight=word(100n-word(age));
 return Number(BigInt.asIntN(16,first+BigInt.asIntN(32,(word(little)-first)*weight)/100n));
}
const tree=new URL('../../resources/oddballz/',import.meta.url);
const eggs=[['HONKER','HK'],['QUADRPUS','QP'],['ZOTT','AN'],['WALRET','WA'],['DYNAROO','DI'],['MODVARK','AE'],['LIPS','LP'],
 ['NORVIL','NV'],['JESTER','JE'],['SNOWBO','SM'],['SKORCH','PF'],['102','DA'],['GRINNZ','GZ']];

test('the tree: each of the thirteen creatures grows from its Little one to its adult scales along the ladder',
 {skip:!existsSync(new URL('index.json',tree))&&'the Oddballz tree is not here'},()=>{
 const master=readFileSync(new URL('common/base/lnz/MASTER.lnz',tree));
 const strings=JSON.parse(readFileSync(new URL('program/strings.json',tree),'utf8'));
 for(let id=7100;id<=7105;id++)assert.equal(typeof strings[id],'string','age label '+id);
 for(const [directory,code] of eggs){
  const model=name=>readOddballzLnzModel(readFileSync(new URL(`eggs/${directory}/odd/lnz/${name}`,tree)),readOddballzLnzModel(master));
  const adult=model(code+'.lnz'),little=model(adult.littleOne.slice(0,-4).toUpperCase()+'.lnz');
  const between=(value,a,b)=>value>=Math.min(a,b)&&value<=Math.max(a,b);
  let previous=null;
  for(const age of [0,...fromHatching]){
   const out=emptyOddballzLnzModel();
   reconstructOddballzAgeModel(out,adult,little,age,{next:()=>0});
   for(const field of ['scale','ballScale']){
    assert.equal(out[field],weighted(adult[field],little[field],age),code+' '+field+' at age '+age);
    assert.ok(between(out[field],little[field],adult[field]),code+' '+field+' at age '+age+' lies between its two models');
    if(previous)assert.ok(between(out[field],previous[field],adult[field]),code+' '+field+' at age '+age+' does not go back');
   }
   if(age===0)assert.deepEqual([out.scale,out.ballScale],[little.scale,little.ballScale],code+' hatches at its Little one scales');
   if(age===100)assert.deepEqual([out.scale,out.ballScale],[adult.scale,adult.ballScale],code+' ends at its adult scales');
   previous={scale:out.scale,ballScale:out.ballScale};
  }
 }
});
