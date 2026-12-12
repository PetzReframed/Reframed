import {caseCameraFrames,paintCaseCamera,paintCaseFace} from '../../web/petz/native-case-control-colors.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {caseTextRgb,createCaseTextColorSetting,hsvToRgb,rgbToHsv} from '../../web/petz/browser-case-text-color.js';

test('the chosen Case color survives a reload and Default restores native ink',async()=>{
 const values=new Map(),applied=[];
 const storage={getItem:key=>values.get(key),setItem:(key,v)=>values.set(key,v),removeItem:key=>values.delete(key)};
 const settings=()=>createCaseTextColorSetting(storage,color=>applied.push(color));
 assert.equal(settings().value,null);
 await settings().set('#2f0100');
 assert.equal(settings().value,'#2F0100');
 assert.deepEqual(caseTextRgb(settings().value),[47,1,0]);
 await settings().set(null);
 assert.equal(settings().value,null);
 assert.deepEqual(applied,['#2F0100',null]);
 await assert.rejects(settings().set('#xx0000'));
});

test('a failed runtime update restores the saved Case color',async()=>{
 const values=new Map();
 const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 await createCaseTextColorSetting(storage,()=>{}).set('#203040');
 const setting=createCaseTextColorSetting(storage,()=>{throw Error('Game closed');});
 await assert.rejects(setting.set('#ABCDEF'),/Game closed/);
 assert.equal(setting.value,'#203040');
 assert.equal(createCaseTextColorSetting(storage,()=>{}).value,'#203040');
});

test('the wheel and exact RGB entry agree across hue sectors and grayscale',()=>{
 for(const r of [0,1,127,255])for(const g of [0,71,255])for(const b of [0,182,255]){
  const rgb=[r,g,b];assert.deepEqual(hsvToRgb(rgbToHsv(rgb)),rgb);
 }
 assert.equal(rgbToHsv([70,70,70],260).h,260);
 assert.deepEqual(hsvToRgb({h:360,s:1,v:1}),[255,0,0]);
});

test('Case background and foreground persist and reset independently',async()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const setting=background=>createCaseTextColorSetting(storage,()=>{},background);
 await setting(false).set('#FFDD33');await setting(true).set('#463760');
 assert.equal(setting(false).value,'#FFDD33');assert.equal(setting(true).value,'#463760');
 await setting(true).set(null);assert.equal(setting(false).value,'#FFDD33');assert.equal(setting(true).value,null);
});

test('a pet badge keeps its shape and shading when its ink and background change',()=>{
 const box={field0:0,field4:0,field8:6,fieldc:5},data=new Uint8Array(90);
 const texture={bitDepth:()=>24,origin:()=>({field0:0,field4:0}),rectangle:()=>box,stride:()=>18,lock:()=>data,unlock(){}};
 const base=[11,96,158],fill=[121,32,65],ink=[250,160,30],theme={fill,glyph:ink,edge:fill,shadow:fill};
 for(let at=0;at<data.length;at+=3)data.set([...base].reverse(),at);
 data.set([128,64,32],42);
 paintCaseFace(texture,{},box,box,theme,null,false,base,ink);
 assert.deepEqual([...data.slice(39,42)],[65,32,121]);
 assert.deepEqual([...data.slice(42,45)],[15,80,125]);
});

test('the camera samples distinct original skin frames at full resolution for both bitmap orientations',()=>{
 for(const bottomUp of [false,true]){
  const bmp=new Uint8Array(54+600*800*3);
  const source=(x,y)=>54+((bottomUp?599-y:y)*800+x)*3;
  // Place details at opposite edges of the two original camera interiors.
  bmp.set([0,80,240],source(690,343));bmp.set([240,80,0],source(532,532));
  const frames=caseCameraFrames(bmp,bottomUp);
  const box={field0:0,field4:0,field8:23,fieldc:24},pixels=new Uint8Array(23*24*3);
  const textures={bitDepth:()=>24,origin:()=>({field0:0,field4:0}),rectangle:()=>box,stride:()=>69,lock:()=>pixels,unlock(){}};
  for(const [state,x,y,expected] of [[0,2,3,[0,160,255]],[1,20,20,[255,160,0]]]){
   pixels.fill(0);paintCaseCamera(textures,{},box,box,frames[state],[0,0,0],{},false);
   const at=((23-y)*23+x)*3;
   assert.deepEqual([...pixels.subarray(at,at+3)],expected);
  }
 }
});
