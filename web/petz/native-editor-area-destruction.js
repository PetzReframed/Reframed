import {nativeEditorAreaTables,isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
import {createNativeRawMemory,NATIVE_RAW_MEMORY_VTABLE} from './native-raw-memory.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeDownloadAreaDestruction} from './native-download-area-destruction.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
// Editor1000b610..1000bc1f takes the DownloadArea secondary receiver +ae8.
// This API retains the complete Area; all offsets below are absolute owner offsets.
// Member unwind220b0 has 42 outer states and four nested CString states.
export function createNativeEditorAreaDestruction(world){
 const data=area=>{const b=nativeRuntimeMemoryFor(area).bytes(area);return new DataView(b.buffer,b.byteOffset,b.length);};
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Editor destruction requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const captured=(f,...args)=>{if(typeof f!=='function')fail('captured free import');const r=f.call(world,...args);if(r?.then)fail('synchronous free import');return r;};
 function release(area,module=area.field0.module){
  const heap=nativeRuntimeMemoryFor(area);if(!heap)fail('shared Editor Area');
  const key=call('readNativeEditorModulePointer',module,0x24154),value=call('getNativeEditorModuleStaticBytes',module,0x24ed4,1);
  if(world.writeNativeEditorOption===undefined)createNativeOptionWriting(world).write(world.global6658d0,key,value,1,3);else call('writeNativeEditorOption',key,value,1,3);
  const own=offset=>{const child=heap.readPointer(area,offset);if(!nil(child)){const table=(child.execution??child).field0??heap.readPointer(child,0);if(world.invokeNativeEditorDestructionVirtual===undefined)createNativeActorDeletion(world).invoke(child,table,0,1);else call('invokeNativeEditorDestructionVirtual',child,table,0,1);heap.writePointer(area,offset,null);}};
  own(0xf24);own(0xcf0);
  // The original 0..20 category switch reaches these six pointer vectors in order.
  for(const offset of [0xcf4,0xd0c,0xd18,0xd24,0xd30,0xd00,0xd90]){
   const count=data(area).getUint32(offset+4,true),raw=heap.readPointer(area,offset);
   for(let i=0;i<count;i++){const child=heap.readPointer(raw,i*4);if(!nil(child)){const table=(child.execution??child).field0;if(world.invokeNativeEditorDestructionVirtual===undefined)createNativeActorDeletion(world).invoke(child,table,0,1);else call('invokeNativeEditorDestructionVirtual',child,table,0,1);heap.writePointer(raw,i*4,null);}}
   data(area).setInt32(offset+4,0,true);
   if(offset===0xd00)own(0xd3c);
  }
  const handle=heap.readPointer(area,0xf4c);if(!nil(handle)){call('globalFree',handle);heap.writePointer(area,0xf4c,null);}
  const memory=nativeMemoryStorage(heap.bytes(area,0xd9c,32));if(memory.field0===NATIVE_RAW_MEMORY_VTABLE)createNativeRawMemory(world).free(memory);else call('invokeNativeEditorDestructionVirtual',memory,memory.field0,8);
 }
 function destroy(area,capturedTable=area.field0){
  if(!isNativeEditorAreaTable(capturedTable))fail('canonical captured Editor table');const heap=nativeRuntimeMemoryFor(area),module=capturedTable.module,t=nativeEditorAreaTables(module);
  area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;heap.writePointer(area,0xc6c,t.listener);area['field'+(area.field4.field4+4).toString(16)].field0=t.head;
  const freeValue=(offset,raw,free)=>{if(!nil(raw)){captured(free,raw);heap.writePointer(area,offset,null);}};
  const freeField=(offset,free=world.freeNativePetConstruction)=>freeValue(offset,heap.readPointer(area,offset),free);
  function strings(offset,mode='unwind'){
   let free,count,raw;
   if(mode==='combined'){count=data(area).getUint32(offset+4,true);free=world.freeNativePetConstruction;raw=heap.readPointer(area,offset);}
   else if(mode==='inline'){count=data(area).getUint32(offset+4,true);raw=heap.readPointer(area,offset);if(count)free=world.freeNativePetConstruction;}
   else{free=world.freeNativePetConstruction;count=data(area).getUint32(offset+4,true);raw=heap.readPointer(area,offset);}
   for(let i=0;i<count;i++){const p=heap.readPointer(raw,i*4);if(!nil(p)){captured(free,p);heap.writePointer(raw,i*4,null);}}
   const live=heap.readPointer(area,offset);if(!nil(live))freeValue(offset,live,mode==='inline'?world.freeNativePetConstruction:free);
  }
  const memory=offset=>{const m=nativeMemoryStorage(heap.bytes(area,offset,32));if(world.destroyNativeEditorMemory===undefined)createNativeMemoryDestruction(world).destroy(m);else call('destroyNativeEditorMemory',m);};
  const array=()=>{let i=3;try{for(;i>=0;i--)strings(0xd44+i*12);}catch(e){if(Number.isInteger(e?.nativeCode))for(i--;i>=0;i--)strings(0xd44+i*12);throw e;}};
  function nested(normalFree){
   const offsets=[0xca0,0xca8,0xcac,0xcb0];let phase=3;
   try{
    memory(0xcb4);
    if(normalFree!==undefined){for(let i=3;i>=0;i--){phase=i-1;if(i===0)freeField(offsets[i],normalFree);else{const raw=heap.readPointer(area,offsets[i]);if(!nil(raw))freeValue(offsets[i],raw,world.freeNativePetConstruction);}}}
    else{const first=heap.readPointer(area,0xcb0),free=world.freeNativePetConstruction;phase=2;freeValue(0xcb0,first,free);for(let i=2;i>=0;i--){phase=i-1;freeField(offsets[i],free);}}
   }catch(error){if(Number.isInteger(error?.nativeCode))while(phase>=0){const offset=offsets[phase--];freeField(offset);}throw error;}
  }
  const base=()=>world.destroyNativeEditorDownload===undefined?createNativeDownloadAreaDestruction(world).destroy(area):call('destroyNativeEditorDownload',area);
  const steps=[base,()=>strings(0xc94),nested,()=>freeField(0xce8),... [0xcf4,0xd00,0xd0c,0xd18,0xd24,0xd30].map(o=>()=>freeField(o)),()=>freeField(0xd40),array,()=>strings(0xd84),()=>freeField(0xd90),()=>memory(0xd9c),()=>freeField(0xdbc),()=>freeField(0xf08),()=>freeField(0xf14),... [0xf48,0xf50,0xf54,0xf84].map(o=>()=>freeField(o)),()=>strings(0xf88),... [0xf94,0xf98,0xf9c,0xfa0,0xfa4,0xfa8,0xfac,0xfb0,0xfb4,0xfb8].map(o=>()=>freeField(o)),... [0xfbc,0xfc8,0xfd4,0xfe0,0xfec,0xff8].map(o=>()=>strings(o)),()=>freeField(0x1004),()=>strings(0x1008),()=>strings(0x1014)];
  let state=41,normalFree=null;
  try{
   release(area,module);
   if(call('getShlGlobals').flag2d){const global=call('getNativeEditorModuleStaticBytes',module,0x24f44,4),icons=heap.readPointer(global,0);if(!nil(icons)){if(world.invokeNativeEditorDestructionVirtual===undefined)createNativeTextureBitmap(world).destroy(icons,1);else call('invokeNativeEditorDestructionVirtual',icons,icons.field0,0,1);heap.writePointer(global,0,null);}}
   // EBP captures PetzDelete at the first inline CString (1004). Other vector
   // helpers have their own captures; imported CString unwind reloads its import.
   for(let i=41;i>=0;i--){state=i-1;if(i===39){const raw=heap.readPointer(area,0x1004);normalFree=world.freeNativePetConstruction;freeValue(0x1004,raw,normalFree);continue;}
    const inlineStrings=new Map([[39,0x1004],[32,0xfb8],[31,0xfb4],[30,0xfb0],[29,0xfac],[28,0xfa8],[27,0xfa4],[26,0xfa0],[25,0xf9c],[24,0xf98],[23,0xf94],[21,0xf84],[20,0xf54],[19,0xf50],[18,0xf48],[15,0xdbc],[10,0xd40],[3,0xce8]]);
    const inlineVectors=new Map([[36,0xfe0],[35,0xfd4],[34,0xfc8],[33,0xfbc],[22,0xf88],[12,0xd84],[1,0xc94]]);
    if(inlineStrings.has(i))freeField(inlineStrings.get(i),normalFree);else if(inlineVectors.has(i))strings(inlineVectors.get(i),'inline');else if([41,40,38,37].includes(i))strings(new Map([[41,0x1014],[40,0x1008],[38,0xff8],[37,0xfec]]).get(i),'combined');else if(i===2)nested(normalFree);else steps[i]();
   }
  }catch(error){if(Number.isInteger(error?.nativeCode))while(state>=0){const current=state--;steps[current]();}throw error;}
 }
 return{release,destroy};
}
