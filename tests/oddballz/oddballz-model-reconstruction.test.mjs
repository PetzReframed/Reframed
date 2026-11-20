//Same-parent1408 ->380d ->1058:4ac3, with5319's literal MoveUp count sideeffect.
//Tiny parsed-model fixtures only; no assets, cross-parent breeding or gameplay.
import test from 'node:test';
import assert from 'node:assert/strict';
import{emptyOddballzLnzModel,readOddballzLnzModel}from '../../web/oddballz/lnz.js';
const text=value=>new TextEncoder().encode(value+'\0');
const rebuild=async(...args)=>(await import('../../web/oddballz/model.js')).reconstructOddballzSameParentModel(...args);
const valid=()=>{const m=emptyOddballzLnzModel();m.valid=1;return m;};
const rng={next:()=>7};

test('LNZ validity starts0, becomes1 only at successful parse completion and survives failed reload',()=>{
 const m=emptyOddballzLnzModel();assert.equal(m.valid,0);
 assert.throws(()=>readOddballzLnzModel(text('[Texture List]\nmissing.bmp\n'),m),/flag/);assert.equal(m.valid,0);
 readOddballzLnzModel(text('[Default Scales]\n123\n145\n'),m);assert.equal(m.valid,1);
 assert.throws(()=>readOddballzLnzModel(text('[Texture List]\nmissing.bmp\n'),m),/flag/);assert.equal(m.valid,1);
});

test('same-parent reconstruction covers all parsed fields while preserving destination ownership',async()=>{
 const parent=valid(),destination=emptyOddballzLnzModel(),owned={marker:1};destination.owner=owned;parent.borrowedMetadata={marker:2};
 for(const key of ['sizeDiffs','colours','outlines','speckles','fuzz','outlineTypes','areas','textures','extraFuzz'])parent[key].fill(23);
 for(const key of ['omitted','drawOmitted','dontLayer','lineLists'])parent[key].fill(1);
 parent.limbs.forEach((row,i)=>row.fill(i%2));parent.defaultFactors.forEach((row,i)=>row.set([i,-i,23,4,5]));
 Object.assign(parent,{scale:123,ballScale:145,groupCount:4,linesBefore:0,circleMode:2,lineMode:3,zShadeSlope:17,extraSounds:8,sounds:'GR_SND',pupilColour:42,eyelidColour:44,glueBall:6});
 parent.scaleBounds={ball:[2,300],model:[3,301]};parent.headLimits={rotation:[-81,82],tilt:[-73,74]};
 Object.keys(parent.keyBalls).forEach((key,i)=>parent.keyBalls[key]=i);parent.eyes=[9,11];parent.irises=[27,28];
 parent.textureList[0]={name:'HAIR10.bmp',flag:0};parent.linez.push({start:1,end:2,fuzz:3,colour:4,left:5,right:6,startThickness:7,endThickness:8,extra:9});
 parent.whiskers.push({start:1,end:2,colour:3});parent.added.push({base:1,x:2,y:3,z:4,colour:5,outline:6,speckle:7,fuzz:8,extraFuzz:9,outlineType:10,size:11,area:12,group:3,texture:14});
 Object.assign(parent.shape,{legs:[1,2],body:3,face:4,head:[105,6],ears:107,feet:[108,9],moveUp:[{ball:4,amount:5}],moveForward:[{ball:6,amount:7}],moveSideways:[{ball:8,amount:9}],project:[{anchor:1,ball:2,percent:75}]});
 const expected=structuredClone(parent);delete expected.borrowedMetadata;expected.shape.moveUp=[];expected.owner=owned;
 const colours=destination.colours,shape=destination.shape,bounds=destination.scaleBounds,textureList=destination.textureList;
 assert.equal(await rebuild(destination,parent,rng),destination);assert.deepEqual(destination,expected);
 assert.equal(destination.owner,owned);assert.equal(destination.colours,colours);assert.equal(destination.shape,shape);assert.equal(destination.scaleBounds,bounds);assert.equal(destination.textureList,textureList);
 parent.colours[0]=0;parent.defaultFactors[0][0]=99;parent.textureList[0].name='changed';parent.shape.project[0].percent=1;parent.added[0].size=2;
 assert.deepEqual([destination.colours[0],destination.defaultFactors[0][0],destination.textureList[0].name,destination.shape.project[0].percent,destination.added[0].size],[23,0,'HAIR10.bmp',75,11]);
});

test('same-parent Sounds selection still takes one live RNG draw between bulk copy and numeric reconstruction',async()=>{
 const parent=valid(),destination=emptyOddballzLnzModel();parent.colours[0]=11;parent.defaultFactors[0][0]=17;parent.scale=200;parent.sounds='before';parent.linez.push({start:1,end:2});let calls=0;
 await rebuild(destination,parent,{next(){calls++;assert.deepEqual([destination.colours[0],destination.defaultFactors[0][0],destination.scale,destination.valid,destination.linez.length],[11,50,100,0,2]);
  parent.colours[0]=12;parent.defaultFactors[0][0]=23;parent.sounds='after';return 20;
 }});
 assert.equal(calls,1);assert.deepEqual([destination.colours[0],destination.defaultFactors[0][0],destination.scale,destination.sounds,destination.valid],[11,23,200,'after',1]);
});

test('5319 sorts by ball, keeps the last duplicate and drops zero WORD values',async()=>{
 const parent=valid(),destination=emptyOddballzLnzModel();
 parent.shape.moveForward=[{ball:9,amount:5},{ball:2,amount:4},{ball:9,amount:-3},{ball:2,amount:0},{ball:65537,amount:65535}];
 parent.shape.moveSideways=[{ball:8,amount:0},{ball:3,amount:7},{ball:1,amount:-2}];
 await rebuild(destination,parent,rng);
 assert.deepEqual(destination.shape.moveForward,[{ball:1,amount:-1},{ball:9,amount:-3}]);
 assert.deepEqual(destination.shape.moveSideways,[{ball:1,amount:-2},{ball:3,amount:7}]);
 assert.equal(parent.shape.moveForward.length,5);
});

test('later5319 calls clear MoveUp count even when Forward and Sideways have no rows',async()=>{
 const parent=valid(),destination=emptyOddballzLnzModel();parent.shape.moveUp=[{ball:2,amount:7}];
 await rebuild(destination,parent,rng);assert.deepEqual(destination.shape.moveUp,[]);assert.deepEqual(parent.shape.moveUp,[{ball:2,amount:7}]);
});

test('same-parent Project and added rows preserve order, duplicates, zeros and every material field',async()=>{
 const parent=valid(),destination=emptyOddballzLnzModel();
 parent.shape.project=[{anchor:9,ball:3,percent:0},{anchor:9,ball:3,percent:50}];
 parent.added=[{base:2,x:-1,y:-2,z:-3,colour:244,outline:245,speckle:-1,fuzz:2,extraFuzz:3,outlineType:-2,size:31,area:8,group:0,texture:-1}];
 parent.groupCount=1;await rebuild(destination,parent,rng);
 assert.deepEqual(destination.shape.project,parent.shape.project);assert.deepEqual(destination.added,parent.added);assert.equal(destination.groupCount,1);
 assert.notEqual(destination.shape.project[0],parent.shape.project[0]);assert.notEqual(destination.added[0],parent.added[0]);
});

test('invalid parents, borrowed destination and missing live RNG remain explicit unsupported boundaries',async()=>{
 const parent=valid(),destination=emptyOddballzLnzModel(),before=structuredClone(destination);let calls=0;
 await assert.rejects(rebuild(destination,emptyOddballzLnzModel(),{next(){calls++;return 0;}}),/valid same-parent/);
 await assert.rejects(rebuild(parent,parent,rng),/distinct destination/);
 await assert.rejects(rebuild(destination,parent,{}),/live RNG/);
 assert.equal(calls,0);assert.deepEqual(destination,before);
});

test('invalid move-ball stack indices are rejected even for MoveUp whose final count is cleared',async()=>{
 const parent=valid();parent.shape.moveUp=[{ball:-1,amount:4}];
 await assert.rejects(rebuild(emptyOddballzLnzModel(),parent,rng),/move ball/);
});
