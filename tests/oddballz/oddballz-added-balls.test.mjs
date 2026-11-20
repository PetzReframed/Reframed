// Added-ball materials: ODDBALLZ.WAD 1058:3418, 1030:2154 and the ordinary
// per-ball branch of 1030:81fe. Synthetic inputs only: no asset reads or game.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readOddballzLnzModel,emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzBallz,poseOddballzFrame} from '../../web/oddballz/ballz.js';
import {createOddballzDrawState,drawOddballzBallzFrame} from '../../web/oddballz/draw.js';
import {createOddballzSpanTables,createOddballzRandom,drawOddballzBall,drawOddballzLine} from '../../web/oddballz/raster.js';
import {oddballzTextureFor} from '../../web/oddballz/texture.js';

const text=lines=>new TextEncoder().encode(lines.join('\n')+'\n\0');
const modelOf=rows=>{const model=readOddballzLnzModel(text(['[Add Ball]',...rows.map(row=>row.join(', ')),'']));model.eyes=[-1,-1];model.irises=[-1,-1];return model;};
const materialFields=['colours','outlines','speckles','fuzz','extraFuzz','outlineTypes','textures'];
const material=(model,ball)=>materialFields.map(key=>model[key][ball]);
const surface=()=>({width:80,height:60,pixels:new Uint8Array(80*60).fill(211)});
const random=createOddballzRandom(7),tables=createOddballzSpanTables(random),afterTables=random.state;
const index=colour=>(colour+3)&255;

test('added-ball LNZ colours use the native four fixups without changing other signed fields',()=>{
 const values=[-32768,-1,0,7,8,9,10,254,255,256],fixed=[-32768,-1,244,7,248,7,10,254,245,256];
 const model=modelOf(values.map(v=>[0,1,2,3,v,v,v,-1,9,0,30,8,0]));
 assert.deepEqual(model.added.map(row=>[row.colour,row.outline,row.speckle]),fixed.map(v=>[v,v,v]));
 for(const row of model.added)assert.deepEqual([row.x,row.y,row.z,row.fuzz,row.extraFuzz,row.outlineType,row.size,row.area,row.group,row.texture],[1,2,3,-1,9,0,30,8,0,-1]);
});

test('added-ball construction publishes all seven materials for visible and hidden groups',()=>{
 const model=modelOf([[0,7,0,1,45,244,-1,2,3,1,30,8,0,4],[2,10,20,30,8,0,255,-1,5,-1,12,2,9,7],[3,-7,0,2,9,255,0,1,0,0,18,4,0,-1]]);
 materialFields.forEach((key,i)=>{model[key][0]=90+i;model[key][1]=100+i;model[key][5]=110+i;});
 const ballz=createOddballzBallz({balls:2,sizes:Int16Array.of(20,24)},model);
 assert.deepEqual(material(model,2),[45,244,-1,2,3,1,4]);assert.deepEqual(material(model,3),[248,244,245,-1,5,-1,7]);assert.deepEqual(material(model,4),[7,245,244,1,0,0,-1]);
 assert.deepEqual(material(model,0),materialFields.map((_,i)=>90+i));assert.deepEqual(material(model,1),materialFields.map((_,i)=>100+i));assert.deepEqual(material(model,5),materialFields.map((_,i)=>110+i));
 assert.deepEqual([ballz.added,[...ballz.shown],ballz.groups[0],ballz.groups[9],ballz.groups[8]],[3,[100,0,100],100,0,-1]);
 assert.deepEqual([...ballz.sizes.subarray(0,5)],[20,24,30,0,18]);assert.deepEqual([...ballz.offsets],[7,0,1,0,0,0,-7,0,2]);
 assert.deepEqual([ballz.limbs[8][2],ballz.limbs[2][3],ballz.limbs[4][4]],[1,1,1]);
 const hidden=modelOf([[0,1,2,3,45,244,-1,0,0,1,30,8,1]]),hiddenBallz=createOddballzBallz({balls:1,sizes:Int16Array.of(20)},hidden);
 assert.equal(hiddenBallz.added,1,'the original retains one added slot even when all groups are hidden');assert.equal(hiddenBallz.shown[0],0);assert.deepEqual(material(hidden,1),[45,244,-1,0,0,1,-1]);
});

test('Dynaroo-shaped group-zero discs use their own materials and real posed offsets, with exact indexed pixels',()=>{
 // The two stock group-zero rows' geometry/material values; unrelated stock rows and files are not imported.
 const model=modelOf([[7,7,0,0,15,244,-1,-1,0,1,30,8,0],[7,-7,0,0,15,244,-1,-1,0,1,30,8,0],[0,0,0,0,90,244,-1,0,0,1,30,8,4]]);
 model.drawOmitted.fill(1,0,8);
 const ballz=createOddballzBallz({balls:8,sizes:new Int16Array(8)},model);ballz.tilt=0;
 assert.equal(ballz.added,2);assert.deepEqual([...ballz.shown],[100,100,0]);
 const frame={positions:new Int16Array(24),sizeChanges:[]},pose=poseOddballzFrame(frame,ballz,model,{scale:256,ballScale:256});
 assert.deepEqual([...pose.positions.subarray(24,30)],[7,0,0,-7,0,0]);assert.deepEqual([...pose.radii.subarray(8)],[15,15]);
 const before={positions:pose.positions.slice(),radii:pose.radii.slice(),shown:ballz.shown.slice(),sizes:ballz.sizes.slice(),materials:materialFields.map(key=>model[key].slice())};
 const actual=surface(),expected=surface(),point={x:40+pose.bounds.left,y:30+pose.bounds.top};
 drawOddballzBallzFrame(actual,{tables,index,textures:()=>assert.fail('these discs are untextured')},{pose,ballz,model,point,drawState:createOddballzDrawState()});
 // Independent zero-fuzz positive-outline spans from 1040:2607: D=29,
 // rows0..27, edge at x-1 and x+w-1, width-1 body pixels.
 for(const cx of [47,33])for(let row=0;row<28;row++){
  const width=Math.trunc(Math.sqrt(29*29-(29-2*(row+1))**2)),x=cx-Math.trunc(width/2),at=(15+row)*80+x;
  expected.pixels[at-1]=index(244);for(let n=0;n<width-1;n++)expected.pixels[at+n]=index(15);expected.pixels[at+width-1]=index(244);
 }
 assert.deepEqual(actual.pixels,expected.pixels);assert.ok(actual.pixels.some(v=>v===index(15)));
 assert.deepEqual(pose.positions,before.positions);assert.deepEqual(pose.radii,before.radii);assert.deepEqual(ballz.shown,before.shown);assert.deepEqual(ballz.sizes,before.sizes);
 materialFields.forEach((key,i)=>assert.deepEqual(model[key],before.materials[i]));assert.equal(random.state,afterTables,'drawing uses existing fuzz tables, no new random draws');
});

test('a shown added ball keeps shade, texture selection and native omission/hidden controls',()=>{
 const pixels=Uint8Array.from({length:128*64},(_,i)=>10+i%80);
 for(const flag of [0,1]){
  const model=modelOf([[0,0,0,0,45,244,-1,2,1,1,12,8,0,0]]);model.textureList[0]={name:'synthetic',flag};model.drawOmitted[0]=model.drawOmitted[1]=1;
  const ballz=createOddballzBallz({balls:2,sizes:new Int16Array(2)},model),pose={positions:Int16Array.of(0,0,0,0,0,0,0,0,30),radii:Int16Array.of(0,0,6),bounds:{left:0,top:0,right:6,bottom:6},zRange:100};
  Object.assign(model.keyBalls,{chest:0,butt:1});const actual=surface(),expected=surface(),drawState=createOddballzDrawState(),seen=[];
  drawOddballzBallzFrame(actual,{tables,index,textures:n=>{seen.push(n);return pixels;}},{pose,ballz,model,point:{x:30,y:30},state:{margin:1},drawState});
  assert.equal(drawState.shade[2],3);assert.deepEqual(seen,[0]);
  drawOddballzBall(expected,tables,{left:24,top:24,right:36,bottom:36,diameter:12,colour:48,edge:244,outlineType:1,fuzz:4,texture:oddballzTextureFor(pixels,flag===0?1:0,48),mode:0},index);
  assert.deepEqual(actual.pixels,expected.pixels);
  for(const control of ['omitted','hidden']){
   const out=surface();if(control==='omitted')model.drawOmitted[2]=1;else{model.drawOmitted[2]=0;ballz.shown[0]=0;}
   drawOddballzBallzFrame(out,{tables,index,textures:()=>assert.fail(control+' ball must not request texture')},{pose,ballz,model,point:{x:30,y:30},drawState:createOddballzDrawState()});
   assert.ok(out.pixels.every(v=>v===211),control);
  }
 }
});

for(const linesBefore of [0,1])test(`an added endpoint supplies inherited line material with linesBefore=${linesBefore}`,()=>{
 const model=modelOf([[0,10,0,0,45,244,-1,0,0,-1,8,8,0]]);model.colours[0]=85;model.outlines[0]=244;model.outlineTypes[0]=-1;model.fuzz[0]=0;model.drawOmitted[1]=1;model.linesBefore=linesBefore;
 model.linez[1]={start:2,end:0,colour:-1,left:-1,right:-1,startThickness:100,endThickness:100};model.lineLists[0]=model.lineLists[8]=1;
 const ballz=createOddballzBallz({balls:2,sizes:Int16Array.of(8,0)},model),pose={positions:Int16Array.of(10,10,0,0,0,0,20,10,0),radii:Int16Array.of(4,0,4),bounds:{left:0,top:0,right:24,bottom:14},zRange:8};
 const actual=surface(),expected=surface();drawOddballzBallzFrame(actual,{tables,index,textures:()=>null},{pose,ballz,model,point:{x:10,y:10},drawState:createOddballzDrawState()});
 const line=()=>drawOddballzLine(expected,{x1:30,y1:20,x2:20,y2:20,r1:4,r2:4,colour:45,left:45,right:45,texture:null,mode:0},index);
 if(linesBefore)line();
 drawOddballzBall(expected,tables,{left:16,top:16,right:24,bottom:24,diameter:8,colour:85,edge:244,outlineType:-1,fuzz:0,texture:null,mode:0},index);if(!linesBefore)line();
 drawOddballzBall(expected,tables,{left:26,top:16,right:34,bottom:24,diameter:8,colour:45,edge:244,outlineType:-1,fuzz:0,texture:null,mode:0},index);if(!linesBefore)line();
 assert.deepEqual(actual.pixels,expected.pixels);
});
