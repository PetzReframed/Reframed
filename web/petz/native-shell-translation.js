import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeRawMemory} from './native-raw-memory.js';
//47b1c0/47af10: translation rows borrow pointers into retained Shell XMemory.
export function createNativeShellTranslation(world){
 const fail=n=>{throw Error(`Native shell translation requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},key=n=>`field${n.toString(16)}`,nil=x=>x===null||x===0;
 function parse(shell,input){const heap=nativeRuntimeMemoryFor(shell);if(!heap||nativeRuntimeMemoryFor(input)!==heap)fail('shared shell and retained text');const bytes=heap.bytes(input);let start=0;
  const at=n=>{if(n<0||n>=bytes.length)fail('terminated retained text');return bytes[n];};
  function append(offset,pointer){const count=(shell[key(offset+4)]+1)|0,capacity=shell[key(offset+8)]|0;if(count>capacity){const wanted=Math.max(count,Math.max(capacity*2|0,1)),old=shell[key(offset)];shell[key(offset+8)]=wanted;const raw=call('allocateNativePetConstruction',Math.max(wanted*4>>>0,1));if(nil(raw)){const state=call('getRawMemoryErrorState');state.code=1;state.parameter=String(wanted*4|0);call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native translation allocation failure'),{nativeCode:state.code});}heap.bytes(raw).fill(0);shell[key(offset)]=raw;const live=shell[key(offset+4)]|0;for(let i=0;i<live;i++)heap.writePointer(shell[key(offset)],i*4,heap.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}const next=(shell[key(offset+4)]+1)|0;let raw;if(offset===0x374){raw=shell[key(offset)];shell[key(offset+4)]=next;}else{shell[key(offset+4)]=next;raw=shell[key(offset)];}heap.writePointer(raw,(next-1)*4,null);heap.writePointer(raw,(next-1)*4,pointer);}
  while(true){let end=start;while(at(end)!==9){if(at(end)===255||at(end)===0)return;end++;}bytes[end]=0;append(0x374,bytes.subarray(start));start=end+1;end=start;let finished=false;while(at(end)!==10){if(at(end)===255||at(end)===0){finished=true;break;}end++;}bytes[end]=0;append(0x380,bytes.subarray(start));start=end+1;if(finished)return;}
 }
 function initialize(shell,unicode){const loader=createNativeMemoryLoading(world),memory=createNativeRawMemory(world),first=shell.field398;loader.load(first,'\\Resource\\translationkit.txt','rt',4,1);const text=memory.lock(first,0,0);parse(shell,text);memory.unlock(first);if((unicode&255)!==0){const second=shell.field3b8;loader.load(second,'\\Resource\\translationkitunicode.txt','rt',4,1);memory.lock(second,0,0);memory.unlock(second);}}
 return {initialize,parse};
}
