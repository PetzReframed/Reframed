import {createNativeRuntimeCatalogScan} from './native-runtime-catalog-scan.js';
import {sortNativeByteRows} from './native-lnz-section-ordering.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {nativePigsBunniesOn,nativeSpecialBreedOn} from './native-pigs-bunnies.js';
import {PETZ_HOSTED_SPECIES,PETZ_PORT_SPECIES} from './species.js';
// Full4bbb70 outer. The CRT sorter preserves fixed row addresses and native
// tie ordering; directory/module discovery never fabricates catalog entries.
export function createNativeRuntimeInitialization(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native runtime initialization requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native runtime initialization requires synchronous ${name}.`);return value;},nil=x=>x===null||x===0;
 function vector(base){const names=[0,4,8].map(n=>`global${(base+n).toString(16)}`),result={};for(let i=0;i<3;i++){if(world[names[i]]===undefined)throw Error(`Native runtime initialization requires ${names[i]}.`);Object.defineProperty(result,`field${(i*4).toString(16)}`,{get:()=>world[names[i]],set:v=>{world[names[i]]=v;}});}return result;}
 function shrink(v){if(v.field4>=v.field8)return;const old=v.field0;v.field8=v.field4;const size=Math.imul(v.field8,0x430),next=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(nil(next)){const state=call('getRawMemoryErrorState');state.parameter=String(size);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native runtime catalog allocation failed'),{nativeCode:state.code});}nativeRuntimeMemoryFor(next).bytes(next).fill(0);const count=v.field4;v.field0=next;const heap=nativeRuntimeMemoryFor(next);heap.bytes(next,0,count*0x430).fill(0);const loader=createNativeBreedLoadInfo(world);for(let i=0;i<count;i++)loader.construct(nativeLoadInfoRows(next)[i]);const copied=v.field4,destination=v.field0;for(let i=0;i<copied;i++){const out=nativeLoadInfoRows(destination)[i].backing,source=nativeLoadInfoRows(old)[i].backing;for(let j=0;j<0x430;j+=4)new DataView(out.buffer,out.byteOffset+j,4).setUint32(0,new DataView(source.buffer,source.byteOffset+j,4).getUint32(0,true),true);}if(!nil(old))call('freeNativePetConstruction',old);}
 const compareArea=(a,b)=>call('stricmp',a.field2,b.field2);
 function compareBreed(a,b){const left=a.field314,right=b.field314;if((left^right)&8)return left&8?1:-1;if(!(left&8)){const x=a.field310,y=b.field310;if(x!==y)return(y-x)|0;}else{const on=nativeSpecialBreedOn(world,a.field310);if(on!==nativeSpecialBreedOn(world,b.field310))return on?-1:1;} /*port switches (native-pigs-bunnies.js): of the two special breeds the one that is on sorts first, so the rows Pick A Pet leaves out stay the last; with both on or both off this is the original*/return call('stricmp',a.field330,b.field330);}
 const compareToy=(a,b)=>(b.field0-a.field0)|0;
 function initialize(){const toys=vector(0x66a348),breeds=vector(0x66a598),areas=vector(0x66a578),scan=(v,path,pattern,type)=>world.scanNativeRuntimeCatalog4bb5e0===undefined?createNativeRuntimeCatalogScan(world).scan(v,path,pattern,type):call('scanNativeRuntimeCatalog4bb5e0',v,path,pattern,type);
  toys.field4=0;scan(toys,'\\Resource\\Toyz','*.toy',2);scan(toys,'\\Resource\\Clothes','*.clo',2);breeds.field4=0;
  if(call('getShlGlobals').field278!==0)scan(breeds,'\\Resource\\Dogz','*.dog',1);
  //Port switches (native-pigs-bunnies.js), one per animal: Pig.pig is a dog breed file and Bunny.bunny a cat one.
  //Each species with a breed of its own (species.js) is scanned after its engine's folder, with that engine's ELoadType.
  const own=(engine,without)=>{for(const s of PETZ_HOSTED_SPECIES)if(s.engine===engine&&nativePigsBunniesOn(world)[s.animal]&&call('getShlGlobals').field278!==without)scan(breeds,'\\Resource\\'+s.folder,'*'+s.extension,s.type);};
  own('dog',0);
  if(call('getShlGlobals').field278!==1)scan(breeds,'\\Resource\\Catz','*.cat',0);
  own('cat',1);
  // Port species Horsez (.horse): scanned only when world.nativeHorses is explicitly enabled (live browser defaults to true from PETZ_HORSES).
  if(world.nativeHorses===true){for(const s of PETZ_PORT_SPECIES)scan(breeds,'\\Resource\\'+s.folder,'*'+s.extension,s.type);}
  areas.field4=0;const files=world.global66a360,heap=nativeRuntimeMemoryFor(files);if(!heap)throw Error('Native runtime initialization requires shared global66a360 FileList.');const bytes=heap.bytes(files,8,4);new DataView(bytes.buffer,bytes.byteOffset,4).setInt32(0,0,true);
  if(world.enumerateNativeRuntimeAreas4784a0!==undefined)call('enumerateNativeRuntimeAreas4784a0',files,'\\Resource\\Area','*.env',0);else createNativePetSaveFileList(world).enumerate(files,'\\Resource\\Area','*.env',0);
  scan(areas,'\\Resource\\Area','*.env',4);shrink(toys);shrink(breeds);shrink(areas);
  const defaultSort=(raw,count,width,compare)=>sortNativeByteRows(raw,count,width,compare,(_bytes,index)=>nativeLoadInfoRows(raw)[index]);const sort=world.qsort??defaultSort;if(typeof sort!=='function')throw Error('Native runtime initialization requires qsort.');for(const [v,compare]of[[areas,compareArea],[breeds,compareBreed]]){const count=v.field4;if(count>1){const result=sort.call(world,v.field0,count,0x430,compare);if(result?.then)throw Error('Native runtime initialization requires synchronous qsort.');}}
  //4bbf90 resolves its own CRT import after the two outer calls.
  if(toys.field4>1){if(world.qsort!==undefined)call('qsort',toys.field0,toys.field4,0x430,compareToy);else defaultSort(toys.field0,toys.field4,0x430,compareToy);}
 }
 return{initialize,compareArea,compareBreed,compareToy};
}
