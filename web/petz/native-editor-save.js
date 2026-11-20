import {createNativeEditorSceneName} from './native-editor-scene-name.js';
import {createNativeEditorBitmap} from './native-editor-bitmap.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeSmartMessageBox} from './native-smart-message-box.js';
import {createNativeEditorAreaExit} from './native-editor-area-exit.js';
import {createNativeEditorMenuIcon} from './native-editor-menu-icon.js';
import {createNativeEditorPage} from './native-editor-page.js';
import {createNativeEditorCustomScene} from './native-editor-custom-scene.js';
import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeWorldCursor} from './native-world-cursor.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeAreaRegistration} from './native-area-registration.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeAreaHeadDeletion} from './native-area-head-deletion.js';
import {createNativeAreaDirectoryRefresh} from './native-area-directory-refresh.js';
import {createNativeGotoMenu} from './native-goto-menu.js';
import {createNativeEditorObjects} from './native-editor-objects.js';
import {createNativeEditorMedia} from './native-editor-media.js';
import {createNativeEditorSounds} from './native-editor-sounds.js';

// Editor.env save10010550..10010dd6 with its two typed catches (100108b5,
// 10010cf4), scene stream1000cd50..1000d5da, header1000d670..1000d829,
// pfvector<mystring> StreamOut10018340, contains1000d5e0 and Outline/Horizon
// StreamOut10001380. ostream::write is MSVCIRT8060; mystring::StreamOut491320
// writes its int32 strlen and bytes. The ostrstream is the MSVCIRT dynamic
// strstreambuf: setbuf9ac0 keeps only a nonzero size as its growth increment
// (the XLock pointer is ignored) and growth9810 adds max(increment,1).
// The ofstream is the browser filesystem's explicit FILE output. The backdrop
// bitmap row 1000d0d8 and the icon are native-editor-media.js, the sound files 1000d452 native-editor-sounds.js;
// non-Outline object StreamOut slots remain explicit boundaries. Overwrite removes the old registry reference and deletes
// only an Area_Editor, as the original RTTI guard10010baf requires.
export const NATIVE_EDITOR_SIGNATURE='Playscene Editor (c) 2002 Ubi Soft Inc.';
export function createNativeEditorSave(world){
 const nil=x=>x===null||x===0||x===undefined,fail=n=>{throw Error(`Native Editor save requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const memory=a=>nativeRuntimeMemoryFor(a)??fail('shared Editor owner'),bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const length=p=>{const b=bytes(p),n=b.indexOf(0);if(n<0)fail('terminated ANSI string');return n;},ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const strings=createNativeOberonAreaLoading(world),text=createNativeMenuStrings(world),raw=createNativeRawMemory(world),destroyMemory=createNativeMemoryDestruction(world);
 const smart=(...a)=>use('showNativeSmartMessageBox401df0',(...b)=>createNativeSmartMessageBox(world).showTask(...b),...a);
 const cursor=(type,flag)=>use('resetNativeAlpoInputCursor',(m,t,f)=>createNativeWorldCursor(world).resetInput(m,t,f),world.global663238,type,flag);
 function frame(area,name,n){const h=memory(area),b=call(name,area,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');return h.registerStackStorage(b);}
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p))return p;const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor save allocation failed'),{nativeCode:e.code});}
 const free=slot=>{if(!nil(slot.field0)){call('freeNativePetConstruction',slot.field0);slot.field0=null;}}; //10019980/PetzDelete
 // MSVCIRT ostrstream93c0 with setbuf9ac0 and overflow growth9810.
 function outputStream(){const s={storage:null,capacity:0,length:0,increment:0,failed:false};
  s.write=(source,count)=>{if(!(source instanceof Uint8Array)||count<0||count>source.length)fail('bounded ostream write');if(s.failed)return;for(let i=0;i<count;i++){if(s.length===s.capacity){const n=(s.capacity+Math.max(s.increment,1))|0,next=call('allocateNativePetConstruction',n);if(nil(next)){s.failed=true;return;}if(s.storage!==null){bytes(next).set(bytes(s.storage).subarray(0,s.capacity));call('freeNativePetConstruction',s.storage);}s.storage=next;s.capacity=n;}bytes(s.storage)[s.length++]=source[i];}};
  s.release=()=>{if(s.storage!==null){call('freeNativePetConstruction',s.storage);s.storage=null;}};return s;}
 const int32=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,n|0,true);return b;};
 const streamString=(out,p)=>{const n=length(p);out.write(int32(n),4);out.write(bytes(p),n);}; //491320
 const get=(p,o)=>{const b=bytes(p);return new DataView(b.buffer,b.byteOffset,b.length).getInt32(o,true);};
 function streamVector(out,area,o){const h=memory(area);out.write(bytes(area).subarray(o+4,o+8),4);for(let i=0;i<get(area,o+4);i++)streamString(out,h.readPointer(h.readPointer(area,o),i*4));} //10018340
 function actor(h,p){return p?.execution?p:createNativeActorStorage(h,p,'alpo');}
 function streamObject(out,h,p,slot,flag){const a=actor(h,p),table=a.execution.field0;
  if(slot===0x2dc&&nativeEditorOutlineKind(table)){const s=a.execution,n=s.field3c68;out.write(int32(n),4);out.write(nil(s.field3c64)?new Uint8Array(0):bytes(s.field3c64),n<<3);out.write(Uint8Array.of(Number(s.flag3cb4)&255),1);return;} //10001380
  if(slot===0x31c&&nativeEditorOutlineKind(table)==='path')return createNativeEditorObjects(world).streamOutPath(a,out,flag,streamString); //10006320
  if(slot===0x318&&nativeEditorOutlineKind(table)==='interaction')return createNativeEditorObjects(world).streamOutInteraction(a,out,flag,streamString); //100089d0
  return call('invokeNativeEditorStreamVirtual',p,table,slot,out,flag);}
 const contains=(h,vector,name)=>{const n=vector.field4;for(let i=0;i<n;i++)if(length(h.readPointer(vector.field0,i*4))===length(name)&&bytes(h.readPointer(vector.field0,i*4)).subarray(0,length(name)).every((c,j)=>c===bytes(name)[j]))return true;return false;}; //1000d5e0
 // 1000d670: header record at Area+ca0 (+0 CString, +4 byte, +8 description,
 // +c author, +34 id). rand/rand/GetTickCount only replace a zero id.
 function header(area,out,name,icon){const h=memory(area),base=0xca0,v=createNativeHeapRecordViews(h,area);v.pointers.add(base+0xc);
  out.write(Uint8Array.of(0,0,0,5),4);streamString(out,ansi(NATIVE_EDITOR_SIGNATURE)); //10024cbc
  out.write(bytes(area).subarray(base+4,base+5),1);streamString(out,h.readPointer(area,base));
  const author=v.record(base+0xc,4);if(bytes(author.field0)[0]===0)text.assignText(author,call('getShlGlobals').field240);streamString(out,author.field0);
  if(!nil(icon)&&bytes(icon)[0]!==0){out.write(Uint8Array.of(1),1);createNativeEditorMedia(world).streamIcon(area,out,icon);}else out.write(Uint8Array.of(0),1);
  streamString(out,h.readPointer(area,base+8));streamString(out,name.field0);
  if(get(area,base+0x34)===0){let id;do{id=Math.imul(call('nextRandom'),call('nextRandom'));id=Math.imul(id,call('getTickCount')>>>0);}while(id===0);new DataView(bytes(area).buffer,bytes(area).byteOffset).setInt32(base+0x34,id,true);}
  out.write(bytes(area).subarray(base+0x34,base+0x38),4);
 }
 // 1000cd50: flag 0 is the saved file; ca80 passes 1 and stops after +d74.
 function stream(area,out,flag){const h=memory(area),f=frame(area,'getNativeEditorStreamStackBytes',0x5c),v=createNativeHeapRecordViews(h,f);for(const o of[0,0x20,0x24,0x28])v.pointers.add(o);const name=v.record(0,4),list=v.record(0x20,12),more=v.record(0x2c,4),temp=v.record(0x30,4);let nameLive=false,listLive=false,moreLive=false;
  try{
   strings.constructString(name,bytes(h.readPointer(area,0xdbc)));nameLive=true; //490f40
   header(area,out,name,flag?null:h.readPointer(area,0xd40));
   out.write(bytes(area).subarray(0xce4,0xce5),1);streamString(out,h.readPointer(area,0xd40));streamString(out,h.readPointer(area,0xce8));
   for(const [o,n]of[[0xc84,4],[0xc88,4],[0xc8c,1],[0xc8d,1],[0xc90,4]])out.write(bytes(area).subarray(o,o+n),n);streamVector(out,area,0xc94);
   for(const [o,n]of[[0xc80,1],[0xc81,1],[0xcec,4]])out.write(bytes(area).subarray(o,o+n),n);
   streamObject(out,h,h.readPointer(area,0xcf0),0x2dc);
   const each=(o,body)=>{out.write(int32(get(area,o+4)),4);for(let i=0;i<get(area,o+4);i++)body(h.readPointer(h.readPointer(area,o),i*4));};
   each(0xcf4,p=>streamObject(out,h,p,0x2dc));each(0xd00,p=>streamObject(out,h,p,0x2dc));
   // Below-horizon rows (1000cee4) write +3cc0..+3ccc and the +3cd0 sounds first;
   // above-horizon rows (1000cf75) write +3cc0 and +3cc1 first.
   each(0xd0c,p=>{createNativeEditorObjects(world).saveBelow(p,out);streamVector(out,p,0x3cd0);streamObject(out,h,p,0x2dc);});each(0xd18,p=>{createNativeEditorObjects(world).saveAbove(p,out);streamObject(out,h,p,0x2dc);});
   each(0xd30,p=>streamObject(out,h,p,0x318,flag));each(0xd24,p=>streamObject(out,h,p,0x31c,flag));
   for(let g=0;g<4;g++)streamVector(out,area,0xd44+g*12);
   out.write(bytes(area).subarray(0xd74,0xd84),16);
   if(!(Number(flag)&255)){
    if(bytes(h.readPointer(area,0xce8))[0]===0)out.write(Uint8Array.of(0),1);else{out.write(Uint8Array.of(1),1);createNativeEditorMedia(world).streamBackdrop(area,out,h.bytes(f,0x3c,0x20));}
    list.field4=0;list.field8=0;list.field0=allocate(0);listLive=true; //PetzNew(0)
    strings.constructString(more,ansi('more'));moreLive=true;
    // 10018a80 grows to max(2*capacity or 1,count+1), copy-assigns old rows
    // with491240, frees them and the old array; 491240 fills the new row.
    const cell=(p,i)=>{const c=createNativeHeapRecordViews(h,p);c.pointers.add(i*4);return c.record(i*4,4);};
    const add=s=>{if(contains(h,list,s))return;strings.constructString(temp,bytes(s));try{if(list.field4+1>list.field8){const old=list.field0,cap=Math.max(list.field8<<1>0?list.field8<<1:1,list.field4+1);list.field8=cap;const next=allocate(cap<<2);list.field0=next;for(let i=0;i<list.field4;i++){h.writePointer(next,i*4,null);text.assignText(cell(next,i),h.readPointer(old,i*4));}for(let i=0;i<list.field4;i++){const q=h.readPointer(old,i*4);if(!nil(q)){call('freeNativePetConstruction',q);h.writePointer(old,i*4,null);}}if(!nil(old))call('freeNativePetConstruction',old);}h.writePointer(list.field0,list.field4*4,null);list.field4++;text.assignText(cell(list.field0,list.field4-1),temp.field0);}finally{free(temp);}};
    for(let g=0;g<4;g++){const o=0xd44+g*12;for(let i=0;i<get(area,o+4);i++)add(h.readPointer(h.readPointer(area,o),i*4));}
    // 1000d1db: each below-horizon area's contact sounds (1000d5e0, 10018a80 and operator=); 1000d27e: each
    // interaction's +3ccc sounds, with the strcmp loop inlined and 10018240 (the same growth and copy).
    for(let j=0;j<get(area,0xd10);j++){const p=h.readPointer(h.readPointer(area,0xd0c),j*4);for(let i=0;i<get(p,0x3cd4);i++)add(h.readPointer(h.readPointer(p,0x3cd0),i*4));}
    for(let j=0;j<get(area,0xd34);j++){const p=h.readPointer(h.readPointer(area,0xd30),j*4);for(let i=0;i<get(p,0x3cd0);i++){const s=h.readPointer(h.readPointer(p,0x3ccc),i*4);if(!contains(h,list,s))add(s);}}
    for(let i=0;i<get(area,0xc98);i++){const s=h.readPointer(h.readPointer(area,0xc94),i*4);if(!contains(h,list,s))add(s);}
    if(list.field4>0)use('streamNativeEditorSoundFiles1000d452',(a,o,l,m)=>createNativeEditorSounds(world).streamFiles(a,o,l,m,h.bytes(f,0x3c,0x20),streamString),area,out,list,more);
    text.assignText(more,ansi('done'));streamString(out,more.field0);
    moreLive=false;free(more);
    for(let i=0;i<list.field4;i++){const p=h.readPointer(list.field0,i*4);if(!nil(p)){call('freeNativePetConstruction',p);h.writePointer(list.field0,i*4,null);}} //10017b00
    listLive=false;call('freeNativePetConstruction',list.field0);list.field0=null;
   }
   nameLive=false;free(name);h.releaseStackStorage(f);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(moreLive)free(more);if(listLive){for(let i=0;i<list.field4;i++){const p=h.readPointer(list.field0,i*4);if(!nil(p))call('freeNativePetConstruction',p);}call('freeNativePetConstruction',list.field0);}if(nameLive)free(name);h.releaseStackStorage(f);}throw e;}
 }
 const CAUGHT=[0x3f,0x40,0x41,6,0xe];
 function* saveTask(area){
  const h=memory(area),f=frame(area,'getNativeEditorSaveStackBytes',0x188),b=h.bytes(f),v=createNativeHeapRecordViews(h,f);for(const o of[0x174,0x16c,0x12c,0x134,0x138,0x13c])v.pointers.add(o);
  const path=v.record(0x174,4),title=v.record(0x16c,4),av=createNativeHeapRecordViews(h,area);av.pointers.add(0xdbc);const name=av.record(0xdbc,4),shell=()=>call('getShlGlobals');
  let mem=null,pathLive=false,out=null;const release=()=>{if(out){out.release();out=null;}if(pathLive){pathLive=false;free(path);}if(mem){destroyMemory.destroy(mem);mem=null;}h.releaseStackStorage(f);};
  try{
   mem=raw.construct(b.subarray(0x10c,0x12c),null);
   if(area.fielddd4===20){use('readNativeEditorDialogString491360',createNativeEditorAreaExit(world).readDialogString,name,h.readPointer(area,0xf60),0x4f5);if(bytes(name.field0)[0]===0){yield* resolveNativeTaskResultTask(smart(null,0x1f44,0x1f45,0x2030));release();return 0;}}
   else if(bytes(name.field0)[0]===0){yield* resolveNativeTaskResultTask(use('requestNativeEditorSceneName100173b0',createNativeEditorSceneName(world).showTask,area,0xd1,0));if(bytes(name.field0)[0]===0){release();return 0;}}
   const invalid=()=>{const set=bytes(h.readPointer(area,0xfb0)).subarray(0,length(h.readPointer(area,0xfb0))),s=bytes(name.field0).subarray(0,length(name.field0));return s.some(c=>set.includes(c));}; //strpbrk
   let renamed=false;if(invalid()){renamed=true;do{if((yield* resolveNativeTaskResultTask(use('requestNativeEditorSceneName100173b0',createNativeEditorSceneName(world).showTask,area,0x12e,1)))===2){text.assignText(name,call('getNativeEditorModuleStaticBytes',area.field0.module,0x24f50,1));release();return 0;}}while(invalid());}
   if(area.fielddd4===20&&renamed)call('setDlgItemTextA',h.readPointer(area,0xf60),0x4f5,name.field0);
   cursor(-0x63,0);
   strings.constructString(path,shell().field38);pathLive=true;for(const s of[ansi('\\Resource\\Area\\'),name.field0,ansi('.env')])text.appendText(path,s);
   if((world.isReadOnlyPlayscenePath??world.isReadOnlyFile)?.call(world,bytes(path.field0))){cursor(0,0);yield* resolveNativeTaskResultTask(smart(null,0x1f4a,0x1f4b,0x2030,path.field0));release();return 0;}
   const file=call('constructNativePetSaveFileInput',bytes(path.field0),0xa1,call('getNativePetSaveFileOpenProtection'),1);
   if(file.fileDescriptor!==-1){
    const record=b.subarray(0x12c,0x164),slots=[0x12c,0x134,0x138,0x13c].map(o=>v.record(o,4));let headerMemory=null,live=0,answer=null,failed=false;
    const unwind=()=>{if(headerMemory){destroyMemory.destroy(headerMemory);headerMemory=null;}for(const s of slots.slice(1,live).reverse())free(s);if(live>0)free(slots[0]);live=0;};
    try{slots[0].field0=allocate(1);bytes(slots[0].field0)[0]=0;live=1;for(const s of slots.slice(1)){strings.constructString(s,ansi(''));live++;}headerMemory=raw.construct(record.subarray(0x14,0x34),null);new DataView(record.buffer,record.byteOffset).setInt32(0x34,0,true);record[4]=0;
     try{use('readNativeEditorSavedHeader1000d830',(r,i,m)=>createNativeEditorMenuIcon(world).header(r,i,m),record,file,headerMemory);}
     catch(e){if(!Number.isInteger(e?.nativeCode))throw e;failed=true;} //typed catch100108b5
     if(failed){cursor(0,0);if((yield* resolveNativeTaskResultTask(smart(null,0x1f46,0x1f47,0x2004,name.field0)))===6)yield* resolveNativeTaskResultTask(smart(null,0x1f52,0x1f53,0x2000,path.field0));world.global6696c4=world.global6696c0;world.global6696c0=0;answer=7;}
     else if(get(area,0xcd4)!==new DataView(record.buffer,record.byteOffset).getInt32(0x34,true)){cursor(0,0);answer=yield* resolveNativeTaskResultTask(smart(null,0x1f46,0x1f47,0x2004,name.field0));}
     unwind();
    }finally{unwind();call('closeNativePetSaveFileInput',file);call('destroyNativePetSaveFileInput',file);}
    if(answer===7){release();return 0;}
   }else call('destroyNativePetSaveFileInput',file);
   out=outputStream();raw.allocate(mem,50000,0);raw.lock(mem,0,0);if(mem.field8)out.increment=mem.field8|0; //XAllocate, XLock, setbuf9ac0
   try{yield* createNativeEditorBitmap(world).withMessagesTask(area,()=>stream(area,out,0));}
   catch(e){if(!Number.isInteger(e?.nativeCode))throw e;cursor(0,0);if(!CAUGHT.includes(e.nativeCode))throw e;world.global6696c4=world.global6696c0;world.global6696c0=0;yield* resolveNativeTaskResultTask(smart(null,0x1f48,0x1f49,0x2030,path.field0));release();return 0;} //10010cf4
   const output=call('constructNativeEditorFileOutput',bytes(path.field0),0x82,call('getNativePetSaveFileOpenProtection'),1);
   try{
    if(output.fileDescriptor===-1){cursor(0,0);yield* resolveNativeTaskResultTask(smart(null,0x1f4a,0x1f4b,0x2030,path.field0));release();return 0;}
    // str9ae0 freezes the buffer; seekoff(0,end)/(0,beg) give its length.
    call('writeNativeEditorFileOutput',output,out.storage===null?new Uint8Array(0):bytes(out.storage),out.length);call('closeNativeEditorFileOutput',output);
   }finally{call('destroyNativeEditorFileOutput',output);}
   const oberon=world.global66a810;
   if(!nil(use('findNativeArea4ced30',(m,n)=>createNativeAreaLookup(world).find(m,n),oberon,name.field0))){
    const previous=use('removeNativeEditorSavedArea4cd710',(m,n)=>createNativeAreaRegistration(world).remove(m,n),oberon,name.field0);
    if(!nil(previous)&&isNativeEditorAreaTable(previous.field0)){
     const head=previous['field'+((previous.field4.field4+4)|0).toString(16)];
     // The replaced room's destructor ends in ~DownloadArea (4aff81..4affdb), which writes the window's place s_AreaLoc
     // 66a0c8 to the options and empties it. The new room is initialized by Area::RealInitArea 4ad790 (1000bed7), which
     // does not fill it again, and the original's next WM_WINDOWPOSCHANGED measures the unmoved window into it (4aee50).
     // No such message follows a save here, so the place is kept for the next room's MoveMyWindow 4b0bb0.
     const place=world.global66a0c8,kept=place?[place.field0,place.field4,place.field8,place.fieldc]:null;
     createNativeAreaHeadDeletion(world).invoke(previous,head,head.field0,8,1);
     if(kept)[place.field0,place.field4,place.field8,place.fieldc]=kept;
    }
   }
   use('loadNativeEditorCustomScene1000bdc0',(m,n)=>createNativeEditorCustomScene(world).load(m,n),area.field0.module,name.field0); //Area+98 is1000bdc0; its result is discarded.
   use('findNativeUserAreas4bb1b0',l=>createNativeAreaDirectoryRefresh(world).enumerate(l),world.global66a360);
   use('buildNativeOberonGotoMenu408db0',m=>createNativeGotoMenu(world).build(m),world.global658868);
   const hwnd=h.readPointer(area,0xf60);
   if(bytes(name.field0)[0]===0)call('setWindowTextA',hwnd,h.readPointer(area,0xfac));else{createNativeEditorPage(world).resourceString(area,title,0x204b,name.field0);call('setWindowTextA',hwnd,title.field0);free(title);}
   yield* resolveNativeTaskResultTask(smart(null,0x1f4c,0x1f4d,0x2000,name.field0));
   area.flagce4=1;cursor(0,0);release();return 1;
  }catch(e){if(Number.isInteger(e?.nativeCode))release();throw e;}
 }
 return{saveTask,save:a=>runNativeSynchronousTask(saveTask(a)),stream,header,outputStream};
}
