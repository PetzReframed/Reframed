import {isNativeEditorDrawPortTable} from './native-editor-area-construction.js';
import {NATIVE_WORLD_RENDERER_VTABLE} from './native-world-renderer-construction.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {NATIVE_CURSOR_MANAGER_TABLE} from './native-world-cursor.js';
import {createNativeCursorFrame} from './native-cursor-frame.js';
import {createNativeStackDestruction} from './native-stack-destruction.js';
import {NATIVE_STACK_VTABLE} from './native-stack-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

//45e9c0..45e9f6 deleting cursor manager;4f1f90..4f1fdf global retirement.
export function createNativeApplicationGraphicsDestruction(world){
 const nil=x=>x===null||x===0,call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native graphics destruction requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native graphics destruction requires synchronous ${n}.`);return r;};
 function deleteCursor(manager,flags){
  const heap=nativeRuntimeMemoryFor(manager);if(!heap||heap.bytes(manager).length!==0x13c||manager.field0!==NATIVE_CURSOR_MANAGER_TABLE)throw Error('Native cursor destruction requires canonical actual manager.');
  manager.field0=NATIVE_CURSOR_MANAGER_TABLE;
  createNativeCursorFrame(null,world).applyPettingCursorFrame(manager,-100);
  const stack=manager.field124;
  if(!nil(stack)){if(stack.field0===NATIVE_STACK_VTABLE)createNativeStackDestruction(world).deleteStack(stack,1);else call('invokeNativeGraphicsDestructor',stack,stack.field0,0,1);}
  if(flags&1)call('freeNativePetConstruction',manager);
  return manager;
 }
 function invoke(owner,table,flags){
  if(table===NATIVE_CURSOR_MANAGER_TABLE)return deleteCursor(owner,flags);
  if(table===NATIVE_WORLD_RENDERER_VTABLE)return deleteRenderer(owner,flags);
  if(table?.address===0x5aa34c||isNativeEditorDrawPortTable(table))return createNativeSurfaceDestruction(world).invoke(owner,table,0,flags);
  return call('invokeNativeGraphicsDestructor',owner,table,0,flags);
 }
 function deleteRenderer(renderer,flags){
  const heap=nativeRuntimeMemoryFor(renderer);if(!heap||heap.bytes(renderer).length!==0xbc||renderer.field0!==NATIVE_WORLD_RENDERER_VTABLE)throw Error('Native renderer destruction requires canonical actual renderer.');
  renderer.field0=NATIVE_WORLD_RENDERER_VTABLE;let stage=2,current=null;
  const free=(row,key)=>{const p=row[key];if(!nil(p)){call('freeNativePetConstruction',p);row[key]=null;}};
  const region=row=>{try{free(row,'fieldc');}catch(error){if(Number.isInteger(error?.nativeCode))free(row,'field0');throw error;}free(row,'field0');};
  try{
   for(const key of ['fieldc','field8','field4']){const p=renderer[key];if(!nil(p)){const memory=nativeRuntimeMemoryFor(p);invoke(p,memory?memory.readPointer(p,0):p.field0,1);renderer[key]=null;}}
   for(const [key,active,next] of [['field7c',3,1],['field48',4,0],['field14',5,-1]]){current=renderer[key];stage=active;free(current,'fieldc');stage=next;free(current,'field0');}
  }catch(error){
   if(Number.isInteger(error?.nativeCode)){
    if(stage>=3){free(current,'field0');stage=stage===3?1:stage===4?0:-1;}
    if(stage>=2)region(renderer.field7c);
    if(stage>=1)region(renderer.field48);
    if(stage>=0)region(renderer.field14);
   }
   throw error;
  }
  if(flags&1)call('freeNativePetConstruction',renderer);
  return renderer;
 }
 function destroy(){
  for(const name of ['global668e30','global663500','global663238']){
   if(world[name]===undefined)throw Error(`Native graphics destruction requires ${name}.`);
   const owner=world[name];if(nil(owner))continue;
   invoke(owner,owner.field0,1);
   world[name]=null;
  }
 }
 return{deleteCursor,deleteRenderer,destroy};
}
