import assert from 'node:assert/strict';
import test from 'node:test';
import {createWideSouthSeasWater} from '../../web/petz/native-wide-south-seas-water.js';

const width=1920,height=1080,top=560,waterHeight=height-top;
const shoreAt=x=>90+Math.floor(x*170/(width-1));
function fixture(color=[65,110,145],alpha=255,{blankUnderWater=false,emptyColumns=[],stones=[]}={}){
 const stride=width*3+8,out=new Uint8Array(stride*height).fill(31),water=new Uint8Array(width*waterHeight*4*2);
 for(let x=0;x<width;x++){
  if(emptyColumns.includes(x))continue;
  const shore=shoreAt(x);
  for(let y=shore;y<waterHeight;y++){
   const at=(y*width+x)*4;water[at]=color[0];water[at+1]=color[1];water[at+2]=color[2];water[at+3]=alpha;
   if(blankUnderWater)out.fill(0,(waterHeight-1-y)*stride+x*3,(waterHeight-1-y)*stride+x*3+3);
  }
 }
 for(const [x,y,...rgba] of stones)water.set(rgba,(width*waterHeight+y*width+x)*4);
 const effect=createWideSouthSeasWater(out,stride,water);
 const pixel=(x,y)=>Array.from(out.subarray((height-1-y)*stride+x*3,(height-1-y)*stride+x*3+3));
 const firstWet=x=>{for(let y=top;y<height;y++)if(pixel(x,y).some(c=>c!==31))return y;return height;};
 return{stride,out,water,effect,pixel,firstWet};
}

test('South Seas water advances along its curved shore, recedes and leaves no lower gap',()=>{
 const f=fixture(),wet=[];
 for(const tick of [0,48,160]){
  assert.equal(f.effect.update(tick),true);
  wet.push([f.firstWet(0),f.firstWet(960),f.firstWet(1919)]);
  for(const x of [0,960,1919]){
   assert.deepEqual(f.pixel(x,1079),[145,110,65],'the sea remains attached to the bottom');
   assert.deepEqual(f.pixel(x,top-1),[31,31,31],'the region above the effect stays intact');
  }
 }
 for(let i=0;i<3;i++)assert.ok(wet[1][i]<wet[0][i]-60,'the crest moves upshore instead of only changing opacity');
 assert.deepEqual(wet[0],wet[2],'a full surge and retreat restores the original animation phase');
 for(const row of wet)assert.ok(row[0]<row[1]&&row[1]<row[2],'the shore keeps its left-to-right curve');
 for(let y=0;y<height;y++)assert.equal(f.out.subarray(y*f.stride+width*3,(y+1)*f.stride).every(v=>v===31),true,'row padding is untouched');
});

test('South Seas water restores exposed dry sand and stays unchanged within one game tick',()=>{
 const f=fixture();f.effect.update(48);
 const crest=f.firstWet(0);assert.notDeepEqual(f.pixel(0,crest),[31,31,31]);
 const pixels=f.out.slice(),source=f.water.slice();
 assert.equal(f.effect.update(48),false);assert.deepEqual(f.out,pixels);
 f.effect.update(160);assert.deepEqual(f.pixel(0,crest),[31,31,31],'receding water reveals the retained dry underlay');
 assert.deepEqual(f.water,source,'animation never rewrites the authored water');
});

test('South Seas retreat never exposes the cleared area beneath the original water',()=>{
 const f=fixture(undefined,255,{blankUnderWater:true});
 for(const tick of [0,24,48,88,136,159,160]){
  f.effect.update(tick);
  for(const x of [0,317,960,1500,1919]){
   assert.ok(f.firstWet(x)<=top+shoreAt(x),'the edge never retreats below the original shoreline');
   for(let y=top+shoreAt(x);y<height;y++)assert.deepEqual(f.pixel(x,y),[145,110,65],'opaque water always covers the cleared underlay');
  }
 }
});

test('South Seas stationary stone pixels stay fixed above the moving water without a rectangular patch',()=>{
 const f=fixture(undefined,255,{blankUnderWater:true,stones:[[700,250,240,180,70,255],[701,250,240,180,70,128]]});
 for(const tick of [0,48,160]){
  f.effect.update(tick);
  assert.deepEqual(f.pixel(700,top+250),[70,180,240]);
  assert.deepEqual(f.pixel(701,top+250),[70,180,240].map((c,i)=>Math.round((c*128+[145,110,65][i]*127)/255)),'partial stone coverage blends over the current water');
  assert.deepEqual(f.pixel(699,top+250),[145,110,65]);
  assert.deepEqual(f.pixel(702,top+250),[145,110,65]);
  for(let y=top;y<height;y++)if(y!==top+250)assert.notEqual(f.pixel(700,y)[2],240,'the stone leaves no moving duplicate');
 }
});

test('South Seas empty water columns stay untouched while stationary details still draw there',()=>{
 const f=fixture(undefined,255,{emptyColumns:[0,1919],stones:[[1919,300,240,180,70,255]]});
 for(const tick of [0,48,160]){
  f.effect.update(tick);
  for(let y=top;y<height;y++){
   assert.deepEqual(f.pixel(0,y),[31,31,31]);
   assert.deepEqual(f.pixel(1919,y),y===top+300?[70,180,240]:[31,31,31]);
  }
 }
});

test('South Seas water uses each authored lighting variant and retains partial coverage',()=>{
 for(const color of [[65,110,145],[12,23,38],[61,78,90]]){
  const f=fixture(color,128);f.effect.update(0);
  const expected=[...color].reverse().map(c=>Math.round((c*128+31*127)/255));
  assert.deepEqual(f.pixel(700,1079),expected);
 }
});

test('South Seas water moves its texture with the wash while keeping the bottom anchored',()=>{
 const f=fixture();
 for(let y=0;y<waterHeight;y++)for(let x=0;x<width;x++){
  const at=(y*width+x)*4;if(f.water[at+3])f.water[at]=Math.floor(y/4);
 }
 f.effect.update(0);const before=f.pixel(0,900),bottom=f.pixel(0,1079);
 f.effect.update(48);assert.notDeepEqual(f.pixel(0,900),before,'water texture flows through the band');
 assert.deepEqual(f.pixel(0,1079),bottom,'the bottom samples the same water in every phase');
});

test('South Seas water rejects incomplete fixture or destination storage',()=>{
 assert.throws(()=>createWideSouthSeasWater(new Uint8Array(width*height*3),width*3,new Uint8Array(4)),/complete foreground/);
 assert.throws(()=>createWideSouthSeasWater(new Uint8Array(width*height*3),width*3,new Uint8Array(width*waterHeight*4)),/complete foreground/);
 assert.throws(()=>createWideSouthSeasWater(new Uint8Array(4),width*3,new Uint8Array(width*waterHeight*4*2)),/complete foreground/);
});
