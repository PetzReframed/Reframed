import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeCaseConnectedGrid} from '../../web/petz/native-case-drawing.js';

const rect=(left,top,right,bottom)=>({field0:left,field4:top,field8:right,fieldc:bottom});
const cells=[rect(10,10,55,34),rect(55,10,80,34),rect(80,10,99,34),rect(99,10,118,34),rect(10,34,105,56),rect(105,34,118,56),rect(10,56,105,78),rect(105,56,118,78)];
function fixture(origin={field0:0,field4:0}){
 const width=140,height=100,pixels=new Uint8Array(width*height*3).fill(99),world={getNativeTextureOrigin:(_s,o)=>Object.assign(o,origin),getNativeTextureRectangle:(_s,o)=>Object.assign(o,rect(0,0,width,height)),getNativeTextureStride:()=>width*3,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels:()=>{}};
 const read=(x,y)=>Array.from(pixels.subarray(((height-1-y)*width+x)*3,((height-1-y)*width+x)*3+3));
 return{world,pixels,read,grid:createNativeCaseConnectedGrid(world)};
}
test('connected grid has continuous single-pixel borders and preserves button interiors',()=>{
 const f=fixture(),fill=[1,2,3],edge=[4,5,6];f.grid.paint({},rect(0,0,140,100),cells,fill,edge);
 for(const y of[10,34,56,77])for(let x=10;x<118;x++)assert.deepEqual(f.read(x,y),edge,`horizontal ${x},${y}`);
 for(const x of[10,117])for(let y=10;y<78;y++)assert.deepEqual(f.read(x,y),edge,`outer ${x},${y}`);
 for(const x of[55,80,99])for(let y=11;y<34;y++){assert.deepEqual(f.read(x,y),edge);assert.deepEqual(f.read(x-1,y),fill);assert.deepEqual(f.read(x+1,y),fill);}
 for(let y=35;y<77;y++)if(y!==56)assert.deepEqual(f.read(105,y),edge);
 for(const [x,y] of[[20,20],[65,20],[87,20],[108,20],[30,45],[110,45],[30,65],[110,65]])assert.deepEqual(f.read(x,y),[99,99,99],'original label/icon interior');
 assert.deepEqual(f.read(9,10),[99,99,99]);assert.deepEqual(f.read(118,10),[99,99,99]);assert.deepEqual(f.read(10,78),[99,99,99]);
});
test('connected-grid writes respect surface origin and supplied repaint bounds',()=>{
 const f=fixture({field0:-8,field4:3});f.grid.paint({},rect(10,10,15,15),cells,[1,2,3],[4,5,6]);
 assert.deepEqual(f.read(2,13),[4,5,6]);assert.deepEqual(f.read(6,13),[4,5,6]);
 assert.deepEqual(f.read(7,13),[99,99,99]);assert.deepEqual(f.read(1,13),[99,99,99]);assert.deepEqual(f.read(2,18),[99,99,99]);
});
test('grid colors come from the normal skin frame through actual SPR decoding',()=>{
 const f=fixture(),width=45,height=23,payload=[];Object.assign(f.world,{global6626a8:null,getPaletteEntries:()=>{}});
 for(let y=0;y<height;y++){payload.push(width);for(let x=0;x<width;x++)payload.push(...(y===0?[4,5,6]:[1,2,3]));}
 const data=new Uint8Array(payload.length+4);new DataView(data.buffer).setUint32(0,data.length,true);data.set(payload,4);
 const descriptors=new Uint8Array(24),d=new DataView(descriptors.buffer);d.setUint16(8,height,true);d.setUint16(10,width,true);d.setUint32(20,2,true);
 const film={fieldc:1,field148:{field88:1,field84:[{field10:'ButtD',field14:0,field1c:1,field18:descriptors,field8:data}]}};
 f.grid.draw(film,{},rect(0,0,140,100),cells);
 assert.deepEqual(f.read(10,10),[4,5,6]);assert.deepEqual(f.read(11,11),[1,2,3]);assert.deepEqual(f.read(30,20),[99,99,99]);
});

test('Case grid scratch releases oversized frames and reuses regular storage after a failed decode',()=>{
 const f=fixture(),NativeBytes=globalThis.Uint8Array,allocations=[];
 const descriptors=new NativeBytes(24),descriptor=new DataView(descriptors.buffer),sprite={field10:'ButtD',field14:0,field1c:1,field18:descriptors};
 const film={fieldc:1,field148:{field88:1,field84:[sprite]}};
 const clip=rect(0,0,140,100);
 const draw=()=>f.grid.draw(film,{},clip,cells);
 const setFrame=(width,height)=>{
  const encoded=new NativeBytes(4+Math.ceil(width/127)*height);
  new DataView(encoded.buffer).setUint32(0,encoded.length,true);
  let offset=4;
  for(let row=0;row<height;row++)for(let left=width;left>0;){
   const count=Math.min(left,127);
   encoded[offset++]=0x80|count;
   left-=count;
  }
  sprite.field8=encoded;
  descriptor.setUint16(8,height,true);descriptor.setUint16(10,width,true);descriptor.setUint32(20,2,true);
  return (width+1)*(height+1)*3;
 };
 const regular=setFrame(45,23),oversized=(512+1)*(64+1)*3;
 f.world.global6626a8=null;
 f.world.getPaletteEntries=()=>{};
 try{
  globalThis.Uint8Array=new Proxy(NativeBytes,{construct(target,args){
   if(args[0]===regular||args[0]===oversized)allocations.push(args[0]);
   return Reflect.construct(target,args);
  }});
  draw();
  assert.deepEqual(allocations,[regular]);
  setFrame(512,64);
  draw();draw();
  assert.deepEqual(allocations,[regular,oversized,oversized]);

  setFrame(45,23);
  const failure=Error('palette read failed');
  f.world.getPaletteEntries=()=>{throw failure;};
  assert.throws(draw,error=>error===failure);
  f.world.getPaletteEntries=()=>{};
  f.pixels.fill(99);
  draw();
  assert.deepEqual(allocations,[regular,oversized,oversized]);
  assert.deepEqual(f.read(10,10),[0,0,0]);
  assert.deepEqual(f.read(30,20),[99,99,99]);
 }finally{
  globalThis.Uint8Array=NativeBytes;
 }
});
