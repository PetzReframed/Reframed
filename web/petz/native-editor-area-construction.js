import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {createNativeDownloadAreaDestruction} from './native-download-area-destruction.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeOptionStorage} from './native-option-storage.js';
const modules=new WeakMap(),roots=new WeakSet(),downloads=new WeakSet(),banners=new WeakSet();
export const isNativeEditorIconsTable=value=>Boolean(value?.module&&modules.get(value.module)?.icons===value);
// The Editor filmstrip subclass's XAbstractDraw table 1f10c: +4 GetBits 439410, +8 CloseBits 4098f0 and +c GetBounds 439490
// are thunks to the Petz5Filmstrip bodies.
export const isNativeEditorIconsDrawingTable=value=>Boolean(value?.module&&modules.get(value.module)?.iconsDrawing===value);
export const isNativeEditorAreaTable=value=>roots.has(value);
export const isNativeEditorTimerTable=value=>Boolean(value?.module&&modules.get(value.module)?.timer===value);
export const isNativeEditorSurfaceTable=value=>Boolean(value?.module&&modules.get(value.module)?.surface===value);
export const isNativeEditorDrawPortTable=value=>Boolean(value?.module&&modules.get(value.module)?.drawPort===value);
export const isNativeEditorDownloadTable=value=>downloads.has(value);
export const isNativeEditorBannerTable=value=>banners.has(value);
// The Editor's Ledge subclass (Sprite_Ledge's exe Ledge): +8 is 10007e80, Ledge::~Ledge then PetzDelete.
// The Editor's XMemory subclass 1f804 (embedded sound files +d90 and path bitmaps +3cd8): +0 is 10006300 (~XMemory, then
// PetzDelete when flags & 1); +4 and +8 are thunks to XMemory::XAllocate 441b20 and FreeMyMemory 441ad0. XMemory's
// first word is a DWORD, so the table is its preferred-base address.
export const NATIVE_EDITOR_MEMORY_VTABLE=0x1001f804;
export const isNativeEditorLedgeTable=value=>Boolean(value?.module&&modules.get(value.module)?.ledge===value);
export function nativeEditorAreaTables(module){
 if(module?.container!=='Area/Editor.env'||module.sha256!=='7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba')throw Error('Native Editor requires verified original module.');
 if(!modules.has(module)){const table=rva=>Object.freeze({module,rva}),t={root:table(0x202dc),download:table(0x202d0),banner:table(0x202c0),listener:table(0x202a4),timer:table(0x2041c),head:table(0x20294),auxiliary:table(0x20784),surface:table(0x2042c),drawPort:table(0x2043c),icons:table(0x1f130),iconsDrawing:table(0x1f10c),lair:table(0x1eaac),lairMember:table(0x1ea9c),lairHead:table(0x1ea8c),ledge:table(0x1f834),footprint:table(0x2049c),footprintMember:table(0x2048c),footprintHead:table(0x2047c),vb:Object.freeze({module,rva:0x20420,field0:-4,field4:0x101c})};modules.set(module,t);roots.add(t.root);downloads.add(t.download);banners.add(t.banner);}
 return modules.get(module);
}

// Area_Editor1000a440..1000b40a. Embedded members and all automatic
// CString receivers share the original allocation/frame. Host failures retain
// their completed prefix; native ErrorType unwinds constructed owners only.
export function createNativeEditorAreaConstruction(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor construction requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p,ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const text=p=>{const b=bytes(p),n=b.indexOf(0);if(n<0)fail('terminated ANSI string');return String.fromCharCode(...b.subarray(0,n));};
 const strings=createNativeMenuStrings(world),ownedStrings=createNativeOberonAreaLoading(world);
 const invokeCaptured=(fn,...args)=>{if(typeof fn!=='function')fail('captured synchronous import');const result=fn.call(world,...args);if(result?.then)fail('captured synchronous import');return result;};
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor PetzNew failed'),{nativeCode:e.code});}
 function empty(row,plain=false){row.field0=plain?call('allocateNativePetConstruction',1):allocate(1);bytes(row.field0)[0]=0;}
 function clearStrings(raw,count,free=world.freeNativePetConstruction){for(let i=0;i<count;i++){const row=strings.row(raw,i);if(!nil(row.field0)){invokeCaptured(free,row.field0);row.field0=null;}}}
 function initializeStrings(raw,count){bytes(raw).fill(0,0,count*4);for(let i=0;i<count;i++)empty(strings.row(raw,i));}
 function freeVector(v,stringItems){const free=world.freeNativePetConstruction,count=v.field4,raw=v.field0;if(stringItems)clearStrings(raw,count,free);if(!nil(v.field0)){invokeCaptured(free,v.field0);v.field0=null;}}
 function vector(v,capacity=0){v.field8=capacity;v.field0=null;v.field4=0;v.field0=allocate(Math.imul(capacity,4));return v;}
 function ensure(v,wanted,stringItems){
  if(wanted<=v.field8)return v;const old=v.field0;v.field8=Math.max(1,v.field8<<1,wanted);const fresh=allocate(Math.imul(v.field8,4));v.field0=fresh;
  const count=v.field4;if(stringItems)initializeStrings(fresh,count);else bytes(fresh).fill(0,0,count*4);
  const copied=v.field4,current=v.field0;
  if(stringItems)for(let i=0;i<copied;i++)strings.assign(strings.row(current,i),strings.row(old,i));
  else{const src=new DataView(bytes(old).buffer,bytes(old).byteOffset,bytes(old).length),dst=new DataView(bytes(current).buffer,bytes(current).byteOffset,bytes(current).length);for(let i=0;i<copied;i++)dst.setInt32(i*4,src.getInt32(i*4,true),true);}
  const free=world.freeNativePetConstruction;if(stringItems)clearStrings(old,v.field4,free);if(!nil(old))invokeCaptured(free,old);return v;
 }
 function append(v,stringItems){ensure(v,(v.field4+1)|0,stringItems);const count=(v.field4+1)|0,raw=v.field0;v.field4=count;const row=strings.row(raw,count-1);if(stringItems)empty(row);else row.field0=0;return row;}
 function construct(raw,module,flag=1){
  const tables=nativeEditorAreaTables(module),heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared0x102c allocation');const area=createNativeAreaStorage(heap,raw,'editor'),v=createNativeHeapRecordViews(heap,raw),b=heap.bytes(raw),completed=[];
  const record=(o,n=4)=>{v.pointers.add(o);return v.record(o,n);},vec=o=>record(o,12),str=o=>record(o),memory=o=>heap.bytes(raw,o,32);
  for(const o of[0xc94,0xca0,0xca8,0xcac,0xcb0,0xce8,0xcf4,0xd00,0xd0c,0xd18,0xd24,0xd30,0xd40,0xd44,0xd50,0xd5c,0xd68,0xd84,0xd90,0xdbc,0xf08,0xf14,0xf48,0xf50,0xf54,0xf84,0xf88,0xf94,0xf98,0xf9c,0xfa0,0xfa4,0xfa8,0xfac,0xfb0,0xfb4,0xfb8,0xfbc,0xfc8,0xfd4,0xfe0,0xfec,0xff8,0x1004,0x1008,0x1014]){const r=record(o,12);Object.defineProperty(area,`field${o.toString(16)}`,{configurable:true,get:()=>r.field0,set:x=>{r.field0=x;}});}
  const scratch=call('getNativeEditorConstructionStackBytes',area,0x214);if(!(scratch instanceof Uint8Array)||scratch.length!==0x214)fail('actual0x214-byte automatic storage');const frame=heap.registerStackStorage(scratch),sv=createNativeHeapRecordViews(heap,frame);sv.pointers.add(0);const local=sv.record(0,0x14),buffer=heap.bytes(frame,0x14,512);
  const finish=fn=>completed.push(fn),makeVector=(o,items=false)=>{const row=vector(vec(o));finish(()=>freeVector(row,items));return row;},makeString=(o,plain=false)=>{const row=str(o);empty(row,plain);finish(()=>ownedStrings.destroyString(row));return row;},makeMemory=o=>{const m=createNativeRawMemory(world).construct(memory(o),null);finish(()=>createNativeMemoryDestruction(world).destroy(m));};
  const loadString=(module,id,out,n)=>world.loadStringA===undefined?createNativeLoadStringA(world).loadStringA(module,id,out,n):call('loadStringA',module,id,out,n);
  function loadLabel(o,id){const stack=call('getNativeEditorStringLoadStackBytes',0x204);if(!(stack instanceof Uint8Array)||stack.length!==0x204)fail('actual CString Load automatic bytes');const p=heap.registerStackStorage(stack),out=heap.bytes(p,4,512);try{const count=loadString(call('getShlGlobals').field518,id,out,512);if(count>0)strings.assignText(str(o),out);heap.releaseStackStorage(p);return Number(count!==0);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(p);throw error;}}
  let temporary=false;
  function appendText(o,value){ownedStrings.constructString(local,value);temporary=true;const target=append(vec(o),true);strings.assign(target,local);temporary=false;ownedStrings.destroyString(local);}
  function loadList(o,first,getShell){local.field4=first;while(loadString((getShell===undefined?call('getShlGlobals'):invokeCaptured(getShell)).field518,local.field4,buffer,512)!==0){appendText(o,buffer);local.field4=(local.field4+1)|0;}}
  try{
   if(flag!==0){area.field4=tables.vb;const head=area.field1020;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;finish(()=>{const links=createNativeReferenceLink(world);while(head.field4!==head)links.unlink(head.field4);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);});}
   createNativeDownloadAreaConstruction(world).construct(area,0);finish(()=>use('destroyNativeEditorDownloadArea',a=>createNativeDownloadAreaDestruction(world).destroy(a),area));
   record(0xc6c).field0=Object.freeze({address:0x5bdcbc});area.flagc80=0;area.flagc81=0;
   const history=makeVector(0xc94,true);area.fieldc90=50;area.fieldc84=0;area.fieldc88=0;area.flagc8c=0;area.flagc8d=0;ensure(history,0,true);const oldCount=history.field4;if(oldCount<0)initializeStrings(heap.bytes(history.field0,oldCount*4),-oldCount);else if(oldCount>0)clearStrings(history.field0,oldCount);history.field4=0;
   makeString(0xca0);makeString(0xca8,true);makeString(0xcac,true);makeString(0xcb0,true);makeMemory(0xcb4);area.fieldcd4=0;area.flagca4=0;
   makeString(0xce8);for(const o of[0xcf4,0xd00,0xd0c,0xd18,0xd24,0xd30])makeVector(o);makeString(0xd40);
   for(let i=0;i<4;i++)makeVector(0xd44+i*12,true);
   makeVector(0xd84,true);makeVector(0xd90);makeMemory(0xd9c);makeString(0xdbc);area.fielddc0=tables.timer;makeVector(0xf08);makeVector(0xf14);
   for(const o of[0xf48,0xf50,0xf54,0xf84])makeString(o);makeVector(0xf88,true);
   for(const o of[0xf94,0xf98,0xf9c,0xfa0,0xfa4,0xfa8,0xfac,0xfb0,0xfb4,0xfb8])makeString(o);
   for(const o of[0xfbc,0xfc8,0xfd4,0xfe0,0xfec,0xff8])makeVector(o,true);makeString(0x1004);makeVector(0x1008,true);makeVector(0x1014,true);
   area.field0=tables.root;area.fieldae8.field0=tables.download;area.fieldc18.field0=tables.banner;record(0xc6c).field0=tables.listener;area[`field${(area.field4.field4+4).toString(16)}`].field0=tables.head;
   area.flagf44=0;area.fieldf20=1;area.flagf28=0;
   for(const offset of[0x68,0x9c,0x1a0,0])heap.writePointer(area.field668,offset+0x2c,record(0xc6c));
   for(const o of[0xf60,0xcf0,0xf24,0xdc4,0xdc8,0xdcc,0xdd0,0xf74,0xf04])area[`field${o.toString(16)}`]=0;area.flagf68=0;
   const capturedShell=world.getShlGlobals;for(const [o,id]of[[0xfec,0x206c],[0xff8,0x2094],[0xfc8,0x1f72],[0xfd4,0x1fa4]])loadList(o,id,capturedShell);
   area.fieldd3c=0;loadLabel(0xfb4,0x2042);loadLabel(0xfb8,0x2043);loadList(0xfe0,0x1fd6);area.fieldcec=0;loadList(0xfbc,0x2008);
   for(const [o,value]of[[0xd74,15],[0xd78,42],[0xd7c,62],[0xd80,85]])area[`field${o.toString(16)}`]=value;
   for(const [o,id]of[[0xf94,0x203a],[0xf98,0x203b],[0xf9c,0x203c],[0xfa0,0x204c],[0xfa4,0x203e],[0xfa8,0x203f]])loadLabel(o,id);
   const times=[1,2,5,10,20,30,40,50,60,120,180,240,300,360,420,480,540,600,900,1200,1500,1800];
   function appendNumber(o,value){const row=append(vec(o),false),p=bytes(heap.owner(row)),d=new DataView(p.buffer,p.byteOffset,p.length),offset=bytes(row).byteOffset-p.byteOffset;d.setInt32(offset,value,true);}
   function formatList(numbers,out,zero){local.field4=0;while(local.field4<vec(numbers).field4){const p=bytes(vec(numbers).field0),value=new DataView(p.buffer,p.byteOffset,p.length).getInt32(local.field4*4,true);let label;if(value===0)label=text(str(zero).field0);else if(value===1)label='1 '+text(str(0xf9c).field0);else if(value<60)label=String(value)+' '+text(str(0xfa0).field0);else if(value===60)label='1 '+text(str(0xf94).field0);else label=String(Math.trunc(value/60))+' '+text(str(0xf98).field0);buffer.set(ansi(label));appendText(out,buffer);local.field4=(local.field4+1)|0;}}
   for(const value of times)appendNumber(0xf08,value);formatList(0xf08,0x1008,0xfa4);
   for(const value of[0,...times])appendNumber(0xf14,value);formatList(0xf14,0x1014,0xfa8);
   area.fieldf30=0;for(const o of[0xf34,0xf38,0xf3c,0xf40])area[`field${o.toString(16)}`]=-1;
   for(const o of[0xf64,0xdd4,0xf00])area[`field${o.toString(16)}`]=0;
   const key=call('readNativeEditorModulePointer',module,0x24154),option=call('getNativeEditorModuleStaticBytes',module,0x24ed4,1);bytes(option)[0]=0;use('readNativeEditorOption',(name,out)=>createNativeOptionStorage(world).read(world.global6658d0,name,out,1,3,0),key,option);
   loadLabel(0xfac,0x2040);strings.assignText(str(0xfb0),ansi('\\/:*?"<>|'));
   for(const o of[0xf4c,0xf78,0xf58,0xf7c,0xf80])area[`field${o.toString(16)}`]=0;area.flagca4=0;area.flagf44=1;area.flagce4=0;area.flagf5c=0;
   heap.releaseStackStorage(frame);return area;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(temporary)ownedStrings.destroyString(local);for(const cleanup of completed.reverse())cleanup();heap.releaseStackStorage(frame);}throw error;}
 }
 return{construct};
}



