import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';
import {nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativePetV2Validation} from '../../web/petz/native-pet-v2-validation.js';
import {LEGACY_NAMES} from './test-pets.js';
// The Petz II pet is named by the role petzII (tests/petz/test-pets.js).
const PETZ2=LEGACY_NAMES.petzII;

const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),write=(b,s)=>b.set(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));
function legacy({species=0,breed='Siamese',version=0x4d3}={}){
 const bytes=new Uint8Array(0x320+0x81c4),d=new DataView(bytes.buffer);write(bytes.subarray(2),PETZ2);write(bytes.subarray(0x102),breed);d.setInt16(0,3000,true);d.setInt32(0x310,species,true);d.setUint32(0x318,version,true);
 for(let i=0x320;i<bytes.length;i++)bytes[i]=(i*7+3)&255;
 d.setUint16(0x31e,bytes.subarray(0x320).reduce((a,b)=>a+b,0)&65535,true);d.setUint16(0x31c,bytes.subarray(0,0x320).reduce((a,b)=>a+b,0)&65535,true);return bytes;
}
function fixture(bytes=legacy(),{installed=['Siamese','Bulldog'],missing=false}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),path=`C:\\Game\\Adopted Petz\\${PETZ2}.pet`,fs=createBrowserRuntimeFilesystem({files:missing?[]:[{path,bytes}],directories:['C:\\Game'],currentDirectory:'C:\\Game'}),frames=[],events=[],inputs=[];
 let ticks=0;
 const world={...heap.hostServices,...fs.hostServices,...nativePetSaveOutputHostServices,...createBrowserUuidPlatform().hostServices,getShlGlobals:()=>({field38:'C:\\Game'}),getNativeModulePathBuffer:()=>new Uint8Array(1024),getNativePetSaveStackBytes:n=>{const raw=new Uint8Array(n).fill(0xa5);frames.push(raw);return raw;},nextUnixTime:()=>{ticks++;return 1000+ticks;},nextRandom:()=>assert.fail('nonnull platform UUID needs no native random fallback'),stricmp:(a,b)=>text(a).toLowerCase().localeCompare(text(b).toLowerCase())};
 world.global6656b0=heap.registerStaticStorage(new Uint8Array(16));const catalog=world.allocateNativePetConstruction(installed.length*0x430);catalog.fill(0);installed.forEach((name,i)=>{write(catalog.subarray(i*0x430+0x102),name);write(catalog.subarray(i*0x430+0x330),name);});
 Object.assign(world,{global66a598:catalog,global66a59c:installed.length,global66a348:null,global66a34c:0,global66a578:null,global66a57c:0});
 const open=world.constructNativePetSaveFileInput,close=world.destroyNativePetSaveFileInput,read=world.readNativePetSaveStream;
 world.constructNativePetSaveFileInput=(...args)=>{events.push(['open',text(args[0]),...args.slice(1)]);const input=open(...args);inputs.push(input);return input;};world.destroyNativePetSaveFileInput=input=>{events.push(['close',input.position]);close(input);};world.readNativePetSaveStream=(input,out,count)=>{events.push(['read',count]);read(input,out,count);};
 const baseline=heap.diagnostics();return{heap,fs,world,frames,events,inputs,bytes,baseline,ticks:()=>ticks,run:()=>createNativePetV2Validation(world,heap).check(`\\Adopted Petz\\${PETZ2}.pet`)};
}
function balanced(f){assert.deepEqual(f.heap.diagnostics(),f.baseline);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.fs.diagnostics().openInputs,0);}

test('complete legacy checksum and actual catalog validation accepts cat and mapped dog without changing input bytes',()=>{
 for(const [species,breed]of[[0,'Siamese'],[1,'Boxer']]){const bytes=legacy({species,breed}),original=bytes.slice(),f=fixture(bytes);assert.equal(f.run(),species);assert.equal(f.ticks(),207);assert.deepEqual(f.events,[['open',`C:\\Game\\Adopted Petz\\${PETZ2}.pet`,0xa1,0x1a4,1],['read',0x320],['read',0x81c4],['close',bytes.length]]);assert.equal(text(f.frames[0].subarray(0x412)),species?'Bulldog':'Siamese');assert.deepEqual(bytes,original);balanced(f);}
});
test('invalid header/version/payload and truncated reads return -1 without mapping or opening another file',()=>{
 for(const kind of['header','version','payload','short-header','short-payload']){
  let bytes=legacy(kind==='version'?{version:7}:{});if(kind==='header')bytes[2]^=1;if(kind==='payload')bytes[bytes.length-1]^=1;if(kind==='short-header')bytes=bytes.subarray(0,100);if(kind==='short-payload')bytes=bytes.subarray(0,bytes.length-1);
  const f=fixture(bytes);f.world.stricmp=()=>assert.fail('invalid file cannot map a breed');assert.equal(f.run(),-1,kind);assert.equal(f.inputs.length,1);assert.equal(f.events.filter(e=>e[0]==='close').length,1);assert.deepEqual(f.events.filter(e=>e[0]==='read').map(e=>e[1]),['payload','short-payload'].includes(kind)?[0x320,0x81c4]:kind==='short-header'?[0x320,16]:[0x320],kind);balanced(f);
 }
});
test('valid unknown or differently cased catalog breed returns5; trailing bytes are not an EOF failure',()=>{
 for(const installed of[[],['siamese']]){const f=fixture(legacy(),{installed});assert.equal(f.run(),5);balanced(f);}
 const bytes=legacy(),extra=new Uint8Array(bytes.length+4);extra.set(bytes);extra.fill(77,bytes.length);const f=fixture(extra);assert.equal(f.run(),0);assert.equal(f.inputs[0].position,bytes.length);balanced(f);
});
test('missing file still initializes207 captured clock calls and untouched history gaps before closing the failed stream',()=>{
 const f=fixture(undefined,{missing:true}),clock=f.world.nextUnixTime;f.world.nextUnixTime=()=>{f.world.nextUnixTime=()=>assert.fail('time import was captured');return clock();};assert.equal(f.run(),-1);assert.equal(f.ticks(),207);
 const d=new DataView(f.frames[0].buffer);for(let i=0;i<7;i++)assert.equal(d.getInt32(0x76c+i*4,true),1001+i);for(let i=0;i<200;i++){assert.equal(d.getInt32(0x7a4+i*28,true),1008+i);assert.equal(d.getUint8(0x7a8+i*28),0xa5);}assert.equal(f.events.filter(e=>e[0]==='read').length,0);balanced(f);
});
test('an apparently good read still requires the original exact istream gcount',()=>{
 const f=fixture(),read=f.world.readNativePetSaveStream;f.world.readNativePetSaveStream=(input,out,count)=>{read(input,out,count);if(count===0x81c4)Object.defineProperty(input,'lastCount',{value:count-1});};assert.equal(f.run(),-1);balanced(f);
});
test('native read/write failures close the actual input and retire the frame; diagnostic failures retain the prefix',()=>{
 for(const phase of['read','write'])for(const native of[true,false]){
  const f=fixture(),error=Object.assign(Error(phase),native?{nativeCode:7}:{});
  if(phase==='read'){const read=f.world.readNativePetSaveStream;f.world.readNativePetSaveStream=(...args)=>{read(...args);throw error;};}else f.world.writeNativePetSaveStream=()=>{throw error;};
  assert.throws(f.run,e=>e===error);assert.equal(f.inputs[0].position,0x320);const d=new DataView(f.frames[0].buffer);assert.equal(d.getUint16(0x62c,true),phase==='write'?0:new DataView(f.bytes.buffer).getUint16(0x31c,true));
  if(native)balanced(f);else{assert.equal(f.fs.diagnostics().openInputs,1);assert.equal(f.heap.stackDiagnostics().frames,1);f.world.destroyNativePetSaveFileInput(f.inputs[0]);f.heap.releaseStackStorage(f.frames[0]);balanced(f);}
 }
});
test('native file-construction failure retires the frame without destroying a handle that was never returned',()=>{
 const f=fixture(),error={nativeCode:6};f.world.constructNativePetSaveFileInput=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.ok(!f.events.some(e=>e[0]==='close'));balanced(f);
});
