import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeEditorSounds,NATIVE_EDITOR_SOUND_LIST_PROCEDURE,NATIVE_EDITOR_SOUNDS_DIALOG} from '../../web/petz/native-editor-sounds.js';
import {createNativeEditorGlobals} from '../../web/petz/native-editor-globals.js';
import {nativeEditorAreaTables,NATIVE_EDITOR_MEMORY_VTABLE} from '../../web/petz/native-editor-area-construction.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {nativeMemoryStorage} from '../../web/petz/native-memory-storage.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';

// Real heap, raw memory and Editor sound bodies; Win32 and the sound mixer are recorded stand-ins.
const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),handles=new Map(),calls=[];
 const string=s=>{const p=heap.hostServices.allocateNativePetConstruction(s.length+1);heap.bytes(p).set(ansi(s));return p;};
 const shell={field38:string('C:\\Petz 5'),field518:1,flag554:0};
 const world={...heap.hostServices,...createNativeEditorGlobals(heap,module).hostServices,getShlGlobals:()=>shell,getNativeEditorSoundsStackBytes:(_o,n)=>new Uint8Array(n),getNativePetSaveStackBytes:n=>new Uint8Array(n),updateInitGasGuage(){},getNativeEditorMenuIconStackBytes:n=>new Uint8Array(n),
  globalAlloc:(_f,n)=>{const h={n};handles.set(h,heap.registerStaticStorage(new Uint8Array(n)));return h;},globalLock:h=>handles.get(h),globalUnlock:()=>1,globalFree:h=>handles.delete(h),getLastError:()=>0};
 const area=heap.hostServices.allocateNativePetConstruction(0x102c);Object.defineProperty(area,'field0',{value:nativeEditorAreaTables(module).root});
 const v=createNativeHeapRecordViews(heap,area);for(const o of[0xd84,0xd90,0xfb8,0xfb4])v.pointers.add(o);
 for(const o of[0xd84,0xd90]){v.record(o,4).field0=heap.hostServices.allocateNativePetConstruction(0);}
 v.record(0xfb8,4).field0=string('\\resource\\playscene editor\\');v.record(0xfb4,4).field0=string("Preview Sound: '%s'");
 world.global66a800=area;
 return{heap,world,calls,area,string,shell,sounds:createNativeEditorSounds(world)};}
const int=(h,p,o)=>new DataView(h.bytes(p).buffer,h.bytes(p).byteOffset).getInt32(o,true);
function output(){const bytes=[];return{bytes,write:(b,n)=>{for(let i=0;i<n;i++)bytes.push(b[i]);}};}

test('1000d452 writes "more", the folder-relative name and the XMemory copy of each loadable file; a failed load writes an empty string only',()=>{
 const f=fixture(),h=f.heap,list={field0:h.hostServices.allocateNativePetConstruction(8),field4:2};
 h.writePointer(list.field0,0,f.string('Bird1.wav'));h.writePointer(list.field0,4,f.string('Gone.wav'));const more={field0:f.string('more')},paths=[];
 f.world.loadNativeEditorEmbeddedFile441ce0=(memory,path,mode,flags,binary)=>{paths.push([text(h.bytes(path)),mode,flags,binary]);if(text(h.bytes(path)).endsWith('Gone.wav'))return 6;createNativeRawMemory(f.world).allocate(memory,3,0);const d=createNativeRawMemory(f.world).lock(memory,0,0);h.bytes(d).set([7,8,9]);createNativeRawMemory(f.world).unlock(memory);return 0;};
 const out=output(),write=(o,p)=>{const b=h.bytes(p),n=b.indexOf(0);o.write(Uint8Array.of(n,0,0,0),4);o.write(b,n);};
 f.sounds.streamFiles(f.area,out,list,more,new Uint8Array(32),write);
 assert.deepEqual(paths,[['\\resource\\playscene editor\\Bird1.wav','rb',0,0],['\\resource\\playscene editor\\Gone.wav','rb',0,0]]);
 const name=[...ansi('\\resource\\playscene editor\\Bird1.wav')].slice(0,-1);
 assert.deepEqual(out.bytes,[4,0,0,0,...ansi('more').slice(0,4),name.length,0,0,0,...name,0xa7,0x5a,1,0,3,0,0,0,7,8,9,0,0,0,0]);});

test('1000e16d reads the name and its XMemory (table 1f804) into +d84/+d90; an empty name keeps a null memory; deleting the memory is ~XMemory then PetzDelete',()=>{
 const f=fixture(),h=f.heap,bytes=[...[13,0,0,0],...ansi('x\\Bird1.wavyz').slice(0,13),0xa7,0x5a,1,0,2,0,0,0,5,6,0,0,0,0];let at=0;
 f.world.readNativePetSaveStream=(_i,out,n)=>{for(let i=0;i<n;i++)out[i]=bytes[at++];return n;};
 const slot=new Uint8Array(4),temp=createNativeHeapRecordViews(h,h.registerStaticStorage(slot));temp.pointers.add(0);const t=temp.record(0,4);
 f.sounds.readFile(f.area,{},t,h.bytes(slot));f.sounds.readFile(f.area,{},t,h.bytes(slot));
 assert.equal(int(h,f.area,0xd88),2);assert.equal(int(h,f.area,0xd94),2);
 const names=h.readPointer(f.area,0xd84),memories=h.readPointer(f.area,0xd90);
 assert.equal(text(h.bytes(h.readPointer(names,0))),'x\\Bird1.wavyz');assert.equal(text(h.bytes(h.readPointer(names,4))),'');
 const m=h.readPointer(memories,0);assert.equal(m.field0,NATIVE_EDITOR_MEMORY_VTABLE);assert.equal(m.field8,2);assert.deepEqual([...h.bytes(createNativeRawMemory(f.world).lock(m,0,0),0,2)],[5,6]);createNativeRawMemory(f.world).unlock(m);
 assert.equal(h.readPointer(memories,4),null);
 const before=h.diagnostics().heapAllocations;createNativeActorDeletion(f.world).invoke(m,m.field0,0,1);assert.equal(h.diagnostics().heapAllocations,before-1);});

test('XSoundPlay 1000ec30 plays an embedded "\\resource\\playscene editor\\<name>" from its memory, otherwise <root>\\resource\\playscene editor\\<name> from the file; flag 1 reports an invalid handle',()=>{
 const f=fixture(),h=f.heap,played=[];
 const memory=createNativeRawMemory(f.world).construct(nativeMemoryStorage(h.hostServices.allocateNativePetConstruction(32)),null);
 const names={field0:h.hostServices.allocateNativePetConstruction(4)};h.writePointer(names.field0,0,f.string('\\resource\\playscene editor\\Bird1.wav'));h.writePointer(f.area,0xd84,names.field0);new DataView(h.bytes(f.area).buffer,h.bytes(f.area).byteOffset).setInt32(0xd88,1,true);
 const mems=h.hostServices.allocateNativePetConstruction(4);h.writePointer(mems,0,memory);h.writePointer(f.area,0xd90,mems);
 Object.defineProperty(f.area,'fieldae8',{value:createNativeHeapRecordViews(h,f.area).record(0xae8,0x130)});
 f.world.playNativeEditorSoundMemory48c3a0=(_a,out,name,m,fx)=>{played.push(['memory',name.value,m===memory,fx.field0,fx.field4,fx.field8,fx.flagc]);out.field0=1;};
 f.world.playNativeEditorSoundFile48c680=(_a,out,path,fx)=>{played.push(['file',text(h.bytes(path)),fx.field0]);};
 let valid=0;f.world.isNativeEditorSoundHandleValid42eb80=()=>valid;const boxes=[];f.world.showNativeSmartMessageBox401df0=undefined;
 f.sounds.play(f.area,ansi('Bird1.wav'),1);
 f.sounds.play(f.area,ansi('Wind1.wav'),0);
 assert.deepEqual(played,[['memory','\\resource\\playscene editor\\Bird1.wav',true,100,0,0,0],['file','C:\\Petz 5\\resource\\playscene editor\\Wind1.wav',100]]);
 const strings={0x1f42:"Could not play sound '%s' because it is not a valid .WAV file",0x1f43:'Sound Play Error'};
 Object.assign(f.world,{getNativeShellGlobalStorage:()=>({global668a84:null}),getNativeRuntimeMemory:()=>h,getNativeSmartMessageBoxStackBytes:(_o,n)=>new Uint8Array(n),getNativeApplicationGlobals:()=>({field34:0}),loadStringA:(_m,id,out)=>{out.set(ansi(strings[id]));return strings[id].length;}});
 const task=f.sounds.playTask(f.area,ansi('Wind1.wav'),1),step=task.next();
 assert.equal(step.value.kind,'message-box');assert.equal(text(step.value.message),"Could not play sound 'C:\\Petz 5\\resource\\playscene editor\\Wind1.wav' because it is not a valid .WAV file");assert.equal(step.value.flags,0x2030);
 assert.equal(task.next(1).done,true);valid=1;f.sounds.play(f.area,ansi('Wind1.wav'),1);assert.equal(played.length,4);void boxes;});

test('the sound list (100112f0, 10017170, 10015300, 1000f910) lists the valid .wav files, selects the current sounds and toggles rows on a press',()=>{
 const f=fixture(),h=f.heap,rows=[],selected=new Set(),log=[];const DEFAULT=Object.freeze({proc:'default'}),DIALOG=Object.freeze({hwnd:'dialog'}),LIST=Object.freeze({hwnd:'list'});let proc=DEFAULT;
 const files={'Bird1.wav':ansi('RIFF\x10\0\0\0WAVEfmt '),'Bad.wav':ansi('nothing here at all'),'Wind1.wav':ansi('RIFF\x10\0\0\0WAVEfmt ')};let found=null;
 Object.assign(f.world,{
  getDlgItem:(hwnd,id)=>id===0x4dd?LIST:null,getWindowLongA:()=>proc,setWindowLongA:(_h,i,v)=>{const old=proc;proc=v;log.push(v);return old;},
  sendDlgItemMessageA:(_h,_id,m,w,l)=>f.world.sendMessageA(LIST,m,w,l),
  sendMessageA:(_h,m,w,l)=>{log.push(m);if(m===0x180){rows.push(text(h.bytes(l)));return rows.length-1;}if(m===0x1a2){const s=text(h.bytes(l)).toLowerCase();return rows.findIndex(r=>r.toLowerCase()===s);}if(m===0x185){if(l===-1)rows.forEach((_,i)=>w?selected.add(i):selected.delete(i));else w?selected.add(l):selected.delete(l);return 0;}
   if(m===0x1a1)return 13;if(m===0x18e)return 1;if(m===0x18b)return rows.length;if(m===0x187)return Number(selected.has(w));if(m===0x190)return selected.size;
   if(m===0x191){const d=new DataView(h.bytes(l).buffer,h.bytes(l).byteOffset);[...selected].sort((a,b)=>a-b).forEach((x,i)=>d.setInt32(i*4,x,true));return selected.size;}
   if(m===0x189){h.bytes(l).set(ansi(rows[w]));return rows[w].length;}throw Error('message '+m);},
  getCurrentDirectoryA:(_n,out)=>{out[0]=0;return 0;},setCurrentDirectoryA:()=>1,
  findFirstFileA:(pattern,out)=>{assert.equal(text(pattern),'*.wav');found=Object.keys(files);out.fill(0);out.set(ansi(found.shift()),44);return 1;},
  findNextFileA:(_s,out)=>{if(!found.length)return 0;out.fill(0);out.set(ansi(found.shift()),44);return 1;},findClose:()=>1,
  createFileA:p=>{const name=text(h.bytes(p)).split('\\').pop();return files[name]?{name,at:0}:0xffffffff;},getFileSize:handle=>files[handle.name].length,
  readFile:(handle,b,n,read)=>{b.set(files[handle.name].subarray(handle.at,handle.at+n));handle.at+=n;read.value=n;return 1;},closeHandle:()=>1,
  global6587c0:h.hostServices.allocateNativePetConstruction(0x20)});
 h.bytes(f.world.global6587c0)[0x10]=1; //g_PetzApp+10 set: 10011480 rejects Bad.wav without its message box
 const list={field0:h.hostServices.allocateNativePetConstruction(4),field4:1,field8:1};h.writePointer(list.field0,0,f.string('BIRD1.WAV'));
 f.sounds.listSetup(f.area,DIALOG,0x4dd,list);
 assert.deepEqual(rows,['Bird1.wav','Wind1.wav']);assert.deepEqual([...selected],[0]);assert.equal(proc,NATIVE_EDITOR_SOUND_LIST_PROCEDURE);
 assert.equal(h.readPointer(f.world.getNativeEditorModuleStaticBytes(module,0x24eb0,4),0),DEFAULT);assert.equal(h.readPointer(f.world.getNativeEditorModuleStaticBytes(module,0x24ee8,4),0),DIALOG);
 // a press at y=0 is row LB_GETTOPINDEX (1) + 0/13: Wind1.wav becomes selected, and 1000f910 (page 16, the +f04 group) copies both rows
 new DataView(h.bytes(f.area).buffer,h.bytes(f.area).byteOffset).setInt32(0xdd4,16,true);const group=createNativeHeapRecordViews(h,f.area);group.pointers.add(0xd44);group.record(0xd44,4).field0=h.hostServices.allocateNativePetConstruction(0);
 log.length=0;assert.equal(f.sounds.listProcedure(LIST,0x201,1,(0<<16)|5),0);
 assert.deepEqual(log.slice(0,5),[0x1a1,0x18e,0x18b,0x187,0x185]);assert.deepEqual([...selected].sort(),[0,1]);
 const g=h.readPointer(f.area,0xd44);assert.equal(int(h,f.area,0xd48),2);assert.deepEqual([0,1].map(i=>text(h.bytes(h.readPointer(g,i*4)))),['Bird1.wav','Wind1.wav']);
 // WM_CLOSE of AddRemoveDlgProc 10012300 puts the list's procedure back
 f.sounds.procedure(DIALOG,0x10,0,0);assert.equal(proc,DEFAULT);void NATIVE_EDITOR_SOUNDS_DIALOG;});

test('port bug fix: a double-click on the sound list plays its row as Preview Sound does; Add / Remove Sounds (208) and the toggle are otherwise unchanged',async()=>{
 const f=fixture(),h=f.heap,rows=['Bird1.wav','Wind1.wav','Rain.wav'],played=[],passed=[];const LIST=Object.freeze({hwnd:'list'}),DIALOG=Object.freeze({hwnd:'dialog'});
 Object.defineProperty(f.area,'fieldae8',{value:createNativeHeapRecordViews(h,f.area).record(0xae8,0x130)});
 let valid=1;Object.assign(f.world,{sendMessageA:(_h,m,w,l)=>{if(m===0x1a1)return 13;if(m===0x18e)return 1;if(m===0x18b)return rows.length;if(m===0x189){h.bytes(l).set(ansi(rows[w]));return rows[w].length;}throw Error('message '+m);},
  callWindowProcA:(_p,_h,m)=>{passed.push(m);return 0;},playNativeEditorSoundFile48c680:(_a,_o,path)=>{played.push(text(h.bytes(path)));},isNativeEditorSoundHandleValid42eb80:()=>valid});
 const row=()=>text(h.bytes(f.area,0xdf8,0x100));
 // WM_LBUTTONDBLCLK at y=13: row LB_GETTOPINDEX (1) + 13/13 = 2 is kept in +df8, then the ListBox gets the message (it sends LBN_DBLCLK)
 assert.equal(f.sounds.listProcedure(LIST,0x203,1,(13<<16)|5),0);assert.equal(row(),'Rain.wav');assert.deepEqual(passed,[0x203]);
 assert.equal(f.sounds.procedure(DIALOG,0x111,(1<<16)|0x4dd,LIST),0);assert.deepEqual(played,[]); //LBN_SELCHANGE: nothing
 assert.equal(f.sounds.procedure(DIALOG,0x111,(2<<16)|0x4dd,LIST),0);assert.deepEqual(played,['C:\\Petz 5\\resource\\playscene editor\\Rain.wav']);assert.equal(row(),'');
 // a double-click below the last row keeps no row: LBN_DBLCLK plays nothing
 f.sounds.listProcedure(LIST,0x203,1,(40<<16)|5);assert.equal(row(),'');f.sounds.procedure(DIALOG,0x111,(2<<16)|0x4dd,LIST);assert.equal(played.length,1);
 // an invalid handle waits for "Could not play sound" through the dialog's asynchronous procedure
 const strings={0x1f42:"Could not play sound '%s' because it is not a valid .WAV file",0x1f43:'Sound Play Error'},boxes=[];valid=0;
 Object.assign(f.world,{getNativeShellGlobalStorage:()=>({global668a84:null}),getNativeRuntimeMemory:()=>h,getNativeSmartMessageBoxStackBytes:(_o,n)=>new Uint8Array(n),getNativeApplicationGlobals:()=>({field34:0}),loadStringA:(_m,id,out)=>{out.set(ansi(strings[id]));return strings[id].length;},resolveNativeMessageBox:async intent=>{boxes.push(text(intent.message));return 1;}});
 f.sounds.listProcedure(LIST,0x203,1,(0<<16)|5);assert.equal(row(),'Wind1.wav');
 assert.equal(await f.sounds.procedureAsync(DIALOG,0x111,(2<<16)|0x4dd,LIST),0);assert.deepEqual(boxes,["Could not play sound 'C:\\Petz 5\\resource\\playscene editor\\Wind1.wav' because it is not a valid .WAV file"]);assert.equal(row(),'');
 assert.equal(h.stackDiagnostics().frames,0);});
