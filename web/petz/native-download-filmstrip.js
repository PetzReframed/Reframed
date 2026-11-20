import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
// EXE GetFilmstrip463e00..463f53; the DLL supplies a resource-prefix name,
// not LoadInfo. Input library ownership is consumed after success/native catch.
const results=new WeakMap();
export function createNativeDownloadFilmstrip(world,memory=null){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native download Filmstrip requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native download Filmstrip requires synchronous ${name}.`);return r;};
 const use=(name,f,...args)=>world[name]===undefined?f(...args):call(name,...args);
 const releaseLibrary=library=>use('deleteNativeDownloadFilmstripLibrary',(l,flags)=>createNativeResourceLibrary(world).deleteLibrary(l,flags),library,1);
 function load(prefix,library){
  let text;if(typeof prefix==='string')text=prefix.split('\0')[0];else{const bytes=nativeRuntimeMemoryFor(prefix)?.bytes(prefix)??prefix;if(!(bytes instanceof Uint8Array)||bytes.indexOf(0)<0)throw Error('Native download Filmstrip requires terminated ANSI prefix.');text=String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));}
  const path=`\\Art\\Sprites\\Toyz\\${text.slice(7)}\\${text.slice(7)}_Away.spr`,automatic=call('getNativeDownloadFilmstripStackBytes',260);
  if(!(automatic instanceof Uint8Array)||automatic.length!==260||path.length>=260||[...path].some(c=>c.charCodeAt(0)>255))throw Error('Native download Filmstrip requires reached ANSI path storage.');
  const heap=nativeRuntimeMemoryFor(library)??memory;if(!heap)throw Error('Native download Filmstrip requires shared library heap.');
  const stack=heap.registerStackStorage(automatic);heap.bytes(stack).fill(0);for(let i=0;i<path.length;i++)heap.bytes(stack)[i]=path.charCodeAt(i);
  let strip=null,unfinished=null;
  try{
   try{
    const raw=call('allocateNativePetConstruction',0x150);
    if(nil(raw)){const state=call('getRawMemoryErrorState');state.parameter='336';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Filmstrip allocation failure.'),{nativeCode:state.code});}
    heap.bytes(raw).fill(0);unfinished=raw;strip=use('constructNativeDownloadFilmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),raw,library);unfinished=null;
    use('loadNativeDownloadFilmstrip',(r,p)=>createNativeFilmstripLoading(world).load(r,p),strip,heap.bytes(stack));
    const owned=strip.field4;if(!nil(owned)){releaseLibrary(owned);strip.field4=null;}
    results.set(strip,strip.field0);
   }catch(error){
    if(!Number.isInteger(error?.nativeCode))throw error;
    if(unfinished!==null)call('freeNativePetConstruction',unfinished);
    if(!nil(strip)){use('destroyNativeDownloadFilmstrip',(s,f)=>createNativeTextureBitmap(world).destroy(s,f),strip,1);strip=null;}
    const state=call('getRawMemoryErrorState'),previous=state.code;state.code=0;state.previousCode=previous;
   }
   if(!nil(library))releaseLibrary(library);
   heap.releaseStackStorage(stack);return strip;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 function cast(value,from='XDownload',to='Petz5Filmstrip'){
  if(nil(value))return null;if(from==='XDownload'&&to==='Petz5Filmstrip'&&results.has(value)&&value.field0===results.get(value))return value;
  return call('castUnknownNativeCaseFilmstripDownload',value,from,to);
 }
 return{load,cast,hostServices:{castNativeCaseFilmstripDownload:cast}};
}
