import {installCaseAppearance} from '../../web/petz/browser-case-appearance.js';
import {caseControlColors,caseCameraFrames,paintCaseCamera,paintCaseFace} from '../../web/petz/native-case-control-colors.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {caseButtonOverrides,createCaseButtonColors,hsvToRgb,rgbToHsv} from '../../web/petz/browser-case-text-color.js';

test('one Case palette keeps existing text and background and saves all three colors together',async()=>{
 const values=new Map([['petz.case.buttonTextColor','#ffdd33'],['petz.case.buttonBackgroundColor','#463760']]),applied=[];
 const storage={getItem:key=>values.get(key),setItem:(key,v)=>values.set(key,v)};
 const settings=()=>createCaseButtonColors(storage,colors=>applied.push(colors));
 const initial={text:'#FFDD33',background:'#463760',divider:null};
 assert.deepEqual(settings().value,initial);
 const draft=settings().value;
 draft.divider='#2f0100';
 await settings().set(draft);
 const saved={...initial,divider:'#2F0100'};
 assert.deepEqual(settings().value,saved);
 assert.deepEqual(applied,[saved]);
 const theme=caseControlColors(caseButtonOverrides(saved),{});
 assert.deepEqual(theme.edge,[47,1,0]);
 assert.deepEqual(theme.fill,[70,55,96]);
 assert.deepEqual(theme.glyph,[255,221,51]);
 await settings().set({...saved,background:null});
 assert.deepEqual(settings().value,{...saved,background:null});
 await settings().set({text:null,background:null,divider:null});
 assert.deepEqual(settings().value,{text:null,background:null,divider:null});
 await assert.rejects(settings().set({...saved,text:'#xx0000'}));
});

test('a failed runtime update restores the saved Case colors',async()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const original={text:'#203040',background:null,divider:'#FFDD33'};
 await createCaseButtonColors(storage,()=>{}).set(original);
 const setting=createCaseButtonColors(storage,()=>{throw Error('Game closed');});
 await assert.rejects(setting.set({...original,divider:'#ABCDEF'}),/Game closed/);
 assert.deepEqual(setting.value,original);
 assert.deepEqual(createCaseButtonColors(storage,()=>{}).value,original);
});

test('the wheel and exact RGB entry agree across hue sectors and grayscale',()=>{
 for(const r of [0,1,127,255])for(const g of [0,71,255])for(const b of [0,182,255]){
  const rgb=[r,g,b];assert.deepEqual(hsvToRgb(rgbToHsv(rgb)),rgb);
 }
 assert.equal(rgbToHsv([70,70,70],260).h,260);
 assert.deepEqual(hsvToRgb({h:360,s:1,v:1}),[255,0,0]);
});

test('resetting dividers restores automatic contrast or the original skin edge',()=>{
 const defaults={fill:[11,96,158],edge:[88,194,243],glyph:[255,255,255],disabled:[71,126,158]};
 const colors=palette=>caseControlColors(caseButtonOverrides(palette),defaults);
 assert.deepEqual(colors({divider:'#0033CC'}),{...defaults,edge:[0,51,204]});
 assert.deepEqual(colors({background:'#000000',divider:'#0033CC'}).edge,[0,51,204]);
 assert.deepEqual(colors({background:'#000000',divider:null}).edge,[102,102,102]);
 assert.equal(colors({divider:null}),defaults);
});

test('black Case text on white leaves the original pet badge colors and shading intact',()=>{
 const box={field0:0,field4:0,field8:6,fieldc:5},data=new Uint8Array(90);
 const texture={bitDepth:()=>24,origin:()=>({field0:0,field4:0}),rectangle:()=>box,stride:()=>18,lock:()=>data,unlock(){}};
 const base=[11,96,158],fill=[255,255,255],ink=[0,0,0],theme={fill,glyph:ink,edge:fill,shadow:fill};
 for(let at=0;at<data.length;at+=3)data.set([...base].reverse(),at);
 data.set([238,188,83],42); // Original rounded corner.
 data.set([103,62,6],45); // Shaded blue from a pressed button.
 data.set([128,64,32],48);
 paintCaseFace(texture,{},box,box,theme,null,false,base);
 assert.deepEqual([...data.slice(39,48)],Array(9).fill(255));
 assert.deepEqual([...data.slice(48,51)],[128,64,32]);
});

test('pig and bunny badges use the Case face behind both normal and pressed silhouettes',()=>{
 const box={field0:0,field4:0,field8:9,fieldc:5},data=new Uint8Array(135),palette=new Uint8Array(1024);
 const texture={bitDepth:()=>24,origin:()=>({field0:0,field4:0}),rectangle:()=>box,stride:()=>27,lock:()=>data,unlock(){}};
 const fill=[255,255,255],theme={fill,edge:fill,shadow:fill,glyph:[0,0,0]};
 for(const [i,index] of [140,224,149,147].entries()){
  const shade=[190-i*25,96-i*12,45];
  palette.set(shade,index*4);
  data.set(shade,63+i*3);
 }
 data.set([220,120,235],75);
 paintCaseFace(texture,{},box,box,theme,null,false,[11,96,158],palette);
 assert.deepEqual([...data.slice(63,75)],Array(12).fill(255));
 assert.deepEqual([...data.slice(75,78)],[220,120,235]);
});

test('the camera samples distinct original skin frames at full resolution for both bitmap orientations',()=>{
 for(const bottomUp of [false,true]){
  const bmp=new Uint8Array(54+600*800*3);
  const source=(x,y)=>54+((bottomUp?599-y:y)*800+x)*3;
  // Place details at opposite edges of the two original camera interiors.
  bmp.set([255,255,255],source(690,343));bmp.set([255,255,255],source(532,532));
  const frames=caseCameraFrames(bmp,bottomUp);
  const box={field0:0,field4:0,field8:23,fieldc:24},pixels=new Uint8Array(23*24*3);
  const textures={bitDepth:()=>24,origin:()=>({field0:0,field4:0}),rectangle:()=>box,stride:()=>69,lock:()=>pixels,unlock(){}};
  for(const [state,x,y] of [[0,2,3],[1,20,20]]){
   pixels.fill(0);paintCaseCamera(textures,{},box,box,frames[state],[0,0,0],{fill:[3,4,5],glyph:[190,80,40]});
   const at=((23-y)*23+x)*3;
   assert.deepEqual([...pixels.subarray(at,at+3)],[40,80,190]);
  }
 }
});

test('camera ink has equal side margins between the upright toolbar dividers',()=>{
 const cell={field0:0,field4:0,field8:22,fieldc:24},pixels=new Uint8Array(22*24*3);
 const textures={bitDepth:()=>24,origin:()=>({field0:0,field4:0}),rectangle:()=>cell,stride:()=>66,lock:()=>pixels,unlock(){}};
 const camera=new Uint8Array(19*18*3);
 for(let y=1;y<17;y++)camera.fill(255,(19*y+1)*3,(19*y+18)*3);
 paintCaseCamera(textures,{},cell,cell,camera,[0,0,0],{fill:[0,0,0],glyph:[255,255,255]});
 const row=pixels.subarray(12*66,13*66);
 assert.equal(row.indexOf(255),3*3);
 assert.equal(row.lastIndexOf(255),20*3-1);
});

test('the Case picker lists bundled skins and live color changes refresh the search field',()=>{
 let refreshes=0;
 const world={nativeCaseSearch:{refreshColors(){refreshes++;}}};
 const files=['Skinz/Travel.bmp','Skinz/Mythos Case.bmp','Resource/Wallpaper/Logo.bmp'].map(name=>({path:'C:/Petz/'+name}));
 const appearance=installCaseAppearance(world,files,{text:'#123456'});
 assert.deepEqual(appearance.originalSkins,['Default','Travel','Mythos Case'].map(label=>({label,path:'C:\\Petz\\Skinz\\'+label+'.bmp'})));
 assert.deepEqual(world.nativeCaseTextRgb,[18,52,86]);
 assert.equal(refreshes,0);
 appearance.setCaseButtonColors({divider:'#8899AA'});
 assert.equal(refreshes,1);
 assert.equal(world.nativeCaseTextRgb,null);
 assert.deepEqual(world.nativeCaseDividerRgb,[136,153,170]);
 // A filtered Case still has a native view when the search field is disabled.
 world.nativeCaseSearch={view:()=>null};
 appearance.setCaseButtonColors({divider:'#123456'});
 assert.deepEqual(world.nativeCaseDividerRgb,[18,52,86]);
});
