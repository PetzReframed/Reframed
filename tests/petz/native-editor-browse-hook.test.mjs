import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeEditorGlobals} from '../../web/petz/native-editor-globals.js';
import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeEditorBrowseHook,NATIVE_EDITOR_BROWSE_HOOK} from '../../web/petz/native-editor-browse-hook.js';

// Real heap, Editor globals and hook body; the Open window, the option store, the bitmap checks and GDI are recorded stand-ins.
const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),log=[],texts=new Map(),handles=new Map(),option={value:null};
 const HOOK=Object.freeze({hwnd:'hook'}),OPEN=Object.freeze({hwnd:'open'});
 const state={edit:'',directory:'C:\\Uploads',checked:1,valid:new Set(),dibs:new Map()};
 const world={...heap.hostServices,...createNativeEditorGlobals(heap,module).hostServices,global6658d0:{dataFile:true},
  getNativeEditorBrowseHookStackBytes:(_o,n)=>new Uint8Array(n),getNativeEditorObjectStateStackBytes:(_o,n)=>new Uint8Array(n),getNativeEditorControlInvalidationStackBytes:(_o,n)=>new Uint8Array(n),getNativeIntroBitmapStackBytes:n=>new Uint8Array(n),
  readNativeEditorBrowseOption477e40:(_f,key,out,size,type)=>{log.push(['get',text(heap.bytes(key)),size,type]);if(option.value!==null)out[0]=option.value;return option.value!==null;},
  writeNativeEditorBrowseOption477ab0:(_f,key,value,size,type)=>{log.push(['set',text(heap.bytes(key)),value[0],size,type]);option.value=value[0];},
  readNativeEditorDialogString491360:(out,hwnd,id)=>{const s=hwnd===OPEN&&id===0x480?state.edit:texts.get(id)??'';const p=heap.hostServices.allocateNativePetConstruction(s.length+1);heap.bytes(p).set(ansi(s));if(out.field0)heap.hostServices.freeNativePetConstruction(out.field0);out.field0=p;},
  getParent:hwnd=>{assert.equal(hwnd,HOOK);return OPEN;},getCurrentDirectoryA:(n,out)=>{out.set(ansi(state.directory));return state.directory.length;},
  isDlgButtonChecked:(hwnd,id)=>{assert.deepEqual([hwnd,id],[HOOK,0x4cf]);return state.checked;},checkDlgButton:(hwnd,id,v)=>log.push(['check',id,v]),
  setDlgItemTextA:(hwnd,id,s)=>{texts.set(id,text(heap.bytes(s)));},
  validateNativeEditorBitmap436ef0:(path,show,throwing)=>{log.push(['valid',text(heap.bytes(path)),show,throwing]);return state.valid.has(text(heap.bytes(path)))?0:1;},
  openNativeDib43c990:path=>{const size=state.dibs.get(text(heap.bytes(path)));if(!size)return null;const h={dib:text(heap.bytes(path))};const b=heap.registerStaticStorage(new Uint8Array(40));const d=new DataView(b.buffer,b.byteOffset,40);d.setUint32(0,40,true);d.setInt32(4,size[0],true);d.setInt32(8,size[1],true);d.setUint16(14,8,true);handles.set(h,b);return h;},
  globalLock:h=>handles.get(h),globalUnlock:()=>1,globalFree:h=>{log.push(['free',h.dib]);handles.delete(h);return null;},
  getDlgItem:(hwnd,id)=>({control:id}),getClientRect:(_c,out)=>{out.fill(0);return 1;},getWindowRect:(_c,out)=>{if(out instanceof Uint8Array)out.fill(0);else Object.assign(out,{field0:0,field4:0,field8:40,fieldc:40});return 1;},screenToClient:()=>1,offsetRect:()=>1,invalidateRect:(_h,_r,erase)=>{log.push(['invalidate',Number(erase)]);return 1;}};
 const area=heap.hostServices.allocateNativePetConstruction(0x102c);Object.defineProperty(area,'field0',{value:nativeEditorAreaTables(module).root});
 const v=createNativeHeapRecordViews(heap,area);for(const o of[0xf48,0xf50,0xf54,0x1004,0xf88])v.pointers.add(o);
 const string=s=>{const p=heap.hostServices.allocateNativePetConstruction(s.length+1);heap.bytes(p).set(ansi(s));return p;};
 v.record(0xf48,4).field0=string('');v.record(0x1004,4).field0=string('Choose the bitmaps of the path.');const f88=v.record(0xf88,12);f88.field0=heap.hostServices.allocateNativePetConstruction(0);
 world.global66a800=area;texts.set(0x204e,'%d pixels');texts.set(0x204d,'%d pixels');
 const rows=()=>{const r=[];for(let i=0;i<f88.field4;i++)r.push(text(heap.bytes(heap.readPointer(f88.field0,i*4))));return r;};
 return{heap,world,area,log,texts,state,option,HOOK,OPEN,rows,hook:createNativeEditorBrowseHook(world)};}

test('100170c0 is the hook Browse stores; the edit text splits at quotes as 10014500 reads it',()=>{const f=fixture();assert.equal(NATIVE_EDITOR_BROWSE_HOOK,0x100170c0);
 assert.deepEqual(f.hook.names('a.bmp'),['a.bmp']);assert.deepEqual(f.hook.names('"a.bmp" "b.bmp"'),['a.bmp','b.bmp']);assert.deepEqual(f.hook.names(''),[]);
 assert.deepEqual(f.hook.names('x "a.bmp" "b'),['a.bmp']);assert.deepEqual(f.hook.names('"a'),['"a']);assert.deepEqual(f.hook.names('""'),['']);
 for(const [p,j]of[['C:\\Uploads\\a.jpg',1],['C:\\Uploads\\a.JPEG',1],['C:\\Uploads\\a.jpgx',1],['C:\\Uploads\\a.bmp',0],['C:\\Uploads\\a',0]])assert.equal(f.hook.isJpg(ansi(p)),j,p);});

test('WM_INITDIALOG reads "Playscene Editor Preview BMP" (default 1), keeps the "%d pixels" formats and shows the hint; WM_DESTROY stores the box and frees the preview',()=>{
 const f=fixture(),h=f.heap;assert.equal(f.hook.procedure(f.HOOK,0x110,0,0),0);
 assert.deepEqual(f.log,[['get','Playscene Editor Preview BMP',1,3],['check',0x4cf,1]]);assert.equal(text(h.bytes(h.readPointer(f.area,0xf50))),'%d pixels');
 assert.deepEqual([f.texts.get(0x204e),f.texts.get(0x204d),f.texts.get(0x7c8a)],['','','Choose the bitmaps of the path.']);
 f.option.value=0;f.log.length=0;f.hook.procedure(f.HOOK,0x110,0,0);assert.deepEqual(f.log[1],['check',0x4cf,0]);
 f.state.checked=0;f.log.length=0;assert.equal(f.hook.procedure(f.HOOK,2,0,0),0);assert.deepEqual(f.log,[['set','Playscene Editor Preview BMP',0,1,3]]);assert.equal(h.stackDiagnostics().frames,0);});

test('every WM_NOTIFY rebuilds +f88 from the edit and previews <current directory>\\<edit>; the same path again clears it (an original finding)',()=>{
 const f=fixture(),h=f.heap;f.hook.procedure(f.HOOK,0x110,0,0);f.state.valid.add('C:\\Uploads\\back.bmp');f.state.dibs.set('C:\\Uploads\\back.bmp',[640,480]);
 f.state.edit='back.bmp';f.log.length=0;assert.equal(f.hook.procedure(f.HOOK,0x4e,0,{code:-602}),0);
 assert.deepEqual(f.rows(),['back.bmp']);assert.equal(text(h.bytes(h.readPointer(f.area,0xf48))),'C:\\Uploads\\back.bmp');assert.ok(h.readPointer(f.area,0xf4c));
 assert.deepEqual([f.texts.get(0x204e),f.texts.get(0x204d)],['640 pixels','480 pixels']);assert.deepEqual(f.log,[['valid','C:\\Uploads\\back.bmp',0,0],['invalidate',0]]);
 // WM_PAINT draws the DIB into 0x55f with stretch 2 (the platform's PaintDIBToDlgItemHANDLE, here recorded)
 const drawn=[];Object.assign(f.world,{beginPaint:(hwnd,ps)=>{drawn.push('begin');return{dc:1};},endPaint:()=>drawn.push('end'),fillRect:()=>drawn.push('fill'),getStockObject:()=>0,createCompatibleDC:()=>({}),createNativeIntroDibBitmap43d430:()=>({}),selectObject:()=>null,stretchBlt:()=>{drawn.push('stretch');return 1;},deleteObject:()=>1,deleteDC:()=>1,clientToScreen:()=>1,inflateRect:()=>1,global6626a8:null});
 assert.equal(f.hook.procedure(f.HOOK,0xf,0,0),0);assert.deepEqual(drawn,['begin','fill','stretch','end']);
 // the same choice notified again: path == +f48, so the preview is cleared and freed
 f.log.length=0;f.hook.procedure(f.HOOK,0x4e,0,{code:-606});assert.equal(h.readPointer(f.area,0xf4c),null);assert.deepEqual(f.log,[['invalidate',1],['free','C:\\Uploads\\back.bmp']]);assert.deepEqual([f.texts.get(0x204e),f.texts.get(0x204d)],['','']);
 // the checkbox clears +f48 and previews again; unchecked, nothing is opened
 f.log.length=0;f.hook.procedure(f.HOOK,0x111,0x4cf,{button:1});assert.ok(h.readPointer(f.area,0xf4c));
 f.state.checked=0;f.log.length=0;f.hook.procedure(f.HOOK,0x111,0x4cf,{button:1});assert.equal(h.readPointer(f.area,0xf4c),null);assert.deepEqual(f.log.map(r=>r[0]),['invalidate','free']);
 assert.equal(f.hook.procedure(f.HOOK,0x111,0x4d0,0),0);assert.equal(h.stackDiagnostics().frames,0);});

test('a several-file choice keeps the old rows still named in their order, then the new ones, and previews nothing',()=>{
 const f=fixture();f.hook.procedure(f.HOOK,0x110,0,0);for(const n of['a.bmp','b.bmp','c.bmp'])f.state.valid.add('C:\\Uploads\\'+n);
 f.state.edit='"b.bmp" "a.bmp"';f.hook.procedure(f.HOOK,0x4e,0,0);assert.deepEqual(f.rows(),['b.bmp','a.bmp']);
 f.state.edit='"c.bmp" "a.bmp" "b.bmp"';f.log.length=0;f.hook.procedure(f.HOOK,0x4e,0,0);assert.deepEqual(f.rows(),['b.bmp','a.bmp','c.bmp']);
 assert.deepEqual(f.log,[['valid','C:\\Uploads\\"c.bmp" "a.bmp" "b.bmp"',0,0],['invalidate',1]]); //the whole text is the preview path
 f.state.edit='a.jpg';f.log.length=0;f.hook.procedure(f.HOOK,0x4e,0,0);assert.deepEqual(f.rows(),['a.jpg']);assert.deepEqual(f.log,[['invalidate',1]]); //IsJPG: no CheckForValidBitmap
 f.state.edit='';f.hook.procedure(f.HOOK,0x4e,0,0);assert.deepEqual(f.rows(),[]);assert.equal(f.heap.stackDiagnostics().frames,0);});
