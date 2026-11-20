//380d and1058:4ac3: valid adult/little model owners, not breeding or world setup.
//Native WORD weight, LONG product/division and topology from retained assembly.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {reconstructOddballzSameParentModel} from '../../web/oddballz/model.js';
import {createOddballzCatSliderBank,initializeOddballzCatSliderBank,updateOddballzCatSliderBank} from '../../web/oddballz/cat-sliders.js';
const api=()=>import('../../web/oddballz/model.js');
const text=value=>new TextEncoder().encode(value+'\0');
const valid=()=>readOddballzLnzModel(text(''));
const fixture=()=>({adult:valid(),little:valid(),out:emptyOddballzLnzModel()});
const rng={next:()=>0};
//Independent integer-width oracle: BigInt signed packing and signed division.
const word=value=>BigInt.asIntN(16,BigInt(value));
function weighted(a,b,age){const first=word(a),weight=word(100n-word(age));return Number(BigInt.asIntN(16,first+BigInt.asIntN(32,(word(b)-first)*weight)/100n));}

const sourceTree=new URL('../../resources/oddballz/',import.meta.url);
test('breed and OddLove names inherit independently and age reconstruction keeps both primary tokens',async()=>{
 const names=m=>[m.breedName,m.oddLoveBreedName],read=(source,base)=>readOddballzLnzModel(text(source),base);
 const base=valid();assert.deepEqual(names(base),['','']);
 read('[Breed Name]\nFirst\n[OddLove Breed Name]\nSecond\n',base);
 read('[Breed Name]\n\tLipsoid extra\n[OddLove Breed Name]\n\n',base);
 assert.deepEqual(names(base),['Lipsoid','Second']);
 read('[OddLove Breed Name]\nWalret\n',base);
 const little=read('[Breed Name]\nYoung\n[OddLove Breed Name]\nOther\n'),out=emptyOddballzLnzModel();
 const {reconstructOddballzAgeModel:rebuild}=await api();
 for(const age of [0,50,100]){
  rebuild(out,base,little,age,rng);assert.deepEqual(names(out),['Lipsoid','Walret']);
 }
});

test('stock Lips authors Lipsoid as its breed and Walret as its OddLove breed',{
 skip:!existsSync(new URL('index.json',sourceTree))&&'Original Oddballz assets are unavailable'
},()=>{
 const model=readOddballzLnzModel(readFileSync(new URL('eggs/LIPS/odd/lnz/LP.lnz',sourceTree)));
 assert.deepEqual([model.breedName,model.oddLoveBreedName],['Lipsoid','Walret']);
});

test('seven stock eggs can build hidden-age and selected-age models from their original LNZ pairs',
 {skip:!existsSync(new URL('index.json',sourceTree))&&'Original Oddballz assets are unavailable'},async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api();
 const master=readFileSync(new URL('common/base/lnz/MASTER.lnz',sourceTree));
 for(const [directory,code] of [['HONKER','HK'],['QUADRPUS','QP'],['ZOTT','AN'],['WALRET','WA'],['DYNAROO','DI'],['MODVARK','AE'],['LIPS','LP']]){
  const model=name=>readOddballzLnzModel(readFileSync(new URL(`eggs/${directory}/odd/lnz/${name}`,sourceTree)),readOddballzLnzModel(master));
  const adult=model(code+'.lnz'),little=model(adult.littleOne.slice(0,-4).toUpperCase()+'.lnz');
  const saved=emptyOddballzLnzModel(),active=emptyOddballzLnzModel();
  let calls=0;const random={next:()=>++calls};
  rebuild(saved,adult,little,56,random);rebuild(active,saved,saved,56,random);
  for(const field of ['scale','ballScale'])assert.equal(active[field],weighted(adult[field],little[field],56),code+' '+field);
  const bank=createOddballzCatSliderBank(()=>1000),profile=new Map();
  initializeOddballzCatSliderBank(bank,active,{retail:true,date:[17,11,126],tray:1,slot:0,random:rng,
   readProfileInt:(id,fallback)=>profile.get(id)??fallback,writeProfileInt:(id,value)=>profile.set(id,value),
   onInvalidProfileSlot:()=>assert.fail(code+' has a selected slot')});
  updateOddballzCatSliderBank(bank);assert.equal(bank[14].value,0);
  rebuild(active,adult,little,bank[14].value,random);
  assert.equal(active.scale,little.scale,code);assert.equal(active.ballScale,little.ballScale,code);
  assert.equal(calls,3,code);
 }
});

test('age0/25/100 use little numeric scales while retaining adult categorical fields and destination owners',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out}=fixture();
 adult.scale=100;adult.ballScale=130;little.scale=40;little.ballScale=80;adult.colours[0]=244;little.colours[0]=245;
 adult.littleOne='QP_SMALL.lnz';little.littleOne='';adult.scaleBounds.ball[0]=15;little.scaleBounds.ball[0]=99;
 const bounds=out.scaleBounds,shape=out.shape,colours=out.colours,owner={};out.owner=owner;
 for(const [age,scale,ballScale]of [[0,40,80],[25,55,93],[100,100,130]]){
  assert.ok(rebuild(out,adult,little,age,rng)===out);assert.deepEqual([out.scale,out.ballScale,out.colours[0],out.scaleBounds.ball[0],out.littleOne],[scale,ballScale,244,15,'QP_SMALL.lnz']);
  assert.ok(out.scaleBounds===bounds&&out.shape===shape&&out.colours===colours&&out.owner===owner);assert.equal(out.valid,1);
 }
 assert.deepEqual([adult.scale,adult.ballScale,little.scale,little.ballScale],[100,130,40,80]);
});

test('age subtraction narrows to WORD before signed LONG interpolation and final WORD stores',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api();
 for(const age of [-32768,32767,65536,-32668,151]){
  const {adult,little,out}=fixture();adult.scale=-32768;little.scale=32767;adult.ballScale=32767;little.ballScale=-32768;
  adult.sizeDiffs[0]=-13;little.sizeDiffs[0]=7;
  rebuild(out,adult,little,age,rng);
  assert.deepEqual([out.scale,out.ballScale,out.sizeDiffs[0]],[weighted(-32768,32767,age),weighted(32767,-32768,age),weighted(-13,7,age)],`age${age}`);
 }
});

test('four factor columns, all three per-ball numeric arrays and nine shape words interpolate without interpolating factor mode',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out}=fixture();
 adult.defaultFactors[0].set([-11,20,-30,3,42]);little.defaultFactors[0].set([10,-11,12,4,1]);
 adult.defaultFactors[99].set([10,20,30,2,40]);little.defaultFactors[99].set([30,40,50,4,60]);
 for(const key of ['sizeDiffs','fuzz','extraFuzz']){adult[key].fill(-11);little[key].fill(10);}
 Object.assign(adult.shape,{legs:[-11,-11],body:-11,face:-11,head:[-11,-11],ears:-11,feet:[-11,-11]});
 Object.assign(little.shape,{legs:[10,10],body:10,face:10,head:[10,10],ears:10,feet:[10,10]});
 rebuild(out,adult,little,25,rng);
 assert.deepEqual(Array.from(out.defaultFactors[0]),[4,-3,1,3,12]);assert.deepEqual(Array.from(out.defaultFactors[99]),[25,35,45,2,55]);
 for(const key of ['sizeDiffs','fuzz','extraFuzz'])assert.ok(out[key].every(value=>value===4),key);
 const s=out.shape;assert.deepEqual([...s.legs,s.body,s.face,...s.head,s.ears,...s.feet],Array(9).fill(4));
});

test('Sounds threshold consumes one RNG between bulk and live numeric reads, with exact equality branch',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api();
 for(const [draw,wanted]of [[10,'little-after'],[11,'adult-after']]){
  const {adult,little,out}=fixture();adult.colours[0]=17;adult.scale=100;little.scale=40;adult.sounds='adult-before';little.sounds='little-before';let calls=0;
  rebuild(out,adult,little,50,{next(){calls++;assert.deepEqual([out.colours[0],out.scale,out.valid],[17,100,0]);
   adult.colours[0]=19;adult.scale=120;little.scale=60;adult.sounds='adult-after';little.sounds='little-after';return draw;
  }});
  assert.equal(calls,1);assert.deepEqual([out.colours[0],out.scale,out.sounds],[17,90,wanted]);
 }
});

test('move union retains interpolated zero rows, sorts keys and last input duplicates before later lists clear MoveUp',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out}=fixture();
 adult.shape.moveUp=[{ball:1,amount:7}];little.shape.moveUp=[{ball:2,amount:8}];
 adult.shape.moveForward=[{ball:5,amount:10},{ball:2,amount:9},{ball:2,amount:-5},{ball:7,amount:0}];
 little.shape.moveForward=[{ball:9,amount:-9},{ball:2,amount:5}];
 rebuild(out,adult,little,50,rng);
 assert.deepEqual(out.shape.moveForward,[{ball:2,amount:0},{ball:5,amount:5},{ball:9,amount:-4}]);assert.deepEqual(out.shape.moveUp,[]);
 assert.equal(adult.shape.moveForward.length,4);assert.equal(little.shape.moveForward.length,2);
});

test('matching Project rows interpolate each percent in retained order including duplicate anchor/ball pairs',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out}=fixture();
 adult.shape.project=[{anchor:9,ball:2,percent:75},{anchor:9,ball:2,percent:-11}];
 little.shape.project=[{anchor:9,ball:2,percent:130},{anchor:9,ball:2,percent:10}];
 rebuild(out,adult,little,50,rng);assert.deepEqual(out.shape.project,[{anchor:9,ball:2,percent:102},{anchor:9,ball:2,percent:-1}]);
 assert.notEqual(out.shape.project[0],adult.shape.project[0]);assert.notEqual(out.shape.project[0],little.shape.project[0]);
});

test('one empty Project parent interpolates to or from neutral100 with native truncation asymmetry',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api();
 for(const [side,percent]of [['adult',87],['little',88]]){
  const f=fixture();f[side].shape.project=[{anchor:3,ball:4,percent:75}];rebuild(f.out,f.adult,f.little,50,rng);
  assert.deepEqual(f.out.shape.project,[{anchor:3,ball:4,percent}]);
 }
});

test('QP one-versus-six Project rows diagnose then keep adult topology interpolated toward neutral100',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out}=fixture();
 //Retained root inventory: QP adult has only24→37, little additionally has
 //the five43→44..47→48 rows.5485 does not merge these mismatched lists.
 adult.shape.project=[{anchor:24,ball:37,percent:70}];
 little.shape.project=[...Array.from({length:5},(_,i)=>({anchor:43+i,ball:44+i,percent:120})),{anchor:24,ball:37,percent:70}];
 for(const [age,percent]of [[0,100],[25,92],[100,70]]){
  let calls=0;rebuild(out,adult,little,age,rng,()=>{calls++;});
  assert.equal(calls,1);assert.deepEqual(out.shape.project,[{anchor:24,ball:37,percent}]);
  const silent=emptyOddballzLnzModel();rebuild(silent,adult,little,age,rng);
  assert.deepEqual(silent.shape.project,out.shape.project);assert.equal(silent.valid,1);
 }
 assert.equal(little.shape.project.length,6);assert.equal(adult.shape.project[0].percent,70);
});

test('Project diagnostic failure retains completed numeric/move writes before Project, added and scale tail',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out}=fixture(),failure=Error('diagnostic');
 adult.colours[0]=17;adult.sizeDiffs[0]=10;little.sizeDiffs[0]=30;adult.scale=180;little.scale=60;
 adult.shape.moveForward=[{ball:2,amount:8}];little.shape.moveForward=[{ball:2,amount:4}];
 adult.shape.project=[{anchor:24,ball:37,percent:70}];little.shape.project=[{anchor:1,ball:2,percent:90},{anchor:3,ball:4,percent:80}];
 out.shape.project=[{anchor:9,ball:8,percent:7}];out.added=[{base:6,size:5}];const project=out.shape.project;
 assert.throws(()=>rebuild(out,adult,little,50,rng,()=>{
  assert.deepEqual([out.colours[0],out.sizeDiffs[0],out.scale,out.valid],[17,20,100,0]);
  assert.deepEqual(out.shape.moveForward,[{ball:2,amount:6}]);throw failure;
 }),error=>error===failure);
 assert.equal(out.shape.project,project);assert.deepEqual(project,[{anchor:9,ball:8,percent:7}]);assert.deepEqual(out.added,[{base:6,size:5}]);assert.equal(out.scale,100);assert.equal(out.valid,0);
 rebuild(out,adult,little,50,rng);assert.deepEqual(out.shape.project,[{anchor:24,ball:37,percent:85}]);assert.equal(out.scale,120);assert.equal(out.valid,1);
});

test('Project diagnostic captures counts before callback but reads subsequent source row values live',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out}=fixture();
 const rows=adult.shape.project=[{anchor:24,ball:37,percent:70}];little.shape.project=[{anchor:1,ball:2,percent:3},{anchor:4,ball:5,percent:6}];
 rebuild(out,adult,little,50,rng,()=>{rows[0].percent=80;rows.push({anchor:7,ball:8,percent:9});adult.shape.project=[];});
 assert.deepEqual(out.shape.project,[{anchor:24,ball:37,percent:90}]);
});

test('equal-count Project key mismatch is an explicit unsupported raw-row-storage boundary',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out}=fixture();
 adult.shape.project=[{anchor:1,ball:2,percent:75}];little.shape.project=[{anchor:1,ball:3,percent:125}];
 assert.throws(()=>rebuild(out,adult,little,50,rng),error=>error.name==='Error'&&/Project|topology/.test(error.message));
 assert.equal(out.valid,0);
});

test('Linez and added rows retain primary topology and values even at age0 while group count uses signed maximum',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out}=fixture();
 adult.linez.push({start:1,end:2,fuzz:3});little.linez.push({start:7,end:8,fuzz:99},{start:9,end:10});
 adult.added=[{base:1,x:2,y:3,z:4,size:7,group:1,texture:-1}];little.added=[{base:8,x:9,size:90,group:4}];
 adult.groupCount=2;little.groupCount=5;rebuild(out,adult,little,0,rng);
 assert.deepEqual(out.linez,adult.linez);assert.deepEqual(out.added,adult.added);assert.equal(out.groupCount,5);
 assert.notEqual(out.added[0],adult.added[0]);assert.notEqual(out.linez[1],adult.linez[1]);
});

test('hatch first combines raw parents then reconstructs active from saved model with two independent RNG draws',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out:saved}=fixture(),active=emptyOddballzLnzModel();let calls=0;
 adult.scale=100;little.scale=40;adult.ballScale=130;little.ballScale=80;
 const random={next(){return ++calls;}};
 rebuild(saved,adult,little,25,random);reconstructOddballzSameParentModel(active,saved,random);
 assert.equal(calls,2);assert.deepEqual([saved.scale,active.scale,saved.ballScale,active.ballScale],[55,55,93,93]);
 rebuild(active,adult,little,50,random);assert.equal(calls,3);assert.deepEqual([active.scale,active.ballScale,saved.scale,saved.ballScale],[70,105,55,93]);
 assert.deepEqual([adult.scale,little.scale],[100,40]);
});

test('invalid owners and missing age/RNG stay explicit; RNG failure preserves only completed bulk writes',async()=>{
 const {reconstructOddballzAgeModel:rebuild}=await api(),{adult,little,out}=fixture();
 for(const invoke of [()=>rebuild(out,adult,emptyOddballzLnzModel(),0,rng),()=>rebuild(adult,adult,little,0,rng),()=>rebuild(out,adult,little,undefined,rng),()=>rebuild(out,adult,little,0,{})])
  assert.throws(invoke,error=>error.name==='Error'&&/valid|distinct|age|RNG/.test(error.message));
 const failure=Error('random');adult.colours[0]=17;adult.scale=200;adult.defaultFactors[0][0]=88;
 assert.throws(()=>rebuild(out,adult,little,50,{next(){throw failure;}}),error=>error===failure);
 assert.deepEqual([out.colours[0],out.scale,out.defaultFactors[0][0],out.valid],[17,100,50,0]);
});
