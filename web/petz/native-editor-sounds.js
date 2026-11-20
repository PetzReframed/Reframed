import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeLnzAggregateReading} from './native-lnz-aggregate-reading.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
import {createNativeEditorMenuIcon} from './native-editor-menu-icon.js';
import {createNativeEditorMedia} from './native-editor-media.js';
import {NATIVE_EDITOR_MEMORY_VTABLE} from './native-editor-area-construction.js';
import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {createNativeEditorObjects} from './native-editor-objects.js';
import {createNativeSmartMessageBox} from './native-smart-message-box.js';
import {createNativeSoundNamedPlayback} from './native-sound-named-playback.js';
import {createNativeSoundCache} from './native-sound-cache.js';
import {createNativeApplicationSplashCrt} from './native-application-splash-crt.js';
import {createNativeEnchantedBoxDestruction} from './native-enchanted-box-destruction.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';

// Editor.env sounds: Add / Remove Sounds, sound play and the saved playscene's sound files.
// - DialogBoxParamA(Shell+518, 0xd0, Editor+f60, 10017300, 0) under s_EditorDialogBoxActive 10024f20 (1001642e: the
//   below-horizon area's 0x4e6b and the interaction's 0x4e71). 10017300 casts g_PlaysceneEditor and calls
//   AddRemoveDlgProc 10012300: WM_INITDIALOG keeps the dialog in Editor +f00 and fills list 0x4dd (100112f0) from the
//   +f74 outline's sounds (page 12 Sprite_Surface_Below +3cd0, page 15 Sprite_Interaction +3ccc); IDOK and IDCANCEL end
//   it (1 and 0) and change nothing more: every click has already changed the sounds (an original finding, kept);
//   WM_CLOSE restores the list's procedure.
// - 100112f0(hwnd, id, sounds): restores a previous subclass (10024eb0, 10024ee8, 10024ec0), subclasses the list with
//   10017170, FindFiles (478420, the Editor's subclass table 20778 whose +4 is 10011480) over +fb8
//   "\resource\playscene editor\" for "*.wav" (depth 0), LB_ADDSTRING each found name (GetFoundFileName 478610), then
//   LB_FINDSTRINGEXACT and LB_SETSEL for each current sound. 10011480 accepts a file only when CWave::QuickCheckValid
//   43c180 finds RIFF....WAVE; a rejected file not yet in 10024ef8 shows SmartMessageBox(0x1f40, 0x1f41) unless
//   g_PetzApp+10 is set, and joins that list.
// - 10017170 (the list's procedure): WM_LBUTTONDOWN is 10015300 and is not passed on (so the list's own selection never
//   runs); WM_RBUTTONDOWN is 10015390 and then CallWindowProcA. 10015300 toggles the row under the press (LB_GETSEL,
//   LB_SETSEL) and copies the selection into the sounds (1000f910). 10015390 builds +f64 (Preview Sound: '<row>' 1000,
//   Stop Sound 1001, a separator 1002, Remove All 1003), keeps the row text in +df8 and its index in +efc, and runs
//   TrackPopupMenu owned by the Editor dialog +f60, whose 15c30 runs 1000 (XSoundPlay(+df8, 1), then +df8 = ""),
//   1001 (XSoundStopMine on +ae8) and 1003 (LB_SETSEL(0, -1) and 1000f910).
// - 1000f910(page, list): the sounds of the page (7/11 +c94, 12 the +f74 area's +3cd0 with 100022e0's rand pair, 15 the
//   +f74 interaction's +3ccc with its own rand pair, 16 the +f04 background group) become the selected rows in list order.
//   Port bug fix: the original never frees the LB_GETSELITEMS buffer it allocates (PetzNew(4 n)) on every click.
// - XSoundPlay 1000ec30(name, show error): "\resource\playscene editor\<name>" is looked up in the embedded sounds +d84
//   (strcmp); a match plays its XMemory +d90 (XSound::XSoundPlay 48c3a0), otherwise <root>\resource\playscene
//   editor\<name> plays from the file (48c680) and, with the flag, an invalid handle shows SmartMessageBox(0x1f42, 0x1f43).
//   Both use XSoundFX {100, 0, 0, 0} on the Editor's XSound +ae8.
// - The saved file's sound list (1000d452): per name "more", "\resource\playscene editor\<name>" and the file's
//   XMemory::StreamOut copy (XLoadFromFile "rb", flags 0); a file that does not load writes an empty string instead
//   of all three (an original finding, kept: the reader then stops with error 9). Then the caller writes "done".
// - Its reader 1000e16d: the name, then (for a non-empty name) PetzNew(0x20) XMemory(0) with the Editor's table
//   1f804 and XMemory::StreamIn; the name joins +d84 and the memory +d90 (an empty name keeps a null memory).
export const NATIVE_EDITOR_SOUNDS_DIALOG=Object.freeze({address:0x10017300});
export const NATIVE_EDITOR_SOUND_LIST_PROCEDURE=0x10017170;
export const NATIVE_EDITOR_FIND_SOUNDS_TABLE=Object.freeze({address:0x10020778});
export function createNativeEditorSounds(world){
 const nil=x=>x===null||x===0||x===undefined,fail=n=>{throw Error(`Native Editor sounds require ${n}.`);};
 const captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a),use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const heap=p=>nativeRuntimeMemoryFor(p)??fail('shared Editor owner'),bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const get=(p,o)=>{const b=heap(p).bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},set=(p,o,x)=>{const b=heap(p).bytes(p,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,x|0,true);},ptr=(p,o)=>heap(p).readPointer(p,o),put=(p,o,x)=>heap(p).writePointer(p,o,x);
 const length=p=>{const b=bytes(p),n=b.indexOf(0);if(n<0)fail('terminated ANSI string');return n;},text=p=>String.fromCharCode(...bytes(p).subarray(0,length(p))),ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const strings=createNativeMenuStrings(world),owned=createNativeOberonAreaLoading(world),rawMemory=createNativeRawMemory(world),memoryDestruction=createNativeMemoryDestruction(world);
 const shell=()=>call('getShlGlobals'),module=area=>area.field0.module,staticBytes=(area,rva,n)=>call('getNativeEditorModuleStaticBytes',module(area),rva,n);
 const staticInt=(area,rva)=>{const b=staticBytes(area,rva,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},setStaticInt=(area,rva,x)=>{const b=staticBytes(area,rva,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,x|0,true);};
 const staticPointer=(area,rva)=>heap(staticBytes(area,rva,4)).readPointer(staticBytes(area,rva,4),0),setStaticPointer=(area,rva,x)=>heap(staticBytes(area,rva,4)).writePointer(staticBytes(area,rva,4),0,x);
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p))return p;const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor sounds allocation failed'),{nativeCode:e.code});} //PetzNew
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 const native=e=>Number.isInteger(e?.nativeCode);
 function automatic(owner,n,body){const h=heap(owner),b=call('getNativeEditorSoundsStackBytes',owner,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
 function* automaticTask(owner,n,body){const h=heap(owner),b=call('getNativeEditorSoundsStackBytes',owner,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const r=yield* body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
 const record=(p,o,n,pointers=[])=>{const r=createNativeHeapRecordViews(heap(p),p);for(const q of pointers)r.pointers.add(o+q);return r.record(o,n);};
 const vector=(p,o)=>record(p,o,12,[0]);
 const actorOf=p=>p?.execution?p:{execution:p};
 const kind=p=>nil(p)?null:nativeEditorOutlineKind((p.execution??p).field0??heap(p).readPointer(p,0));
 const diagnostic=()=>{}; //10001810 is the verified diagnostic RET
 const editor=()=>{const area=world.global66a800;if(nil(area))fail('g_PlaysceneEditor (10017300 and 10017170 dereference its cast)');return area;};
 // __RTDynamicCast(Editor +f74, Sprite_Outline -> the page's class): the original adds the sounds' offset to the result.
 function sounds(area,page){const target=ptr(area,0xf74);
  if(page===12){if(kind(target)!=='below')fail('a Sprite_Surface_Below at Editor +f74 (100112f0 and 1000f910 use the cast)');return{target,list:vector(target,0x3cd0)};}
  if(page===15){if(kind(target)!=='interaction')fail('a Sprite_Interaction at Editor +f74 (100112f0 and 1000f910 use the cast)');return{target,list:vector(target,0x3ccc)};}
  return null;}

 // ---- AddRemoveDlgProc 10012300 (through 10017300)
 function* procedureTask(hwnd,message,wParam,lParam){const area=editor();void lParam;
  if((message>>>0)===0x10){const child=call('getDlgItem',hwnd,staticInt(area,0x24ec0));call('setWindowLongA',child,-4,staticPointer(area,0x24eb0));setStaticPointer(area,0x24eb0,null);return 0;}
  if((message>>>0)===0x110){put(area,0xf00,hwnd);const page=get(area,0xdd4);if(page===12||page===15){listSetup(area,hwnd,0x4dd,sounds(area,page).list);return 0;}return 0;}
  if((message>>>0)===0x111){if((wParam>>>0)===1){call('endDialog',hwnd,1);return 0;}if((wParam>>>0)===2){call('endDialog',hwnd,0);return 0;}
   // Port bug fix ("Double-Click a sound to play!"): LBN_DBLCLK of the list plays the double-clicked row as Preview Sound does.
   if((wParam>>>0)===((2<<16)|0x4dd)){yield* doubleClickTask(area,hwnd);return 0;}}
  return 0;}
 const procedure=(...a)=>runNativeSynchronousTask(procedureTask(...a));
 // The dialog's own modal steps (Could not play sound) are answered by the browser dialog owner.
 async function procedureAsync(...args){const task=procedureTask(...args);let step=task.next();while(!step.done){if(step.value?.kind!=='message-box'||typeof world.resolveNativeMessageBox!=='function')fail('MessageBox continuation owner');let answer;try{answer=await world.resolveNativeMessageBox(step.value);}catch(error){step=task.throw(error);continue;}step=task.next(answer);}return step.value;}
 // 1001642e: unless 10024f20 is set, set it, DialogBoxParamA(Shell+518, 0xd0, Editor+f60, 10017300, 0) and clear it.
 function* showTask(area){const active=staticBytes(area,0x24f20,1);if(active[0])return;active[0]=1;
  try{yield Object.freeze({kind:'dialog',module:shell().field518,id:0xd0,parent:ptr(area,0xf60),procedure:NATIVE_EDITOR_SOUNDS_DIALOG,param:0});}finally{active[0]=0;}}

 // ---- 100112f0(hwnd, id, sounds): frame 0x430 (FindFiles +14, the dialog +22c, the found name +230).
 function listSetup(area,hwnd,id,list){return automatic(area,0x430,(h,raw)=>{const files=createNativePetSaveFileList(finderWorld()),finder=h.bytes(raw,0x14,0x218),name=h.bytes(raw,0x230,0x200);
  files.construct(finder);put(finder,0,NATIVE_EDITOR_FIND_SOUNDS_TABLE);put(raw,0x22c,hwnd);
  try{
   if(!nil(staticPointer(area,0x24eb0))){const old=call('getDlgItem',staticPointer(area,0x24ee8),staticInt(area,0x24ec0));call('setWindowLongA',old,-4,staticPointer(area,0x24eb0));setStaticPointer(area,0x24eb0,null);}
   setStaticPointer(area,0x24ee8,hwnd);setStaticInt(area,0x24ec0,id);const child=call('getDlgItem',hwnd,id);setStaticPointer(area,0x24eb0,call('getWindowLongA',child,-4));call('setWindowLongA',child,-4,NATIVE_EDITOR_SOUND_LIST_PROCEDURE);
   files.enumerate(finder,ptr(area,0xfb8),staticBytes(area,0x24dd8,6),0);
   for(let i=0;i<files.count(finder);i++){files.filename(finder,i,name);call('sendDlgItemMessageA',hwnd,id,0x180,0,name);}
   for(let i=0;i<list.field4;i++){const found=call('sendDlgItemMessageA',hwnd,id,0x1a2,-1,strings.row(list.field0,i).field0);if(found!==-1)call('sendDlgItemMessageA',hwnd,id,0x185,1,found);}
  }finally{files.destroy(finder);} //~FindFiles 478450 (EH state 0)
 });}
 // FindFiles' virtual calls on the Editor's table reach its own bodies; every other world service is the world's.
 const finderWorld=()=>new Proxy(world,{get(target,key){if(key==='invokeNativePetSaveFileListVirtual')return(raw,table,slot,...args)=>{if(table!==NATIVE_EDITOR_FIND_SOUNDS_TABLE)return captured(target.invokeNativePetSaveFileListVirtual,'invokeNativePetSaveFileListVirtual',raw,table,slot,...args);return slot===0?true:acceptFile(raw,...args);};const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;}});
 // The Editor FindFiles subclass 20778: +0 is FindFiles::FoundFileProgress 478480, +4 is 10011480(prefix, name):
 // <root> + FindFiles+10 + prefix + name passes CWave::QuickCheckValid 43c180, or is warned about once.
 function acceptFile(finder,prefix,name){const area=editor();return automatic(area,0x10,(h,raw)=>{const v=createNativeHeapRecordViews(h,raw);v.pointers.add(4);const path=v.record(4,4);
  owned.constructString(path,shell().field38);
  try{
   for(const s of[heap(finder).bytes(finder,0x10,260),prefix,name])strings.appendText(path,s);
   const valid=quickCheckValid(path.field0);if(valid)return 1;
   const rejected=vector(staticBytes(area,0x24ef8,12),0);if(nil(rejected.field0))rejected.field0=allocate(0); //10001110's PetzNew(0), made here on first use
   const seen=()=>{for(let i=0;i<rejected.field4;i++)if(text(strings.row(rejected.field0,i).field0)===text(path.field0))return true;return false;};
   if(seen())return 0;
   if(!heap(world.global6587c0).bytes(world.global6587c0,0x10,1)[0]){runNativeSynchronousTask(createNativeSmartMessageBox(world).showTask(null,0x1f40,0x1f41,0x2000,path.field0));if(seen())return 0;
    // 100189a0(count + 1), then the new row (10018c40) and operator= 491240 from a copy of the path.
    const copy=v.record(8,4);owned.constructString(copy,path.field0);try{strings.ensure(rejected,(rejected.field4+1)|0);const n=(rejected.field4+1)|0;rejected.field4=n;strings.construct(heap(rejected.field0).bytes(rejected.field0,(n-1)*4,4),1);strings.assign(strings.row(rejected.field0,n-1),copy);}finally{owned.destroyString(copy);}}
   return 0;
  }finally{owned.destroyString(path);}
 });}
 // CWave::QuickCheckValid 43c180: CreateFileA(GENERIC_READ, FILE_SHARE_READ, OPEN_EXISTING), at least 12 bytes, then
 // "RIFF" and, at +8, "WAVE".
 function quickCheckValid(path){const handle=call('createFileA',path,0x80000000,1,null,3,0,null);if(handle===-1||handle===0xffffffff)return 0;
  if((call('getFileSize',handle,null)>>>0)<12){call('closeHandle',handle);return 0;}
  const read=(n)=>{const b=new Uint8Array(4);call('readFile',handle,b,n,{value:0},null);return new DataView(b.buffer).getUint32(0,true);};
  const riff=read(4);read(4);const wave=read(4);call('closeHandle',handle);return Number(riff===0x46464952&&wave===0x45564157);}

 // ---- 10017170(hwnd, message, wParam, lParam), the list's procedure.
 function listProcedure(hwnd,message,wParam,lParam){const area=editor();
  if((message>>>0)===0x201){leftClick(area,hwnd,wParam,lParam);return 0;}
  if((message>>>0)===0x204)rightClick(area,hwnd,wParam,lParam);
  if((message>>>0)===0x203)doubleClickRow(area,hwnd,lParam); //port bug fix: the row for the LBN_DBLCLK that the ListBox sends next
  return call('callWindowProcA',staticPointer(area,0x24eb0),hwnd,message,wParam,lParam);}
 const rowAt=(hwnd,y)=>{const height=call('sendMessageA',hwnd,0x1a1,0,0),top=call('sendMessageA',hwnd,0x18e,0,0);if(height===0)fail('nonzero native IDIV divisor');return(top+Math.trunc(y/height))|0;};
 // 10015300: the row under the press toggles; then 1000f910(page, list).
 function leftClick(area,hwnd,_wParam,lParam){const index=rowAt(hwnd,(lParam<<0)>>16);if(index<call('sendMessageA',hwnd,0x18b,0,0)){const selected=call('sendMessageA',hwnd,0x187,index,0);call('sendMessageA',hwnd,0x185,Number(selected===0),index);updateSelection(area,get(area,0xdd4),hwnd);}}
 // Port bug fix: WM_LBUTTONDBLCLK keeps the text of the row under the second press in +df8, as the right press does for
 // its popup ("" below the last row); no selection changes, so the first press's toggle stays the only one.
 function doubleClickRow(area,hwnd,lParam){const index=rowAt(hwnd,(lParam<<0)>>16),row=h8(area);row[0]=0;if(index>=0&&index<call('sendMessageA',hwnd,0x18b,0,0))call('sendMessageA',hwnd,0x189,index,row);}
 // Port bug fix: the LBN_DBLCLK of the sound list (Editor dialog pages 7, 11 and 16, and Add / Remove Sounds) runs the
 // popup's Preview Sound (1000: XSoundPlay(+df8, 1), then +df8 = "") for the row 10017170 kept; nothing without a row.
 function* doubleClickTask(area,hwnd){if(h8(area)[0]===0)return false;return yield* commandTask(area,hwnd,1000);}
 // 10015390: frame 0x234 (the point +0, the 0x2c-byte MENUITEMINFOA +8, the 0x200-byte text +34 just after it).
 function rightClick(area,hwnd,_wParam,lParam){return automatic(area,0x234,(h,raw)=>{const b=h.bytes(raw),d=new DataView(b.buffer,b.byteOffset,b.length);
  const height=call('sendMessageA',hwnd,0x1a1,0,0),top=call('sendMessageA',hwnd,0x18e,0,0);d.setInt32(0,(lParam<<16)>>16,true);d.setInt32(4,lParam>>16,true);if(height===0)fail('nonzero native IDIV divisor');const index=(Math.trunc(d.getInt32(4,true)/height)+top)|0;
  if(index>=call('sendMessageA',hwnd,0x18b,0,0))return;
  b.fill(0,8,0x34);const row=h.bytes(area,0xdf8,0x100);call('sendMessageA',hwnd,0x189,index,row);diagnostic('right click over %s',row);
  if(!nil(ptr(area,0xf64))){call('destroyMenu',ptr(area,0xf64));put(area,0xf64,null);}
  put(area,0xf64,call('createPopupMenu'));
  const label=h.bytes(raw,0x34,0x200),setText=()=>{h.writePointer(raw,8+0x24,label);d.setUint32(8+0x28,length(label),true);},insert=()=>call('insertMenuItemA',ptr(area,0xf64),-1,1,h.bytes(raw,8,0x2c));
  use('sprintf',(...a)=>createNativeApplicationSplashCrt().hostServices.sprintf(...a),label,ptr(area,0xfb4),row);setText();d.setUint32(8+8,0,true);d.setUint32(8,0x2c,true);d.setUint32(8+4,0x12,true);d.setUint32(8+0x10,1000,true);insert();
  label[0]=0;call('loadStringA',shell().field518,0x2044,label,0x200);h.writePointer(raw,8+0x24,label);d.setUint32(8+0x10,1001,true);d.setUint32(8+0x28,length(label),true);insert();
  d.setUint32(8+0x10,1002,true);d.setUint32(8+8,0x800,true);insert();
  set(area,0xefc,index);label[0]=0;call('loadStringA',shell().field518,0x2045,label,0x200);d.setUint32(8+0x10,1003,true);setText();d.setUint32(8+8,0,true);insert();
  call('clientToScreen',hwnd,h.bytes(raw,0,8));shell().flag554=1;
  call('trackPopupMenu',ptr(area,0xf64),2,d.getInt32(0,true),d.getInt32(4,true),0,ptr(area,0xf60),0);
 });}
 // 1000f910(page, list), frame 0x234 (the row's mystring +1c, the buffer +30).
 function updateSelection(area,page,hwnd){return automatic(area,0x234,(h,raw)=>{let list;
  if(page===7||page===11){list=vector(area,0xc94);diagnostic();}
  else if(page===12||page===15){const found=sounds(area,page);list=found.list;diagnostic();createNativeEditorObjects(world).randomOutlinePoint(found.target); //12: 100022e0; 15: the same draws inlined (its +28, rand only for a nonzero right/bottom)
   if(nil(hwnd))hwnd=call('getDlgItem',ptr(area,0xf00),0x4dd);}
  else if(page===16){list=vector(area,0xd44+get(area,0xf04)*12);diagnostic();}
  else fail(`the sound list of page ${page} (1000f910 dereferences a null vector)`);
  if(nil(hwnd))hwnd=call('getDlgItem',ptr(area,0xf60),0x4dd);
  const n=call('sendMessageA',hwnd,0x190,0,0),chosen=allocate(Math.imul(n,4));
  try{
   call('sendMessageA',hwnd,0x191,n,chosen);
   for(let i=0;i<list.field4;i++){const row=strings.row(list.field0,i);if(!nil(row.field0)){free(row.field0);row.field0=null;}}list.field4=0; //10019010(0) per row
   const buffer=h.bytes(raw,0x30,0x200),temp=record(raw,0x1c,4,[0]),indices=new DataView(bytes(chosen).buffer,bytes(chosen).byteOffset,Math.max(n*4,0));
   for(let i=0;i<n;i++){call('sendMessageA',hwnd,0x189,indices.getInt32(i*4,true),buffer);owned.constructString(temp,buffer);
    try{strings.ensure(list,(list.field4+1)|0);const count=(list.field4+1)|0;list.field4=count;strings.construct(heap(list.field0).bytes(list.field0,(count-1)*4,4),1);strings.assign(strings.row(list.field0,count-1),temp);}finally{owned.destroyString(temp);}}
  }finally{free(chosen);} //port bug fix: 1000f910 never frees this buffer
 });}

 // ---- XSoundPlay 1000ec30(name, show error), frame 0x3c (the path +10, XSoundFX +18, the handle +28).
 const editorSound=area=>{const s=area.fieldae8,actor={execution:s,backing:s.backing};heap(area).bindView(actor,heap(area).owner(s));return actor;};
 function* playTask(area,name,showError){return yield* automaticTask(area,0x3c,function*(h,raw){const v=createNativeHeapRecordViews(h,raw);v.pointers.add(0x10);const path=v.record(0x10,4),fx=v.record(0x18,16),handle=v.record(0x28,20);
  path.field0=allocate(1);bytes(path.field0)[0]=0;
  try{
   strings.assign(path,record(area,0xfb8,4,[0]));strings.appendText(path,name);
   const names=vector(area,0xd84);let i=0;for(;i<names.field4;i++)if(text(path.field0)===text(strings.row(names.field0,i).field0))break; //the inlined strcmp
   fx.field0=100;fx.field4=0;fx.field8=0;h.bytes(raw,0x24,1)[0]=0;
   strings.assignText(path,shell().field38);strings.appendText(path,ptr(area,0xfb8));strings.appendText(path,name);
   const sound=editorSound(area),fxView={field0:fx.field0,field4:fx.field4,field8:fx.field8,flagc:0};
   if(i===names.field4){use('playNativeEditorSoundFile48c680',(a,o,p,f,owner)=>createNativeSoundNamedPlayback(world).play(a,o,p,f,owner),sound,handle,path.field0,fxView,0);
    if((Number(showError)&255)&&!(Number(use('isNativeEditorSoundHandleValid42eb80',x=>createNativeSoundCache(sound,world).isValid(x),[handle.field0,handle.field4,handle.field8,handle.fieldc,handle.field10]))&255))yield* resolveNativeTaskResultTask(createNativeSmartMessageBox(world).showTask(null,0x1f42,0x1f43,0x2030,path.field0));}
   else{const memory=ptr(ptr(area,0xd90),i*4);use('playNativeEditorSoundMemory48c3a0',(a,o,p,m,f,owner)=>createNativeSoundNamedPlayback(world).playMemory(a,o,p,m,f,owner),sound,handle,{value:text(strings.row(names.field0,i).field0)},memory,fxView,0);}
  }finally{free(path.field0);path.field0=null;}
 });}
 const play=(area,name,showError)=>runNativeSynchronousTask(playTask(area,name,showError));
 // XSoundStopMine 48c930 on Editor +ae8.
 const stop=area=>createNativeEnchantedBoxDestruction(world).stopMine(editorSound(area));

 // ---- the saved file's sound list 1000d452 (in 1000cd50's frame: XMemory +3c).
 function streamFiles(area,out,list,more,storage,writeString){const h=heap(area);
  for(let i=0;i<list.field4;i++){const memory=rawMemory.construct(nativeMemoryStorage(storage),null),temp={field0:null};
   try{
    owned.constructString(temp,ptr(area,0xfb8));strings.appendText(temp,strings.row(list.field0,i).field0);
    const error=use('loadNativeEditorEmbeddedFile441ce0',(m,p,mode,f,t)=>createNativeMemoryLoading(world).load(m,p,mode,f,t),memory,temp.field0,'rb',0,0);
    if(error===0){writeString(out,more.field0);writeString(out,temp.field0);createNativeEditorMedia(world).streamOutMemory(memory,out);}
    else{strings.assignText(temp,staticBytes(area,0x24f50,1));writeString(out,temp.field0);}
   }finally{free(temp.field0);temp.field0=null;memoryDestruction.destroy(memory);}}
  void h;}
 // ---- its reader 1000e16d(istream): the name into the caller's string, then the memory, then both vectors.
 function readFile(area,input,temp,slot){const reader=createNativeLnzAggregateReading(world);reader.readString(slot,input);
  let memory=null;
  if(text(temp.field0)!==''){const raw=allocate(0x20);try{memory=rawMemory.construct(nativeMemoryStorage(raw),null);memory.field0=NATIVE_EDITOR_MEMORY_VTABLE;}catch(e){if(native(e))free(raw);throw e;}
   createNativeEditorMenuIcon(world).streamMemory(memory,input);} //XMemory::StreamIn 4428d0
  // +d84: grow to max(2 capacity or 1, count + 1) with each old row copied (10018d00) and freed (10018d40), then the
  // new row (PetzNew(1) "") takes the name (operator= 491240).
  const names=vector(area,0xd84);strings.ensure(names,(names.field4+1)|0);const n=(names.field4+1)|0;names.field4=n;strings.construct(heap(names.field0).bytes(names.field0,(n-1)*4,4),1);strings.assign(strings.row(names.field0,n-1),temp);
  // +d90: the same growth for the pointers (copied, 100185e0, the old array freed by 10019980), then the memory.
  const memories=vector(area,0xd90),wanted=(memories.field4+1)|0;
  if(wanted>memories.field8){const capacity=Math.max(wanted,memories.field8<<1>=1?memories.field8<<1:1),old=memories.field0;memories.field8=capacity;const fresh=allocate(capacity<<2);heap(fresh).bytes(fresh,0,memories.field4*4).fill(0);memories.field0=fresh;for(let i=0;i<memories.field4;i++)put(fresh,i*4,ptr(old,i*4));free(old);}
  memories.field4=wanted;put(memories.field0,(wanted-1)*4,null);put(memories.field0,(wanted-1)*4,memory);}

 // Port addition (the Add Sound Files... panel): the list is emptied (LB_RESETCONTENT) and filled again as WM_INITDIALOG does.
 function refill(area,hwnd){if(nil(hwnd))return;const page=get(area,0xdd4);if(page!==12&&page!==15)return;call('sendDlgItemMessageA',hwnd,0x4dd,0x184,0,0);listSetup(area,hwnd,0x4dd,sounds(area,page).list);}
 // ---- 15c30's rows of the list popup.
 function* commandTask(area,hwnd,id){
  if(id===1000){yield* playTask(area,h8(area),1);heap(area).bytes(area,0xdf8,1)[0]=0;return true;}
  if(id===1001){stop(area);return true;}
  if(id===1003){if(get(area,0xdd4)===12)hwnd=ptr(area,0xf00);call('sendDlgItemMessageA',hwnd,0x4dd,0x185,0,-1);updateSelection(area,get(area,0xdd4),null);return true;}
  return false;}
 const h8=area=>heap(area).bytes(area,0xdf8,0x100);
 return{procedure,procedureTask,procedureAsync,doubleClickRow,doubleClickTask,showTask,listSetup,acceptFile,quickCheckValid,listProcedure,leftClick,rightClick,updateSelection,playTask,play,stop,streamFiles,readFile,commandTask,refill};
}
