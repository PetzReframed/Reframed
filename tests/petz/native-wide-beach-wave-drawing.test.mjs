import test from 'node:test';
import assert from 'node:assert/strict';
import {createWideBeachWaveDrawing} from '../../web/petz/native-wide-beach-wave-drawing.js';
import {createWideBeachLighting} from '../../web/petz/native-wide-beach-lighting.js';
import {createNativeTextureSprite} from '../../web/petz/native-texture-sprite.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap-storage.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

const rect=(field0,field4,field8,fieldc)=>({field0,field4,field8,fieldc});
const background=[9,9,9],color=index=>[index,(index+1)&255,(index+2)&255];
function sprite(frames,first=0){
 const field18=new Uint8Array(frames.length*24+7).subarray(7);
 const field8=new Uint8Array(frames.reduce((size,frame)=>size+4+frame.payload.length,0)+5).subarray(5);
 const descriptors=new DataView(field18.buffer,field18.byteOffset,field18.byteLength);
 const stream=new DataView(field8.buffer,field8.byteOffset,field8.byteLength);
 let offset=0;
 frames.forEach(({mode,width,height,payload,x=-12,y=7},index)=>{
  const at=index*24;
  descriptors.setInt16(at,x,true);descriptors.setInt16(at+2,y,true);
  descriptors.setUint16(at+8,height,true);descriptors.setUint16(at+10,width,true);
  descriptors.setUint32(at+12,offset,true);descriptors.setUint32(at+20,mode,true);
  stream.setUint32(offset,payload.length+4,true);field8.set(payload,offset+4);
  offset+=payload.length+4;
 });
 return{field14:first,field1c:frames.length,field18,field8};
}
function actorFor(...sprites){
 return{execution:{field3c24:{fieldc:1,field112:0,field148:{field84:sprites,field88:sprites.length}}}};
}
function surface(width=10,height=5){
 const stride=width*3+4,pixels=new Uint8Array(stride*height).fill(9),events=[];
 const destination={},palette=new Uint8Array(1024);
 for(let index=0;index<256;index++)palette.set([...color(index),0],index*4);
 const world={
  nativeTextureSpritePalette:null,
  castNativeTextureSpriteSurface:value=>value,
  getNativeTextureSpritePaletteEntries:()=>256,
  getNativeTextureRectangle:(_value,out)=>Object.assign(out,rect(0,0,width,height)),
  getNativeTextureOrigin:(_value,out)=>Object.assign(out,{field0:0,field4:0}),
  getNativeTextureStride:()=>stride,
  getNativeTextureBitDepth:()=>24,
  lockNativeTexturePixels(value){assert.equal(value,destination);events.push('lock');return pixels;},
  unlockNativeTexturePixels(value){assert.equal(value,destination);events.push('unlock');},
  getNativeBitmapDibPalette:()=>palette,
 };
 return{width,height,stride,pixels,palette,events,destination,world,api:createWideBeachWaveDrawing(world)};
}
function expectRows(f,rows,left,top,clip=null){
 const expected=new Uint8Array(f.pixels.length).fill(9);
 rows.forEach((row,y)=>row.forEach((pixel,x)=>{
  const dx=left+x,dy=top+y;
  if(dx<0||dx>=f.width||dy<0||dy>=f.height)return;
  if(clip&&(dx<clip.field0||dx>=clip.field8||dy<clip.field4||dy>=clip.fieldc))return;
  expected.set(pixel,(f.height-1-dy)*f.stride+dx*3);
 }));
 assert.deepEqual(f.pixels,expected);
}
const cases=[
 {mode:1,payload:[0x81,3,7,253,9,4,2,4,6,8],
  rows:[[background,color(7),color(253),color(9)],[color(2),color(4),color(6),color(8)]]},
 {mode:2,payload:[0x81,3,10,20,30,40,50,60,70,80,90,4,100,110,120,130,140,150,160,170,180,190,200,210],
  rows:[[background,[10,20,30],[40,50,60],[70,80,90]],[[100,110,120],[130,140,150],[160,170,180],[190,200,210]]]},
 {mode:3,payload:[1,0x41,30,31,32,0x81,30,31,32,0xc1,70,80,90,0xc4,100,110,120,130,140,150,160,170,180,190,200,210],
  rows:[[background,[16,16,16],[23,23,24],[70,80,90]],[[100,110,120],[130,140,150],[160,170,180],[190,200,210]]]},
 {mode:4,payload:[0x82,253,2,7,253,0x82,8,2,9,253],
  rows:[[background,background,color(7),background],[color(8),color(8),color(9),background]]},
];
for(const {mode,payload,rows}of cases){
 const expanded=rows.map(row=>[row[0],row[0],row[1],row[1],row[2],row[2],row[3]]);
 test(`wide Beach mode ${mode} stretches native rows and preserves transparency and coverage`,()=>{
  const f=surface(),source=sprite([{mode,width:4,height:2,payload}]),actor=actorFor(source);
  const stream=source.field8.slice(),descriptors=source.field18.slice(),film=actor.execution.field3c24;
  f.api.draw(actor,null,rect(1,1,8,3),f.destination);
  expectRows(f,expanded,1,1);
  assert.deepEqual(f.events,['lock','unlock']);
  assert.equal(actor.execution.field3c24,film);assert.equal(film.field112,0);
  assert.deepEqual(source.field8,stream);assert.deepEqual(source.field18,descriptors);
 });
 test(`wide Beach mode ${mode} clips expanded rows at either viewport or dirty rectangle edge`,()=>{
  for(const [left,clip]of [[-2,null],[6,null],[1,rect(3,1,8,3)],[1,rect(1,1,6,3)],[1,rect(2,2,7,3)]]){
   const f=surface(),actor=actorFor(sprite([{mode,width:4,height:2,payload}]));
   f.api.draw(actor,clip,rect(left,1,left+7,3),f.destination);
   expectRows(f,expanded,left,1,clip);
   assert.deepEqual(f.events,['lock','unlock']);
  }
 });
}

test('wide Beach fully sized frame draws flush with the right and bottom surface edges',()=>{
 const f=surface(4,2),actor=actorFor(sprite([{mode:2,width:2,height:2,
  payload:[2,10,20,30,40,50,60,2,70,80,90,100,110,120]}]));
 const bounds=rect(0,0,4,2);
 f.api.draw(actor,bounds,bounds,f.destination);
 expectRows(f,[[[10,20,30],[10,20,30],[40,50,60],[40,50,60]],
  [[70,80,90],[70,80,90],[100,110,120],[100,110,120]]],0,0);
 assert.deepEqual(f.events,['lock','unlock']);
});

test('wide Beach splits maximum-length runs without changing either row',()=>{
 for(const mode of [1,2,3,4]){
  const count=mode===3?64:128,opaque=mode===1?[0,...Array(count).fill(7)]:
   mode===2?[0,...Array.from({length:count},()=>[7,8,9]).flat()]:
   mode===3?[0xc0,...Array.from({length:count},()=>[7,8,9]).flat()]:[0x80,7];
  const transparent=mode===3?[0]:mode===4?[0x80,253]:[0x80];
  const f=surface(count*2,2),actor=actorFor(sprite([{mode,width:count,height:2,payload:[...opaque,...transparent]}]));
  f.api.draw(actor,null,rect(0,0,count*2,2),f.destination);
  expectRows(f,[Array(count*2).fill(color(7)),Array(count*2).fill(background)],0,0);
 }
});

test('wide Beach cache follows frame, source, descriptor and width while retaining the live palette',()=>{
 const f=surface(),frames=[[1,2],[3,4]].map(indices=>({mode:1,width:2,height:1,payload:[2,...indices]}));
 const source=sprite(frames),actor=actorFor(source),film=actor.execution.field3c24,drawn=[];
 const backend=createNativeTextureSprite(f.world);
 f.world.drawNativeBitmapSpriteClipped=(bitmap,frame,destination,area,point)=>{
  drawn.push(bitmap);backend.drawClipped(bitmap,frame,destination,area,point,undefined,undefined,true);
 };
 const draw=(width,expected,who=actor)=>{
  f.pixels.fill(9);f.api.draw(who,null,rect(1,1,1+width,2),f.destination);
  expectRows(f,[expected],1,1);return drawn.at(-1);
 };
 const first=draw(4,[color(1),color(1),color(2),color(2)]);
 assert.equal(draw(4,[color(1),color(1),color(2),color(2)]),first);
 f.palette.set([71,72,73,0],4);
 assert.equal(draw(4,[[71,72,73],[71,72,73],color(2),color(2)]),first);
 const wider=draw(6,[[71,72,73],[71,72,73],[71,72,73],color(2),color(2),color(2)]);
 assert.notEqual(wider,first);
 film.field112=1;
 const next=draw(6,[color(3),color(3),color(3),color(4),color(4),color(4)]);
 assert.notEqual(next,wider);assert.equal(film.field112,1);
 source.field8=sprite([[5,6],[7,8]].map(indices=>({mode:1,width:2,height:1,payload:[2,...indices]}))).field8;
 const replaced=draw(6,[color(7),color(7),color(7),color(8),color(8),color(8)]);
 assert.notEqual(replaced,next);
 source.field18=source.field18.slice();new DataView(source.field18.buffer).setUint32(24+12,0,true);
 const redirected=draw(6,[color(5),color(5),color(5),color(6),color(6),color(6)]);
 assert.notEqual(redirected,replaced);
 const other={execution:{field3c24:film}};
 assert.notEqual(draw(6,[color(5),color(5),color(5),color(6),color(6),color(6)],other),redirected);
 assert.equal(draw(6,[color(5),color(5),color(5),color(6),color(6),color(6)]),redirected);
 film.field112=0;draw(6,[color(5),color(5),color(5),color(6),color(6),color(6)]);
 film.field112=1;
 assert.notEqual(draw(6,[color(5),color(5),color(5),color(6),color(6),color(6)]),redirected,'only the most recent frame remains cached');
 assert.equal(actor.execution.field3c24,film);assert.equal(film.field112,1);
});

test('wide Beach selects the current relative frame from a heap-backed bitmap and sprite vector',()=>{
 const f=surface(),heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)});
 const first=sprite([{mode:1,width:2,height:1,payload:[2,11,12]}]);
 const second=sprite([{mode:1,width:2,height:1,payload:[2,21,22]},{mode:1,width:2,height:1,payload:[2,31,32]}],1);
 const vector=heap.hostServices.allocateNativePetConstruction(8);
 heap.writePointer(vector,0,first);heap.writePointer(vector,4,second);
 const film=createNativeTextureBitmapStorage(heap.hostServices.allocateNativePetConstruction(0x150));
 Object.assign(film,{fieldc:1,field112:2,field148:{field84:vector,field88:2}});
 const actor={execution:{field3c24:film}};
 f.api.draw(actor,null,rect(1,1,5,2),f.destination);
 expectRows(f,[[color(31),color(31),color(32),color(32)]],1,1);
 assert.equal(actor.execution.field3c24,film);assert.equal(film.field112,2);
 assert.equal(film.field148.field84,vector);assert.equal(heap.readPointer(vector,4),second);
});

test('wide Beach empty or unavailable frames do not acquire or alter the destination',()=>{
 const f=surface(),actor=actorFor(sprite([{mode:3,width:0,height:0,payload:[]}]));
 for(const frame of [0,1]){
  actor.execution.field3c24.field112=frame;
  f.api.draw(actor,null,rect(0,0,8,2),f.destination);
 }
 for(const film of [null,0])f.api.draw({execution:{field3c24:film}},null,rect(0,0,8,2),f.destination);
 assert.deepEqual(f.events,[]);assert.ok(f.pixels.every(value=>value===9));
});

test('wide Beach mode 5 remains empty with a nonzero rectangle after a visible frame',()=>{
 const f=surface(),actor=actorFor(sprite([
  {mode:1,width:2,height:1,payload:[2,7,8]},
  {mode:5,width:2,height:1,payload:[]},
 ])),film=actor.execution.field3c24;
 f.api.draw(actor,null,rect(1,1,5,2),f.destination);
 expectRows(f,[[color(7),color(7),color(8),color(8)]],1,1);
 f.pixels.fill(9);f.events.length=0;film.field112=1;
 f.api.draw(actor,null,rect(1,1,5,2),f.destination);
 f.api.draw(actor,null,rect(1,1,5,2),f.destination);
 assert.deepEqual(f.events,[]);assert.ok(f.pixels.every(value=>value===9));
 assert.equal(film.field112,1);
 film.field112=0;f.api.draw(actor,null,rect(1,1,5,2),f.destination);
 expectRows(f,[[color(7),color(7),color(8),color(8)]],1,1);
});

test('wide Beach waves refresh their stretched colours when installed lighting changes',()=>{
 const f=surface(),actor=actorFor(sprite([{mode:1,width:2,height:1,payload:[2,7,8]}]));
 const original=actor.execution.field3c24,night=new Uint8Array(1024),rain=new Uint8Array(1024);
 night.set([30,40,50,255],7*4);night.set([60,70,80,255],8*4);
 rain.set([90,100,110,255],7*4);rain.set([120,130,140,255],8*4);
 let shade=null;
 f.world.shadeWideRoomFixture=(who,film,index)=>{assert.equal(who,actor);return shade?shade(film,index):film;};
 const bounds=rect(1,1,5,2),draw=expected=>{f.pixels.fill(9);f.api.draw(actor,bounds,bounds,f.destination);expectRows(f,[expected],1,1);};
 draw([color(7),color(7),color(8),color(8)]);
 shade=createWideBeachLighting(night);draw([[50,40,30],[50,40,30],[80,70,60],[80,70,60]]);
 shade=createWideBeachLighting(rain);draw([[110,100,90],[110,100,90],[140,130,120],[140,130,120]]);
 shade=null;draw([color(7),color(7),color(8),color(8)]);
 assert.equal(actor.execution.field3c24,original);assert.equal(original.field112,0);
});
