import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeEditorAreaConstruction} from '../../web/petz/native-editor-area-construction.js';
import {createNativeEditorGlobals} from '../../web/petz/native-editor-globals.js';
import {createNativeEditorOutline} from '../../web/petz/native-editor-outline.js';
import {createNativeEditorSave,NATIVE_EDITOR_SIGNATURE} from '../../web/petz/native-editor-save.js';
import {createNativeEditorMenuIcon} from '../../web/petz/native-editor-menu-icon.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeMenuStrings} from '../../web/petz/native-menu-strings.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativePetSaveInput} from '../../web/petz/native-pet-save-input.js';
import {NATIVE_RUNTIME_AREA_SIGNATURE} from '../../web/petz/native-runtime-area-file-filter.js';
import {createNativeAreaRegistration} from '../../web/petz/native-area-registration.js';
import {nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
import {createNativeEditorObjects} from '../../web/petz/native-editor-objects.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {createNativeEditorBitmap} from '../../web/petz/native-editor-bitmap.js';
import {runNativeTask,failNativeTaskContinuation,nativeTaskContinuationPending} from '../../web/petz/native-runtime-continuation.js';
import {readEditorPlayscene} from '../../web/petz/browser-playscene-file.js';
import {playsceneWave} from './playscene-fixture.mjs';

// Real constructed Editor Area (verified Editor.env identity and tables), real
// Horizon outline, browser filesystem ifstream/ofstream and the recovered
// saved-header reader1000d830 that Go To icons use to read the file back.
const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>Buffer.from(b).toString('latin1').split('\0')[0];
// Exact Petz 5.exe RT_STRING texts, pinned by test_native_editor_save.py.
const STRINGS={0x1f44:'You must give your playscene a name before you can save it',0x1f45:'Name Your Playscene',0x1f46:"The name '%s' is already taken.  Do you want to overwrite this file?",0x1f47:'Duplicate Name',0x1f4c:"Your playscene '%s' has been saved.  \n\r\n\rTo use your new playscene, select it from the 'Go To' menu on the upper left corner of the supply shelf",0x1f4d:'Playscene Saved',0x204b:"Editing Playscene:  '%s'"};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),shell={field518:{},flag18:0,flag2d:1,flag2e:1,flag2b:0,field38:ansi('C:\\Petz'),field240:Uint8Array.from(Buffer.from('Player\0'.padEnd(50,'\0'),'latin1'))};
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Resource','C:\\Petz\\Resource\\Area'],currentDirectory:'C:\\Petz'}),events=[],handles=new Map();let nextHandle=1;
 const world={...heap.hostServices,...createNativeEditorGlobals(heap,module).hostServices,...fs.hostServices,updateInitGasGuage(){},getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>({field4fc:3}),getNativeAreaConstructionScratch:()=>new Uint8Array(0x34),getNativeEditorConstructionStackBytes:()=>new Uint8Array(0x214),getNativeEditorStringLoadStackBytes:n=>new Uint8Array(n),readNativeEditorOption(){},global66a810:{field4c:null,field50:0},global66a094:null,global66a0c8:{field0:0,field4:0,field8:0,fieldc:0},global663238:{},global66a360:{},global658868:{},global6696c0:0,global6696c4:0,global6587d0:0};
 Object.assign(world,{getNativeRuntimeMemory:()=>heap,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeApplicationGlobals:()=>world.dialogs??=({field34:0}),
  loadStringA:(_m,id,out,n)=>{const s=STRINGS[id]??'';out.set(ansi(s).subarray(0,n));return s.length;},
  getNativeEditorSaveStackBytes:(_a,n)=>new Uint8Array(n).fill(0x7d),getNativeEditorStreamStackBytes:(_a,n)=>new Uint8Array(n).fill(0x7d),getNativeSmartMessageBoxStackBytes:(_a,n)=>new Uint8Array(n).fill(0x7d),getNativeEditorPageStackBytes:(_a,n)=>new Uint8Array(n).fill(0x7d),getNativePetSaveStackBytes:n=>new Uint8Array(n),getNativeEditorMenuIconStackBytes:n=>new Uint8Array(n),
  globalAlloc:(_f,n)=>{const h={n};handles.set(h,new Uint8Array(n));events.push(['alloc',n]);return h;},globalLock:h=>handles.get(h),globalUnlock:()=>1,globalFree:h=>{handles.delete(h);events.push(['free']);},getLastError:()=>0,
  resetNativeAlpoInputCursor:(_m,type,flag)=>events.push(['cursor',type,flag]),findNativeArea4ced30:()=>null,
  loadNativeEditorCustomScene1000bdc0:(m,name)=>{assert.equal(m,module);events.push(['custom',text(heap.bytes(name))]);},findNativeUserAreas4bb1b0:list=>{assert.equal(list,world.global66a360);events.push(['find']);},buildNativeOberonGotoMenu408db0:menu=>{assert.equal(menu,world.global658868);events.push(['goto']);},
  setWindowTextA:(hwnd,s)=>events.push(['title',text(heap.bytes(s))]),nextRandom:()=>{events.push(['rand']);return 3;},getTickCount:()=>5,readNativePetSaveStream:(i,o,n)=>i.read(o,n)});
 const area=createNativeEditorAreaConstruction(world).construct(world.allocateNativePetConstruction(0x102c),module),hwnd={};heap.writePointer(area,0xf60,hwnd);
 const raw=world.allocateNativePetConstruction(0x3ccc);heap.writePointer(area,0xcf0,raw);createNativeEditorOutline(world).construct(raw,module,area);
 const views=createNativeHeapRecordViews(heap,area),slot=o=>{views.pointers.add(o);return views.record(o,4);};
 return{heap,world,area,fs,events,hwnd,raw,slot,shell,api:createNativeEditorSave(world)};
}
function expected(f,name,id){const out=[],int=n=>{const b=Buffer.alloc(4);b.writeInt32LE(n);out.push(...b);},str=s=>{int(s.length);out.push(...Buffer.from(s,'latin1'));},byte=o=>out.push(f.heap.bytes(f.area)[o]),dword=o=>out.push(...f.heap.bytes(f.area).subarray(o,o+4));
 out.push(0,0,0,5);str(NATIVE_EDITOR_SIGNATURE);byte(0xca4);str('');str('Player');out.push(0);str('');str(name);int(id);
 byte(0xce4);str('');str('');dword(0xc84);dword(0xc88);byte(0xc8c);byte(0xc8d);dword(0xc90);int(0);byte(0xc80);byte(0xc81);dword(0xcec);
 const s=createNativeActorStorage(f.heap,f.raw,'alpo').execution;int(s.field3c68);for(let i=0;i<s.field3c68*8;i++)out.push(f.heap.bytes(s.field3c64)[i]);out.push(Number(s.flag3cb4)&255);
 for(let i=0;i<6;i++)int(0);for(let i=0;i<4;i++)int(0);out.push(...f.heap.bytes(f.area).subarray(0xd74,0xd84));out.push(0);str('done');return Uint8Array.from(out);}
function drive(task,answers){const intents=[];let step=task.next();while(!step.done){intents.push(step.value);step=task.next(answers.shift());}return{intents,result:step.value};}

function bitmapMessagesFixture(){
 const f=fixture(),w=f.world;initializeNativeErrorMessageGlobals(w,f.heap);f.shell.field550=0;
 const error={get code(){return w.global6696c0;},set code(value){w.global6696c0=value;},parameter:''};
 Object.assign(w,{getNativeEditorBitmapStackBytes:(_a,n)=>new Uint8Array(n),getNativeErrorMessageStackBytes:n=>new Uint8Array(n),getRawMemoryErrorState:()=>error,
  loadNativeEditorBitmapValidationMemory:()=>0x41,queueNativeApplicationTask(){assert.fail('Save owns its bitmap messages');},
  loadStringA(_m,id,out){const s=({0x15ad:'Error loading BMP',0x1589:'Sorry: ',0x1620:'Invalid picture %s'})[id]??'';out.set(ansi(s));return s.length;}});
 return{...f,error,bitmap:createNativeEditorBitmap(w)};
}
test('Save bitmap messages copy paths and drain in order before restoring the typed serialization error',()=>{
 const f=bitmapMessagesFixture(),path=ansi('A.bmp'),parameter=ansi('serialization'),failure=Object.assign(Error('serialization failed'),{nativeCode:6});
 const task=f.bitmap.withMessagesTask(f.area,()=>{f.bitmap.check(f.area,path,1,0);path[0]=66;f.bitmap.check(f.area,path,1,0);path[0]=67;f.error.code=6;f.error.parameter=parameter;throw failure;});
 assert.equal(text(task.next().value.message),'Sorry: Invalid picture A.bmp');assert.equal(f.shell.field550,1);
 parameter.fill(0);assert.equal(text(task.next(1).value.message),'Sorry: Invalid picture B.bmp');assert.equal(f.shell.field550,1);
 assert.throws(()=>task.next(1),e=>e===failure);assert.equal(f.error.code,6);assert.equal(text(f.error.parameter),'serialization');
 assert.equal(f.shell.field550,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
for(const mode of['throw','fail'])test(`Save bitmap message ${mode} unwinds the active notice without starting another`,()=>{
 const f=bitmapMessagesFixture(),failure=Object.assign(Error('cancel native task'),{nativeCode:0x77});
 const task=f.bitmap.withMessagesTask(f.area,()=>{f.bitmap.check(f.area,ansi('A.bmp'),1,0);f.bitmap.check(f.area,ansi('B.bmp'),1,0);return 9;});
 if(mode==='throw'){task.next();assert.throws(()=>task.throw(failure),e=>e===failure);}
 else{const continuation=runNativeTask(task);assert.throws(()=>failNativeTaskContinuation(continuation,failure),e=>e===failure);assert.equal(nativeTaskContinuationPending(continuation),false);}
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 // A native message's exceptional unwind retains its counters; no second message was started.
 assert.equal(f.shell.field550,1);assert.equal(f.error.code,0x41);
 assert.deepEqual(f.bitmap.withMessagesTask(f.area,()=>7).next(),{done:true,value:7});
});
test('Save bitmap capture preserves unexpected serialization failures',()=>{
 const f=bitmapMessagesFixture(),failure=Error('unexpected serializer failure');
 const task=f.bitmap.withMessagesTask(f.area,()=>{f.bitmap.check(f.area,ansi('A.bmp'),1,0);throw failure;});
 task.next();assert.throws(()=>task.next(1),e=>e===failure);assert.equal(f.error.code,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

for(const target of['backdrop','icon'])for(const failure of['missing','signature','compression'])test(`${failure} ${target} Save finishes its bitmap error before opening the save-failure message`,()=>{
 const f=fixture(),w=f.world,h=f.heap,queued=[];
 initializeNativeErrorMessageGlobals(w,h);f.shell.field550=0;
 createNativeMenuStrings(w).assignText(f.slot(0xdbc),ansi('Missing picture'));
 createNativeMenuStrings(w).assignText(f.slot(target==='backdrop'?0xce8:0xd40),ansi('C:\\Uploads\\missing.bmp'));
 const code=failure==='missing'?6:failure==='signature'?0x41:0x40;
 const error={get code(){return w.global6696c0;},set code(value){w.global6696c0=value;},parameter:''};
 Object.assign(w,{getNativeEditorBitmapStackBytes:(_a,n)=>new Uint8Array(n),getNativeEditorMediaStackBytes:(_a,n)=>new Uint8Array(n),getNativeErrorMessageStackBytes:n=>new Uint8Array(n),getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic(){},
  loadNativeEditorBitmapValidationMemory(memory){if(failure==='missing'){error.code=6;throw Object.assign(Error('missing bitmap'),{nativeCode:6});}const ops=createNativeRawMemory(w);ops.allocate(memory,54,0);const bytes=ops.lock(memory,0,0),d=new DataView(bytes.buffer,bytes.byteOffset,54);bytes.fill(0);d.setUint16(0,failure==='signature'?0:0x4d42,true);d.setUint32(30,failure==='compression'?1:0,true);ops.unlock(memory);return 0;},
  queueNativeApplicationTask(task){queued.push(task);return true;},
  loadStringA(_m,id,out){const s=({0x15ad:'Error loading BMP',0x1589:'Sorry: ',[0x15df+code]:'Invalid picture %s',0x1f48:'Could not save %s',0x1f49:'Save failed'})[id]??STRINGS[id]??'';out.set(ansi(s));return s.length;}});
 const task=f.api.saveTask(f.area),first=task.next();
 assert.equal(text(first.value.title),'Error loading BMP');assert.equal(queued.length,0);assert.equal(f.shell.field550,1);
 assert.equal(text(first.value.message),'Sorry: Invalid picture C:\\Uploads\\missing.bmp');
 const second=task.next(1);assert.equal(text(second.value.title),'Save failed');assert.equal(f.shell.field550,0);assert.equal(w.global6696c0,0);assert.equal(w.global6696c4,code);
 assert.deepEqual(task.next(1),{done:true,value:0});assert.equal(f.shell.field550,0);
 assert.equal(f.fs.fileExists('C:\\Petz\\Resource\\Area\\Missing picture.env'),false);assert.deepEqual(h.stackDiagnostics(),{frames:0,bytes:0});
});

test('module signature, file name parts and invalid set are the original Editor.env data',()=>{assert.equal(NATIVE_EDITOR_SIGNATURE,NATIVE_RUNTIME_AREA_SIGNATURE);const f=fixture();assert.equal(text(f.heap.bytes(f.heap.readPointer(f.area,0xfb0))),'\\/:*?"<>|');});

test('empty scene stream is byte-exact, draws its id once and leaves allocations balanced',()=>{const f=fixture();createNativeMenuStrings(f.world).assignText(f.slot(0xdbc),ansi('Test'));const before=f.heap.diagnostics().heapAllocations,out=f.api.outputStream();f.api.stream(f.area,out,0);
 const id=Math.imul(Math.imul(3,3),5);assert.deepEqual(Array.from(f.heap.bytes(out.storage).subarray(0,out.length)),Array.from(expected(f,'Test',id)));assert.equal(f.events.filter(e=>e[0]==='rand').length,2);
 // The author default is the only owned change; the stream storage is the caller's.
 out.release();assert.equal(f.heap.diagnostics().heapAllocations,before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 const again=f.api.outputStream();f.api.stream(f.area,again,0);assert.equal(f.events.filter(e=>e[0]==='rand').length,2);again.release();});

test('saved header reads back through the recovered1000d830 reader and stream signature check',()=>{const f=fixture();createNativeMenuStrings(f.world).assignText(f.slot(0xdbc),ansi('Garden Path'));f.heap.bytes(f.area)[0xca4]=1;createNativeMenuStrings(f.world).assignText(f.slot(0xca8),ansi('A sunny lawn'));const out=f.api.outputStream();f.api.stream(f.area,out,0);const bytes=f.heap.bytes(out.storage).slice(0,out.length);out.release();
 const icon=createNativeEditorMenuIcon(f.world);f.world.getNativeEditorMenuIconStackBytes=n=>new Uint8Array(n);assert.equal(icon.valid(f.heap,createNativePetSaveInput(bytes)),true);
 const record=f.world.allocateNativePetConstruction(0x38);f.heap.bytes(record).fill(0);const v=createNativeHeapRecordViews(f.heap,record);for(const o of[0,8,12,16])v.pointers.add(o);for(const o of[0,8,12,16])createNativeMenuStrings(f.world).assignText(v.record(o,4),ansi(''));
 icon.header(record,createNativePetSaveInput(bytes),null);const r=o=>text(f.heap.bytes(f.heap.readPointer(record,o)));
 assert.equal(f.heap.bytes(record)[4],1);assert.equal(r(12),'Player');assert.equal(r(8),'A sunny lawn');assert.equal(r(16),'Garden Path');assert.equal(new DataView(f.heap.bytes(record).buffer,f.heap.bytes(record).byteOffset).getInt32(0x34,true),45);});

test('final-page Save writes the playscene file, registers it and reports the original messages',()=>{const f=fixture();f.area.fielddd4=20;f.world.readNativeEditorDialogString491360=(out,hwnd,id)=>{assert.equal(hwnd,f.hwnd);assert.equal(id,0x4f5);createNativeMenuStrings(f.world).assignText(out,ansi('My Scene'));};
 const before=f.heap.diagnostics().heapAllocations,{intents,result}=drive(f.api.saveTask(f.area),[1]);assert.equal(result,1);
 assert.deepEqual(intents.map(i=>[i.kind,text(i.title),text(i.message),i.flags,i.parent]),[['message-box','Playscene Saved',STRINGS[0x1f4c].replace('%s','My Scene'),0x2000,null]]);
 const file=f.fs.hostServices.constructNativePetSaveFileInput(ansi('C:\\Petz\\Resource\\Area\\My Scene.env'),0xa1,f.fs.hostServices.getNativePetSaveFileOpenProtection(),1);assert.notEqual(file.fileDescriptor,-1);
 f.area.flagce4=0;const want=expected(f,'My Scene',45);f.area.flagce4=1;const got=new Uint8Array(want.length+1);file.read(got,want.length+1);assert.deepEqual(Array.from(got.subarray(0,want.length)),Array.from(want));assert.equal(file.failed,true);
 assert.deepEqual(f.events.filter(e=>!['alloc','free','rand'].includes(e[0])),[['cursor',-0x63,0],['custom','My Scene'],['find'],['goto'],['title',"Editing Playscene:  'My Scene'"],['cursor',0,0]]);
 assert.deepEqual(f.events.filter(e=>e[0]==='alloc'),[['alloc',50000]]);assert.equal(f.events.filter(e=>e[0]==='free').length,1);
 assert.equal(f.area.flagce4,1);assert.equal(f.world.dialogs.field34,1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 // Name and author replace the Area's empty CStrings; the stream copy is released (bug-fix record).
 assert.equal(f.heap.diagnostics().heapAllocations,before);});

test('empty final-page name stops at the original warning before any file work',()=>{const f=fixture();f.area.fielddd4=20;f.world.readNativeEditorDialogString491360=()=>{};const {intents,result}=drive(f.api.saveTask(f.area),[1]);assert.equal(result,0);assert.deepEqual(intents.map(i=>[text(i.message),i.flags]),[[STRINGS[0x1f44],0x2030]]);assert.deepEqual(f.events,[]);assert.equal(f.fs.fileExists('C:\\Petz\\Resource\\Area\\.env'),false);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});

test('a different saved id asks before overwriting; No leaves the existing file untouched',()=>{const f=fixture();f.area.fielddd4=20;f.world.readNativeEditorDialogString491360=(out)=>createNativeMenuStrings(f.world).assignText(out,ansi('Beach Day'));assert.equal(drive(f.api.saveTask(f.area),[1]).result,1);
 const path='C:\\Petz\\Resource\\Area\\Beach Day.env',first=f.fs.hostServices.constructNativePetSaveFileInput(ansi(path),0xa1,f.fs.hostServices.getNativePetSaveFileOpenProtection(),1),size=f.events.length;void first;
 new DataView(f.heap.bytes(f.area).buffer,f.heap.bytes(f.area).byteOffset).setInt32(0xcd4,99,true);f.area.flagc8c=1;
 const {intents,result}=drive(f.api.saveTask(f.area),[7]);assert.equal(result,0);assert.deepEqual(intents.map(i=>[text(i.message),i.flags]),[[STRINGS[0x1f46].replace('%s','Beach Day'),0x2004]]);
 assert.deepEqual(f.events.slice(size).filter(e=>!['alloc','free'].includes(e[0])),[['cursor',-0x63,0],['cursor',0,0]]);
 const again=drive(f.api.saveTask(f.area),[6,1]);assert.equal(again.result,1);assert.deepEqual(again.intents.map(i=>text(i.message)),[STRINGS[0x1f46],STRINGS[0x1f4c]].map(x=>x.replace('%s','Beach Day')));assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});

test('object rows without a recovered StreamOut owner stay explicit boundaries',()=>{const f=fixture();createNativeMenuStrings(f.world).assignText(f.slot(0xdbc),ansi('X'));const h=f.heap,list=f.world.allocateNativePetConstruction(4);h.writePointer(list,0,{execution:{field0:{}}});h.writePointer(f.area,0xd30,list);new DataView(h.bytes(f.area).buffer,h.bytes(f.area).byteOffset).setInt32(0xd34,1,true);
 const out=f.api.outputStream();assert.throws(()=>f.api.stream(f.area,out,0),/invokeNativeEditorStreamVirtual/);}); //interactions (+d30)
function addInteractionRows(f){const h=f.heap,w=f.world;
 Object.assign(w,{getNativeEditorObjectsStackBytes:(_a,n)=>new Uint8Array(n),mapNativeLoadInfoId:n=>n,global66a098:{fieldc:null},getScriptCallbackGlobals:()=>({field4fc:3,field378:0,flag2b:0}),getAlpoInitializationRegistry:()=>({actors:[],count:0}),global66a85c:null,global66a860:0,global66a810:{field4:{fieldc:null},field34:null,field38:0,field4c:null,field50:0,field54:0}});
 const row=sounds=>{const b=[],int=n=>{const x=Buffer.alloc(4);x.writeInt32LE(n);b.push(...x);};int(5);for(const [x,y]of[[10,10],[90,10],[90,90],[10,90],[10,10]]){int(x);int(y);}b.push(0);int(-1);int(sounds.length);for(const s of sounds){int(s.length);b.push(...Buffer.from(s,'latin1'));}int(0);b.push(0);return Uint8Array.from(b);};
 const readStrings=input=>(v,count)=>{const t=createNativeMenuStrings(w);t.ensure(v,count);t.construct(h.bytes(v.field0,0,count*4),count);v.field4=count;for(let i=0;i<count;i++){const n=new Uint8Array(4);input.read(n,4);const len=new DataView(n.buffer).getInt32(0,true),p=w.allocateNativePetConstruction(len+1);input.read(h.bytes(p).subarray(0,len),len);h.bytes(p)[len]=0;const cell=h.bytes(v.field0,i*4,4),old=h.readPointer(cell,0);if(old)w.freeNativePetConstruction(old);h.writePointer(cell,0,p);}};
 const rows=[row(['Bell.wav','Moo.wav']),row(['Moo.wav','Gong.wav'])];
 for(const bytes of rows){let at=0;const input={read:(o,n)=>{o.set(bytes.subarray(at,at+n));at+=n;}};createNativeEditorObjects(w).readInteraction(f.area,input,1,readStrings(input));assert.equal(at,bytes.length);}
 return rows;
}
test('the saved file lists each interaction sound once after the area sounds (1000d27e) and writes the +d30 rows with +318 (100089d0)',()=>{const f=fixture();createNativeMenuStrings(f.world).assignText(f.slot(0xdbc),ansi('Bells'));const h=f.heap,w=f.world,rows=addInteractionRows(f);
 let listed=null;w.streamNativeEditorSoundFiles1000d452=(_a,_out,list)=>{listed=Array.from({length:list.field4},(_,i)=>text(h.bytes(h.readPointer(list.field0,i*4))));};
 const out=f.api.outputStream();f.api.stream(f.area,out,0);assert.deepEqual(listed,['Bell.wav','Moo.wav','Gong.wav']);
 const bytes=Array.from(h.bytes(out.storage).subarray(0,out.length)),need=[...rows[0],...rows[1]];out.release();
 const at=bytes.findIndex((_,i)=>need.every((x,j)=>bytes[i+j]===x));assert.ok(at>0);assert.deepEqual(bytes.slice(at-4,at),[2,0,0,0]);}); //the +d34 count, then both rows

test('authored native Editor save round-trips interaction sounds through the playscene reader',()=>{
 const f=fixture(),strings=createNativeMenuStrings(f.world);
 const soundFolder='\\resource\\playscene editor\\';
 f.shell.flag18=1; // Give the native loader first access to the virtual filesystem.
 strings.assignText(f.slot(0xfb8),ansi(soundFolder));
 strings.assignText(f.slot(0xdbc),ansi('Evening Bells'));
 strings.assignText(f.slot(0xca8),ansi('Two quiet corners'));
 addInteractionRows(f);

 const sounds=[
  ['Bell.wav',playsceneWave({frames:8})],
  ['Moo.wav',playsceneWave({frames:12,bits:16})],
  ['Gong.wav',playsceneWave({frames:20,channels:2})],
 ];
 assert.equal(f.fs.createDirectory(`C:\\Petz${soundFolder.slice(0,-1)}`),1);
 for(const [name,bytes] of sounds)f.fs.mountFile({path:`C:\\Petz${soundFolder}${name}`,bytes});

 assert.equal(drive(f.api.saveTask(f.area),[1]).result,1);
 const saved=f.fs.fileBytes('C:\\Petz\\Resource\\Area\\Evening Bells.env');
 assert.ok(saved);
 const scene=readEditorPlayscene(saved);
 assert.equal(scene.name,'Evening Bells');
 assert.equal(scene.author,'Player');
 assert.equal(scene.description,'Two quiet corners');
 assert.equal(scene.objects.interactions,2);
 assert.deepEqual(scene.sounds,sounds.map(([name])=>name));
 assert.deepEqual(scene.files.map(({kind,name})=>[kind,name]),sounds.map(([name])=>['sound',name]));
 for(const [index,{start,length}] of scene.files.entries()){
  assert.deepEqual(saved.subarray(start,start+length),sounds[index][1],sounds[index][0]);
 }
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('Save Now replaces a registered custom scene, retires its deleting head and keeps other scenes',()=>{
 const f=fixture(),registration=createNativeAreaRegistration(f.world),manager=f.world.global66a810;
 Object.assign(manager,{field34:null,field38:0,field3c:0});delete f.world.findNativeArea4ced30;
 const name=ansi('Saved Garden');createNativeMenuStrings(f.world).assignText(f.slot(0xdbc),name);
 const previous=createNativeEditorAreaConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x102c),module);
 f.heap.bytes(previous,0x32a,260).set(name);previous.fielddd4=22;
 registration.add(manager,previous);registration.add(manager,f.area);
 const borrowed={fieldc:null,field0:manager.field34?nativeOberonSceneReferences(manager.field34)[0].field0:null};borrowed.field4=borrowed;borrowed.field8=borrowed;registration.assign(borrowed,previous);
 let deleted=0,loaded=0;
 f.world.destroyNativeEditorArea1000b610=target=>{assert.equal(target,previous);deleted++;assert.equal(manager.field38,1);assert.equal(nativeOberonSceneReferences(manager.field34)[0].fieldc,f.area);};
 f.world.loadNativeEditorCustomScene1000bdc0=()=>{loaded++;assert.equal(deleted,1);assert.equal(borrowed.fieldc,null);assert.throws(()=>f.heap.bytes(previous),/freed/);};
 assert.equal(drive(f.api.saveTask(f.area),[1]).result,1);assert.equal(deleted,1);assert.equal(loaded,1);assert.equal(f.heap.bytes(f.area).length,0x102c);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
// The replaced room's destructor ends in ~DownloadArea 4afee0, which writes the window's place (s_AreaLoc 66a0c8) to the
// options and empties it (4affcc..4affdb); the new room's Area::RealInitArea 4ad790 does not fill it again. The next
// room's MoveMyWindow 4b0bb0 places the window from it, so Save Now leaves the place as it was.
test('Save Now over a registered custom scene keeps the place of the window',()=>{
 const f=fixture(),registration=createNativeAreaRegistration(f.world),manager=f.world.global66a810;
 Object.assign(manager,{field34:null,field38:0,field3c:0});delete f.world.findNativeArea4ced30;
 const name=ansi('Saved Garden');createNativeMenuStrings(f.world).assignText(f.slot(0xdbc),name);
 const previous=createNativeEditorAreaConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x102c),module);
 f.heap.bytes(previous,0x32a,260).set(name);previous.fielddd4=22;registration.add(manager,previous);registration.add(manager,f.area);
 const place=f.world.global66a0c8={field0:10,field4:20,field8:650,fieldc:500,flag10:0,flag11:0},rect=()=>[place.field0,place.field4,place.field8,place.fieldc];let written=null;
 f.world.destroyNativeEditorArea1000b610=()=>{written=rect();place.field0=place.field4=place.field8=place.fieldc=0;}; // as the destructor leaves it
 f.world.loadNativeEditorCustomScene1000bdc0=()=>assert.deepEqual(rect(),[10,20,650,500]);
 assert.equal(drive(f.api.saveTask(f.area),[1]).result,1);assert.deepEqual(written,[10,20,650,500]);assert.deepEqual(rect(),[10,20,650,500]);
});

// Regression: use the actual naming DialogProc through Save's yielded modal.
for(const cancel of [false,true])test(`invalid final-page scene name opens original dialog and ${cancel?'cancels':'renames and saves'}`,async()=>{
 const f=fixture(),h=f.heap,w=f.world;w.global66a800=f.area;f.area.fielddd4=20;
 const fields=new Map([[0x562,"Your playscene cannot have the characters '%s'.  Please give your playscene a new name."],[0x4f5,'']]),dialog={};
 w.readNativeEditorDialogString491360=(out,hwnd)=>createNativeMenuStrings(w).assignText(out,ansi(hwnd===f.hwnd?'Garden: Day':fields.get(0x4f5)));
 const events=[];w.getDlgItem=(_hwnd,id)=>({id});w.getWindowTextLengthA=control=>fields.get(control.id).length;w.getDlgItemTextA=(_hwnd,id,out,n)=>{const b=out instanceof Uint8Array?out:h.bytes(out);b.set(ansi(fields.get(id)).subarray(0,n));return fields.get(id).length;};
 w.setDlgItemTextA=(hwnd,id,value)=>{const s=text(value instanceof Uint8Array?value:h.bytes(value));if(hwnd===f.hwnd)events.push(['page',s]);else fields.set(id,s);};
 w.sendDlgItemMessageA=(...a)=>events.push(['select',...a.slice(1)]);w.setFocus=control=>events.push(['focus',control.id]);let ended;w.endDialog=(_hwnd,result)=>{ended=result;};
 const task=f.api.saveTask(f.area);let step=task.next();assert.equal(step.value.kind,'dialog');assert.equal(step.value.id,302);assert.equal(step.value.param,1);assert.equal(step.value.parent,f.hwnd);
 const {createNativeEditorSceneName}=await import('../../web/petz/native-editor-scene-name.js');const proc=createNativeEditorSceneName(w).procedure;assert.equal(proc(dialog,0x110,0,1),0);assert.equal(fields.get(0x4f5),'Garden: Day');assert.ok(fields.get(0x562).includes('\\/:*?"<>|'));assert.deepEqual(events,[['select',0x4f5,0xb1,0,-1],['focus',0x4f5]]);
 fields.set(0x4f5,'Garden Day');proc(dialog,0x111,cancel?2:1,0);assert.equal(ended,cancel?2:1);step=task.next(ended);
 if(cancel){assert.equal(step.done,true);assert.equal(step.value,0);assert.equal(text(h.bytes(h.readPointer(f.area,0xdbc))),'');assert.equal(f.fs.fileExists('C:\\Petz\\Resource\\Area\\Garden Day.env'),false);}
 else{assert.equal(step.value.kind,'message-box');assert.equal(task.next(1).value,1);assert.equal(f.fs.fileExists('C:\\Petz\\Resource\\Area\\Garden Day.env'),true);assert.deepEqual(events.at(-1),['page','Garden Day']);}
 assert.deepEqual(h.stackDiagnostics(),{frames:0,bytes:0});
});

test('non-final empty name asks with dialog209, and repeated invalid names reopen302 until Cancel',()=>{
 const f=fixture(),task=f.api.saveTask(f.area);let step=task.next();assert.equal(step.value.id,209);assert.equal(step.value.param,0);
 createNativeMenuStrings(f.world).assignText(f.slot(0xdbc),ansi('Garden: Day'));step=task.next(1);assert.equal(step.value.id,302);
 createNativeMenuStrings(f.world).assignText(f.slot(0xdbc),ansi('Garden? Day'));step=task.next(1);assert.equal(step.value.id,302);
 step=task.next(2);assert.equal(step.done,true);assert.equal(step.value,0);assert.equal(text(f.heap.bytes(f.heap.readPointer(f.area,0xdbc))),'');assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Editor Save refuses a pack playscene before overwrite confirmation or serialization and allows a new player name',()=>{
 const f=fixture(),area='C:\\Petz\\Resource\\Area\\',pack=Uint8Array.of(17,29),strings=createNativeMenuStrings(f.world);
 f.fs.mountReadOnlyFile({path:area+'garden.env',bytes:pack});strings.assignText(f.slot(0xdbc),ansi('Garden'));
 const refused=drive(f.api.saveTask(f.area),[1]);assert.equal(refused.result,0);assert.equal(refused.intents.length,1);
 assert.deepEqual(f.fs.fileBytes(area+'garden.env'),pack);assert.equal(f.events.some(([name])=>name==='custom'||name==='goto'),false);
 strings.assignText(f.slot(0xdbc),ansi('My Garden'));
 assert.equal(drive(f.api.saveTask(f.area),[1]).result,1);assert.ok(f.fs.fileExists(area+'My Garden.env'));
 assert.deepEqual(f.fs.fileBytes(area+'garden.env'),pack);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('Editor Save keeps both Go To names of a mounted pack room available to the pack',()=>{
 for(const [mounted,name] of [['garden.env','GardenTrn'],['gardenTrn.env','Garden'],['garden.env','GardenTrn.extra']]){
  const f=fixture(),dir='C:\\Petz\\Resource\\Area\\',pack=Uint8Array.of(17,29);
  const unmount=f.fs.mountReadOnlyFile({path:dir+mounted,bytes:pack});
  createNativeMenuStrings(f.world).assignText(f.slot(0xdbc),ansi(name));
  const writer=f.fs.hostServices.constructNativeEditorFileOutput(ansi(dir+name+'.env'),0x82,0x1a4,1);
  assert.equal(writer.fileDescriptor,-1);
  f.fs.hostServices.destroyNativeEditorFileOutput(writer);
  const save=()=>drive(f.api.saveTask(f.area),[1]).result;
  assert.equal(save(),0,'a protected alias cannot be registered by Save');
  assert.equal(f.fs.fileExists(dir+name+'.env'),false);
  assert.deepEqual(f.fs.fileBytes(dir+mounted),pack);
  assert.equal(f.events.some(([event])=>event==='custom'||event==='goto'),false);
  unmount();
  assert.equal(save(),1,'after removing the pack the player can use the name');
  assert.ok(f.fs.fileExists(dir+name+'.env'));
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
test('Cancel from the empty-name dialog209 returns without saving',()=>{
 const f=fixture(),task=f.api.saveTask(f.area);assert.equal(task.next().value.id,209);assert.deepEqual(task.next(2),{value:0,done:true});assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
