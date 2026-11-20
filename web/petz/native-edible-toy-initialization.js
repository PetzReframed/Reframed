import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLnzStorage} from './native-lnz-storage.js';
import {createNativeLnzConstruction} from './native-lnz-construction.js';
import {createNativeLnzLoading} from './native-lnz-loading.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativePetScriptLoading} from './native-pet-script-loading.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {copyNativeBallStateRaw} from './native-frame-reference.js';
import {createNativeFrameUpdate} from './native-frame-update.js';

// EdibleSprite::Init3D4ec320..4ec56e. Explicit virtual dispatch supplies only
// reached actor methods; asset acquisition and pose ownership use native defaults.
export function createNativeEdibleToyInitialization(world){
 const fail=n=>{throw new Error(`Native Edible initialization requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const v=world[name].call(world,...args);if(v?.then)fail(`synchronous ${name}`);return v;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 function initialize(actor,name,size,folder=null){
  const heap=nativeRuntimeMemoryFor(actor),supplied=call('getNativeEdibleInitializationScratch',actor,0x304),owner=nativeRuntimeMemoryFor(supplied),owned=!owner;
  if(!heap||(owned&&(!(supplied instanceof Uint8Array)||supplied.length<0x304))||(!owned&&(owner!==heap||heap.bytes(supplied).length<0x304)))fail('actual0x304 automatic bytes');
  const raw=owned?heap.registerStackStorage(supplied):supplied;
  try{const result=initializeBody(actor,name,size,folder,raw);if(owned)heap.releaseStackStorage(raw);return result;}catch(error){if(owned&&Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function initializeBody(actor,name,size,folder,raw){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor);
  const bytes=heap.bytes(raw);bytes.fill(0,4,0x304);
  const invoke=(table,slot,...args)=>call('invokeNativeEdibleInitializationVirtual',actor,table,slot,...args);
  invoke(s.field0,0x190,5,100);
  const text=p=>{if(!(p instanceof Uint8Array))fail('original ANSI name bytes');const end=p.indexOf(0);if(end<0)fail('terminated ANSI name');return p.subarray(0,end);};
  const selected=folder===null||folder===0?name:folder;
  const format=(offset,parts)=>{let at=offset;for(const part of parts){const source=typeof part==='string'?Uint8Array.from([...part].map(c=>c.charCodeAt(0))):text(part);for(const byte of source){if(at>=bytes.length)fail('reached sprintf backing');bytes[at++]=byte;}}if(at>=bytes.length)fail('reached sprintf terminator');bytes[at]=0;return bytes.subarray(offset);};
  const lnzPath=format(4,['\\PtzFiles\\',selected,'\\',name,'.lnz']);
  const directory=format(0x104,['\\PtzFiles\\',selected,'\\']);
  const script=format(0x204,['\\PtzFiles\\',selected,'\\',name,'.scp']);
  const allocation=call('allocateNativePetConstruction',0x1e274);
  if(allocation===0||allocation===null){const error=call('getRawMemoryErrorState');error.code=1;error.parameter=String(0x1e274);call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native Edible LnZ allocation failure.'),{nativeCode:error.code});}
  heap.bytes(allocation).fill(0);let lnz;
  try{lnz=use('constructNativeEdibleLnz',(owner,library)=>createNativeLnzConstruction(world).construct(createNativeLnzStorage(heap,owner),library),allocation,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocation);throw error;}
  s.field3c9c=lnz;
  use('loadNativeEdibleLnz',(value,path)=>createNativeLnzLoading(world).load(value,path,null,0),lnz,lnzPath,null,0);
  use('initializeNativeEdibleScriptSprite',(a,path,value,n,owner,mode)=>createNativeAlpoInitialization(a,world).initScriptSprite(path,value,n,owner,mode),actor,directory,s.field3c9c,name,size,2);
  use('loadNativeEdibleScripts',(a,path)=>createNativePetScriptLoading(a,world).load(path,null,null,0),actor,script,null,null,0);
  const controls=createNativeFudgerControls(actor,world);
  for(const offset of [0x350,0x1e0,0x298])controls.setLowerLim(offset,-128);
  for(const offset of [0x350,0x1e0,0x298])controls.setUpperLim(offset,128);
  const captured=s.field0;
  s.field31cc=s.field3080.fieldc.field184.field118fc;
  s.field31f4=s.field3080.fieldc.field184.field11900;
  const z=invoke(captured,0x330,1);
  const y=invoke(s.field0,0x32c,1);
  const x=invoke(s.field0,0x328,1);
  invoke(captured,0x110,x,y,z,1);
  use('copyNativeEdibleBallState',(a)=>copyNativeBallStateRaw(a.execution,0x3084,a.execution,0x31b8,world),actor);
  return use('updateNativeEdibleFrame',a=>createNativeFrameUpdate(a,world).popScript(),actor);
 }
 return {initialize};
}
