import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// Complete4d7000..4d7095; two-string row destructor4d6b80/482160.
// Shutdown clears handles/strings/count but retains the cache allocation/capacity.
export function createNativeShellMediaRetirement(world){
 const fail=n=>{throw Error(`Native Shell media retirement requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const memory=p=>nativeRuntimeMemoryFor(p)??fail('shared bitmap/cache storage');
 const vector=()=>world.global66a920===undefined?fail('global66a920'):world.global66a920;
 const backing=()=>{const v=vector();return v.field0===undefined?v:v.field0;};
 const count=()=>{const n=world.global66a924===undefined?vector().field4:world.global66a924;if(!Number.isInteger(n))fail('signed cache count');return n|0;};
 const clearCount=()=>{if('global66a924'in world)world.global66a924=0;else vector().field4=0;};
 function destroyRow(raw,offset){
  const heap=memory(raw),retire=at=>{const p=heap.readPointer(raw,offset+at);if(!nil(p)){call('freeNativePetConstruction',p);heap.writePointer(raw,offset+at,null);}};
  // CRT vector destructor594394 retires elements in reverse and continues
  // earlier elements only for a native exception, not a host contract failure.
  try{retire(12);}catch(error){if(Number.isInteger(error?.nativeCode)){try{retire(8);}catch(second){if(Number.isInteger(second?.nativeCode))fail('CRT termination after second native destructor exception');throw second;}}throw error;}
  retire(8);
 }
 function destroy(owner){
  memory(owner);const remove=world.deleteObject;if(typeof remove!=='function')fail('deleteObject');
  const deleteBitmap=(raw,offset)=>{const h=memory(raw),bitmap=h.readPointer(raw,offset);if(!nil(bitmap)){const r=remove.call(world,bitmap);if(r?.then)fail('synchronous deleteObject');h.writePointer(raw,offset,null);}};
  for(const offset of[0,4,8])deleteBitmap(owner,offset);
  const initial=count();for(let i=initial-1;i>=0;i--)deleteBitmap(backing(),i*16+4);
  const length=count(),raw=backing();for(let i=0;i<length;i++)destroyRow(raw,i*16);
  clearCount();
 }
 return{destroy,destroyRow,hostServices:{nativeApplicationCleanup4d7000:destroy}};
}
