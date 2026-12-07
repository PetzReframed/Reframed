// Controller-driven added groups must update cached poses and sprite bounds.
// One authored base ball and marker chains use no external game resources.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCreature,oddballzPoseState} from '../../web/oddballz/creature.js';
import {createOddballzBallz,poseOddballzFrame} from '../../web/oddballz/ballz.js';
import {emptyOddballzLnzModel} from '../../web/oddballz/lnz.js';
import {createOddballzFudger} from '../../web/oddballz/fudger.js';
import {ODDBALLZ_OPCODES as OP} from '../../web/oddballz/script.js';

function fixture(){
 const model=emptyOddballzLnzModel();model.groupCount=6;
 const row=(group,base,x,y,size)=>({group,base,x,y,z:0,size,colour:244,outline:244,speckle:244,fuzz:0,extraFuzz:0,outlineType:-1,area:8,texture:-1});
 model.added=[row(3,0,0,-90,36),row(3,1,0,-28,24),row(3,2,0,-21,22),row(3,2,21,-42,22),row(3,2,28,-63,22),row(3,2,0,-78,22),row(3,2,-22,-54,35),
  row(4,0,0,-90,36),row(4,8,0,-24,14),row(4,8,0,-100,44),row(5,0,80,0,20)];
 const animation=new Uint8Array(29),v=new DataView(animation.buffer);v.setUint32(0,29,true);v.setUint16(4,11,true);
 const header={balls:1,frames:1,sizes:Int16Array.of(20),animations:[{first:0,count:1}],offsets:Uint32Array.of(7)};
 const library={states:2,start:1,any:0,actions:[{count:1,start:1,end:1,glue:0,word8:0,transition:0,offset:0}],pool:Int16Array.of(4,OP.startPos,0,OP.endPos)};
 const c=createOddballzCreature({model,ballz:createOddballzBallz(header,model),header,animations:()=>animation,library,random:{next:()=>7},stage:{width:640,height:480},frame:0,scene:null});
 c.sprite.fudgers=Array.from({length:76},()=>createOddballzFudger({defaultTarget:0}));return c;
}
const fresh=c=>poseOddballzFrame(c.frames.frame(c.state[0]),c.ballz,c.model,oddballzPoseState(c.state));
const point=(c,p)=>({x:c.rect.left-p.bounds.left+p.positions[0],y:c.rect.top-p.bounds.top+p.positions[1]});
const origin=(c,p)=>({x:c.rect.left-p.bounds.left,y:c.rect.top-p.bounds.top});
const bounds=w=>({left:w[0x3a],top:w[0x3b],right:w[0x3c],bottom:w[0x3d]});

for(const group of [3,4])for(const glue of [-1,0])test(`indicator group ${group} updates its stationary pose and preserves the body anchor with glue ${glue}`,()=>{
 for(const higherActive of [false,true]){
  const c=fixture(),initial=c.poseOf(c.state),anchor=point(c,initial),offset=origin(c,initial),initialRect={...c.rect};
  if(higherActive){c.sprite.fudgers[44].setNow(100);c.body.endOfUpdate(glue);}
  const hidden=c.poseOf(c.state),hiddenRect={...c.rect},key=c.state.slice(0,0x3a),bank=c.sprite.fudgers[group+39];
  let previous=hidden;
  for(const percentage of [10,100,50,0]){
   bank.setNow(percentage);c.body.endOfUpdate(glue);
   const actual=c.poseOf(c.state),expected=fresh(c),count=c.ballz.balls+c.ballz.added;
   assert.deepEqual(c.state.slice(0,0x3a),key,'group changes keep the same frame, angles and pose words');
   assert.equal(c.ballz.groups[group],percentage);
   assert.equal(actual.count,count);assert.equal(actual.radii.length,count);assert.equal(actual.positions.length,3*count);
   assert.deepEqual(actual.positions,expected.positions,'a cache hit cannot retain hidden or differently scaled marker coordinates');
   assert.deepEqual(actual.radii,expected.radii,'marker radii follow the current controller percentage');
   assert.deepEqual(actual.bounds,expected.bounds);
   assert.deepEqual(point(c,actual),anchor,'the base ball stays at the same screen position');
   assert.deepEqual(origin(c,actual),offset,'changing marker extents does not move the body');
   assert.deepEqual(c.rect,{left:offset.x+expected.bounds.left,top:offset.y+expected.bounds.top,right:offset.x+expected.bounds.right,bottom:offset.y+expected.bounds.bottom});
   assert.deepEqual(c.publishedRect,c.rect);assert.deepEqual(c.scriptBounds,expected.bounds);
   assert.deepEqual(bounds(c.state),expected.bounds);assert.deepEqual(bounds(c.drawn),expected.bounds);
   if(higherActive)assert.equal(actual.count,hidden.count,'a later visible group keeps the active prefix unchanged');
   if(percentage===100){
    const centers=c.model.added.flatMap((row,j)=>row.group===group?[`${actual.positions[3*(j+1)]},${actual.positions[3*(j+1)+1]}`]:[]);
    assert.equal(new Set(centers).size,group===3?7:3,'each full-size marker ball occupies its authored location');
   }
   assert.notEqual(actual,previous,'a changed group must replace its old cached geometry');
   c.body.endOfUpdate(glue);assert.equal(c.poseOf(c.state),actual,'unchanged groups reuse their cached pose');
   previous=actual;
  }
  assert.deepEqual(c.rect,hiddenRect,'hiding the marker restores the preceding sprite rectangle');
  if(!higherActive)assert.deepEqual(c.rect,initialRect);
 }
});

for(const group of [3,4])for(const glue of [-1,0])test(`indicator group ${group} immediately rebases restored prediction bounds with glue ${glue}`,()=>{
 const c=fixture();c.body.endOfUpdate(glue);
 const initial=c.poseOf(c.state),anchor=point(c,initial),offset=origin(c,initial),hiddenRect={...c.rect},saved=c.body.capturePrediction(),bank=c.sprite.fudgers[group+39];
 bank.setNow(100);c.body.endOfUpdate(glue);
 const shown=c.poseOf(c.state);assert.notDeepEqual(c.rect,hiddenRect);
 c.body.restorePrediction(saved);
 assert.equal(c.ballz.groups[group],100,'external added-group geometry survives the body snapshot restore');
 assert.equal(bank.target,100,'the next update has no controller target mismatch');
 assert.deepEqual(c.state.slice(0,0x3a),saved.state.slice(0,0x3a));assert.deepEqual(c.drawn.slice(0,0x3a),saved.drawn.slice(0,0x3a));
 const actual=c.poseOf(c.state),expected=fresh(c);
 assert.equal(actual,shown,'restoring the body retains the valid external geometry cache');
 assert.deepEqual(actual.positions,expected.positions);assert.deepEqual(actual.radii,expected.radii);assert.deepEqual(actual.bounds,expected.bounds);
 assert.equal(actual.count,c.ballz.balls+c.ballz.added);
 assert.deepEqual(point(c,actual),anchor);assert.deepEqual(origin(c,actual),offset);
 const visibleRect={left:offset.x+expected.bounds.left,top:offset.y+expected.bounds.top,right:offset.x+expected.bounds.right,bottom:offset.y+expected.bounds.bottom};
 assert.deepEqual(c.rect,visibleRect,'the restored body is ready to draw before another update');
 assert.deepEqual(c.publishedRect,c.rect);assert.deepEqual(c.scriptBounds,expected.bounds);
 assert.deepEqual(bounds(c.state),expected.bounds);assert.deepEqual(bounds(c.drawn),expected.bounds);
 c.body.endOfUpdate(glue);
 assert.equal(c.poseOf(c.state),actual,'the next unchanged update reuses the corrected geometry');
 assert.deepEqual(c.rect,visibleRect);assert.deepEqual(c.publishedRect,visibleRect);
 assert.deepEqual(point(c,actual),anchor);assert.deepEqual(origin(c,actual),offset);
});

test('simultaneous marker and angle changes preserve ordinary bounds and glue alignment',()=>{
 for(const group of [3,4])for(const glue of [-1,0]){
  const together=fixture(),staged=fixture();
  for(const c of [together,staged])c.body.endOfUpdate(glue);
  const anchor=point(together,together.poseOf(together.state));
  staged.sprite.fudgers[group+39].setNow(100);staged.body.endOfUpdate(glue);
  together.sprite.fudgers[group+39].setNow(100);
  for(const c of [together,staged]){c.sprite.fudgers[0].setNow(32);c.sprite.fudgers[1].setNow(12);c.body.endOfUpdate(glue);}
  const actual=together.poseOf(together.state),expected=fresh(together);
  assert.deepEqual(actual.positions,expected.positions);assert.deepEqual(actual.radii,expected.radii);
  assert.deepEqual(together.state,staged.state);assert.deepEqual(together.rect,staged.rect,'adding the marker first preserves the native angle-alignment result');
  assert.deepEqual(together.publishedRect,together.rect);assert.deepEqual(together.scriptBounds,expected.bounds);
  assert.deepEqual(point(together,actual),point(staged,staged.poseOf(staged.state)));
  if(glue===0)assert.deepEqual(point(together,actual),anchor,'explicit ball glue holds through both changes');
 }
});
