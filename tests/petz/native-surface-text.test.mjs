import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeSurfaceText} from '../../web/petz/native-surface-text.js';

const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
const ansi=(s,capacity=64)=>{const b=new Uint8Array(capacity);b.set([...s].map(c=>c.charCodeAt(0)));return b;};
function fixture(screen=false){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(0xac),views=createNativeHeapRecordViews(heap,raw),surface=views.record(0,0xac),events=[],bitmap={},dc={},screenDC={},palette=new Uint8Array(1024);
 surface.flag4=screen?1:0;surface.fieldc=11;surface.field10=-3;surface.field9c=bitmap;
 palette.set([0x12,0x34,0x56,0],245*4);palette.set([3,2,1,0],4*4);
 let mapMode=7,selectedFont={stock:true},selectedBitmap={stock:true};
 const world={...heap.hostServices,global6626b8:dc,global6626b0:screenDC,global662cd8:palette,getShlGlobals:()=>({field298:24}),getNativeSurfaceTextStackBytes:n=>new Uint8Array(n).fill(0xa5),
  createFontA:(...args)=>{const font={font:true,args};events.push(['font',font]);return font;},
  selectObject:(context,object)=>{events.push(['select',context,object]);if(object===bitmap||object===selectedBitmap){const old=selectedBitmap;selectedBitmap=object;return old;}const old=selectedFont;selectedFont=object;return old;},
  deleteObject:object=>events.push(['delete',object]),
  getTextExtentPoint32A:(context,text,count,out)=>{events.push(['extent',context,Buffer.from(text.subarray(0,count)).toString('latin1')]);out.field0=count*(selectedFont.args?.[0]===12?3:5);out.field4=selectedFont.args?.[0]??10;return 1;},
  setMapMode:(context,value)=>{events.push(['map',context,value]);const old=mapMode;mapMode=value;return old;},
  setTextColor:(context,value)=>events.push(['fg',context,value]),setBkColor:(context,value)=>events.push(['bg',context,value]),getBkMode:()=>2,setBkMode:(context,value)=>events.push(['bk',context,value]),
  drawTextA:(context,text,count,bounds,flags)=>events.push(['draw',context,Buffer.from(text.subarray(0,text.indexOf(0))).toString('latin1'),count,rect(bounds.field0,bounds.field4,bounds.field8,bounds.fieldc),flags])};
 return{heap,world,surface,bitmap,dc,screenDC,palette,events,api:createNativeSurfaceText(world)};
}

test('native font selectors preserve original faces, cell heights, weight and raw italic bit',()=>{
 const f=fixture();for(const [size,height,face] of [[0,12,'SmallFonts'],[1,10,'MS Sans Serif'],[2,15,'MS Sans Serif'],[3,28,'Times New Roman'],[-16,16,'MS Sans Serif'],[-17,17,'Times New Roman']])assert.deepEqual(f.api.createFont(3,size).args,[height,0,0,0,700,2,0,0,0,0,0,0,0,face]);
 assert.equal(f.api.createFont(0,1).args[4],400);assert.throws(()=>f.api.createFont(0,4),/font size selector/);
});

test('measurement uses live DC with captured selection import and writes native output after deleting font',()=>{
 for(const screen of [false,true]){const f=fixture(screen),next={},output=rect(1,2,3,4),select=f.world.selectObject;let calls=0;
  f.world.selectObject=(...args)=>{calls++;const old=select(...args);if(calls===1){f.world[screen?'global6626b0':'global6626b8']=next;f.world.selectObject=()=>assert.fail('selection import was captured');}return old;};
  f.world.deleteObject=font=>{assert.deepEqual(output,rect(1,2,3,4));f.events.push(['delete',font]);};
  assert.equal(f.api.measure(f.surface,output,ansi('Pick A Pet'),1,1),output);assert.deepEqual(output,rect(0,0,50,10));
  assert.deepEqual(f.events.filter(e=>e[0]==='select').map(e=>e[1]),[screen?f.screenDC:f.dc,next]);assert.equal(f.events.find(e=>e[0]==='extent')[1],next);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});

test('ignored extent failure preserves actual uninitialized SIZE bytes instead of fabricated zero bounds',()=>{
 const f=fixture();f.world.getTextExtentPoint32A=()=>0;assert.deepEqual(f.api.measure(f.surface,{},ansi('name'),1,1),rect(0,0,-1515870811,-1515870811));
});

test('fit replaces large font with native size0 and preserves original ellipsis edge cases',()=>{
 for(const [width,expected,offset,fonts] of [[30,'abcdef',0,1],[20,'abcdef',2,2],[12,'ab..',2,2],[1,'abcdef..',2,2]]){
  const f=fixture(),text=ansi('abcdef'),cell={value:f.api.createFont(1,1)};f.world.selectObject(f.dc,cell.value);assert.equal(f.api.fit(f.surface,f.dc,cell,1,text,width),offset);assert.equal(Buffer.from(text.subarray(0,text.indexOf(0))).toString('latin1'),expected);assert.equal(f.events.filter(e=>e[0]==='font').length,fonts);assert.equal(f.events.at(-1)[2],7);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});

test('memory text translates bounds, uses captured palette/colors, restores selections and deletes replacement font',()=>{
 const f=fixture(),text=ansi('abcdef'),bounds=rect(1,2,40,20),select=f.world.selectObject,fg=f.world.setTextColor;
 f.world.selectObject=(...args)=>{const result=select(...args);f.world.selectObject=()=>assert.fail('memory selection import was captured');return result;};
 f.world.setTextColor=(...args)=>{fg(...args);f.world.setTextColor=()=>assert.fail('text color import was captured');};
 // Avoid fit here: it owns its own, separately captured SelectObject import.
 f.api.draw(f.surface,text,bounds,245,-1,1|8,1,0);
 assert.deepEqual(f.events.find(e=>e[0]==='draw'),['draw',f.dc,'abcdef',-1,rect(12,-1,51,17),1]);assert.deepEqual(bounds,rect(1,2,40,20));
 assert.deepEqual(f.events.filter(e=>e[0]==='fg').map(e=>e[2]),[0x123456,0xffffff]);assert.deepEqual(f.events.filter(e=>e[0]==='bg').map(e=>e[2]),[0]);assert.deepEqual(f.events.filter(e=>e[0]==='bk').map(e=>e[2]),[1,2]);assert.equal(f.events.at(-1)[0],'delete');assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('custom Case ink keeps all RGB channels and restores the drawing context',()=>{
 const f=fixture();
 f.api.draw(f.surface,ansi('Go To'),rect(1,2,40,20),[0,127,231],-1,1,2,0);
 assert.deepEqual(f.events.filter(e=>e[0]==='fg').map(e=>e[2]),[0xe77f00,0xffffff]);
});

test('screen text fitting shifts vertically and indexed colors carry PALETTERGB while bitmap remains unselected',()=>{
 const f=fixture(true);f.world.getShlGlobals=()=>({field298:8});f.api.draw(f.surface,ansi('abcdef'),rect(0,0,20,20),245,4,1|16,1,12);
 assert.deepEqual(f.events.find(e=>e[0]==='draw'),['draw',f.screenDC,'ab..',-1,rect(11,-1,31,19),2]);assert.deepEqual(f.events.filter(e=>e[0]==='fg').map(e=>e[2]),[0x2123456,0x2ffffff]);assert.deepEqual(f.events.filter(e=>e[0]==='bg').map(e=>e[2]),[0x2030201,0x2000000]);assert.equal(f.events.filter(e=>e[0]==='bk').length,0);assert.ok(!f.events.some(e=>e[0]==='select'&&e[2]===f.bitmap));assert.equal(f.events.filter(e=>e[0]==='delete').length,2);
});

test('font failure reports source line and reloads native error; host interruptions retain reached scratch',()=>{
 for(const operation of ['measure','draw','fit']){const f=fixture(),state={};f.world.createFontA=()=>null;f.world.getRawMemoryErrorState=()=>state;f.world.reportRawMemoryDiagnostic=(format,file,line,code)=>{assert.deepEqual([format,file,line,code],[0x63ac58,0x63e49c,{measure:0x6b2,draw:0x65a,fit:0x61a}[operation],2]);assert.equal(state.parameter,'CreateFont');state.code=9;};
  assert.throws(()=>operation==='measure'?f.api.measure(f.surface,{},ansi('text'),1,1):operation==='draw'?f.api.draw(f.surface,ansi('text'),rect(0,0,20,20),245,-1,1,1,0):f.api.fit(f.surface,f.dc,{value:{}},1,ansi('text'),1),e=>e.nativeCode===9);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.events.filter(e=>e[0]==='delete').length,0);
 }
 const f=fixture();f.world.createFontA=()=>{throw Error('host interrupted');};assert.throws(()=>f.api.measure(f.surface,{},ansi('text'),1,1),/host interrupted/);assert.equal(f.heap.stackDiagnostics().frames,1);
});
