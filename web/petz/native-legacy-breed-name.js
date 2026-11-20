import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// Complete4c28f0..4c326b: forty50-byte automatic ANSI names, first match.
// Species zero selects cats; every other DWORD selects dogs. The CRT owns
// case folding, including the original localized ANSI bytes.
export const NATIVE_LEGACY_BREED_NAMES=Object.freeze(["Bulldog","Chihuahua","Great Dane","Mutt","Scottish Terrier","Boxer","Chihuahua","Rottweiler","K\u00f6ter","Scotchterrier","Bouledogue","Chihuahua","Danois","Corniaud","Scottish-terrier","Bulldog","Chihuahua","Grande danese","Meticcio","Terrier Scozzese","B+W Shorthair","Calico","Orange Shorthair","Persian","Siamese","Schwarzweisse","Kattunkatze","Kurzhaarkatze","Perserkatze","Siamkatze","N+B \u00e0 poils ras","Calicot","Roux \u00e0 poils ras","Persan","Siamois","Pelo Corto B e N","Calico","Soriano Fulvo","Persiano","Siamese"]);
export function createNativeLegacyBreedName(world){
 const fail=n=>{throw Error(`Native legacy breed name requires ${n}.`);};
 function map(type,name){
  const heap=nativeRuntimeMemoryFor(name);if(!heap)fail('shared ANSI name storage');
  if(typeof world.getNativePetSaveStackBytes!=='function')fail('getNativePetSaveStackBytes');
  const bytes=world.getNativePetSaveStackBytes(0x7d0);if(!(bytes instanceof Uint8Array)||bytes.length!==0x7d0)fail('exact2000-byte automatic storage');
  const raw=heap.registerStackStorage(bytes),table=heap.bytes(raw);
  try{
   table.fill(0);for(let i=0;i<40;i++)for(let j=0;j<NATIVE_LEGACY_BREED_NAMES[i].length;j++)table[i*50+j]=NATIVE_LEGACY_BREED_NAMES[i].charCodeAt(j);
   const start=(type|0)===0?20:0;
   for(let i=start;i<start+20;i++){
    const compare=world.stricmp;if(typeof compare!=='function')fail('stricmp');
    const result=compare.call(world,name,heap.bytes(raw,i*50,50));if(result?.then)fail('synchronous stricmp');
    if(result!==0)continue;
    const source=heap.bytes(raw,(start+i%5)*50,50),end=source.indexOf(0);if(end<0)fail('terminated canonical ANSI name');
    // Native copies DWORDs then remaining bytes, through the terminating NUL.
    const count=end+1,words=count>>>2;
    for(let j=0;j<words;j++)new DataView(name.buffer,name.byteOffset+j*4,4).setUint32(0,new DataView(source.buffer,source.byteOffset+j*4,4).getUint32(0,true),true);
    for(let j=words*4;j<count;j++){if(j>=name.length)fail('writable name capacity');name[j]=source[j];}
    return true;
   }
   return false;
  }finally{heap.releaseStackStorage(raw);}
 }
 return{map};
}
