import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
// CString assignments4911d0/491240 and WinMenu string vector409c20/409cf0/409d70.
export function createNativeMenuStrings(world){
 const fail=n=>{throw Error(`Native menu strings require ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x;
 const size=x=>{const b=bytes(x);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI storage');return b.indexOf(0)+1;};
 function assignText(out,input){const fresh=call('allocateNativePetConstruction',size(input)),source=bytes(input),count=size(input),target=bytes(fresh);if(!(target instanceof Uint8Array)||target.length<count)fail('allocated CString storage');target.set(source.subarray(0,count));const old=out.field0;if(old!==null&&old!==0){call('freeNativePetConstruction',old);out.field0=null;}out.field0=fresh;return out;}
 const assign=(out,input)=>assignText(out,input.field0);
 function appendText(out,input){const fresh=call('allocateNativePetConstruction',size(out.field0)+size(input)-1),target=bytes(fresh);let source=bytes(out.field0),count=size(out.field0);if(target.length<count)fail('allocated append storage');target.set(source.subarray(0,count));source=bytes(input);count=size(input);const offset=size(target)-1;if(offset+count>target.length)fail('allocated append storage');target.set(source.subarray(0,count),offset);const old=out.field0;if(old!==null&&old!==0){call('freeNativePetConstruction',old);out.field0=null;}out.field0=fresh;return out;}

 function row(raw,index){const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared CString vector');const owner=heap.owner(raw),offset=heap.bytes(raw).byteOffset-heap.bytes(owner).byteOffset+index*4,views=createNativeHeapRecordViews(heap,owner);views.pointers.add(offset);return views.record(offset,4);}
 function construct(raw,count){const heap=nativeRuntimeMemoryFor(raw);if(!heap)fail('shared CString vector');heap.bytes(raw,0,count*4).fill(0);for(let i=0;i<count;i++){const value=call('allocateNativePetConstruction',1);row(raw,i).field0=value;bytes(value)[0]=0;}}
 function resize(vector,capacity){const old=vector.field0;vector.field8=capacity;const fresh=call('allocateNativePetConstruction',Math.imul(capacity,4)>>>0);vector.field0=fresh;construct(fresh,vector.field4);const count=vector.field4;for(let i=0;i<count;i++)assign(row(fresh,i),row(old,i));const destroyCount=vector.field4;for(let i=0;i<destroyCount;i++){const slot=row(old,i),value=slot.field0;if(value!==null&&value!==0){call('freeNativePetConstruction',value);slot.field0=null;}}if(old!==null&&old!==0)call('freeNativePetConstruction',old);return vector;}
 function ensure(vector,wanted){if(wanted>vector.field8)resize(vector,Math.max(1,vector.field8<<1,wanted));return vector;}
 return{assignText,assign,appendText,row,construct,resize,ensure};
}
