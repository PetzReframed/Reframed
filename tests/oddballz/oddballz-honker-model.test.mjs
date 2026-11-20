import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {readOddballzPalette,oddballzColourLookup} from '../../web/oddballz/art.js';
import {createOddballzBallz,readOddballzBallzHeader,readOddballzBallzFrames,poseOddballzFrame,realizeOddballzMaterials} from '../../web/oddballz/ballz.js';
import {createOddballzDrawState,drawOddballzBallzFrame} from '../../web/oddballz/draw.js';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {reconstructOddballzAgeModel} from '../../web/oddballz/model.js';
import {createOddballzRandom,createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {shapeOddballzFrames} from '../../web/oddballz/shape.js';
import {readOddballzTexture} from '../../web/oddballz/texture.js';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';

const tree=new URL('../../resources/oddballz/',import.meta.url);
const unavailable=!existsSync(new URL('index.json',tree))&&'Original Oddballz assets unavailable';
const read=path=>readFileSync(new URL(path,tree));
function honkerParents(){
 const parent=file=>readOddballzLnzModel(read('eggs/HONKER/odd/lnz/'+file),readOddballzLnzModel(read('common/base/lnz/MASTER.lnz')));
 return [parent('HK.lnz'),parent('HK_SMALL.lnz')];
}
const materials=['plush.bmp','plush.bmp','hair10.bmp'].map(name=>({name:'\\art\\textures\\'+name,flag:1}));
const whiskers=[57,58,59,60,61,62].map(end=>({start:end<60?30:31,end,colour:244}));

test('Honker age reconstruction retains the adult material slots and the six authored whiskers',{skip:unavailable},()=>{
 const [adult,young]=honkerParents();
 assert.equal(adult.littleOne.toLowerCase(),'hk_small.lnz');
 assert.deepEqual(adult.textureList.slice(0,3),materials);
 assert.equal(young.textureList.some(row=>row.name),false);
 for(const parent of [adult,young]){
  assert.deepEqual([parent.keyBalls.head,parent.keyBalls.jaw,parent.keyBalls.chin],[24,-1,-1]);
  assert.deepEqual([...parent.eyes],[15,14]);
  assert.ok(parent.fuzz.subarray(0,67).every(value=>value===0));
  assert.deepEqual([...new Set(parent.outlineTypes.subarray(0,67))].sort((a,b)=>a-b),[-1,5,10]);
  assert.deepEqual(parent.whiskers,whiskers);
  assert.ok(whiskers.every(({end})=>parent.drawOmitted[end]));
 }
 for(const [age,scale,ballScale] of [[0,80,96],[100,128,128]]){
  const model=reconstructOddballzAgeModel(emptyOddballzLnzModel(),adult,young,age,createOddballzRandom());
  assert.deepEqual([model.scale,model.ballScale,model.circleMode,model.lineMode],[scale,ballScale,0,0]);
  assert.deepEqual(model.textureList.slice(0,3),materials);
  assert.deepEqual(model.whiskers,whiskers);
  assert.deepEqual(model.added,adult.added,'the native age blend retains the primary added-ball rows');
  assert.equal(model.textures[0],0,'even the youngest ankle uses the primary plush texture');
 }
});

test('both stock Honker ages render a standing frame with the rebuilt original materials',{skip:unavailable},async()=>{
 const [adult,young]=honkerParents(),rgb=readOddballzPalette(read('common/base/text/PAL.out'));
 const colours=oddballzColourLookup(rgb),tables=createOddballzSpanTables(),header=readOddballzBallzHeader(read('common/base/animations/ODD.bhd'));
 const pictures=await openStockOddballzPictures();
 const texture=name=>readOddballzTexture(pictures.bitmap('art/textures/'+name),rgb,colours);
 const plush=texture('PLUSH.BMP'),images=[plush,plush,texture('HAIR10.BMP')];
 const scene={tables,index:colours.index,textures:slot=>images[slot]},background=colours.index(15);
 const frames=[];
 for(const age of [0,100]){
  const model=reconstructOddballzAgeModel(emptyOddballzLnzModel(),adult,young,age,createOddballzRandom());
  const ballz=createOddballzBallz(header,model);
  realizeOddballzMaterials(ballz,model,scene);
  assert.equal(ballz.materialTextures[0].pixels,plush);
  const animation=readOddballzBallzFrames(read('common/base/animations/ODD1.bdt'),header,1);
  shapeOddballzFrames(animation,ballz,model);
  const pose=poseOddballzFrame(animation[0],ballz,model,{scale:model.scale,ballScale:model.ballScale});
  const surface={width:320,height:320,pixels:new Uint8Array(320*320).fill(background)};
  drawOddballzBallzFrame(surface,scene,{pose,model,ballz,drawState:createOddballzDrawState(),point:{x:24,y:24}});
  assert.ok(surface.pixels.some(index=>index!==background));
  frames.push(surface.pixels);
 }
 assert.notDeepEqual(frames[0],frames[1],'the two authored scales draw different standing frames');
});
