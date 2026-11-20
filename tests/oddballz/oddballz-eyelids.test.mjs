// Original ODDBALLZ.WAD 1058:1513, 1030:8d82 and 1040:15d0.
// Tiny indexed surfaces and hand-tabulated D=3/7 spans; no original assets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyOddballzLnzModel,readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {drawOddballzBall} from '../../web/oddballz/raster.js';
import {createOddballzDrawState,drawOddballzBallzFrame} from '../../web/oddballz/draw.js';

const tables={widths:new Uint8Array(28),starts:Array.from({length:8},()=>new Int16Array(28))};
tables.widths.set([2,2,0],3);tables.starts[0].set([1,1,2],3);
tables.widths.set([4,6,6,6,6,4,0],21);tables.starts[0].set([2,1,1,1,1,2,4],21);
const surface=()=>({width:16,height:12,pixels:new Uint8Array(192).fill(211)});
const index=c=>(c+3)&255;
const rect={left:3,top:2,right:11,bottom:10,colour:9,edge:244,outlineType:-2,diameter:4,fuzz:0,texture:null,mode:0};
function spans(out,rows,colour,left=3,top=2){for(let y=0;y<rows.length;y++){const [x,n]=rows[y];for(let k=0;k<n;k++)if(left+x+k>=0&&left+x+k<out.width&&top+y>=0&&top+y<out.height)out.pixels[(top+y)*out.width+left+x+k]=colour;}}
const flat=[[2,4],[1,6],[1,6]],inverted=[[0,0],[0,0],[0,0],[0,0],[1,6],[2,4]],whole=[[2,4],[1,6],[1,6],[1,6],[1,6],[2,4]];

test('eyelid LNZ color has its native default and four palette fixups',()=>{
 assert.equal(emptyOddballzLnzModel().eyelidColour,4);
 for(const [value,want] of [[0,244],[8,248],[9,7],[255,245],[-1,-1],[45,45]]){
  const model=readOddballzLnzModel(new TextEncoder().encode(`[256 Eyelid Color]\n${value}\n\n[16 Eyelid Color]\n99\n\0`));
  assert.equal(model.eyelidColour,want);assert.equal(model.pupilColour,244);
 }
});

for(const [angle,rows] of [[0,flat],[2,flat],[-2,flat],[128,inverted],[-128,inverted],[32,[[2,4],[1,6],[1,6],[2,5],[3,4],[4,2]]],[-32,[[2,4],[1,6],[1,5],[1,4],[1,3],[2,1]]],[-64,[[2,3],[1,4],[1,4],[1,4],[1,4],[2,3]]]])test(`eyelid raster angle ${angle} keeps the original partial-circle spans`,()=>{
 const actual=surface(),expected=surface(),block={...rect,angle},before={...block};
 drawOddballzBall(actual,tables,block,index);spans(expected,rows,index(9));
 assert.deepEqual(actual.pixels,expected.pixels);assert.deepEqual(block,before);
});

test('eyelid zero/full heights and clipped surface keep outside pixels untouched',()=>{
 const empty=surface(),initial=empty.pixels.slice();drawOddballzBall(empty,tables,{...rect,angle:0,diameter:0},index);assert.deepEqual(empty.pixels,initial);
 const actual=surface(),expected=surface();drawOddballzBall(actual,tables,{...rect,left:-2,top:-1,right:6,bottom:7,angle:0,diameter:8},index);spans(expected,whole,index(9),-2,-1);assert.deepEqual(actual.pixels,expected.pixels);
});

function fixture(){
 const model=emptyOddballzLnzModel();model.eyes=[0,1];model.irises=[2,3];model.keyBalls.nose=4;
 model.colours.fill(8);model.fuzz.fill(0);model.outlineTypes.fill(-1);model.drawOmitted[1]=model.drawOmitted[4]=1;model.eyelidColour=9;
 const ballz={balls:5,added:0,shown:new Int16Array(),tilt:0},pose={positions:Int16Array.of(0,0,0,8,0,0,0,0,0,8,0,0,4,4,0),radii:Int16Array.of(4,4,2,2,0),bounds:{left:0,top:0,right:12,bottom:8},zRange:0};
 const drawState=createOddballzDrawState(),scene={tables,index,textures:()=>assert.fail('untextured eyes')},frame={pose,ballz,model,drawState,point:{x:7,y:6}};
 return {model,pose,frame,scene};
}
function eyeExpected(lidRows){const out=surface();spans(out,whole,index(8));spans(out,[[0,2],[0,2]],index(244),5,4);if(lidRows)spans(out,lidRows,index(9));return out;}

test('frame draws native pupil then eyelid without changing pose/material buffers',()=>{
 const {model,pose,frame,scene}=fixture(),positions=pose.positions.slice(),radii=pose.radii.slice(),colours=model.colours.slice();
 for(const lid of [0,50,100]){const actual=surface();drawOddballzBallzFrame(actual,scene,{...frame,state:{eyelids:[lid,0]}});assert.deepEqual(actual.pixels,eyeExpected(lid===0?null:lid===50?flat:whole).pixels);}
 assert.deepEqual(pose.positions,positions);assert.deepEqual(pose.radii,radii);assert.deepEqual(model.colours,colours);
});

test('frame lid tilt uses the opposite eye sign and the remaining-open percentage',()=>{
 const {frame,scene}=fixture(),actual=surface();
 // First eye reads -word0x1b: -(-64)*(100-50)/100 = +32.
 drawOddballzBallzFrame(actual,scene,{...frame,state:{eyelids:[50,0],eyelidTilts:[0,-64]}});
 assert.deepEqual(actual.pixels,eyeExpected([[2,4],[1,6],[1,6],[2,5],[3,4],[4,2]]).pixels);
});

test('second eye reads its own height and positive first tilt word',()=>{
 const {model,frame,scene}=fixture(),actual=surface();model.drawOmitted[0]=1;model.drawOmitted[1]=0;
 drawOddballzBallzFrame(actual,scene,{...frame,point:{x:-1,y:6},state:{eyelids:[0,50],eyelidTilts:[64,0]}});
 assert.deepEqual(actual.pixels,eyeExpected([[2,4],[1,6],[1,6],[2,5],[3,4],[4,2]]).pixels);
});

test('eyelid raster retains signed-word wrapping, negative-height rejection and native height clamp',()=>{
 const actual=surface(),expected=surface();drawOddballzBall(actual,tables,{...rect,angle:224},index);spans(expected,[[2,4],[1,6],[1,5],[1,4],[1,3],[2,1]],index(9));assert.deepEqual(actual.pixels,expected.pixels);
 const negative=surface(),before=negative.pixels.slice();drawOddballzBall(negative,tables,{...rect,angle:0,diameter:-1},index);assert.deepEqual(negative.pixels,before);
 const full=surface(),fullExpected=surface();drawOddballzBall(full,tables,{...rect,angle:128,diameter:100},index);spans(fullExpected,whole,index(9));assert.deepEqual(full.pixels,fullExpected.pixels);
 assert.throws(()=>drawOddballzBall(surface(),tables,{...rect,angle:0,mode:1},index),/Circle render mode 1/);
});

test('a missing nose is an explicit unsupported eyelid orientation, not guessed geometry',()=>{
 const {model,frame,scene}=fixture();model.keyBalls.nose=-1;
 assert.doesNotThrow(()=>drawOddballzBallzFrame(surface(),scene,frame),'open eyes do not need eyelid orientation');
 assert.throws(()=>drawOddballzBallzFrame(surface(),scene,{...frame,state:{eyelids:[50,0]}}),/valid nose ball/);
});

test('nose orientation and shared sign continuity select the original lid angle',()=>{
 const {pose,frame,scene}=fixture();
 const render=(x,y)=>{pose.positions.set([x,y,0],12);const out=surface();drawOddballzBallzFrame(out,scene,{...frame,state:{eyelids:[50,0]}});return out;};
 const expected=angle=>{const out=eyeExpected(null);drawOddballzBall(out,tables,{...rect,angle},index);return out;};
 // Midpoint is (4,0). atan2(4,0) converts to63 (the native 2PI is
 // slightly above mathematical 2PI); -(63)*50/100 truncates to-31.
 assert.deepEqual(render(8,0).pixels,expected(-31).pixels);
 // The two near-up vectors produce -121 and+121. The original shared
 // sign gate retains -121, so both half-closed lids use angle-60.
 assert.deepEqual(render(5,-6).pixels,expected(-60).pixels);
 assert.deepEqual(render(3,-6).pixels,expected(-60).pixels);
 // A subsequent ordinary forward orientation resets the shared value.
 assert.deepEqual(render(4,4).pixels,eyeExpected(flat).pixels);
});
