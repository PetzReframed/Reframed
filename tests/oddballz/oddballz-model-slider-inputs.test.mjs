//1058:2190..2200: [Locomote Types], two independent first-line %d scans
//into model2421/2423; 10c0:1d22..1db1 feeds Cat slider12/13.
//Component-only parsing/reconstruction, no Cat bank/profile activation.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {reconstructOddballzAgeModel,reconstructOddballzSameParentModel} from '../../web/oddballz/model.js';
const text=value=>new TextEncoder().encode(value+'\0');
const inherited=()=>{const m=emptyOddballzLnzModel();m.locomoteTypes=[84,96];return m;};

test('bite alignment offsets and favorite flavor overlay signed words and retain the primary model at every age',()=>{
 const parent=emptyOddballzLnzModel();
 assert.deepEqual([parent.alignToFoodOffset,parent.favoriteFlavor],[[0,0],0]);
 readOddballzLnzModel(text('[Align To Food Offset]\n13\n30\n[Favorite Flavor]\n65535'),parent);
 readOddballzLnzModel(text('[Align To Food Offset]\nbad\n65534\n[Favorite Flavor]\nbad'),parent);
 const little=readOddballzLnzModel(text('[Align To Food Offset]\n4\n5\n[Favorite Flavor]\n9'));
 for(const age of [0,100]){
  const out=emptyOddballzLnzModel();
  reconstructOddballzAgeModel(out,parent,little,age,{next:()=>0});
  assert.deepEqual([out.alignToFoodOffset,out.favoriteFlavor],[[13,-2],-1]);
  assert.notEqual(out.alignToFoodOffset,parent.alignToFoodOffset);
 }
});

test('Favorite Toy inherits one signed model word and the Cat keeps its primary preference at every age',()=>{
 const adult=emptyOddballzLnzModel();assert.equal(adult.favoriteToy,0);
 readOddballzLnzModel(text('[Favorite Toy]\n26'),adult);
 const young=structuredClone(adult);
 readOddballzLnzModel(text('[Favorite Toy]\nnot a number\n99'),young);
 readOddballzLnzModel(text('[Learning Rate]\n7'),young);assert.equal(young.favoriteToy,26);
 readOddballzLnzModel(text('[Favorite Toy]\n65535\n[Favorite Toy]\n22'),adult);
 for(const age of [0,50,100]){
  const model=emptyOddballzLnzModel();reconstructOddballzAgeModel(model,adult,young,age,{next:()=>0});
  assert.equal(model.favoriteToy,-1);
 }
});

test('Grub Love reads the first signed WORD and preserves the primary value on age reconstruction',()=>{
 const parent=emptyOddballzLnzModel();assert.equal(parent.grubLove,0);
 readOddballzLnzModel(text('[Grub Love]\n3 ignored\n[Grub Love]\n99'),parent);
 readOddballzLnzModel(text('[Grub Love]\n;ignored\n42'),parent);assert.equal(parent.grubLove,3);
 const little=readOddballzLnzModel(text('[Grub Love]\n65535'));assert.equal(little.grubLove,-1);
 const out=emptyOddballzLnzModel();reconstructOddballzAgeModel(out,parent,little,0,{next:()=>0});
 assert.equal(out.grubLove,3);
});

test('Poison Flavor keeps its signed primary value across LNZ overlays and age reconstruction',()=>{
 const parent=emptyOddballzLnzModel(),little=readOddballzLnzModel(text('[Poison Flavor]\n11'));
 assert.equal(parent.poisonFlavor,0);
 readOddballzLnzModel(text('[Poison Flavor]\n65535\n[Poison Flavor]\n7'),parent);
 for(const overlay of ['[Default Scales]\n100\n130','[Poison Flavor]\nbad\n9']){
  readOddballzLnzModel(text(overlay),parent);assert.equal(parent.poisonFlavor,-1);
 }
 for(const age of [0,100]){
  const out=emptyOddballzLnzModel();
  reconstructOddballzAgeModel(out,parent,little,age,{next:()=>0});
  assert.equal(out.poisonFlavor,-1);
 }
});

test('Num Tricks keeps its signed primary LNZ value across overlays and age reconstruction',()=>{
 const parent=emptyOddballzLnzModel();assert.equal(parent.numTricks,0);
 readOddballzLnzModel(text('[Num Tricks]\n65535'),parent);
 readOddballzLnzModel(text('[Num Tricks]\nbad\n11'),parent);
 assert.equal(parent.numTricks,-1);
 const little=readOddballzLnzModel(text('[Num Tricks]\n17'));
 const dest=emptyOddballzLnzModel();let calls=0;
 reconstructOddballzAgeModel(dest,parent,little,0,{next(){calls++;return 0;}});
 assert.deepEqual([dest.numTricks,calls],[-1,1]);
});

test('Learning Rate overlays one signed word and retains the inherited value on a failed scan',()=>{
 const model=emptyOddballzLnzModel();
 assert.equal(model.learningRate,0);
 readOddballzLnzModel(text('[Learning Rate]\n10'),model);
 for(const overlay of ['[Default Scales]\n100\n130','[Learning Rate]\n;comment\n23']){
  readOddballzLnzModel(text(overlay),model);assert.equal(model.learningRate,10);
 }
 readOddballzLnzModel(text('[Learning Rate]\n65535\n[Learning Rate]\n5'),model);
 assert.equal(model.learningRate,-1);
});

test('Learning Rate comes from the primary model even when the RNG selects secondary Sounds',()=>{
 const parent=readOddballzLnzModel(text('[Learning Rate]\n5')),little=readOddballzLnzModel(text('[Learning Rate]\n19'));
 parent.sounds='adult';little.sounds='young';
 const dest=emptyOddballzLnzModel();let calls=0;
 reconstructOddballzAgeModel(dest,parent,little,0,{next(){
  calls++;assert.equal(dest.learningRate,5);return 0;
 }});
 assert.deepEqual([dest.learningRate,dest.sounds,calls],[5,'young',1]);
});

test('locomote type words default to zero with independent model-owned pairs',()=>{
 const a=emptyOddballzLnzModel(),b=emptyOddballzLnzModel();
 assert.deepEqual(a.locomoteTypes,[0,0]);assert.deepEqual(b.locomoteTypes,[0,0]);
 assert.notEqual(a.locomoteTypes,b.locomoteTypes);a.locomoteTypes[0]=17;assert.equal(b.locomoteTypes[0],0);
});

test('locomote types read two separate lines as signed WORDs without clamping',()=>{
 const source=text('[Locomote Types]\n65535 84\n32768\n99'),before=source.slice();
 const model=readOddballzLnzModel(source);
 assert.deepEqual(model.locomoteTypes,[-1,-32768]);assert.deepEqual(source,before);
});

test('locomote type overrides preserve inherited model and pair identity',()=>{
 const model=inherited(),pair=model.locomoteTypes;
 assert.equal(readOddballzLnzModel(text('[Locomote Types]\n7\n8'),model),model);
 assert.equal(model.locomoteTypes,pair);assert.deepEqual(pair,[7,8]);
 readOddballzLnzModel(text('[Default Scales]\n110\n120'),model);assert.deepEqual(pair,[7,8]);
});

test('locomote type failed first scan still consumes its line and scans the second',()=>{
 for(const first of [';comment','not a number','']){
  const model=inherited();readOddballzLnzModel(text('[Locomote Types]\n'+first+'\n23\n99'),model);
  assert.deepEqual(model.locomoteTypes,[84,23],JSON.stringify(first));
 }
});

test('locomote type failed second scan retains its word and duplicate sections do not replace first',()=>{
 for(const second of [';comment','not a number','']){
  const model=inherited();readOddballzLnzModel(text('[Locomote Types]\n12\n'+second+'\n[Locomote Types]\n31\n32'),model);
  assert.deepEqual(model.locomoteTypes,[12,96],JSON.stringify(second));
 }
 const model=inherited();readOddballzLnzModel(text('[Locomote Types]\n13'),model);assert.deepEqual(model.locomoteTypes,[13,96]);
});

test('same-parent reconstruction copies locomote words before RNG without borrowing either model pair',()=>{
 const parent=inherited(),destination=inherited();parent.valid=1;parent.locomoteTypes=[65535,32768];
 const original=parent.locomoteTypes,pair=destination.locomoteTypes;pair[0]=1;pair[1]=2;let calls=0;
 reconstructOddballzSameParentModel(destination,parent,{next(){
  calls++;assert.equal(destination.locomoteTypes,pair);assert.deepEqual(pair,[-1,-32768]);
  original[0]=7;parent.locomoteTypes=[9,10];return 0;
 }});
 assert.equal(calls,1);assert.equal(destination.locomoteTypes,pair);assert.deepEqual(pair,[-1,-32768]);
 assert.notEqual(pair,original);assert.notEqual(pair,parent.locomoteTypes);
});
