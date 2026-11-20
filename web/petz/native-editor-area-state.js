import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {createNativeEditorOutline} from './native-editor-outline.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
import {createNativeRawMemory,NATIVE_RAW_MEMORY_VTABLE} from './native-raw-memory.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeEditorOpen} from './native-editor-open.js';

// Reset10014cd0 and its ClearObjects10014f00 dependency. Restore1000cba0
// completes the absent/nonpositive saved-size branch; the positive-size
// stream branch1000cc1e..ccdb is in Editor open.
export function createNativeEditorAreaState(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor state requires ${n}.`);},captured=(fn,name,...a)=>{if(typeof fn!=='function')fail(name);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${name}`);return r;},call=(n,...a)=>captured(world[n],n,...a);
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor state allocation failed'),{nativeCode:e.code});}
 const strings=createNativeMenuStrings(new Proxy(world,{get:(target,key)=>key==='allocateNativePetConstruction'?allocate:Reflect.get(target,key)}));
 const views=area=>createNativeHeapRecordViews(nativeRuntimeMemoryFor(area),area),vector=(v,o)=>{v.pointers.add(o);return v.record(o,12);},string=(v,o)=>{v.pointers.add(o);return v.record(o,4);};
 function automatic(area,size,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeEditorAreaStateStackBytes',area,size);if(!h||!(b instanceof Uint8Array)||b.length!==size)fail('exact automatic bytes');const frame=h.registerStackStorage(b);try{const result=body(h,frame);h.releaseStackStorage(frame);return result;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(frame);throw e;}}
 function deleting(child){const h=nativeRuntimeMemoryFor(child),table=child.execution?.field0??child.field0??h.readPointer(child,0);if(world.invokeNativeEditorStateVirtual!==undefined)return call('invokeNativeEditorStateVirtual',child,table,0,1);return createNativeActorDeletion(world).invoke(child,table,0,1);}
 function clearVector(area,v){const h=nativeRuntimeMemoryFor(area),raw=v.field0,count=v.field4>>>0;for(let i=0;i<count;i++){const child=h.readPointer(raw,i*4);if(!nil(child)){deleting(child);h.writePointer(raw,i*4,null);}}v.field4=0;}
 function clearObjects(area,all=1){return automatic(area,16,(h,raw)=>{const v=views(area);if(area.fielddd4===2||(all&255)!==0){const pointer=h.readPointer(area,0xcf0),actor=pointer.execution?pointer:createNativeActorStorage(h,pointer,'alpo');createNativeEditorOutline(world).resetHorizonPoints(actor,raw);void actor.execution.field3cbc; //17920(1,7,NULL): diagnostic RET path, no RNG.
  if((all&255)!==0){for(const offset of[0xcf4,0xd0c,0xd18,0xd24,0xd30,0xd00])clearVector(area,vector(v,offset));return;}}
  const offset=({3:0xcf4,12:0xd0c,13:0xd18,14:0xd24,15:0xd30,17:0xd00})[area.fielddd4];if(offset!==undefined)clearVector(area,vector(v,offset));
 });}
 function clearStrings(v,captureFree=false){strings.ensure(v,0);const count=v.field4,raw=v.field0,h=nativeRuntimeMemoryFor(raw);if(count<0)strings.construct(h.bytes(raw,count*4,-count*4),-count);else if(count>0){const free=captureFree?world.freeNativePetConstruction:null;for(let i=0;i<count;i++){const row=strings.row(raw,i),old=row.field0;if(!nil(old)){captured(captureFree?free:world.freeNativePetConstruction,'CString delete',old);row.field0=null;}}}v.field4=0;}
 function reset(area){return automatic(area,4,()=>{const h=nativeRuntimeMemoryFor(area),v=views(area),module=area.field0.module;clearObjects(area,1);area.flagc80=0;area.flagc81=0;area.fieldc84=0;area.fieldc88=0;area.flagc8c=0;area.flagc8d=0;area.fieldc90=50;
  clearStrings(vector(v,0xc94),true);const assign=world.assignNativeEditorStateString4911d0??strings.assignText,empty=()=>call('getNativeEditorModuleStaticBytes',module,0x24f50,1);
  for(const o of[0xce8,0xd40,0xca8])captured(assign,'captured CString assignment',string(v,o),empty());
  clearStrings(vector(v,0xc94));area.flagca4=0;captured(assign,'captured CString assignment',string(v,0xca0),empty());
  for(let i=0;i<4;i++)clearStrings(vector(v,0xd44+i*12));
  for(let i=0;i<4;i++){const b=call('getNativeEditorModuleStaticBytes',module,0x1d8c8+i*4,4);area[`field${(0xd74+i*4).toString(16)}`]=new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}
  const child=h.readPointer(area,0xd3c);if(!nil(child)){deleting(child);h.writePointer(area,0xd3c,null);}clearStrings(vector(v,0xd84));clearVector(area,vector(v,0xd90));
  const memory=nativeMemoryStorage(h.bytes(area,0xd9c,32));if(!nil(memory.field18)){if(memory.field0===NATIVE_RAW_MEMORY_VTABLE)createNativeRawMemory(world).free(memory);else call('invokeNativeEditorStateVirtual',memory,memory.field0,8);}
  area.fieldcd4=0;area.flagce4=0;area.flagf44=1;
 });}
 function restore(area){return automatic(area,0x16c,(h,raw)=>{const module=area.field0.module,b=h.bytes(raw),d=new DataView(b.buffer,b.byteOffset,b.length),v=views(area),name=h.bytes(raw,0,256),size=h.bytes(raw,0x164,4);name[0]=call('getNativeEditorModuleStaticBytes',module,0x24f50,1)[0];name.fill(0,1);d.setInt32(0x164,0,true);
  const read=world.readNativeEditorStateData477e40??((...args)=>createNativeOptionStorage(world).read(...args)),key=rva=>call('readNativeEditorModulePointer',module,rva);
  captured(read,'captured GetInstData',world.global6658d0,key(0x24158),size,4,3,0);reset(area);
  if(d.getInt32(0x164,true)>0){if(world.restoreNativeEditorSavedStream1000cc1e===undefined)createNativeEditorOpen(world).restoreStream(area,d.getInt32(0x164,true),read);else call('restoreNativeEditorSavedStream1000cc1e',area,d.getInt32(0x164,true),read);}
  // GetInstCString478100 uses the current GetInstData import, unlike EBX.
  const current=world.readNativeEditorStateData477e40??((...args)=>createNativeOptionStorage(world).read(...args));captured(current,'GetInstCString',world.global6658d0,key(0x24164),name,256,1,0);
  if(world.assignNativeEditorStateString4911d0===undefined)strings.assignText(string(v,0xdbc),name);else call('assignNativeEditorStateString4911d0',string(v,0xdbc),name);
  area.fielddd4=0;captured(read,'captured GetInstData',world.global6658d0,key(0x24160),h.bytes(area,0xdd4,4),4,3,0);
 });}
 return{reset,restore,clearObjects};
}
