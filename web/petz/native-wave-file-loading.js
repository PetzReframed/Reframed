import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeSoundWavePlayback} from './native-sound-wave-playback.js';
import {NativeSoundNameError} from './native-sound-names.js';
// WaveFile::Load(path)43be10..43c0d3. The protected open/read/close prefix
// reports and rethrows native exceptions. Parsing runs outside that catch.
export function createNativeWaveFileLoading(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native WaveFile loading requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native WaveFile loading requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0,native=e=>Number.isInteger(e?.nativeCode)||e instanceof NativeSoundNameError;
 function load(wave,path){
  const h=nativeRuntimeMemoryFor(wave),input=call('getNativeWaveFileLoadingStackBytes',wave,1044);if(!h||!(input instanceof Uint8Array)||input.length!==1044)throw Error('Native WaveFile loading requires actual1044 automatic bytes.');const raw=h.registerStackStorage(input),bytes=(p,o=0,n)=>h.bytes(p,o,n),d=new DataView(input.buffer,input.byteOffset,input.byteLength),get=o=>d.getUint32(o,true),set=(o,v)=>d.setUint32(o,v,true),cell=o=>Object.defineProperty({},'value',{get:()=>get(o),set:v=>set(o,v)}),api=createNativeSoundWavePlayback(world);
  const allocate=n=>{const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native WaveFile allocation failure.'),{nativeCode:e.code});};
  const retire=first=>{for(const key of ['field118','field0','field10c']){const pointer=key==='field118'?first:wave[key];if(!nil(pointer)){call('freeNativePetConstruction',pointer);wave[key]=null;}}};
  const reset=clearInput=>{wave.field0=null;wave.field118=null;wave.field10c=null;if(clearInput)wave.field110=0;wave.field11c=0;wave.field120=0;wave.field4=-1;wave.field124=16;};
  const copy=(destination,source,n)=>{const a=source instanceof Uint8Array?source:bytes(source),b=destination instanceof Uint8Array?destination:bytes(destination);if(n>a.length||n>b.length)throw Object.assign(Error('Native WaveFile copy access violation.'),{nativeCode:0xc0000005});const av=new DataView(a.buffer,a.byteOffset,a.length),bv=new DataView(b.buffer,b.byteOffset,b.length);let i=0;for(;i+4<=n;i+=4)bv.setUint32(i,av.getUint32(i,true),true);for(;i<n;i++)b[i]=a[i];};
  try{
   const initial=wave.field118;set(1028,0);set(1024,0);retire(initial);reset(true);let second;
   try{
    const handle=call('createFileA',path,0x80000000,1,null,3,0,null);if(handle===-1||handle===0xffffffff){h.releaseStackStorage(raw);return 0;}
    const size=call('getFileSize',handle,cell(1028));set(1032,size);
    // The original calls _CxxThrowException(NULL,NULL) here. An active-exception
    // rethrow is a runtime boundary; no readable file or successful load is invented.
    if(get(1028)!==0||get(1032)===0xffffffff){call('rethrowNativeWaveFileException');throw Error('Native WaveFile rethrow returned.');}
    const pending=allocate(get(1032));h.writePointer(raw,1036,pending);call('readFile',handle,pending,get(1032),cell(1024),null);
    if(!call('closeHandle',handle)){
     const code=call('getLastError');call('formatMessageA',0x1000,null,code,0x400,bytes(raw,512,512),512,null);copy(bytes(raw,0,512),bytes(raw,512,512),512);const error=new NativeSoundNameError('Native WaveFile CloseHandle failed.');error.nativeMessageBytes=bytes(raw,0,512).slice();throw error;
    }
    second=wave.field118;
   }catch(error){if(native(error))call('reportRawMemoryDiagnostic',0,0x63e2cc,0x63e2f4,0xd0);throw error;}
   retire(second);const savedSize=get(1032);reset(false);wave.field110=savedSize;const allocation=allocate(savedSize),count=wave.field110>>>0,source=h.readPointer(raw,1036);wave.field10c=allocation;copy(wave.field10c,source,count);
   const name=typeof path==='string'?Uint8Array.from(path.split('\0')[0]+'\0',c=>c.charCodeAt(0)):path,at=name.indexOf(0);if(at<0)throw Error('Native WaveFile loading requires terminated ANSI path.');const destination=bytes(wave.backing);if(at+9>destination.length)throw Object.assign(Error('Native WaveFile filename access violation.'),{nativeCode:0xc0000005});copy(destination.subarray(8),name,at+1);
   const parsed=api.parse(wave),result=parsed&&!nil(wave.field10c)?1:0;
   // The original parse-failure diagnostic4098f0 is a RET and changes no state.
   call('freeNativePetConstruction',h.readPointer(raw,1036));h.releaseStackStorage(raw);return result;
  }catch(error){if(native(error))h.releaseStackStorage(raw);throw error;}
 }
 return{load};
}
