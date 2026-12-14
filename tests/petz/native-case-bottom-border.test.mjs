import test from 'node:test';import assert from 'node:assert/strict';
import {caseSkinRaster,setupCaseSkin as setup} from './fixtures/case-skin-raster.mjs';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';

import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseSlots} from '../../web/petz/native-case-slots.js';
import {createNativeCaseGeometry} from '../../web/petz/native-case-geometry.js';
import {createNativeCaseDrawing} from '../../web/petz/native-case-drawing.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
test('Medium and large Case buttons cover both skin faces on one grid',async()=>{
  const {bmp,palette}=await caseSkinRaster(),skin=Uint8Array.from(bmp);
  // Extend only the medium face on the right and only the large face on the left.
  const at=(x,y)=>54+((599-y)*800+x)*3;
  skin.copyWithin(at(132,404),at(131,404),at(132,404));
  skin.copyWithin(at(295,119),at(296,119),at(297,119));
  const f=await setup({bmp:skin,palette});
  assert.ok(f.api.load(f.strip,'C:\\Petz\\Skinz\\Default.bmp'));
  const panel={left:20,top:44,right:107,bottom:114};
  assert.deepEqual(f.strip.toolbarOpenings.slice(0,2),[panel,panel]);
});

for(const custom of [false,true])for(const size of [0,1,2])test('Case panel borders and dirty repaint, '+(custom?'custom':'stock')+' skin, size '+size,async()=>{
  const path=custom?'C:\\Uploads\\Case.bmp':'C:\\Petz\\Skinz\\Default.bmp';
  const f=await setup(caseSkinRaster(),path);assert.equal(f.api.load(f.strip,path),true);
  const w=f.world,width=400,height=300,pixels=new Uint8Array(width*height*3),surface={};
  Object.assign(w,{nextRandom:()=>0,getNativeCaseGeometryStackBytes:n=>new Uint8Array(n),getNativeCaseDrawingStackBytes:(_a,n)=>new Uint8Array(n),getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:width,fieldc:height}),getNativeTextureStride:()=>width*3,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels(){},castNativeTextureSpriteSurface:s=>s,global6626a8:null,getPaletteEntries(){},translateNativeCaseLabel47b0a0(){},measureNativeCaseText4405d0:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:1,fieldc:1}),drawNativeCaseText440040(){}});
  const a=createNativeCaseConstruction(w).construct(w.allocateNativePetConstruction(0x43bc)),s=a.execution,v=createNativeHeapRecordViews(f.heap,a),frames=createNativeFilmstripFrames(w);
  s.field3c24=f.strip;s.field3c60=size;f.strip.field112=frames.find(f.strip,['SizeAA','SizeBA','SizeCA'][size]);
  const source=frames.rectangle(f.strip,{},f.strip.field112),bounds=v.record(0x140,16);
  Object.assign(bounds,{field0:20,field4:20,field8:20+source.field8-source.field0,fieldc:20+source.fieldc-source.field4});
  s.field3dc4=null;s.field3678=null;s.field3e10=0;s.field3e00=0;s.field3dcc=0;s.field3430.flag8=0;s.flag43a8=0;
  createNativeCaseGeometry(w).update(a,1);
  for(let i=0;i<10;i++)s['flag'+(0x3e30+i).toString(16)]=(size===2?[2,4,6]:[0,1,2,3,5,6]).includes(i)?1:0;
  const labels=[];
  w.nativeCaseTextRgb=[43,105,207];
  w.nativeCaseDividerRgb=[125,220,203];
  w.drawNativeCaseText440040=(_surface,text,_bounds,color)=>labels.push([String.fromCharCode(...text.slice(0,text.indexOf(0))),color]);
  createNativeCaseDrawing(w).draw(a,bounds,bounds,surface,0);
  if(size===2){
   assert.deepEqual(labels,[['Go To',w.nativeCaseTextRgb]]);
   const cells=()=>[4,2,6].map(i=>{const r=v.record(0x3c74+i*16,16);return [r.field0,r.field4,r.field8,r.fieldc];});
   const slots=[[58,35,104,58],[104,35,129,58],[129,35,148,58]];
   assert.deepEqual(cells(),slots);
   w.nativeCaseBackgroundRgb=[74,45,62];
   s.field3d44=s.field3d4c=s.field3d54=1;
   createNativeCaseGeometry(w).update(a,1);assert.deepEqual(cells(),slots);
   createNativeCaseDrawing(w).draw(a,bounds,bounds,surface,0);
   const pixel=(x,y)=>[...pixels.subarray(((height-1-y)*width+x)*3,((height-1-y)*width+x)*3+3)];
   for(const [left,top,right,bottom] of slots){
    for(let y=top;y<bottom;y++)assert.deepEqual(pixel(left,y),[203,220,125]);
    assert.deepEqual(pixel(right-2,bottom-2),[47,34,56]);
   }
   const pressed=pixels.slice();
   createNativeCaseDrawing(w).draw(a,{field0:110,field4:40,field8:114,fieldc:45},bounds,surface,0);
   assert.deepEqual(pressed,pixels);
   return;
  }
  assert.deepEqual(labels,[['Pick A Pet',w.nativeCaseTextRgb],['Pick A Pet',w.nativeCaseTextRgb],['Go To',w.nativeCaseTextRgb]]);
  const bottom=v.record(0x3c84,16).fieldc,read=(x,y)=>Array.from(pixels.subarray(((height-1-y)*width+x)*3,((height-1-y)*width+x)*3+3));
  const yellow=read(70,134);
  for(let y=bottom;y<bottom+4;y++)for(let x=30;x<138;x++)assert.deepEqual(read(x,y),yellow,'old row strip or unintended paint below border at '+x+','+y);
  w.nativeCaseBackgroundRgb=[74,45,62];
  createNativeCaseDrawing(w).draw(a,bounds,bounds,surface,0);
  const face=[62,45,74],ink=[207,105,43];
  for(const pressed of [0,1]){
   s.field3d44=pressed;s.field3d50=pressed;s.field3d54=2+pressed;
   createNativeCaseDrawing(w).draw(a,bounds,bounds,surface,0);
   for(const i of [5,6]){
    const cell=v.record(0x3c74+i*16,16),xs=[],ys=[];
    for(let y=cell.field4;y<cell.fieldc;y++)for(let x=cell.field0;x<cell.field8;x++){
     if(!read(x,y).every((n,k)=>n===ink[k]))continue;
     assert.ok(x>cell.field0&&x<cell.field8-1&&y>cell.field4+1&&y<cell.fieldc-2);
     xs.push(x);ys.push(y);
    }
    assert.equal(xs.length,25,'complete button glyph '+i);
    const left=Math.min(...xs)-cell.field0-1,right=cell.field8-Number(i===5)-Math.max(...xs)-1;
    const top=Math.min(...ys)-cell.field4-1,bottom=cell.fieldc-Math.max(...ys)-1;
    assert.ok(Math.abs(left-right)<=1&&Math.abs(top-bottom)<=1,'centered between the visible dividers');
   }
  }
  assert.deepEqual(read(v.record(0x3c74,16).field0+3,v.record(0x3c74,16).field4+4),face);
  const full=pixels.slice();
  createNativeCaseDrawing(w).draw(a,{field0:31,field4:70,field8:35,fieldc:74},bounds,surface,0);
  assert.deepEqual(pixels,full,'partial native body repaint restores identical joined grid and leaves lower body unchanged');
  // The normal body bakes its blue panel from row 44; the open body from row 45. Nothing of it may show over the block.
  const top=v.record(0x3ca4,16).field4,left=v.record(0x3ca4,16).field0,right=v.record(0x3cc4,16).field8,edge=[203,220,125];
  for(let x=left;x<right;x++){assert.deepEqual(read(x,top),edge,'joined top border at '+x);for(let y=top-4;y<top;y++){const[blue,,red]=read(x,y);assert.ok(red>blue+60,'old panel row above border at '+x+','+y);}}
  assert.equal(top-bounds.field4,44);
  assert.equal(right-left,85);
  if(custom)assert.equal(left-bounds.field0,21);
  // Occupied selector rows are two joined cells: icon and editable pet label.
  // Exercise the real skin/raster path, not a hand-built grid input.
  w.invokeNativeCaseButtonTargetVirtual=()=>0;
  for(let i=0;i<2;i++){
   const pet=w.allocateNativePetConstruction(0x3800);pet.field4b64={flag5bbb0:i};
   f.heap.bytes(pet,0x3696,5).set([80,101,116,48+i,0]);f.heap.writePointer(a,0x3da4+i*16,pet);
  }
  createNativeCaseGeometry(w).update(a,1);
  createNativeCaseDrawing(w).draw(a,bounds,bounds,surface,0);
  for(let i=0;i<2;i++){
   const row=v.record(0x3c74+i*16,16),icon=v.record(0x3c74+(i+8)*16,16);
   assert.equal(icon.field8,row.field0,'icon and label cells meet');
   for(let y=row.field4;y<row.fieldc;y++)assert.deepEqual(read(row.field0,y),edge,'continuous icon/name divider '+size+' row '+i+' y '+y);
   for(let x=icon.field0;x<row.field8;x++)assert.deepEqual(read(x,row.field4),edge,'joined selector top '+x);
  }
  const occupied=pixels.slice();
  createNativeCaseDrawing(w).draw(a,{field0:left+20,field4:top+25,field8:left+24,fieldc:top+28},bounds,surface,0);
  assert.deepEqual(pixels,occupied,'dirty subrect retains complete occupied selector borders');
  const badges=()=>[8,9].map(i=>{
   const r=v.record(0x3c74+i*16,16),out=[];
   for(let y=r.field4;y<r.fieldc;y++)for(let x=r.field0;x<r.field8;x++)out.push(...read(x,y));
   return out;
  });
  const original=badges();
  w.nativeCaseTextRgb=[0,0,0];
  createNativeCaseDrawing(w).draw(a,bounds,bounds,surface,0);
  assert.deepEqual(badges(),original,'changing label ink must leave both species icons intact');

  w.nativeCaseSlots=createNativeCaseSlots(w,4);
  const toolbarArrow=v.record(0x3cc4,16);
  for(const pressed of [0,1]){
   s.field3d50=pressed;
   createNativeCaseGeometry(w).update(a,1);
   createNativeCaseDrawing(w).draw(a,bounds,bounds,surface,0);
   for(const step of [-1,1]){
    const arrow=w.nativeCaseSlots.arrow(s,step);
    assert.equal(arrow.field0,toolbarArrow.field0,'all three arrow hit areas share the left edge');
    assert.equal(arrow.field8,toolbarArrow.field8);
   }
   for(let y=top;y<bottom;y++)assert.deepEqual(read(toolbarArrow.field0,y),edge,'continuous arrow column divider');
  }
});
