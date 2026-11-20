// Optional original-resource compatibility check, not browser hatching or an
// original-appearance comparison: texture pixels below are explicitly synthetic.
// Only MASTER, DI, the shared BHD and one BDT are read. No decoding/building,
// script execution, original executable, process or browser is involved.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {readOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {readOddballzBallzHeader,readOddballzBallzFrames,createOddballzBallz,poseOddballzFrame} from '../../web/oddballz/ballz.js';
import {shapeOddballzFrames} from '../../web/oddballz/shape.js';
import {createOddballzDrawState,drawOddballzBallzFrame,shadeOddballzColour} from '../../web/oddballz/draw.js';
import {createOddballzSpanTables,createOddballzRandom} from '../../web/oddballz/raster.js';

const tree=new URL('../../resources/oddballz/',import.meta.url),available=existsSync(new URL('index.json',tree));
test('the actual Dynaroo model poses and draws its two shown additions in three directions',{skip:available?false:'no resources/oddballz/ tree'},()=>{
 const source=(folder,file,sha,pad=false)=>{
  const manifest=JSON.parse(readFileSync(new URL(folder+'/module.json',tree),'utf8')),record=manifest.entries.find(row=>row.file===file);
  assert.ok(record,file);assert.equal(record.sha256,sha);const bytes=readFileSync(new URL(folder+'/'+file,tree));
  assert.equal(bytes.length,record.size);assert.equal(createHash('sha256').update(bytes).digest('hex'),sha);
  if(!pad)return bytes;const padded=new Uint8Array(record.padded);padded.set(bytes);return padded;
 };
 const master=source('common/base','lnz/MASTER.lnz','de832e185d7b82320cfaced419cfe9d9557c49dce7706caab56fa64b58e5d38d',true);
 const own=source('eggs/DYNAROO/odd','lnz/DI.lnz','0af06c2ce2fe69d8435b11e6b04ba3214457e1b0852b00f10bacd42e26fbd409',true);
 const header=readOddballzBallzHeader(source('common/base','animations/ODD.bhd','f70e22a0c66da7c13daa6c3519957c79d84269313872525928b91acf1c94696b'));
 const frames=readOddballzBallzFrames(source('common/base','animations/ODD1.bdt','a4acc0c5c7f9dde02804b3cfae3031ce390e78f44c6699e89ed9ea54107e97da'),header,1);
 const model=readOddballzLnzModel(own,readOddballzLnzModel(master)),ballz=createOddballzBallz(header,model);
 assert.equal(header.balls,67);assert.equal(ballz.added,96);
 assert.deepEqual([...ballz.shown].flatMap((value,i)=>value>0?[i]:[]),[94,95]);
 assert.deepEqual(model.added.filter(row=>row.group===0).map(row=>[row.base,row.x,row.y,row.z,row.colour,row.outline,row.speckle,row.fuzz,row.extraFuzz,row.outlineType,row.size,row.area,row.texture]),
  [[7,7,0,0,15,244,-1,-1,0,1,30,8,-1],[7,-7,0,0,15,244,-1,-1,0,1,30,8,-1]]);
 for(const ball of [161,162])assert.deepEqual([model.colours[ball],model.outlines[ball],model.speckles[ball],model.fuzz[ball],model.extraFuzz[ball],model.outlineTypes[ball],model.textures[ball],ballz.sizes[ball],ballz.limbs[8][ball]],[15,244,-1,-1,0,1,-1,30,1]);
 assert.equal(model.whiskers.length,0);assert.equal(model.keyBalls.jaw,-1);assert.equal(model.keyBalls.chin,-1);assert.deepEqual([model.circleMode,model.lineMode],[0,0]);
 shapeOddballzFrames(frames,ballz,model);
 const random=createOddballzRandom(7),tables=createOddballzSpanTables(random),state=random.state;
 const texture=Uint8Array.from({length:128*64},(_,i)=>10+i%100),textureReads=new Set();
 const scene={tables,index:v=>v&255,textures:n=>{assert.ok(model.textureList[n]?.name);textureReads.add(n);return texture;}};
 const additions={...model,drawOmitted:new Uint8Array(350).fill(1),lineLists:new Uint8Array(model.lineLists.length)};additions.drawOmitted[161]=additions.drawOmitted[162]=0;
 for(const pan of [-32,0,32]){
  const pose=poseOddballzFrame(frames[0],ballz,model,{scale:model.scale,ballScale:model.ballScale,pan}),{bounds}=pose;
  const width=bounds.right-bounds.left+32,height=bounds.bottom-bounds.top+32;assert.ok(width>0&&width<=512&&height>0&&height<=512,'bounded original pose');
  const output=()=>({width,height,pixels:new Uint8Array(width*height).fill(211)}),full=output(),isolated=output(),expected=output(),point={x:16,y:16};
  drawOddballzBallzFrame(full,scene,{pose,ballz,model,point,drawState:createOddballzDrawState()});assert.ok(full.pixels.some(v=>v!==211));
  const drawState=createOddballzDrawState();drawOddballzBallzFrame(isolated,scene,{pose,ballz,model:additions,point,drawState});
  // Reconstruct only the untextured added discs from independent positive-outline
  // span equations. Full-frame textures remain stand-ins, never an original image claim.
  for(const ball of [...drawState.order].filter(ball=>ball===161||ball===162)){
   const radius=pose.radii[ball],D=radius*2-1,cx=point.x+pose.positions[ball*3]-bounds.left,cy=point.y+pose.positions[ball*3+1]-bounds.top,colour=shadeOddballzColour(15,drawState.shade[ball]);
   assert.ok(radius>0&&radius<64);
   const put=(x,y,value)=>{if(x>=0&&y>=0&&x<width&&y<height)expected.pixels[y*width+x]=value;};
   for(let row=0;row<D-1;row++){
    const span=Math.trunc(Math.sqrt(D*D-(D-2*(row+1))**2)),x=cx-Math.trunc(span/2),y=cy-radius+row;
    put(x-1,y,244);for(let n=0;n<span-1;n++)put(x+n,y,colour);put(x+span-1,y,244);
   }
  }
  assert.deepEqual(isolated.pixels,expected.pixels,`added pixels at pan ${pan}`);assert.ok(isolated.pixels.some(v=>v!==211));
  assert.equal(random.state,state);assert.deepEqual([ballz.shown[94],ballz.shown[95]],[100,100]);
 }
 assert.ok(textureReads.size>0,'full-frame compatibility also reaches the existing texture path');
});
