import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzDrawState,drawOddballzBallzFrame} from '../../web/oddballz/draw.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzSpanTables} from '../../web/oddballz/raster.js';

test('feeding hides the tongue balls and their line until both Ballz words permit drawing',()=>{
 const model=emptyOddballzLnzModel();
 model.irises=[-1,-1];model.eyes=[-1,-1];model.keyBalls.tongue1=1;model.keyBalls.tongue2=2;
 model.colours.set([180,181,182]);model.outlines.set([180,181,182]);
 model.linez.push({start:0,end:2,startThickness:100,endThickness:100,colour:183,left:183,right:183});
 model.lineLists[0]=1;model.lineLists[8]=1;model.drawOmitted[2]=1;
 const pose={positions:Int16Array.of(6,12,0,14,5,0,24,12,0),radii:[3,3,3],bounds:{left:0,top:0},zRange:0};
 const ballz={balls:3,added:0},surface={width:32,height:20,pixels:new Uint8Array(640)};
 const scene={tables:createOddballzSpanTables(),index:c=>c,textures:()=>null};
 let attachments=0;
 const frame={model,pose,ballz,point:{x:0,y:0},drawState:createOddballzDrawState(),attachedBall:2,drawAttachment(){attachments++;}};
 const render=visible=>{
  attachments=0;surface.pixels.fill(0);drawOddballzBallzFrame(surface,scene,frame);
  const at=(x,y)=>surface.pixels[y*surface.width+x];
  assert.deepEqual([at(6,12),at(14,5),at(14,12),attachments],visible?[180,181,183,1]:[180,0,0,0]);
 };
 render(false);
 ballz.tongueOut=true;render(true);
 ballz.field14ea=0;render(false);
 ballz.field14ec=1;render(false);
 ballz.field14ea=1;render(true);
 ballz.field14ec=0;render(false);
 ballz.field14ec=-1;render(true);
});
