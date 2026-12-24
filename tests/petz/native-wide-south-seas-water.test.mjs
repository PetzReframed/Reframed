import assert from 'node:assert/strict';
import test from 'node:test';
import {createWideSouthSeasWater,validateWideSouthSeasWave} from '../../web/petz/native-wide-south-seas-water.js';
import {authoredNativeFilmstrip} from './authored-native-filmstrip.js';

const width=1920,height=1080,wing=448,baseColor=31;
const empty=()=>({left:0,top:0,width:0,height:0,encoding:5});
function frame({left=0,top=624,width=8,height=144,bgr=[180,120,60],coverage=3,pixel=null}={}){
 const stream=new Uint8Array(width*height*4);let at=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const color=pixel?.(x,y)??[...bgr,coverage],opacity=color[3];
  stream[at++]=(opacity<<6)|1;
  if(opacity){stream.set(color.slice(0,3),at);at+=3;}
 }
 return{left,top,width,height,encoding:3,stream:stream.subarray(0,at)};
}
function sprite(entries={}){
 const frames=Array.from({length:31},empty);
 for(const [index,value] of Object.entries(entries))frames[index]=value;
 return authoredNativeFilmstrip('PropA',{bits:32,frames});
}
function fixture(source=sprite({14:frame({width:1024}),15:frame({width:1024})}),lighting='day'){
 const stride=width*3+8,out=new Uint8Array(stride*height).fill(baseColor);
 const effect=createWideSouthSeasWater(out,stride,source,lighting);
 const pixel=(x,y)=>[...out.subarray((height-1-y)*stride+x*3,(height-1-y)*stride+x*3+3)];
 return{stride,out,source,effect,pixel};
}
const composite=(bgr,alpha)=>bgr.map(value=>Math.round((value*alpha+baseColor*(255-alpha))/255));
const rect=(x,y,w=1,h=1)=>({field0:x-wing,field4:y,field8:x-wing+w,fieldc:y+h});

test('South Seas native wave enters at the bottom and reaches the diagonal shore on one fixed canvas',()=>{
 const f=fixture(sprite({6:frame({top:760,width:32,height:8}),14:frame({width:1024})}));
 f.effect.update(0);assert.ok(f.out.every(value=>value===baseColor));assert.equal(f.effect.geometry(0),null);
 f.effect.update(6);
 assert.notDeepEqual(f.pixel(0,1079),[31,31,31]);
 assert.deepEqual(f.pixel(1000,1079),[31,31,31],'a small entering native frame is not refitted to the full width');
 f.effect.update(14);
 for(const [x,y] of [[0,644],[128,644],[256,646],[448,652],[640,666],[832,692],[1024,718],[1216,745],[1472,785],[1664,812],[1919,844]]){
  assert.equal(f.effect.covers(14,x-wing,y-1),false);
  assert.equal(f.effect.covers(14,x-wing,y),true);
  assert.deepEqual(f.pixel(x,y-1),[31,31,31]);
  assert.deepEqual(f.pixel(x,y),composite([180,120,60],140));
  assert.deepEqual(f.pixel(x,1079),composite([180,120,60],140));
 }
 for(let y=0;y<height;y++)assert.ok(f.out.subarray(y*f.stride+width*3,(y+1)*f.stride).every(value=>value===31));
 assert.deepEqual(f.pixel(0,559),[31,31,31]);
});

test('South Seas uses the native Beach frame cadence and blends between simulation updates',()=>{
 const a=frame({bgr:[180,120,60]}),b=frame({bgr:[60,100,180]});
 const f=fixture(sprite({10:a,11:b}));
 f.effect.update(10);assert.deepEqual(f.pixel(0,650),composite([180,120,60],140));
 f.effect.update(10.125);
 assert.deepEqual(f.pixel(0,650),composite([165,117.5,75],140));
 f.effect.update(10+1/6);
 assert.deepEqual(f.pixel(0,650),composite([160,120-20/6,80],140));
 f.effect.update(10.25);
 assert.deepEqual(f.pixel(0,650),composite([150,115,90],140));
 f.effect.update(10.5);
 assert.deepEqual(f.pixel(0,650),composite([120,110,120],140));
 assert.equal(f.effect.update(10.5),false);
 f.effect.update(11);assert.deepEqual(f.pixel(0,650),composite([60,100,180],140));
 const entering=fixture(sprite({11:b}));entering.effect.update(10.5);
 assert.deepEqual(entering.pixel(0,650),composite([60,100,180],70),'an empty preceding frame contributes no RGB');
});

test('South Seas preserves fractional native coverage while keeping foam denser than the wash',()=>{
 const f=fixture(sprite({14:frame({width:4,pixel:x=>x===3?[245,245,245,3]:[180,120,60,x+1]})}));
 f.effect.update(14);
 for(const [sourceX,alpha] of [[0,47],[1,94],[2,140],[3,235]]){
  const x=Math.ceil(sourceX*1920/1024),bgr=sourceX===3?[245,245,245]:[180,120,60];
  assert.deepEqual(f.pixel(x,650),composite(bgr,alpha));
 }
});

test('South Seas completely restores exposed sand during empty frames and the following dry pause',()=>{
 const f=fixture();let captures=0;
 f.effect.update(14,()=>{captures++;assert.ok(f.out.every(value=>value===baseColor));});const wet=f.out.slice();
 assert.equal(f.effect.update(14,()=>captures++),false);assert.equal(captures,1,'unchanged phases need no endpoint capture');
 f.effect.update(28);assert.ok(f.out.every(value=>value===baseColor));assert.equal(f.effect.geometry(28),null);
 assert.equal(f.effect.update(31,()=>captures++),false);assert.equal(f.effect.update(50.5,()=>captures++),false);assert.equal(captures,1);
 assert.equal(f.effect.update(65),false,'elapsed time alone cannot restart the wave');
 assert.equal(f.effect.geometry(65),null);
 f.effect.update(14);assert.deepEqual(f.out,wet,'a separately scheduled wave reuses the same native frames');
});

test('South Seas hit geometry follows actual visible coverage, including transparent holes and withdrawal',()=>{
 const source=sprite({14:frame({width:32,pixel:(x,y)=>y>=20&&y<30?[255,0,255,0]:[180,120,60,3]})});
 const f=fixture(source),before=f.out.slice(),geometry=f.effect.geometry(14);
 assert.deepEqual(f.out,before,'geometry queries never paint the background');
 assert.equal(geometry.bounds.field0,-448);
 assert.ok(geometry.crest.every((point,index)=>index===0||point.x>geometry.crest[index-1].x));
 assert.equal(geometry.intersects(rect(0,643)),false,'above the visible crest is dry');
 assert.equal(geometry.intersects(rect(0,650)),true);
 assert.equal(geometry.intersects(rect(0,714)),false,'transparent foam holes do not wet pets');
 assert.equal(geometry.intersects(rect(0,714,1,40)),true,'a rectangle that also touches visible wash intersects');
 assert.equal(geometry.intersects(rect(1000,900)),false,'the rest of the room is outside the native frame');
 for(const [x,y]of[[0,643],[0,650],[0,714],[1000,900],[1919,1079]]){
  assert.equal(f.effect.covers(14,x-wing,y),geometry.intersects(rect(x,y)));
 }
 assert.equal(f.effect.covers(28,-wing,650),false);
 assert.deepEqual(f.out,before,'paw checks do not draw the wave');
 assert.equal(f.effect.geometry(28),null);
 f.effect.update(14);assert.deepEqual(f.pixel(0,714),[31,31,31]);assert.notDeepEqual(f.pixel(0,650),[31,31,31]);
});

test('South Seas integer contact queries do not disturb fractional presentation or retain a stale frame',()=>{
 const source=sprite({10:frame({width:8}),11:frame({left:16,width:8,bgr:[60,100,180]})}),copy=source.slice();
 const f=fixture(source),left=rect(0,650),right=rect(30,650);
 f.effect.update(10.25);
 const leftQuarter=f.pixel(0,650),rightQuarter=f.pixel(30,650);
 assert.deepEqual(leftQuarter,composite([180,120,60],105));
 assert.deepEqual(rightQuarter,composite([60,100,180],35));
 const current=f.effect.geometry(10);
 assert.equal(current.intersects(left),true);assert.equal(current.intersects(right),false);
 assert.deepEqual(f.pixel(0,650),leftQuarter);assert.deepEqual(f.pixel(30,650),rightQuarter);
 assert.equal(f.effect.update(10.25),false,'querying the integer tick does not repaint an unchanged presentation phase');
 f.effect.update(10.5);
 assert.deepEqual(f.pixel(0,650),composite([180,120,60],70));
 assert.deepEqual(f.pixel(30,650),composite([60,100,180],70));
 const next=f.effect.geometry(11);
 assert.equal(next.intersects(left),false);assert.equal(next.intersects(right),true);
 assert.equal(f.effect.update(10.5),false);
 f.effect.update(11);
 assert.deepEqual(f.pixel(0,650),[31,31,31]);assert.deepEqual(f.pixel(30,650),composite([60,100,180],140));
 assert.equal(current.intersects(left),true,'a geometry snapshot retains the frame it describes');
 assert.deepEqual(source,copy,'presentation and contacts leave all source frames unchanged');
});

test('South Seas frame crops retain horizontal positions when adjacent frame bounds differ',()=>{
 const narrow=frame({left:100,width:1}),wide=frame({left:50,width:100,
  pixel:x=>x===50?[180,120,60,3]:[255,0,255,0]});
 const f=fixture(sprite({10:narrow,11:wide}));
 for(const tick of [10,10.5,11]){
  f.effect.update(tick);assert.deepEqual(f.pixel(187,650),composite([180,120,60],140));
  assert.deepEqual(f.pixel(190,650),[31,31,31]);
 }
});

test('South Seas lighting changes RGB only, retaining the same translucent wave footprint',()=>{
 const source=sprite({14:frame()}),day=fixture(source),night=fixture(source,'night'),rain=fixture(source,'rain');
 for(const f of [day,night,rain])f.effect.update(14);
 assert.deepEqual(day.pixel(0,650),composite([180,120,60],140));
 assert.deepEqual(night.pixel(0,650),composite([158,98,44],140));
 assert.deepEqual(rain.pixel(0,650),composite([169,109,52],140));
 assert.deepEqual(day.effect.geometry(14).bounds,night.effect.geometry(14).bounds);
 assert.deepEqual(day.effect.geometry(14).bounds,rain.effect.geometry(14).bounds);
});

test('South Seas validates every native frame before changing the destination',()=>{
 const source=sprite({14:frame({width:1,height:1})}),f=fixture(source),before=f.out.slice(),copy=source.slice();
 const malformed=source.slice(),descriptor=validateWideSouthSeasWave(malformed)[14];
 malformed[descriptor.start+4]=255;
 for(const bad of [null,new Uint8Array(4),source.subarray(0,source.length-1),malformed,
  sprite({14:frame({left:1024,width:1,height:1})})]){
  assert.throws(()=>createWideSouthSeasWater(f.out,f.stride,bad),/complete native Beach wave sprite/);
  assert.deepEqual(f.out,before);
 }
 assert.throws(()=>createWideSouthSeasWater(new Uint8Array(4),f.stride,source),/complete room surface/);
 assert.throws(()=>createWideSouthSeasWater(f.out,width*3-1,source),/complete room surface/);
 assert.throws(()=>createWideSouthSeasWater(f.out,f.stride,source,'invalid'),/lighting state/);
 f.effect.update(14);assert.deepEqual(source,copy,'the native SPR is never rewritten');
});
