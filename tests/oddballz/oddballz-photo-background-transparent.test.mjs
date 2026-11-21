import test from 'node:test';
import assert from 'node:assert/strict';
import {captureOddballzPhoto,oddballzPhotoPng,renderOddballzPhoto} from '../../web/oddballz/camera.js';
import {createOddballzDrawState} from '../../web/oddballz/draw.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzRandom,createOddballzSpanTables} from '../../web/oddballz/raster.js';
import {createOddballzSurface,drawOddballzBackground} from '../../web/oddballz/playpen.js';

// The Background and Transparent boxes of the Photo dialog (Petz 5's, shared/browser-photo-options.js), as the
// Oddballz camera gives them their meaning (camera.js).
const colours={index:c=>c,lookup:Uint8Array.of(9)};
// A 3 by 2 background tile, bottom-up with padded rows, every pixel its own colour.
const tile={width:3,height:2,stride:4,pixels:Uint8Array.of(14,15,16,0, 11,12,13,0)};
function eggWorld(extra={}){
 const frame={width:2,height:2,stride:4,pixels:Uint8Array.of(3,253,0,0,253,4,0,0)},events=[];
 return{events,retail:true,scene:{colours,tile},cat:{sm:{state:0x54}},crate:{out:[{tray:1,slot:0}]},event:id=>events.push(id),
  resolveSprite:type=>type===14?{rect:{left:4,top:3,right:6,bottom:5},player:{current:0,strip:{frames:[frame]}}}:null,...extra};
}
// One ball of a hatched creature with a shelf toy beside it (the fixture of oddballz-shelf-camera.test.mjs).
function catWorld(){
 const catRect={left:100,top:90,right:111,bottom:100},drawing={...colours,tables:createOddballzSpanTables(),textures:()=>null};
 const model=emptyOddballzLnzModel();model.irises=[-1,-1];model.eyes=[-1,-1];model.colours[0]=180;model.outlines[0]=180;
 const being={model,ballz:{balls:1,added:0},rect:catRect,state:new Int16Array(128),drawState:createOddballzDrawState(),scene:drawing,
  pose:{positions:Int16Array.of(5,5,0),radii:[3],bounds:{left:0,top:0},zRange:0}};
 const cat={type:8,rect:catRect,being,sm:{state:21},attachedType:0,field94b3:17};
 const toy={type:17,shown:1,holder:null,rect:{left:104,top:94,right:108,bottom:98},
  player:{current:0,strip:{frames:[{width:4,height:4,stride:4,pixels:new Uint8Array(16).fill(182)}]}}};
 return{cat,toy,retail:true,shell:{},scene:{colours,drawing,tile},list:[cat,toy],crate:{out:[{tray:1,slot:0}]},whiskerPhase:7,random:createOddballzRandom(5),
  event(){},resolveSprite:type=>type===17?toy:null};
}

test('Background unticked is the original photo on colour 245; ticked, the playpen background is behind as the stage has it there',()=>{
 const w=eggWorld();
 assert.deepEqual([...renderOddballzPhoto(w).pixels],[245,4,3,245]);
 assert.deepEqual([...renderOddballzPhoto(w,{background:false}).pixels],[245,4,3,245]);
 // The stage's own background, drawn by the playpen, cut at the egg's place (4, 3).
 const stage=createOddballzSurface(8,6);drawOddballzBackground(stage,tile);
 const behind=(x,y)=>stage.pixels[(3+y)*8+4+x];
 assert.deepEqual([...renderOddballzPhoto(w,{background:true}).pixels],[behind(0,0),4,3,behind(1,1)]);
 assert.notEqual(behind(0,0),behind(1,1));
 // With the lights off the stage is black (1060:17ab), and so is what is behind the photo.
 assert.deepEqual([...renderOddballzPhoto(eggWorld({lightsOn:false}),{background:true}).pixels],[9,4,3,9]);
});

test('the background behind a creature\'s photo starts at the photo\'s own corner, also left of and above the stage',()=>{
 const w=catWorld(),photo=renderOddballzPhoto(w,{background:true}),plain=renderOddballzPhoto(w);
 const wrap=(n,size)=>(n%size+size)%size,left=100-5,top=90-5; // the padded union with the toy (11b8:5607)
 for(let y=0;y<photo.height;y++)for(let x=0;x<photo.width;x++){
  const at=y*photo.width+x,want=tile.pixels[(tile.height-1-wrap(top+y,tile.height))*tile.stride+wrap(left+x,tile.width)];
  assert.equal(photo.pixels[at],plain.pixels[at]===245?want:plain.pixels[at],`${x},${y}`);
 }
 w.cat.rect.left=-7;w.cat.being.rect=w.cat.rect;w.cat.field94b3=15;
 const outside=renderOddballzPhoto(w,{background:true});
 assert.equal(outside.pixels[0],tile.pixels[(tile.height-1-wrap(90,2))*tile.stride+wrap(-7,3)]);
});

test('Transparent marks every pixel nothing was drawn on, and only without Background; the stage\'s clock moves once',()=>{
 const w=catWorld(),before=[w.whiskerPhase,w.random.state];
 const plain=captureOddballzPhoto(w);assert.equal(plain.clear,undefined);
 const photo=captureOddballzPhoto(w,{transparent:true});
 assert.deepEqual([...photo.pixels],[...plain.pixels],'the photo itself is the plain one');
 assert.ok(photo.clear instanceof Uint8Array);assert.equal(photo.clear.length,photo.pixels.length);
 assert.deepEqual([...photo.clear],[...plain.pixels].map(value=>Number(value===245)));
 assert.ok(photo.clear.includes(0)&&photo.clear.includes(1));
 assert.equal(photo.clear[0],1);assert.equal(photo.clear[10*photo.width+10],0,'the toy');
 // No whisker in this creature: neither drawing moved the clock.
 assert.deepEqual([w.whiskerPhase,w.random.state],before);
 // Transparent needs Background unticked, as in Petz 5: with it, the photo has no clear pixel.
 assert.equal(captureOddballzPhoto(w,{transparent:true,background:true}).clear,undefined);
 // An egg's photo is cut the same way.
 const egg=captureOddballzPhoto(eggWorld(),{transparent:true});
 assert.deepEqual([[...egg.pixels],[...egg.clear]],[[245,4,3,245],[1,0,0,1]]);
});

test('a kept Transparent photo is a PNG with an alpha channel, clear where the mask says; any other is plain RGB',()=>{
 const palette=new Uint8Array(768),surface={width:2,height:1,pixels:Uint8Array.of(1,2)};
 const plain=oddballzPhotoPng(surface,palette),masked=oddballzPhotoPng({...surface,clear:Uint8Array.of(0,1)},palette);
 // IHDR: the colour type is the byte after the bit depth (2: RGB, 6: RGB with alpha).
 assert.deepEqual([plain[24],plain[25]],[8,2]);assert.deepEqual([masked[24],masked[25]],[8,6]);
});
