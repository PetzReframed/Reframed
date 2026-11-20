import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeEditorAreaConstruction,nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeEditorGlobals} from '../../web/petz/native-editor-globals.js';
import {createNativeEditorOutline} from '../../web/petz/native-editor-outline.js';
import {createNativeEditorSave} from '../../web/petz/native-editor-save.js';
import {createNativeEditorOpen} from '../../web/petz/native-editor-open.js';
import {createNativeEditorAreaState} from '../../web/petz/native-editor-area-state.js';
import {createNativeEditorAreaExit} from '../../web/petz/native-editor-area-exit.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeMenuStrings} from '../../web/petz/native-menu-strings.js';
import {createNativeSurfaceMapAllocation} from '../../web/petz/native-surface-map-allocation.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';

// Real constructed Editor Area (verified Editor.env tables), real Horizon and
// SurfaceMap, the browser filesystem ifstream/ofstream and the browser
// registry behind the recovered CDataFile SetInstData477ab0/GetInstData477e40.
const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>Buffer.from(b).toString('latin1').split('\0')[0];
const KEY='Software\\StudioMythos\\Petz 5\\4.00.00';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={field518:{},flag18:0,flag2d:1,flag2e:1,flag2b:0,field38:ansi('C:\\Petz'),field240:Uint8Array.from(Buffer.from('Player\0'.padEnd(50,'\0'),'latin1'))};
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Resource','C:\\Petz\\Resource\\Area'],currentDirectory:'C:\\Petz'}),events=[],stored=new Map();
 const registry=createBrowserOptionPlatform({storage:{getItem:k=>stored.has(k)?stored.get(k):null,setItem:(k,v)=>stored.set(k,String(v))},namespace:'test'}).hostServices;
 const combo={rows:['New Playscene'],selected:0};
 const world={...heap.hostServices,...createNativeEditorGlobals(heap,module).hostServices,...fs.hostServices,...registry,updateInitGasGuage(){},getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>({field4fc:3}),getNativeAreaConstructionScratch:()=>new Uint8Array(0x34),getNativeEditorConstructionStackBytes:()=>new Uint8Array(0x214),getNativeEditorStringLoadStackBytes:n=>new Uint8Array(n),readNativeEditorOption(){},global66a810:{field4c:null,field50:0},global66a094:null,global663238:{},global66a360:{},global658868:{},global6696c0:0,global6696c4:0};
 for(const name of['EditorSave','EditorStream','EditorOpen','EditorPage','EditorAreaState','EditorOutline','EditorAreaExit'])world[`getNative${name}StackBytes`]=(_a,n)=>new Uint8Array(n).fill(0x7d);
 const error={code:0,parameter:''};
 Object.assign(world,{getNativeRuntimeMemory:()=>heap,getNativePetSaveStackBytes:n=>new Uint8Array(n),getNativeEditorMenuIconStackBytes:n=>new Uint8Array(n),getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic:()=>{},
  loadStringA:(_m,id,out,n)=>{const s=id===0x204b?"Editing Playscene:  '%s'":'';out.set(ansi(s).subarray(0,n));return s.length;},nextRandom:()=>3,getTickCount:()=>5,
  stricmp:(a,b)=>text(heap.bytes(a)).toLowerCase()===text(heap.bytes(b)).toLowerCase()?0:1,setWindowTextA:(_h,s)=>events.push(['title',text(heap.bytes(s))]),
  updateNativeEditorBackdrop1000f300:(_a,force)=>events.push(['backdrop',force]),
  // Save's registration tail and message box (covered by native-editor-save.test.mjs).
  resetNativeAlpoInputCursor(){},findNativeArea4ced30:()=>null,loadNativeEditorCustomScene1000bdc0(){},findNativeUserAreas4bb1b0(){},buildNativeOberonGotoMenu408db0(){},getNativeApplicationGlobals:()=>world.dialogs??=({field34:0}),getNativeSmartMessageBoxStackBytes:(_a,n)=>new Uint8Array(n),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),
  sendDlgItemMessageA:(hwnd,id,message,wParam,lParam)=>{assert.equal(hwnd,f.hwnd);assert.equal(id,0x563);events.push(['combo',message,wParam]);if(message===0x147)return combo.selected;const row=combo.rows[wParam];if(message===0x149)return row.length;if(message===0x148){heap.bytes(lParam).set(ansi(row));return row.length;}throw Error('unexpected combo message');}});
 const db=heap.registerStaticStorage(new Uint8Array(0x3000));createNativeOptionStorage(world).initialize(db);world.global6658d0=db;
 const area=createNativeEditorAreaConstruction(world).construct(world.allocateNativePetConstruction(0x102c),module),hwnd={};heap.writePointer(area,0xf60,hwnd);
 const raw=world.allocateNativePetConstruction(0x3ccc),horizon=createNativeEditorOutline(world).construct(raw,module,area);heap.writePointer(area,0xcf0,raw);
 const map=createNativeSurfaceMapAllocation(world).construct(world.allocateNativePetConstruction(32),128,128,8);map.field0=nativeEditorAreaTables(module).surface;area.fieldc28=map;
 const views=createNativeHeapRecordViews(heap,area),slot=o=>{views.pointers.add(o);return views.record(o,4);},strings=createNativeMenuStrings(world);
 const f={heap,world,area,fs,events,hwnd,horizon,slot,shell,combo,stored,error,strings,set:(o,s)=>strings.assignText(slot(o),ansi(s)),get:o=>text(heap.bytes(heap.readPointer(area,o))),api:createNativeEditorOpen(world)};return f;
}
function save(f,name){f.area.fielddd4=20;f.world.readNativeEditorDialogString491360=out=>f.strings.assignText(out,ansi(name));const task=createNativeEditorSave(f.world).saveTask(f.area);let step=task.next();while(!step.done)step=task.next(1);delete f.world.readNativeEditorDialogString491360;return step.value;}
function describe(f){f.set(0xca8,'A sunny garden');f.set(0xcac,'Tester');f.area.flagc8c=1;f.area.flagc8d=1;f.area.fieldc90=70;}
const scene=f=>({name:f.get(0xdbc),description:f.get(0xca8),author:f.get(0xcac),header:f.get(0xcb0),rollable:f.area.flagc8c,growable:f.area.flagc8d,bounciness:f.area.fieldc90,id:f.area.fieldcd4,saved:f.area.flagce4,loaded:f.area.flagf44});
const points=f=>{const s=f.horizon.execution,b=f.heap.bytes(s.field3c64),d=new DataView(b.buffer,b.byteOffset,b.length);return Array.from({length:s.field3c68*2},(_,i)=>d.getInt32(i*4,true));};

test('opening a saved playscene reads its header, properties and Horizon back through1000d910',()=>{
 const f=fixture();describe(f);assert.equal(save(f,'Browser Garden'),1);const id=f.area.fieldcd4,before=points(f);
 // Reset10014cd0 keeps the author (+cac) and header name (+cb0).
 createNativeEditorAreaState(f.world).reset(f.area);f.set(0xdbc,'Browser Garden');f.set(0xcac,'Someone');f.area.flagce4=0;
 assert.deepEqual(scene(f),{name:'Browser Garden',description:'',author:'Someone',header:'',rollable:0,growable:0,bounciness:50,id:0,saved:0,loaded:1});
 const allocations=f.heap.diagnostics().heapAllocations;f.api.open(f.area,1);
 assert.deepEqual(scene(f),{name:'Browser Garden',description:'A sunny garden',author:'Tester',header:'Browser Garden',rollable:1,growable:1,bounciness:70,id,saved:1,loaded:1});
 assert.deepEqual(points(f),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 // Header strings replace equal-size owned CStrings; the path, file and reader temporaries are released.
 assert.equal(f.heap.diagnostics().heapAllocations,allocations);
});

test('a missing playscene is the original error9 with its path; Reset already ran and +f44 stays clear',()=>{
 const f=fixture();f.set(0xdbc,'Nowhere');f.area.flagc8c=1;f.area.flagce4=0;
 assert.throws(()=>f.api.open(f.area,1),e=>e.nativeCode===9);assert.equal(f.error.code,9);assert.equal(f.error.parameter,'C:\\Petz\\Resource\\Area\\Nowhere.env');
 assert.deepEqual([f.area.flagc8c,f.area.flagce4,f.area.flagf44],[0,0,0]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('an in-range PetzNew failure (code1) is swallowed and the tail still runs; a huge one is error9',()=>{
 for(const [size,expect] of [[4096,'swallowed'],[3000001,9]]){const f=fixture();describe(f);save(f,'Big');f.set(0xdbc,'Big');f.area.flagce4=0;let fail=true;const alloc=f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction=n=>{if(fail&&n===15){fail=false;f.error.parameter=String(size);f.error.code=1;throw Object.assign(Error('PetzNew'),{nativeCode:1});}return alloc(n);};
  if(expect===9){assert.throws(()=>f.api.open(f.area,1),e=>e.nativeCode===9);assert.equal(f.error.parameter,'C:\\Petz\\Resource\\Area\\Big.env');}
  else{f.api.open(f.area,1);assert.equal(f.area.flagce4,1);assert.equal(f.area.flagf44,0);}
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}
});

test('wizard scene selection: row0 resets to a new playscene, another row opens it, the same name does not',()=>{
 const f=fixture();describe(f);save(f,'Browser Garden');f.combo.rows.push('Browser Garden');
 f.combo.selected=0;f.events.length=0;f.api.select(f.area);
 assert.deepEqual(scene(f),{name:'',description:'',author:'Tester',header:'',rollable:0,growable:0,bounciness:50,id:0,saved:0,loaded:1});
 assert.deepEqual(f.events,[['combo',0x147,0],['backdrop',0],['title','']]);
 f.combo.selected=1;f.events.length=0;f.api.select(f.area);
 assert.deepEqual(f.events,[['combo',0x147,0],['combo',0x149,1],['combo',0x148,1],['backdrop',0],['title',"Editing Playscene:  'Browser Garden'"]]);
 assert.equal(scene(f).description,'A sunny garden');assert.equal(scene(f).rollable,1);
 f.area.flagc8c=0;f.api.select(f.area);assert.equal(f.area.flagc8c,0,'same name is not reopened');assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('leaving records the wizard state (1000ca80) and the next entry restores it through the reader',()=>{
 const f=fixture();describe(f);f.set(0xdbc,'Unsaved');f.area.fielddd4=10;f.area.fieldcd4=77;const before=points(f),allocations=f.heap.diagnostics().heapAllocations;
 f.api.saveState(f.area);
 // The ostrstream copy is released after SetInstData (the original leaks it: bug fix).
 assert.equal(f.heap.diagnostics().heapAllocations,allocations);
 const values=new Map(JSON.parse(f.stored.get(`test:80000002:${KEY.toUpperCase()}`)).values.map(v=>[v.name,v.bytes]));
 const size=new DataView(Uint8Array.from(values.get('PLAYSCENE EDITOR STATE SIZE')).buffer).getInt32(0,true);
 assert.equal(values.get('PLAYSCENE EDITOR STATE DATA').length,size);assert.ok(size>0);assert.deepEqual(values.get('PLAYSCENE WIZ PAGE'),[10,0,0,0]);assert.equal(text(Uint8Array.from(values.get('PLAYSCENE EDITOR NAME'))),'Unsaved');
 // State streams stop after +d74: no bitmap flag, sound files or terminator.
 assert.deepEqual(values.get('PLAYSCENE EDITOR STATE DATA').slice(-16),Array.from(f.heap.bytes(f.area).subarray(0xd74,0xd84)));
 createNativeEditorAreaState(f.world).reset(f.area);f.area.fielddd4=0;f.set(0xdbc,'');
 createNativeEditorAreaState(f.world).restore(f.area);
 assert.deepEqual(scene(f),{name:'Unsaved',description:'A sunny garden',author:'Tester',header:'Unsaved',rollable:1,growable:1,bounciness:70,id:77,saved:0,loaded:1});
 assert.equal(f.area.fielddd4,10);assert.deepEqual(points(f),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('a corrupt saved state is caught by Restore (1000cc6f): Reset, then the name and page tail',()=>{
 const f=fixture();f.set(0xdbc,'Kept');f.area.fielddd4=9;f.api.saveState(f.area);const key=`test:80000002:${KEY.toUpperCase()}`,record=JSON.parse(f.stored.get(key));
 const row=record.values.find(v=>v.name==='PLAYSCENE EDITOR STATE DATA');row.bytes[0]=9;f.stored.set(key,JSON.stringify(record));
 f.world.global6696c0=4;f.area.flagc8c=1;createNativeEditorAreaState(f.world).restore(f.area);
 assert.deepEqual([f.area.flagc8c,f.area.flagf44,f.get(0xdbc),f.area.fielddd4,f.world.global6696c0,f.world.global6696c4],[0,1,'Kept',9,0,4]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('exit through KillTempAlpo saves the state with the default1000ca80; custom mode22 records nothing',()=>{
 const f=fixture();f.set(0xdbc,'Walk');f.area.fielddd4=0;f.area.flagf44=1;Object.assign(f.world,{getWindowRect(){},destroyWindow(){},destroyMenu(){},global668e30:f.world.allocateNativePetConstruction(16),enableNativeEditorSurfaceHiColor4696f0(){},releaseNativeEditorTemporary1000bc20(){}});
 f.heap.writePointer(f.area,0xf60,null);createNativeEditorAreaExit(f.world).killTemporary(f.area);
 const values=JSON.parse(f.stored.get(`test:80000002:${KEY.toUpperCase()}`)).values.map(v=>v.name);
 assert.deepEqual(values,['PLAYSCENE EDITOR STATE SIZE','PLAYSCENE EDITOR STATE DATA','PLAYSCENE WIZ PAGE','PLAYSCENE EDITOR NAME']);
 const g=fixture();g.area.fielddd4=22;g.api.saveState(g.area);assert.equal(g.stored.size,0);
});

test('an interaction row (+d30) is rebuilt by 10008190 out of the scene and read by its +314 (10008840)',()=>{
 const f=fixture();save(f,'Rows');const path='C:\\Petz\\Resource\\Area\\Rows.env',input=f.fs.hostServices.constructNativePetSaveFileInput(ansi(path),0xa1,f.fs.hostServices.getNativePetSaveFileOpenProtection(),1),saved=input.copyOriginal();f.fs.hostServices.destroyNativePetSaveFileInput(input);
 Object.assign(f.world,{getNativeEditorObjectsStackBytes:(_a,n)=>new Uint8Array(n),mapNativeLoadInfoId:n=>n,global66a098:{fieldc:null},getScriptCallbackGlobals:()=>({field4fc:3,field378:0,flag2b:0}),getAlpoInitializationRegistry:()=>({actors:[],count:0}),global66a85c:null,global66a860:0,global66a810:{field4:{fieldc:null},field34:null,field38:0,field4c:null,field50:0,field54:0}});
 // Six object counts, four sound-name counts, +d74, the bitmap flag and "done" end the file: one +d30 row after its count.
 const row=[],int=n=>{const b=Buffer.alloc(4);b.writeInt32LE(n);row.push(...b);};int(5);for(const [x,y]of[[30,40],[130,40],[130,90],[30,90],[30,40]]){int(x);int(y);}row.push(1);int(-2);int(1);int(8);row.push(...Buffer.from('Bell.wav','latin1'));int(1);row.push(0);
 const at=saved.length-(24+16+16+1+8)+20;new DataView(saved.buffer).setInt32(at-4,1,true);const bytes=Uint8Array.from([...saved.subarray(0,at),...row,...saved.subarray(at)]);
 const out=f.world.constructNativeEditorFileOutput(ansi(path),0x82,f.world.getNativePetSaveFileOpenProtection(),1);f.world.writeNativeEditorFileOutput(out,bytes,bytes.length);f.world.closeNativeEditorFileOutput(out);f.world.destroyNativeEditorFileOutput(out);
 f.set(0xdbc,'Rows');f.api.open(f.area,0);const h=f.heap,i32=(p,o)=>new DataView(h.bytes(p).buffer,h.bytes(p).byteOffset).getInt32(o,true);assert.equal(i32(f.area,0xd34),1);
 const o=h.readPointer(h.readPointer(f.area,0xd30),0),pts=h.readPointer(o,0x3c64);assert.equal(h.bytes(o).length,0x3cec);assert.deepEqual(Array.from({length:i32(o,0x3c68)},(_,i)=>[i32(pts,i*8),i32(pts,i*8+4)]),[[30,40],[130,40],[130,90],[30,90],[30,40]]);
 assert.deepEqual([h.bytes(o)[0x3cb4],i32(o,0x3cd8),i32(o,0x3cd0),i32(o,0x3cc4),h.readPointer(o,0x3cc8)],[1,-2,1,1,null]);assert.equal(text(h.bytes(h.readPointer(h.readPointer(o,0x3ccc),0))),'Bell.wav');
});
