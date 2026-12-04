import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
//4b40d0..4b430a,570bytes, SHA256
//38806c04c64d8da9719d22840fe9ccc0f7baab9b8026e8c6c4909ad82c5cde40.
// Record0x240: two260-byte strings at0/104, fourteen signed fields208..23c.
// Unwritten trailing string bytes retain scratch; conversion count is ignored.
// Scratch is0xa64 bytes from ESP after four saved registers, never initialized.
// Record+24 and line+264 share storage; LoadStringA(record,0x800) can overwrite
// second text, numeric fields AND line buffer. No bounded-record copy substitutes.
// nativeBannerSscanf(line,format,outputs):16 actual output views; first two are
// unbounded scansets within remaining scratch, last14 DataViews of4 bytes.
// nativeBannerAtoi(firstText) is the native CRT atoi boundary. Platform services
// are synchronous with world as this. Missing services fail at the reached call.
export const NATIVE_BANNER_FORMAT='%[^\t]\t%[^\t]\t'+Array(14).fill('%d').join('\t');
export function createNativeBannerParser(world){
 const fail=n=>{throw new Error(`Native Banner parser requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r&&typeof r.then==='function')fail(`synchronous ${n}`);return r;};
 const bytes=p=>{const heap=nativeRuntimeMemoryFor(p);const b=heap?heap.bytes(p):p;if(!(b instanceof Uint8Array))fail('actual byte backing');return b;};
 const at=(b,i)=>{if(i<0||i>=b.length)fail(`reached byte ${i}`);return b[i];};
 const put=(b,i,v)=>{at(b,i);b[i]=v;};
 const integer=n=>{if(!Number.isInteger(n)||n< -2147483648||n>2147483647)fail('signed vector DWORD');return n;};
 const copy=(dest,offset,src,start,count)=>{const d=new DataView(dest.buffer,dest.byteOffset,dest.length),s=new DataView(src.buffer,src.byteOffset,src.length);for(let i=0;i<count;i+=4)d.setInt32(offset+i,s.getInt32(start+i,true),true);};
 const zero=(dest,offset,count)=>{const d=new DataView(dest.buffer,dest.byteOffset,dest.length);for(let i=0;i<count;i+=4)d.setInt32(offset+i,0,true);};
 function parse(text,vector,literal=false){
  const input=bytes(text);if(at(input,0)===0)return;
  const scratch=call('getNativeBannerParseScratch',0xa64);if(!(scratch instanceof Uint8Array)||scratch.length!==0xa64)fail('actual0xa64-byte scratch');
  let position=0,length=0;
  while(at(input,position)!==0){
   while(at(input,position)===10||at(input,position)===13){position++;if(at(input,position)===0)return;}
   put(scratch,0x264+length,at(input,position));length++;position++;
   const next=at(input,position);
   if(next!==10&&next!==13)continue;
   put(scratch,0x264+length,0);
   const outputs=[scratch.subarray(0x24),scratch.subarray(0x128),...Array.from({length:14},(_,i)=>new DataView(scratch.buffer,scratch.byteOffset+0x22c+i*4,4))];
   call('nativeBannerSscanf',scratch.subarray(0x264),NATIVE_BANNER_FORMAT,outputs);
   if(!literal){const id=call('nativeBannerAtoi',scratch.subarray(0x24));
   const shell=call('getShlGlobals');call('loadStringA',shell.field518,id,scratch.subarray(0x24),0x800);
   // 4b41fb: a missing or empty string pushes ">>>>>>>>>> Missing String, ID = %d" for 4098f0, a bare RET
   // in the shipped build; nativeBannerDiagnostic, when a caller supplies it, observes the call.
   if(scratch[0x24]===0&&world.nativeBannerDiagnostic!==undefined)call('nativeBannerDiagnostic',0x6481dc,id);}
   const needed=(integer(vector.field4)+1)|0;
   if(needed>integer(vector.field8)){
    const capacity=Math.max(needed,Math.max(1,integer(vector.field8)<<1));
    const previous=vector.field0;vector.field8=capacity;
    const allocation=call('allocateNativePetConstruction',Math.imul(capacity,0x240));
    const active=integer(vector.field4);vector.field0=allocation;
    if(active!==0)zero(bytes(allocation),0,Math.imul(active,0x240));
    const count=integer(vector.field4),target=vector.field0;
    if(count>0)copy(bytes(target),0,bytes(previous),0,Math.imul(count,0x240));
    if(previous!==null&&previous!==0)call('freeNativePetConstruction',previous);
   }
   const oldCount=integer(vector.field4),target=vector.field0;vector.field4=(oldCount+1)|0;
   const offset=Math.imul(oldCount,0x240);zero(bytes(target),offset,0x240);copy(bytes(target),offset,scratch,0x24,0x240);
   length=0;
  }
 }
 return {parse,hostServices:{parseNativeBanners:parse}};
}
