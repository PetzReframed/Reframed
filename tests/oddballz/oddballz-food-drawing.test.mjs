import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {oddballzColourLookup} from '../../web/oddballz/art.js';
import {drawOddballzWorld} from '../../web/oddballz/world.js';
import {createOddballzSprite} from '../../web/oddballz/egg.js';
import {createOddballzSurface} from '../../web/oddballz/playpen.js';
import {copyOddballzDrawState,createOddballzDrawState,drawOddballzBallzFrame} from '../../web/oddballz/draw.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {oddballzDrawWords} from '../../web/oddballz/creature.js';
import {createOddballzRandom,createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {installOddballzFoodStageFixture} from './oddballz-food-stage-fixture.mjs';

function stage(){
 const shelf=createOddballzSprite(1),limbo=createOddballzSprite(4);
 const scene={colours:{index:c=>c},shelf:{named:()=>({height:1})},drawing:{index:c=>c,tables:createOddballzSpanTables()}};
 const w={scene,stage:{width:160,height:100},shelf,place:{x:0,y:0},shelfWidth:1,list:[shelf,limbo],random:createOddballzRandom(17)};
 w.resolveSprite=type=>w.list.find(owner=>owner.type===type);
 return w;
}
const surface=()=>createOddballzSurface(160,100);
function body(w,type,left,positions,radii,ink){
  const model=emptyOddballzLnzModel();model.eyes=[-1,-1];model.irises=[-1,-1];model.fuzz.fill(0);
  model.colours.set(ink);model.outlines.set(ink);
  const pose={positions:Int16Array.from(positions),radii:Int16Array.from(radii),bounds:{left:0,top:0},zRange:0};
  return {...createOddballzSprite(type),model,scene:w.scene.drawing,pose,state:new Int16Array(0x5cc),
   drawState:createOddballzDrawState(),ballz:{balls:radii.length,added:0},poseOf:()=>pose,
   rect:{left,top:20,right:left+50,bottom:60}};
}
test('playpen opacity blends a creature once over the stage and leaves its held food visible',()=>{
 const w=stage(),out=surface(),background=surface();background.pixels.fill(213);
 const rgb=w.scene.rgb=new Uint8Array(768);
 rgb.set([255,0,0],185*3);rgb.set([0,0,255],213*3);rgb.set([136,0,136],194*3);rgb.set([136,0,0],195*3);
 w.scene.colours=oddballzColourLookup(rgb);
 const being=body(w,8,20,[10,10,12,24,10,0],[6,3],[185,185]);
 const cat=w.cat={...createOddballzSprite(8),being,field67:1,attachedBall:0,attachedType:9};
 const food=body(w,9,30,[10,10,0],[8],[193]);
 food.field5f=1;food.shown=0;
 w.list=[cat,food];
 const sample=()=>{
  drawOddballzWorld(w,background,out);
  return [20,30,40,44].map(x=>out.pixels[30*out.width+x]);
 };
 assert.deepEqual(sample(),[213,185,193,185]);
 w.creatureOpacity=50;
 assert.deepEqual(sample(),[213,194,193,195]);
 w.scene.shown=rgb.slice();
 w.scene.shown.set([0,0,0],194*3);w.scene.shown.set([136,0,136],196*3);
 assert.deepEqual(sample(),[213,196,193,195]);
 w.creatureOpacity=0;
 being.drawState.full=true;
 assert.deepEqual(sample(),[213,213,193,193]);
 assert.equal(being.drawState.full,false);
 food.model.colours[0]=food.model.outlines[0]=185;
 sample();
 assert.equal(out.pixels[30*out.width+34],185,'matching food and rear ball colours');
 food.model.colours[0]=food.model.outlines[0]=193;
 w.creatureOpacity=100;
 assert.deepEqual(sample(),[213,185,193,185]);
});

for(const [type,name] of [[9,'Food'],[25,'Lollipop']])
 test(name+' attachment draws at its own rectangle between Cat balls, including a Draw Omitted anchor',()=>{
 const w=stage(),out=surface(),background=surface();background.pixels.fill(213);w.scene.colours.lookup=Uint8Array.of(42);
 const being=body(w,8,20,[10,10,12,24,10,0],[6,3],[185,186]);
 const cat=w.cat={...createOddballzSprite(8),being,field67:1,attachedBall:0,attachedType:type};
 const food=body(w,type,30,[10,10,0],[8],[193]);
 if(type===25)w.lollipop=food;
 food.field5f=type===25?0:1;food.shown=0;food.field67=1;
 function draw(order){
  w.list=order;drawOddballzWorld(w,background,out);
  return [30,40,44].map(x=>out.pixels[30*out.width+x]);
 }
 assert.deepEqual(draw([food,cat]),[185,193,186]);
 being.model.drawOmitted[0]=1;
 assert.deepEqual(draw([food,cat]),[213,193,186]);
 being.model.irises[0]=0;
 assert.deepEqual(draw([food,cat]),[213,213,186]);
 being.model.irises[0]=-1;
 // A shown Food's own stage pass can cover the nearer Cat ball.
 food.shown=1;assert.deepEqual(draw([cat,food]),[213,193,193]);
 if(type===25){food.holder=w.shelf;assert.deepEqual(draw([cat,food]),[213,213,186]);}
 w.lightsOn=false;
 assert.deepEqual(draw([cat,food]),[42,42,42]);
});
for(const [type,name,key] of [
 [16,'Transformer','raygun'],[17,'Seismo-Ball','bigMetalBall'],[18,'Magnet','magnet'],[19,'Atomic Ball','atomicBall'],
 [21,'Robo Pogo','roboPogo'],[22,'Fire','fire'],[23,'Dropper','dropper'],[24,'Slime Tube','slimeFood']
])
 test(name+' attachment paints the filmstrip between Cat balls while full stage redraw preserves shown-owner order',()=>{
 const w=stage(),out=surface(),background=surface();background.pixels.fill(213);
 const being=body(w,8,20,[10,10,12,24,10,0],[6,3],[185,186]);
 const cat=w.cat={...createOddballzSprite(8),being,field67:1,attachedBall:0,attachedType:type};
 const toy=w[key]=createOddballzSprite(type);
 if(type===19)w.quark=createOddballzSprite(28);
 toy.rect={left:39,top:30,right:46,bottom:31};toy.field5f=1;
 toy.player={current:0,strip:{frames:[{width:7,height:1,stride:8,pixels:new Uint8Array(8).fill(193)}]}};
 function draw(order){
  w.list=order;drawOddballzWorld(w,background,out);
  return [40,44].map(x=>out.pixels[30*out.width+x]);
 }
 toy.shown=0;assert.deepEqual(draw([cat,toy]),[193,186]);
 toy.shown=1;assert.deepEqual(draw([toy,cat]),[193,186]);
 assert.deepEqual(draw([cat,toy]),[193,193]);
 toy.holder=cat;assert.deepEqual(draw([cat,toy]),[213,186]);
});
test('the LightSwitch attachment has no filmstrip and leaves the Cat draw order intact',()=>{
 const w=stage(),out=surface(),background=surface();background.pixels.fill(213);
 const being=body(w,8,20,[10,10,12,24,10,0],[6,3],[185,186]);
 const cat=w.cat={...createOddballzSprite(8),being,attachedBall:0,attachedType:26};
 const light=w.lightSwitch=createOddballzSprite(26);light.holder=null;light.shown=0;
 let resolutions=0;w.resolveSprite=type=>{assert.equal(type,26);resolutions++;return light;};
 w.list=[light,cat];drawOddballzWorld(w,background,out);
 assert.equal(resolutions,1);
 assert.deepEqual([30,40,44].map(x=>out.pixels[30*out.width+x]),[185,213,186]);
});
test('an attached Pop Box draws its body and spring head at the Cat anchor, preserving first-draw head suppression',()=>{
 const w=stage(),out=surface(),background=surface();background.pixels.fill(213);
 const being=body(w,8,20,[10,10,12,24,10,0],[6,3],[185,186]);
 const cat=w.cat={...createOddballzSprite(8),being,field67:1,attachedBall:0,attachedType:20};
 const box=w.jack=createOddballzSprite(20);
 const frame=colour=>({width:7,height:1,stride:8,pixels:new Uint8Array(8).fill(colour)});
 box.rect={left:39,top:30,right:46,bottom:31};box.player={current:0,strip:{frames:[frame(193)]}};
 box.shown=0;box.field7fd3=1;box.field7fad=1;
 const head={bodyRect:box.rect,headRect:{left:39,top:20,right:46,bottom:21},headFrame:0,player:{strip:{frames:[frame(194)]}}};
 w.resolveSprite=type=>type===20?box:type===37?head:assert.fail('unexpected owner '+type);
 w.list=[cat,box];
 const sample=()=>{drawOddballzWorld(w,background,out);return [[40,20],[40,30],[44,30]].map(([x,y])=>out.pixels[y*out.width+x]);};
 assert.deepEqual(sample(),[213,193,186]);assert.equal(box.field7fad,0);
 assert.deepEqual(sample(),[194,193,186]);
});
test('a dark stage replaces the cached playpen tile with palette-mapped RGB black and gates ineligible owners',()=>{
 const w=stage(),background=surface(),out=surface();
 w.scene.colours.lookup=Uint8Array.of(42);
 background.pixels.fill(213);out.pixels.fill(123);
 const fire=createOddballzSprite(22);
 Object.defineProperty(fire,'player',{get(){assert.fail('ineligible Fire filmstrip');}});
 w.list=[fire];w.lightsOn=false;
 assert.equal(drawOddballzWorld(w,background,out).surface,out);
 assert.ok(out.pixels.every(pixel=>pixel===42));
 assert.ok(background.pixels.every(pixel=>pixel===213));
 w.list=[];w.lightsOn=true;
 assert.deepEqual(drawOddballzWorld(w,background,out).surface.pixels,background.pixels);
});

test('the secondary tutorial paints behind the shelf in both lighting states',()=>{
 const w=stage(),out=surface(),background=surface();background.pixels.fill(213);
 w.scene.colours.lookup=Uint8Array.of(42);
 w.scene.eggTipTables={};w.scene.textPlatform={systemColorIndex:i=>100+i,drawText(){}};
 w.textTips={shown:1,field67:0,rect:{left:0,top:0,right:4,bottom:8},field8087:12};
 const switchFrame={width:1,height:1,stride:1,pixels:Uint8Array.of(77)};
 const base={width:4,height:4,stride:4,pixels:new Uint8Array(16).fill(253)};
 base.pixels[9]=87; // Bottom-up row 2, column 1 is stage pixel (1,1).
 const strip={frames:[base],named(name){assert.equal(name,'SwchB');return switchFrame;}};
 const slots=[];slots[10]={left:1,top:1};
 w.shelf.field67=1;w.shelf.field7f73=0;w.shelf.buttonFrameOffsets=[];
 w.shelf.player={strip,current:0};w.shelf.contents={lights:0,slots};
 w.publishShelfContents=()=>w.shelf.contents;w.crate={eggs:[]};w.list=[w.shelf];
 for(const lights of [false,true]){
  w.lightsOn=lights;w.shelf.contents.lights=Number(lights);
  drawOddballzWorld(w,background,out);
  assert.equal(out.pixels[0],100);
  assert.equal(out.pixels[1+out.width],lights?87:77);
  assert.equal(out.pixels[4*out.width],101);
  assert.equal(out.pixels[4],lights?213:42);
 }
});

test('world suppresses hidden and offstage Food before requesting a pose or touching its draw order',()=>{
 const w=stage(),background=surface(),out=surface();
 background.pixels.fill(213);
 w.list=[{type:9,shown:0,get rect(){assert.fail('hidden geometry');}},
  {type:12,shown:1,rect:{left:160,top:3,right:180,bottom:19},get state(){assert.fail('offstage state');}}];
 assert.equal(drawOddballzWorld(w,background,out).surface,out);assert.deepEqual(out.pixels,background.pixels);
});

test('visible original Grub and Eye models composite their working poses in stage order on a reusable surface',
 {skip:!existsSync(new URL('../../resources/oddballz/common/base/animations/GRUB.bhd',import.meta.url))},()=>{
 const w=stage(),owners=installOddballzFoodStageFixture(w),background=surface(),out=surface();
 background.pixels.fill(213);
 // The fixture uses original LNZ/BHD/BDT and script bytes with a flat decoded texture.
 // Put each supported type on screen, independent of the AI's emerge timing.
 for(const food of owners){
  food.shown=1;food.state[0]=0;food.state[7]=food.model.scale;food.state[8]=0;
  food.state[0x15]=food.model.ballScale;food.state[0x16]=0;
  food.drawn[0]=-1;food.pose=null;
  const bounds=food.poseOf(food.state).bounds;
  food.rect={left:28,top:26,right:29+bounds.right-bounds.left,bottom:27+bounds.bottom-bounds.top};
 }
 function compare(order){
  const expected=surface();expected.pixels.set(background.pixels);
  for(const food of order){
   drawOddballzBallzFrame(expected,w.scene.drawing,{model:food.model,ballz:food.ballz,drawState:copyOddballzDrawState(food.drawState),
    pose:food.poseOf(food.state),state:oddballzDrawWords(food.state),point:{x:food.rect.left,y:food.rect.top}});
  }
  w.list=order;
  assert.equal(drawOddballzWorld(w,background,out).surface,out);
  assert.deepEqual(out.pixels,expected.pixels);
  assert.ok(out.pixels.some(pixel=>pixel!==213));
 }
 for(const food of owners)compare([food]);
 compare(owners);const forward=out.pixels.slice();compare(owners.slice().reverse());
 assert.notDeepEqual(out.pixels,forward,'overlapping food follows the supplied stage order');
});
