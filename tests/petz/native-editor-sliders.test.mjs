import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeMenuStrings} from '../../web/petz/native-menu-strings.js';
import {createNativeEditorSliders,NATIVE_EDITOR_SLIDER_DIALOG,NATIVE_EDITOR_SLIDER_TRACKBAR,NATIVE_EDITOR_MENU_WINDOW_SEARCH} from '../../web/petz/native-editor-sliders.js';

// Real heap and menu strings; Win32 calls are recorded doubles.
const OLD={proc:'old'},W={editor:{hwnd:'editor'},menu:{hwnd:'menu'},slider:{hwnd:'slider'}};
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[],statics=new Map(),module={};
 const ansi=t=>{const p=heap.hostServices.allocateNativePetConstruction(t.length+1);heap.bytes(p).set([...t].map(c=>c.charCodeAt(0)).concat(0));return p;},text=p=>{const b=heap.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const world={...heap.hostServices,getShlGlobals:()=>({field518:'exe',field290:800,field294:600}),getNativeEditorSlidersStackBytes:(_o,n)=>new Uint8Array(n),
  getNativeEditorModuleStaticBytes:(_m,rva,n)=>{if(!statics.has(rva)){const b=heap.registerStaticStorage(new Uint8Array(8));if(rva===0x24e74)b.set([0x3a,0]);statics.set(rva,b);}return heap.bytes(statics.get(rva),0,n);}};
 const area=world.allocateNativePetConstruction(0x1020),views=createNativeHeapRecordViews(heap,area);for(const o of[0,0xf58,0xf60,0xf74,0xf7c,0xf80,0xf84,0xfec])views.pointers.add(o);const a=views.record(0,0x1020);a.field0={module};world.global66a800=a;
 const strings=createNativeMenuStrings(world),labels=views.record(0xfec,12);strings.ensure(labels,4);for(let i=0;i<4;i++)strings.row(labels.field0,i).field0=ansi(['Slow','Medium','Fast','Fastest'][i]);labels.field4=4;
 a.fieldf84=ansi('');a.fieldf60=W.editor;const path=world.allocateNativePetConstruction(0x3d34);a.fieldf74=path;
 const i32=(p,o)=>{const b=heap.bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},seti32=(p,o,x)=>{const b=heap.bytes(p,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,x,true);};seti32(path,0x3cc0,50);
 return{heap,world,calls,area:a,a,path,text,i32};}
test('WM_MENUSELECT on Travel Speed (16c5f -> 100159c0) opens dialog 0xe0 beside the menu window at the row and the slider shows and sets +3cc0',()=>{
 const f=fixture(),{world,calls,a}=f,rows=[0x4ee8,0x4ee9,0,0x4eea];
 Object.assign(world,{getMenuItemInfoA:(m,id,byPos,raw)=>{const d=new DataView(raw.buffer,raw.byteOffset,0x2c),mask=d.getUint32(4,true);if(mask&1)d.setUint32(12,0,true);if(mask&0x10){const p=f.heap.readPointer(raw,36);f.heap.bytes(p).set([...'Travel Speed'].map(c=>c.charCodeAt(0)).concat(0));}return 1;},
  destroyWindow:h=>calls.push(['destroy',h]),createDialogParamA:(...args)=>{calls.push(['create',...args]);return W.slider;},getMenuItemCount:()=>rows.length,getMenuItemID:(m,i)=>rows[i],getSystemMetrics:i=>({15:22,6:1})[i],
  getWindowThreadProcessId:(h,out)=>{out?.set?.([7,0,0,0]);return 9;},enumWindows:(cb,flag)=>{calls.push(['enum',cb,flag]);createNativeEditorSliders(world).search(W.menu,flag);return 1;},getWindowTextA:(h,out)=>{out[0]=0;return 0;},getParent:()=>null,
  getWindowRect:(h,out)=>{const d=new DataView(out.buffer,out.byteOffset,16);[[300,100,420,220],[0,0,250,60]][h===W.menu?0:1].forEach((n,i)=>d.setInt32(i*4,n,true));return 1;},setWindowPos:(...args)=>calls.push(['pos',...args])});
 createNativeEditorSliders(world).menuSelect(f.area,W.editor,0x80804eea,'menu');
 assert.deepEqual(calls.filter(c=>c[0]==='create'),[['create','exe',0xe0,W.editor,NATIVE_EDITOR_SLIDER_DIALOG,0]]);assert.deepEqual(calls.filter(c=>c[0]==='enum'),[['enum',NATIVE_EDITOR_MENU_WINDOW_SEARCH,1]]);
 // x: the menu's right less 2 * SM_CXBORDER; y: (22 - 2) * row 3 - 10 + top.
 assert.deepEqual(calls.at(-1),['pos',W.slider,0,420-2,100+60-10,0,0,0x255]);assert.equal(f.text(a.fieldf84),'Travel Speed');
 // 10017250: WM_INITDIALOG subclasses the trackbar, sets its range, position and tick frequency, and shows the label and row text.
 const sent=[],texts=[];Object.assign(world,{getDlgItem:()=>'track',getWindowLongA:()=>OLD,setWindowLongA:(...args)=>calls.push(['long',...args]),sendDlgItemMessageA:(h,id,m,wp,lp)=>{sent.push([id,m,wp,lp]);return m===0x400?99:0;},setDlgItemTextA:(h,id,p)=>texts.push([id,f.text(p)])});
 const s=createNativeEditorSliders(world);s.procedure('slider',0x110,0,0);
 assert.deepEqual(sent,[[0x4de,0x406,1,0x640000],[0x4de,0x405,1,50],[0x4de,0x414,0x14,0]]);assert.deepEqual(texts,[[0x4f2,'Medium'],[0x4f1,'Travel Speed:']]);assert.equal(f.text(a.fieldf84),'');
 assert.deepEqual(calls.filter(c=>c[0]==='long'),[['long','track',-4,NATIVE_EDITOR_SLIDER_TRACKBAR]]);
 s.procedure('slider',0x114,5,'track');assert.equal(f.i32(f.path,0x3cc0),99);assert.deepEqual(texts.at(-1),[0x4f2,'Fastest']); //(4 * 99) / 101 = 3
 world.callWindowProcA=(...args)=>{calls.push(['proc',...args]);return 0;};s.trackbar('track',0x202,0,0);assert.equal(f.heap.bytes(f.area,0xf5c,1)[0],1);assert.deepEqual(calls.at(-1),['proc',OLD,'track',0x202,0,0]);
 s.procedure('slider',0x202,0,0);assert.deepEqual(calls.at(-1),['destroy','slider']);assert.equal(a.fieldf58,null);});
test('a grayed row opens nothing; the search takes only a window without text and parent of the Editor thread and process',()=>{
 const f=fixture(),{world,calls}=f;world.getMenuItemInfoA=(m,id,b,raw)=>{new DataView(raw.buffer,raw.byteOffset,0x2c).setUint32(12,3,true);return 1;};world.createDialogParamA=()=>calls.push('create');
 createNativeEditorSliders(world).menuSelect(f.area,W.editor,0x4eea,'menu');assert.deepEqual(calls,[]);
 const s=createNativeEditorSliders(world),h=n=>({hwnd:n}),titled=h('titled'),child=h('child'),other=h('other');Object.assign(world,{getWindowTextA:(w,out)=>{out[0]=w===titled?65:0;return 0;},getParent:w=>w===child?h('owner'):null,getWindowThreadProcessId:(w,out)=>{out.set([w===other?2:0,0,0,0]);return 0;}});
 assert.equal(s.search(titled,1),1);assert.equal(s.search(child,1),1);assert.equal(s.search(other,0),1);assert.equal(s.search(child,0),0);});
test('a slider that would leave the screen flips to the menu left; the move up adds the screen height less its height (an original bug)',()=>{const f=fixture(),{world,calls}=f;
 Object.assign(world,{getMenuItemInfoA:(m,id,b,raw)=>1,destroyWindow:()=>1,createDialogParamA:()=>W.slider,getMenuItemCount:()=>1,getMenuItemID:()=>0x4eea,getSystemMetrics:i=>({15:22,6:1})[i],getWindowThreadProcessId:()=>9,enumWindows:(cb,flag)=>{createNativeEditorSliders(world).search(W.menu,flag);return 1;},getWindowTextA:(h,out)=>{out[0]=0;return 0;},getParent:()=>null,
  getWindowRect:(h,out)=>{const d=new DataView(out.buffer,out.byteOffset,16);[[600,580,700,700],[0,0,250,60]][h===W.menu?0:1].forEach((n,i)=>d.setInt32(i*4,n,true));return 1;},setWindowPos:(...args)=>calls.push(args)});
 createNativeEditorSliders(world).menuSelect(f.area,W.editor,0x4eea,'menu');assert.deepEqual(calls.at(-1),[W.slider,0,600-250+2,570+(600-60),0,0,0x255]);});
