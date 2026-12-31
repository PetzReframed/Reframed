import { nativeRuntimeMemoryFor, nativeRuntimeByteDataView } from '../shared/native-runtime-memory.js';
import { nativeMemoryStorage } from './native-memory-storage.js';
import { createNativeRawMemory } from './native-raw-memory.js';
import { createNativeMemoryDestruction } from './native-memory-destruction.js';
import { randomSample } from './goal-selection.js';

// 4789e0/478f80 shell, 47a500 options, 47aa60/47ab30 global ownership.
// Only explicit bindNativeShellGlobals installs provider accessors. All backing
// is supplied by the shared heap; projection and malloc never initialize bytes.
// Platform services are synchronous, this=world, with Win32 argument order.
// getNativeShellWorkAreaScratch supplies the actual 16-byte stack output, whose
// previous contents survive a failed SystemParametersInfoA. The rare CloseHandle
// error path likewise requires getNativeShellCloseErrorScratch() -> {value}.
const fail = detail => { throw new Error(`Native shell construction requires ${detail}.`); };
const nil = value => value === 0 || value === null;
const key = offset => `field${offset.toString(16)}`;
const installed = new WeakSet(), shellAccessors = new WeakMap();
export function nativeShellAccessorsIntact(shell, names) {
 if (!shell || typeof shell !== 'object') return false;
 const getters = shellAccessors.get(shell);
 if (!getters) return false;
 for (const name of names) {
  const get = getters.get(name);
  if (!get || Object.getOwnPropertyDescriptor(shell, name)?.get !== get) return false;
 }
 return true;
}
function heapFor(raw) { const heap=nativeRuntimeMemoryFor(raw); if(!heap) fail('shared heap backing'); return heap; }
function bytes(raw) { return heapFor(raw).bytes(raw); }
// The checked bytes' one DataView, not a new one per field read (weather pass):
// nativeRuntimeByteDataView(raw) is nativeByteDataView(heap.bytes(raw)) with its
// checks and failures, in one owner lookup, or null where heapFor(raw) fails.
function data(raw) { const view=nativeRuntimeByteDataView(raw); if(!view) fail('shared heap backing'); return view; }
function scalar(raw,offset,width=4,getters=null) {
 const name=key(offset),get=()=>width===1?data(raw).getUint8(offset):data(raw).getInt32(offset,true);
 Object.defineProperty(raw,name,{enumerable:true,get,
 set:value=>width===1?data(raw).setUint8(offset,value):data(raw).setInt32(offset,value,true)});
 getters?.set(name,get);
}
function pointer(raw,offset,getters=null) {
 const name=key(offset),get=()=>heapFor(raw).readPointer(raw,offset);
 Object.defineProperty(raw,name,{enumerable:true,get,set:value=>heapFor(raw).writePointer(raw,offset,value)});
 getters?.set(name,get);
}
function project(raw,size,byteFields,pointers,ranges=[],embedded=[],{words=[],rectangles=[]}={}) {
 if(installed.has(raw))return raw;
 if(bytes(raw).length!==size)fail(`exact 0x${size.toString(16)}-byte backing`);
 const reserved=new Set(),getters=new Map();
 for(const at of words){reserved.add(at);reserved.add(at+1);}
 for(const at of rectangles)for(let i=0;i<4;i++)reserved.add(at+i);
 for(const [at,length] of [...ranges,...embedded.map(at=>[at,32])])for(let i=at;i<at+length;i++)reserved.add(i);
 for(const at of byteFields)reserved.add(at);
 for(let at=0;at<size;at+=4)if(at+4<=size&&![0,1,2,3].some(i=>reserved.has(at+i))){if(pointers.includes(at))pointer(raw,at,getters);else scalar(raw,at,4,getters);}
 for(const at of byteFields){scalar(raw,at,1,getters);const flagName=`flag${at.toString(16)}`,flagGet=()=>raw[key(at)];Object.defineProperty(raw,flagName,{enumerable:true,get:flagGet,set:value=>{raw[key(at)]=value;}});getters.set(flagName,flagGet);}
 for(const [at,length]of ranges){const name=key(at),get=()=>bytes(raw).subarray(at,at+length);Object.defineProperty(raw,name,{enumerable:true,get});getters.set(name,get);}
 for(const at of embedded)Object.defineProperty(raw,key(at),{enumerable:true,value:nativeMemoryStorage(bytes(raw).subarray(at,at+32))});
 for(const at of words){const name=key(at),get=()=>data(raw).getUint16(at,true);Object.defineProperty(raw,name,{enumerable:true,get,set:value=>data(raw).setUint16(at,value,true)});getters.set(name,get);}
 for(const at of rectangles){const rect={};Object.defineProperty(rect,'backing',{get:()=>bytes(raw).subarray(at,at+16)});for(const [i,name]of ['left','top','right','bottom'].entries())Object.defineProperty(rect,name,{enumerable:true,get:()=>data(raw).getInt32(at+i*4,true),set:value=>data(raw).setInt32(at+i*4,value,true)});heapFor(raw).bindView(rect,raw);const name=key(at),get=()=>{bytes(raw);return rect;};Object.defineProperty(raw,name,{enumerable:true,get});getters.set(name,get);}
 shellAccessors.set(raw,getters);installed.add(raw);return raw;
}
// +2ee is the left double-click byte that 403370 copies from Application +2e;
// +514 is the signed click countdown that the cursor update (4ba870) decrements.
const shellBytes=[...Array.from({length:20},(_,i)=>i),0x18,0x19,0x1a,0x1b,0x1c,0x1d,...Array.from({length:8},(_,i)=>0x28+i),0x2c4,0x364,0x3e4,0x3e5,0x3e6,...Array.from({length:9},(_,i)=>0x3ec+i),0x4f8,0x500,0x50c,0x554,0x755,0x2d0,0x2d1,0x2da,0x2db,0x2dc,0x2dd,0x2ee,0x2ef];
export function createNativeShellStorage(raw) {
 return project(raw,0x764,shellBytes,[0x20,0x284,0x2c8,0x2cc,0x374,0x380,0x38c,0x510,0x518,0x51c,0x528,0x534,0x538,0x53c,0x540,0x544,0x548,0x54c,0x75c,0x760],[[0x38,260],[0x13c,260],[0x240,50],[0x555,256],[0x655,256]],[0x398,0x3b8],{words:[0x348,0x34a],rectangles:[0x2ac]});
}
export function createNativeShellOptionsStorage(raw) {
 return project(raw,0x18c,[0x28,0x29,0x30,0x60,0x61,...Array.from({length:16},(_,i)=>0x166+i)],[0,0x24,0x5c],[[0x62,260]]); //+24: the photo dialog's HWND (418900, 417d50)
}
// global668a84 is SSV configuration:47a3a0 registers field4 as
// "SSV Slide Delay" (641880), not a simulation period. Getter478400.
function screensaverStorage(raw){return project(raw,24,[8,9,10,16,17,18],[]);}
function fileStorage(raw){return project(raw,32,[],[0]);}
export function bindNativeShellGlobals(world, globals) {
 if(!globals||!['global668a80','global668a84','global668a88'].every(k=>k in globals))fail('explicit live global cells');
 world.getNativeShellGlobalStorage=function(){return globals;};
 world.getShlGlobals=function(){return globals.global668a80;};
 world.getPetLifecycleGlobals=function(){return globals.global668a88;};
 world.getNativeApplicationGlobals=function(){return globals.global668a88;}; //478410, same live owner.
 return globals;
}
export function createNativeShellConstruction(world) {
 const call=(name,...args)=>{if(typeof world?.[name]!=='function')fail(name);const r=world[name].call(world,...args);if(r&&typeof r.then==='function')fail(`synchronous ${name}`);return r;};
 const alloc=size=>call('allocateNativePetConstruction',size),free=value=>call('freeNativePetConstruction',value);
 const memories=createNativeRawMemory(world),destruction=createNativeMemoryDestruction(world);
 const w=(s,at,value)=>data(s).setInt32(at,value,true), b=(s,at,value)=>data(s).setUint8(at,value);
 function clearVector(s,at){const p=s[key(at)];if(!nil(p)){free(p);s[key(at)]=null;}}
 function member(s,index){const at=[0x374,0x380,0x38c,0x398,0x3b8,0x51c,0x528][index];if(index===3||index===4)destruction.destroy(s[key(at)]);else clearVector(s,at);}
 function unwind(s,stage){for(let i=stage;i>=0;i--)member(s,i);}
 function vector(s,at){s[key(at)]=null;w(s,at+4,0);w(s,at+8,0);s[key(at)]=alloc(0);}
 function length(s,at){const raw=bytes(s);let n=0;while(at+n<raw.length&&raw[at+n]!==0)n++;if(at+n===raw.length)fail('terminated native ANSI storage');return n;}
 function construct(raw,module) {
  const s=createNativeShellStorage(raw);let stage=-1,child=null;
  try {
   s.field24=call('getPettingGoalTime');s.field35c=call('getPettingGoalTime');s.field360=call('getPettingGoalTime');
   vector(s,0x374);stage=0;vector(s,0x380);stage=1;vector(s,0x38c);stage=2;
   memories.construct(s.field398,null);stage=3;memories.construct(s.field3b8,null);stage=4;
   vector(s,0x51c);stage=5;vector(s,0x528);
   b(s,0,1);b(s,3,1);for(let i=4;i<=12;i++)b(s,i,0);stage=6;for(let i=13;i<=19;i++)b(s,i,0);
   w(s,0x14,-1);for(const at of [0x18,0x1a,0x1b])b(s,at,0);b(s,0x1c,1);b(s,0x1d,1);w(s,0x20,0);
   for(const at of [0x28,0x29,0x2a,0x2b,0x2c,0x2d,0x2f])b(s,at,0);
   w(s,0x30,1);b(s,0x500,0);w(s,0x34,0x44000004);
   for(const [at,value]of [[0x274,2],[0x278,2],[0x27c,-1],[0x280,2]])w(s,at,value);
   for(const at of [0x284,0x298,0x534,0x538,0x548,0x760,0x2c8,0x358])w(s,at,0);b(s,0x2c4,0);
   for(const at of [0x2cc,0x368,0x36c,0x370,0x514,0x3d8,0x3dc,0x3e0])w(s,at,0);
   for(const at of [0x3e4,0x3e5,0x3e6])b(s,at,0);w(s,0x3e8,300);b(s,0x3ec,1);b(s,0x3ed,1);w(s,0x4fc,-1);
   for(const at of [0x2e,0x3ee,0x3ef,0x3f0])b(s,at,0);b(s,0x3f1,1);for(const at of [0x3f2,0x3f3,0x50c])b(s,at,0);
   w(s,0x510,0);s.field518=module;w(s,0x550,0);b(s,0x554,0);w(s,0x53c,0);b(s,0x755,0);
   for(const at of [0x540,0x544,0x75c,0x54c])w(s,at,0);b(s,2,0);b(s,0x364,0);w(s,0x35c,0);w(s,0x360,0);b(s,0x4f8,1);b(s,0x19,0);b(s,1,0);
   for(const [at,n]of [[0x38,260],[0x13c,260],[0x240,50]])bytes(s).fill(0,at,at+n);
   s.field284=call('createICA','DISPLAY',null,null,null);
   for(const at of [0x288,0x28c,0x290,0x294])w(s,at,0);
   const width=call('getDeviceCaps',s.field284,8), heightDC=s.field284;s.field290=width;s.field294=call('getDeviceCaps',heightDC,10);
   const scratch=call('getNativeShellWorkAreaScratch');if(!(scratch instanceof Uint8Array)||scratch.length<16)fail('16-byte work-area scratch');
   call('systemParametersInfoA',48,0,scratch,0);const rect=new DataView(scratch.buffer,scratch.byteOffset,scratch.length);
   const values=[0,4,8,12].map(at=>rect.getInt32(at,true));for(const i of [0,2,1,3])w(s,0x29c+i*4,values[i]);
   s.field298=call('getDeviceCaps',s.field284,12);
   for(const at of [0x2ac,0x2b0,0x2b4,0x2b8,0x2bc,0x2c0,0x504,0x508])w(s,at,0);
   bytes(s).fill(0,0x2d0,0x348);for(const at of [0x348,0x34c,0x350,0x354])w(s,at,0);
   s.field35c=call('getPettingGoalTime');s.field360=call('getPettingGoalTime');const random=randomSample(()=>call('nextRandom'));
   b(s,0x3f4,0);s.field370=(((random>>2)%10)+15)*14;bytes(s).fill(0,0x555,0x755);
   child=alloc(32);stage=7;if(!nil(child)){fileStorage(child);for(const [at,value]of [[0,0],[8,0],[12,65535],[28,0x3f800000],[16,0],[20,0],[24,0]])w(child,at,value);}
   const handle=s.field518;stage=6;s.field2cc=child;call('getModuleFileNameA',handle,s.field38,260);
   const n=length(s,0x38)+1;
   // REP MOVSD then REP MOVSB is forward, including any native overlap.
   let i=0;for(;i+4<=n;i+=4)w(s,0x13c+i,data(s).getInt32(0x38+i,true));for(;i<n;i++)b(s,0x13c+i,bytes(s)[0x38+i]);
   let slash=-1;for(let j=0;j<length(s,0x38);j++)if(bytes(s)[0x38+j]===92)slash=j;if(slash>=0)b(s,0x38+slash,0);
   if(bytes(s)[0x38]!==0){let saved=alloc(0x124);if(!nil(saved)){if(!call('getCurrentDirectoryA',0x124,bytes(saved)))b(saved,0,0);else call('setCurrentDirectoryA',s.field38);}else saved=null;s.field760=saved;}
   return s;
  } catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===7){free(child);stage=6;}unwind(s,stage);}throw error;}
 }
 function constructOptions(raw){const o=createNativeShellOptionsStorage(raw);
  for(const at of [0x166,0x167,...Array.from({length:11},(_,i)=>0x16b+i)])b(o,at,1);
  for(const [at,value]of [[0,0],[0x14,100],[0x18,100],[0x24,0]])w(o,at,value);b(o,0x28,0);b(o,0x29,0);w(o,0x2c,256);b(o,0x30,0);
  for(const at of [0x34,0x38,0x5c])w(o,at,0);for(const at of [0x60,0x61,0x168,0x169,0x16a])b(o,at,0);
  for(const at of [4,8,12,16])w(o,at,0);w(o,0x1c,600);w(o,0x20,600);for(let at=0x3c;at<=0x58;at+=4)w(o,at,0);return o;
 }
 function destroy(s){s=createNativeShellStorage(s);let stage=6;
  try {
   const file=s.field2cc;if(!nil(file)){fileStorage(file);const handle=file.field0;
    if(!nil(handle)&&!call('closeHandle',handle)){const scratch=call('getNativeShellCloseErrorScratch');if(!scratch||!('value'in scratch))fail('actual close-error pointer scratch');const error=call('getLastError');call('formatMessageA',0x1100,null,error,0x400,scratch,0,null);call('outputDebugStringA',scratch.value);call('localFree',scratch.value);}
    free(file);s.field2cc=null;}
   if(!nil(s.field538)){call('destroyMenu',s.field538);s.field538=null;}
   if(!nil(s.field284)){call('deleteDC',s.field284);s.field284=null;}
   if(!nil(s.field75c)){call('destroyMenu',s.field75c);s.field75c=null;}
   for(let i=0;i<s.field520;i++){const vector=s.field51c,current=s.field518,module=heapFor(s).readPointer(vector,i*4);if(module!==current)call('freeLibrary',module);}s.field520=0;
   for(let i=0;i<s.field52c;i++)call('freeLibrary',heapFor(s).readPointer(s.field528,i*4));s.field52c=0;
   const saved=s.field760;if(!nil(saved)){if(bytes(saved)[0]!==0)call('setCurrentDirectoryA',bytes(saved));free(saved);s.field760=null;}
   for(let i=6;i>=0;i--){stage=i-1;member(s,i);}
  }catch(error){if(Number.isInteger(error?.nativeCode))unwind(s,stage);throw error;}
 }
 function initialize(module){const globals=call('getNativeShellGlobalStorage');let shell=alloc(0x764);
  if(!nil(shell)){try{shell=construct(shell,module);}catch(error){if(Number.isInteger(error?.nativeCode))free(shell);throw error;}}else shell=null;globals.global668a80=shell;
  let screensaver=alloc(24);if(!nil(screensaver)){screensaverStorage(screensaver);w(screensaver,0,0);w(screensaver,4,20);b(screensaver,8,1);b(screensaver,9,0);b(screensaver,10,0);w(screensaver,12,0);b(screensaver,16,0);b(screensaver,17,1);b(screensaver,18,0);w(screensaver,20,0);}else screensaver=null;globals.global668a84=screensaver;
  let options=alloc(0x18c);if(!nil(options))options=constructOptions(options);else options=null;globals.global668a88=options;
 }
 function teardown(){const globals=call('getNativeShellGlobalStorage');const shell=globals.global668a80;if(!nil(shell)){destroy(shell);free(shell);globals.global668a80=null;}
  const screensaver=globals.global668a84;if(!nil(screensaver)){free(screensaver);globals.global668a84=null;}
  const options=globals.global668a88;if(!nil(options)){createNativeShellOptionsStorage(options);if(!nil(options.field5c)){call('freeLibrary',options.field5c);options.field5c=null;}free(options);globals.global668a88=null;}
 }
 return {construct,destroy,initialize,teardown,constructOptions};
}
