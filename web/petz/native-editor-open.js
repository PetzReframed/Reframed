import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {createNativeEditorMenuIcon} from './native-editor-menu-icon.js';
import {createNativeEditorAreaState} from './native-editor-area-state.js';
import {createNativeEditorBackdrop} from './native-editor-backdrop.js';
import {createNativeEditorPage} from './native-editor-page.js';
import {createNativeEditorOutline,nativeEditorOutlineKind} from './native-editor-outline.js';
import {createNativeEditorSave} from './native-editor-save.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeLnzAggregateReading} from './native-lnz-aggregate-reading.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativePetSaveInput} from './native-pet-save-input.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
import {createNativeEditorObjects} from './native-editor-objects.js';
import {createNativeEditorSounds} from './native-editor-sounds.js';

// Editor.env opening a playscene and the wizard state kept between entries:
// scene selection1000fc80..1000fd5f, open100101a0..10010427 with its typed
// ErrorType catch1001025d, reader1000d910..1000e46c, the positive saved-state
// branch of Restore1000cc1e..1000ccdb with its typed catch1000cc6f, and the
// exit save1000ca80..1000cb98. The header is1000d830 (menu icon), the vector
// resize is10018110, Reset is10014cd0 (Area state), the Horizon's StreamIn
// 100013d0 is in the Outline owner. Sprite_Surface_Above (+d18), Sprite_Surface_Below (+d0c), mousehole (+d00), ledge (+cf4), path (+d24) and interaction (+d30) rows are read by
// native-editor-objects.js; the "more" sound files (1000e16d, only reached by flag0 files with sounds) are
// native-editor-sounds.js.
export function createNativeEditorOpen(world){
 const nil=x=>x===null||x===0||x===undefined,fail=n=>{throw Error(`Native Editor open requires ${n}.`);};
 const captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a),use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const memory=a=>nativeRuntimeMemoryFor(a)??fail('shared Editor owner'),bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p,module=a=>a.field0.module;
 const text=p=>{const b=bytes(p),n=b.indexOf(0);if(n<0)fail('terminated ANSI string');return String.fromCharCode(...b.subarray(0,n));},ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 // istrstream (MSVCIRT import1001d03c) over the saved state: its reads go to the byte input, not the filesystem ifstream.
 const memoryInputs=new WeakSet(),scoped=new Proxy(world,{get(target,key){if(key==='readNativePetSaveStream')return(input,out,n)=>memoryInputs.has(input)?input.read(out,n):captured(target.readNativePetSaveStream,'readNativePetSaveStream',input,out,n);const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;}});
 const strings=createNativeMenuStrings(world),owned=createNativeOberonAreaLoading(world),reader=createNativeLnzAggregateReading(scoped),outline=createNativeEditorOutline(scoped),state=createNativeEditorAreaState(world);
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p))return p;const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor open allocation failed'),{nativeCode:e.code});} //PetzNew
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function frame(area,n){const h=memory(area),b=call('getNativeEditorOpenStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');return h.registerStackStorage(b);}
 const slot=(area,o)=>{const v=createNativeHeapRecordViews(memory(area),area);v.pointers.add(o);return v.record(o,o===0xc94||o>=0xcf4&&o<0xd84?12:4);};
 const actor=(h,p)=>p?.execution?p:createNativeActorStorage(h,h.owner(p),'alpo');
 const reset=area=>use('resetNativeEditorArea10014cd0',a=>state.reset(a),area);
 // SafeStringCopy(theirErrorParamString1,"",0x3ff); theirError=9; 10001810 (given the
 // Area_Editor.cpp line) is the verified diagnostic RET.
 function error9(_line){const e=call('getRawMemoryErrorState');e.parameter='';e.code=9;throw Object.assign(Error('Native Editor playscene data failure.'),{nativeCode:9,parameter:''});}
 // 10018110 pfvector<mystring>::SetSize: growth409cf0 shape, then construct
 // new empty rows (10018c40) or delete the dropped tail.
 function setSize(h,v,n){strings.ensure(v,n);const count=v.field4;if(n>count)strings.construct(h.bytes(v.field0,count*4,(n-count)*4),n-count);else for(let i=n;i<count;i++){const row=strings.row(v.field0,i);if(!nil(row.field0)){free(row.field0);row.field0=null;}}v.field4=n;}
 const OBJECTS=[[0xcf4,0xdf7],[0xd00,0xe01],[0xd0c,0xe0d],[0xd18,0xe19],[0xd30,0xe22],[0xd24,0xe2b]];
 // 1000d910(this Area, istream, flag). flag1 (open from the wizard, saved
 // state) stops after +d74; flag0 also reads the bitmap and sound files.
 function read(area,input,flag){
  const h=memory(area),f=frame(area,0x34),b=h.bytes(f),d=new DataView(b.buffer,b.byteOffset,0x34),fv=createNativeHeapRecordViews(h,f);fv.pointers.add(4);const temp=fv.record(4,4);let tempLive=false;
  const rd=(out,n)=>captured(scoped.readNativePetSaveStream,'readNativePetSaveStream',input,out,n),rd2=(_i,out,n)=>rd(out,n),objects=createNativeEditorObjects(scoped),at=(o,n)=>h.bytes(area,o,n),int=o=>d.getInt32(o,true);
  try{
   d.setInt32(0x30,flag,true);area.flagf44=0;
   use('readNativeEditorSavedHeader1000d830',(r,i)=>createNativeEditorMenuIcon(scoped).header(r,i,null),at(0xca0,0x38),input);
   rd(at(0xce4,1),1);reader.readString(at(0xd40,4),input);reader.readString(at(0xce8,4),input);
   for(const [o,n]of[[0xc84,4],[0xc88,4],[0xc8c,1],[0xc8d,1],[0xc90,4]])rd(at(o,n),n);
   const vector=o=>{rd(b.subarray(0xc,0x10),4);const v=slot(area,o);setSize(h,v,int(0xc));for(let i=0;i<v.field4;i++)reader.readString(h.bytes(v.field0,i*4,4),input);};
   vector(0xc94);
   for(const [o,n]of[[0xc80,1],[0xc81,1],[0xcec,4]])rd(at(o,n),n);
   const horizon=actor(h,h.readPointer(area,0xcf0)),table=horizon.execution.field0;if(nativeEditorOutlineKind(table))outline.invoke(horizon,table,0x2e0,input);else call('invokeNativeEditorStreamVirtual',horizon,table,0x2e0,input);
   // Each count starts at -1 in the reused argument slot: a failed read is a mismatch.
   for(const [o,line]of OBJECTS){d.setInt32(0x2c,-1,true);rd(b.subarray(0x2c,0x30),4);for(let i=0;i<int(0x2c);i++){if(o===0xd18)objects.readAbove(area,input,rd2);else if(o===0xd0c)objects.readBelow(area,input,rd2,v=>{rd(b.subarray(0xc,0x10),4);setSize(h,v,int(0xc));for(let j=0;j<v.field4;j++)reader.readString(h.bytes(v.field0,j*4,4),input);});else if(o===0xd00)objects.readMousehole(area,input);else if(o===0xcf4)objects.readLedge(area,input);else if(o===0xd24)objects.readPath(area,input,flag,(v,n)=>{setSize(h,v,n);for(let j=0;j<v.field4;j++)reader.readString(h.bytes(v.field0,j*4,4),input);});else if(o===0xd30)objects.readInteraction(area,input,flag,(v,n)=>{setSize(h,v,n);for(let j=0;j<v.field4;j++)reader.readString(h.bytes(v.field0,j*4,4),input);});else call('readNativeEditorSceneObject1000d910',area,input,o,flag);}if(int(0x2c)!==slot(area,o).field4)error9(line);}
   for(let g=0;g<4;g++)vector(0xd44+g*12);
   rd(at(0xd74,16),16);
   if(!(b[0x30]&255)){
    rd(b.subarray(0x30,0x31),1);if(b[0x30])createNativeEditorMenuIcon(scoped).streamMemory(nativeMemoryStorage(at(0xd9c,32)),input); //XMemory::StreamIn
    temp.field0=allocate(1);bytes(temp.field0)[0]=0;tempLive=true;
    for(;;){reader.readString(b.subarray(4,8),input);const marker=text(temp.field0);if(marker!=='more'&&marker!=='done')error9(0xe42);if(marker!=='more')break;use('readNativeEditorSoundFile1000e16d',(a,i,t)=>createNativeEditorSounds(scoped).readFile(a,i,t,b.subarray(4,8)),area,input,temp);}
    tempLive=false;free(temp.field0);temp.field0=null;
   }
   area.flagf44=1;h.releaseStackStorage(f);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(tempLive){free(temp.field0);temp.field0=null;}h.releaseStackStorage(f);}throw e;}
 }
 const horizonTail=(h,area)=>{const p=actor(h,h.readPointer(area,0xcf0));outline.invoke(p,p.execution.field0,0x300);};
 // 100101a0(flag): <root>\Resource\Area\<+dbc>.env through a binary ifstream.
 function open(area,flag){
  const h=memory(area);if(bytes(h.readPointer(area,0xdbc))[0]===0)return;
  const f=frame(area,0x78),v=createNativeHeapRecordViews(h,f);v.pointers.add(0x70);const path=v.record(0x70,4);let pathLive=false,file=null;
  try{
   owned.constructString(path,call('getShlGlobals').field38);pathLive=true;for(const s of[ansi('\\Resource\\Area\\'),h.readPointer(area,0xdbc),ansi('.env')])strings.appendText(path,s);
   file=call('constructNativePetSaveFileInput',bytes(path.field0),0xa1,call('getNativePetSaveFileOpenProtection'),1);
   reset(area);
   try{read(area,file,flag);}
   // 9 (line118b) and 1 outside sscanf("%ld") 0..3000000 (line1194) become 9
   // with the path; 1 inside that range is swallowed; others rethrow theirError (line1198).
   catch(e){if(!Number.isInteger(e?.nativeCode))throw e;const s=call('getRawMemoryErrorState');let corrupt=e.nativeCode===9;
    if(e.nativeCode===1){const m=/^\s*([+-]?\d+)/.exec(String(s.parameter??''));const n=m?Number(BigInt.asIntN(32,BigInt(m[1]))):0;if(n>=0&&n<=3000000)e=null;else corrupt=true;}
    if(corrupt){world.global6696c4=world.global6696c0;world.global6696c0=0;s.parameter=text(path.field0).slice(0,1023);s.code=9;}
    if(e)throw Object.assign(Error('Native Editor playscene open failure.'),{nativeCode:s.code,parameter:s.parameter});
   }
   horizonTail(h,area);area.flagce4=1;
   call('destroyNativePetSaveFileInput',file);file=null;pathLive=false;free(path.field0);path.field0=null;h.releaseStackStorage(f);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(file)call('destroyNativePetSaveFileInput',file);if(pathLive){free(path.field0);path.field0=null;}h.releaseStackStorage(f);}throw e;}
 }
 // 1000fc80: CB_GETCURSEL; row0 is the new-playscene row.
 function select(area){
  const h=memory(area),send=world.sendDlgItemMessageA,name=()=>h.readPointer(area,0xdbc),index=captured(send,'SendDlgItemMessageA',h.readPointer(area,0xf60),0x563,0x147,0,0);
  if(index===0){if(bytes(name())[0]!==0){reset(area);strings.assignText(slot(area,0xdbc),call('getNativeEditorModuleStaticBytes',module(area),0x24f50,1));}}
  else{const n=captured(send,'captured SendDlgItemMessageA',h.readPointer(area,0xf60),0x563,0x149,index,0),buffer=allocate((n+1)|0);captured(send,'captured SendDlgItemMessageA',h.readPointer(area,0xf60),0x563,0x148,index,buffer);
   if(call('stricmp',buffer,name())!==0){strings.assignText(slot(area,0xdbc),buffer);open(area,1);}free(buffer);}
  use('updateNativeEditorBackdrop1000f300',(a,force)=>createNativeEditorBackdrop(world).update(a,force),area,0); //Area+9c is1000f2f0
  createNativeEditorPage(world).title(area,h.readPointer(area,0xf60));
 }
 // 1000cc1e..1000ccdb: size>0 from GetInstData (the caller's captured import).
 function restoreStream(area,size,getInstData){
  // The buffer has no unwind action: only the completed path deletes it.
  const h=memory(area),buffer=allocate(size);
  captured(getInstData,'captured GetInstData',world.global6658d0,call('readNativeEditorModulePointer',module(area),0x2415c),bytes(buffer),size,3,0);
  const input=createNativePetSaveInput(bytes(buffer).slice(0,size));memoryInputs.add(input);
  try{read(area,input,1);}catch(e){if(!Number.isInteger(e?.nativeCode))throw e;world.global6696c4=world.global6696c0;world.global6696c0=0;reset(area);}
  horizonTail(h,area);free(buffer);
 }
 // 1000ca80: ostrstream93c0 (dynamic strstreambuf9660, increment 1), stream
 // flag1, then SetInstData Size/Data/Wiz Page and SetInstCString Name.
 function saveState(area){
  if(area.fielddd4===22)return;
  const h=memory(area),f=frame(area,0x5c),size=h.bytes(f,0,4),out=createNativeEditorSave(world).outputStream(),key=rva=>call('readNativeEditorModulePointer',module(area),rva);out.increment=1;
  const set=(rva,source,n)=>use('writeNativeShellOption477ab0',(o,k,s,c,t)=>createNativeOptionWriting(world).write(o,k,s,c,t),world.global6658d0,key(rva),source,n,3);
  try{
   createNativeEditorSave(world).stream(area,out,1);
   // str9ae0 freezes the buffer; seekoff(0,end,out) is its length.
   new DataView(size.buffer,size.byteOffset,4).setInt32(0,out.length,true);
   set(0x24158,size,4);set(0x2415c,out.storage===null?null:bytes(out.storage),out.length);set(0x24160,h.bytes(area,0xdd4,4),4);
   const name=h.readPointer(area,0xdbc);use('writeNativeEditorExitString478120',(o,k,t)=>createNativeOptionWriting(world).write(o,k,t,bytes(t).indexOf(0)+1,1),world.global6658d0,key(0x24164),name);
   h.releaseStackStorage(f);
  }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(f);throw e;}
  // The original never calls freeze(0), so ~ostrstream keeps the frozen copy (bug fix).
  finally{out.release();}
 }
 return{select,open,read,restoreStream,saveState};
}
