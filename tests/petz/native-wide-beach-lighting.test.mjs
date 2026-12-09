import assert from 'node:assert/strict';
import test from 'node:test';
import {createWideBeachLighting,createWidePaletteBitmapLighting} from '../../web/petz/native-wide-beach-lighting.js';
import {createNativeTextureDrawing} from '../../web/petz/native-texture-drawing.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

const rect=(field0,field4,field8,fieldc)=>({field0,field4,field8,fieldc});
function picture(mode,payload,width=6){
 const field18=new Uint8Array(29).subarray(5),d=new DataView(field18.buffer,field18.byteOffset,24);
 d.setInt16(0,-11,true);d.setInt16(2,-7,true);d.setInt16(4,4,true);d.setInt16(6,2,true);
 d.setUint16(8,1,true);d.setUint16(10,width,true);d.setUint32(20,mode,true);
 const field8=Uint8Array.from([payload.length+4,0,0,0,...payload]);
 const sprite={field14:9,field1c:1,field18,field8};
 return{fieldc:1,field112:9,field148:{field84:[sprite],field88:1}};
}
function palette(){const bytes=new Uint8Array(1024);for(let i=0;i<256;i++)bytes.set([i,(i+21)&255,(i+43)&255,255],i*4);return bytes;}
const mapped=i=>[(i+43)&255,(i+21)&255,i];
function render(film){
 const width=8,height=3,stride=width*3,pixels=new Uint8Array(stride*height).fill(9),target={};
 const world={nativeTextureSpritePalette:null,castNativeTextureSpriteSurface:s=>s,getNativeTextureSpritePaletteEntries:()=>256,
  getNativeTextureRectangle:(_s,out)=>Object.assign(out,rect(0,0,width,height)),
  getNativeTextureOrigin:(_s,out)=>Object.assign(out,{field0:0,field4:0}),getNativeTextureStride:()=>stride,getNativeTextureBitDepth:()=>24,
  lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels(){},getNativeBitmapDibPalette:()=>new Uint8Array(1024).fill(77)};
 const bounds=rect(1,1,7,2);createNativeTextureDrawing(world).draw(film,film.field112,target,bounds,bounds,253,true);
 return[...pixels.subarray(stride+3,stride+21)];
}

test('authored Beach lighting preserves negative frame origins and native indexed run coverage',()=>{
 const shade=createWideBeachLighting(palette()),blank=[9,9,9];
 for(const [mode,payload,expected]of[
  [1,[129,3,7,253,8,130],[...blank,...mapped(7),...mapped(253),...mapped(8),...blank,...blank]],
  [4,[131,253,3,7,253,8],[...blank,...blank,...blank,...mapped(7),...blank,...mapped(8)]],
 ]){
  const original=picture(mode,payload),entry=original.field148.field84[0],before=entry.field8.slice(),descriptor=entry.field18.slice();
  const result=shade(original,9),updated=result.field148.field84[0];
  assert.deepEqual(render(result),expected);
  assert.deepEqual(updated.field18.subarray(0,12),descriptor.subarray(0,12));
  assert.deepEqual(entry.field8,before);assert.deepEqual(entry.field18,descriptor);
  assert.equal(original.field112,9);assert.equal(result.field112,9);assert.equal(shade(original,9),result);
 }
});

test('Beach palette frames support heap vectors and follow source, descriptor and lighting identity',()=>{
 const original=picture(1,[6,7,7,7,7,7,7]),entry=original.field148.field84[0],heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const vector=heap.hostServices.allocateNativePetConstruction(4);heap.writePointer(vector,0,entry);original.field148.field84=vector;
 const shade=createWideBeachLighting(palette()),first=shade(original,9);
 assert.deepEqual(render(first),Array(6).fill(mapped(7)).flat());
 entry.field8=Uint8Array.from([11,0,0,0,6,8,8,8,8,8,8]);
 const changed=shade(original,9);assert.notEqual(changed,first);assert.deepEqual(render(changed),Array(6).fill(mapped(8)).flat());
 entry.field18=entry.field18.slice();assert.notEqual(shade(original,9),changed);
 const other=palette();other.set([40,50,60,255],8*4);
 assert.deepEqual(render(createWideBeachLighting(other)(original,9)),Array(6).fill([60,50,40]).flat());
 assert.equal(shade(original,10),original);
 for(const mode of[2,3,5]){const film=picture(mode,[]);assert.equal(shade(film,9),film);}
 heap.hostServices.freeNativePetConstruction(vector);
});


test('portrait lighting interpolates authored deltas without quantizing colours and follows rebuilt DIBs',()=>{
 const native=new Uint8Array(1024),authored=new Uint8Array(1024);
 for(let i=0;i<256;i++){native.set([100,110,120,0],i*4);authored.set([100,80,60,255],i*4);}
 const shade=createWidePaletteBitmapLighting(authored,native),source=Uint8Array.from([101,112,123,102,113,124,100,110,120,101,112,123,102,113,124,100,110,120]);
 const bitmap={fieldc:2,field112:0,field11c:{field0:1,field4:6,field8:24,fieldc:source,field20:1}},before=source.slice();
 const shown=shade(bitmap),expected=[61,82,103,62,83,104,60,80,100,61,82,103,62,83,104,60,80,100];
 assert.deepEqual([...shown.field11c.fieldc],expected);assert.deepEqual(render(shown),expected);
 assert.deepEqual(source,before);assert.equal(shade(bitmap),shown);assert.equal(shown.field11c.field4,6);assert.equal(shown.field11c.field0,1);
 bitmap.field11c.fieldc=source.slice();bitmap.field11c.fieldc[0]=102;
 const replaced=shade(bitmap);assert.notEqual(replaced,shown);assert.equal(replaced.field11c.fieldc[0],62);
 bitmap.field11c.field8=8;assert.equal(shade(bitmap),bitmap);const indexed={fieldc:1};assert.equal(shade(indexed),indexed);
});
