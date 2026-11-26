import test from 'node:test';import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSoundWavePlayback} from '../../web/petz/native-sound-wave-playback.js';
import {createNativeWaveFileLoading} from '../../web/petz/native-wave-file-loading.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserNativeReadFilePlatform} from '../../web/petz/browser-native-read-file-platform.js';
import {createBrowserAcmPlatform} from '../../web/petz/browser-acm-platform.js';
import {playsceneRiff,playsceneWaveFormat} from './playscene-fixture.mjs';
function pcm(){const b=new Uint8Array(48),d=new DataView(b.buffer);for(const [o,x]of [[0,0x46464952],[4,40],[8,0x45564157],[12,0x20746d66],[16,16],[24,22050],[28,22050],[36,0x61746164],[40,4]])d.setUint32(o,x,true);for(const [o,x]of [[20,1],[22,1],[32,1],[34,8]])d.setUint16(o,x,true);b.set([1,2,3,4],44);return b;}
function fixture(source=pcm()){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
 const world={...heap.hostServices,getNativeWaveFileLoadingStackBytes:(_w,n)=>new Uint8Array(n).fill(0xa5),
  getNativeWaveConversionStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const filesystem=createBrowserRuntimeFilesystem({files:[{path:'C:\\Game\\sound.wav',bytes:source}],currentDirectory:'C:\\Game'});
 const platform=createBrowserNativeReadFilePlatform({filesystem,fallback:{getLastError:()=>0}});
 Object.assign(world,platform.hostServices,createBrowserAcmPlatform(heap).hostServices);
 const waveApi=createNativeSoundWavePlayback(world),wave=waveApi.construct(world.allocateNativePetConstruction(0x128));
 return {heap,world,filesystem,platform,waveApi,wave,api:createNativeWaveFileLoading(world)};
}
test('native path loader reads mounted PCM, owns independent parsing buffers, closes the handle and balances temporary storage',()=>{
 const f=fixture(),before=f.heap.diagnostics().heapAllocations;assert.equal(f.api.load(f.wave,'C:\\Game\\sound.wav'),1);assert.deepEqual([...f.heap.bytes(f.wave.field118)],[1,2,3,4]);assert.equal(f.wave.field110,48);assert.equal(f.heap.diagnostics().heapAllocations,before+3);assert.equal(f.platform.diagnostics().openFiles,0);assert.equal(f.filesystem.diagnostics().openFiles,0);assert.equal(f.heap.stackDiagnostics().frames,0);f.waveApi.destroy(f.wave);assert.equal(f.heap.diagnostics().heapAllocations,before);
});

function wordBytes(words){
 const bytes=new Uint8Array(words.length*2),view=new DataView(bytes.buffer);
 words.forEach((word,index)=>view.setInt16(index*2,word,true));
 return bytes;
}

function verifyAdpcmWave(format,compressed,samples,decodedCount){
 const fact=new Uint8Array(4);
 new DataView(fact.buffer).setUint32(0,decodedCount,true);
 const source=playsceneRiff([['fmt ',format],['fact',fact],['data',compressed]]);
 const {api,heap,platform,wave,waveApi,world}=fixture(source);
 const before=heap.diagnostics().heapAllocations,convert=world.acmStreamConvert;
 const conversions=[];
 world.acmStreamConvert=(stream,header,flags)=>{
  const result=convert(stream,header,flags);
  conversions.push([header.field14,header.field24,header.field4]);
  return result;
 };
 assert.equal(api.load(wave,'C:\\Game\\sound.wav'),1);
 assert.deepEqual(conversions,[[compressed.length,decodedCount*2,0x30000]]);
 assert.equal(wave.field11c,samples.length*2);
 assert.deepEqual(heap.bytes(wave.field118),wordBytes(samples));
 assert.deepEqual(heap.bytes(wave.field0).subarray(0,16),playsceneWaveFormat(1,1,22050,44100,2,16));
 assert.deepEqual(heap.bytes(wave.field10c),source);
 assert.equal(platform.diagnostics().openFiles,0);
 assert.equal(heap.stackDiagnostics().frames,0);
 assert.equal(heap.diagnostics().heapAllocations,before+3);
 waveApi.destroy(wave);
 assert.equal(heap.diagnostics().heapAllocations,before);
}

test('authored ADPCM WaveFile: IMA decoding skips a partial block and keeps the allocated tail zero',()=>{
 const format=playsceneWaveFormat(17,1,22050,19600,8,4,wordBytes([9]));
 const data=Uint8Array.of(0x00,0x01,0,0,0x21,0x98,0x73,0xf4, 0x00,0x10,0,0);
 // Initial predictor 256, index 0. The four nibble pairs produce
 // (257,260), (260,259), (263,274), (292,258), low nibble first.
 const decoded=[256,257,260,260,259,263,274,292,258];
 verifyAdpcmWave(format,data,[...decoded,...new Array(9).fill(0)],decoded.length);
});

test('authored ADPCM WaveFile: Microsoft decoding emits partial-block history before the zero tail',()=>{
 const coefficients=[256,0,512,-256,0,0,192,64,240,0,460,-208,392,-232];
 const format=playsceneWaveFormat(2,1,22050,44100,8,4,wordBytes([4,7,...coefficients]));
 const data=Uint8Array.of(0,0,1,0,1,0,0xff,0x18, 0,0,1,0,2,0,0xfe);
 // Coefficient pair (256,0) predicts the most recent sample exactly.
 // Signed codes +1 and -8 at deltas 256 and 230 give 512 and -1328.
 // The partial second block contributes its two header samples only.
 verifyAdpcmWave(format,data,[-256,256,512,-1328,-512,512,0,0],6);
});

test('missing filename releases prior owned wave buffers in native order and returns false before size/read calls',()=>{
 const f=fixture();f.api.load(f.wave,'C:\\Game\\sound.wav');const prior=[f.wave.field118,f.wave.field0,f.wave.field10c],freed=[],free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{freed.push(p);free(p);};f.world.getFileSize=()=>assert.fail('size after failed open');assert.equal(f.api.load(f.wave,'C:\\Game\\missing.wav'),0);assert.deepEqual(freed,prior);assert.equal(f.wave.field110,0);assert.equal(f.wave.field4,-1);assert.equal(f.wave.field124,16);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('original loader ignores ReadFile BOOL and transferred count while checking CloseHandle',()=>{
 const f=fixture(),read=f.world.readFile;f.world.readFile=(...args)=>{read(...args);args[3].value=0;return 0;};assert.equal(f.api.load(f.wave,'C:\\Game\\sound.wav'),1);assert.deepEqual([...f.heap.bytes(f.wave.field118)],[1,2,3,4]);assert.equal(f.platform.diagnostics().openFiles,0);
});
test('CloseHandle native message failure reports and rethrows without invented pending-buffer cleanup',()=>{
 const f=fixture(),diagnostics=[],close=f.world.closeHandle,alloc=f.world.allocateNativePetConstruction;let pending;f.world.allocateNativePetConstruction=n=>{const p=alloc(n);if(n===48)pending=p;return p;};f.world.closeHandle=handle=>{close(handle);return 0;};f.world.getLastError=()=>6;f.world.formatMessageA=(flags,source,code,language,out,size,args)=>{assert.deepEqual([flags,source,code,language,size,args],[0x1000,null,6,0x400,512,null]);out.fill(0x62);out[511]=0;return 511;};f.world.reportRawMemoryDiagnostic=(...args)=>diagnostics.push(args);assert.throws(()=>f.api.load(f.wave,'C:\\Game\\sound.wav'),e=>e.nativeMessageBytes.length===512&&e.nativeMessageBytes[0]===0x62);assert.deepEqual(diagnostics,[[0,0x63e2cc,0x63e2f4,0xd0]]);assert.equal(f.heap.bytes(pending).length,48);assert.equal(f.wave.field10c,null);assert.equal(f.heap.stackDiagnostics().frames,0);f.world.freeNativePetConstruction(pending);
});
test('parse failure returns false, frees temporary read bytes and retains native owned input until destruction',()=>{
 const input=pcm();new DataView(input.buffer).setUint32(16,13,true);const f=fixture(input);assert.equal(f.api.load(f.wave,'C:\\Game\\sound.wav'),0);assert.equal(f.wave.field0,null);assert.equal(f.wave.field118,null);assert.equal(f.heap.bytes(f.wave.field10c).length,48);assert.equal(f.heap.diagnostics().heapAllocations,2);assert.equal(f.heap.stackDiagnostics().frames,0);f.waveApi.destroy(f.wave);
});
test('actual original Enchanted Box song loads through the native file and WAV pipeline',context=>{
 const installed=process.env.PETZ_GAME_DIR,source=installed&&join(installed,'Resource','Songz','TYenchbx_jingle.wav');
 if(!source||!existsSync(source)){context.skip('Original Enchanted Box song unavailable');return;}
 const original=readFileSync(source),f=fixture(new Uint8Array(original));assert.equal(f.api.load(f.wave,'C:\\Game\\sound.wav'),1);assert.ok(f.wave.field11c>0);assert.equal(f.wave.field110,original.length);assert.equal(f.platform.diagnostics().openFiles,0);f.waveApi.destroy(f.wave);assert.equal(f.heap.diagnostics().heapAllocations,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('WaveFile captures initial sample pointer before automatic outputs and protects the second pointer read',()=>{
 const f=fixture(),error={nativeCode:9},reported=[];let automatic,reads=0;f.world.getNativeWaveFileLoadingStackBytes=(_w,n)=>{automatic=new Uint8Array(n).fill(0xa5);return automatic;};Object.defineProperty(f.wave,'field118',{configurable:true,get(){if(++reads===1){assert.equal(automatic[1024],0xa5);return null;}throw error;},set(){}});f.world.reportRawMemoryDiagnostic=(...args)=>reported.push(args);assert.throws(()=>f.api.load(f.wave,'C:\\Game\\sound.wav'),e=>e===error);assert.equal(reads,2);assert.deepEqual(reported,[[0,0x63e2cc,0x63e2f4,0xd0]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('readonly Win32 file handles preserve read positions, EOF counts, original snapshots and foreign handle ownership',()=>{
 const fs=createBrowserRuntimeFilesystem({files:[{path:'C:\\Game\\a.wav',bytes:Uint8Array.of(1,2,3)}],currentDirectory:'C:\\Game'}),event={},events=[],p=createBrowserNativeReadFilePlatform({filesystem:fs,fallback:{closeHandle:handle=>{events.push(handle);return 17;},getLastError:()=>123}}),w=p.hostServices,handle=w.createFileA('c:\\game\\A.wav',0x80000000,1,null,3,0,null),out=new Uint8Array(2),read={},high={value:99};assert.equal(w.readFile(handle,out,2,read,null),1);assert.deepEqual([...out],[1,2]);assert.equal(w.getFileSize(handle,high),3);assert.equal(high.value,0);fs.mountFile({path:'C:\\Game\\a.wav',bytes:Uint8Array.of(9)});assert.equal(w.readFile(handle,out,2,read,null),1);assert.equal(read.value,1);assert.equal(out[0],3);w.readFile(handle,out,2,read,null);assert.equal(read.value,0);assert.equal(w.closeHandle(event),17);assert.deepEqual(events,[event]);assert.equal(w.closeHandle(handle),1);assert.equal(w.closeHandle(handle),0);assert.equal(w.getLastError(),6);assert.equal(p.diagnostics().openFiles,0);assert.equal(fs.diagnostics().openFiles,0);
});

test('unrepresentable file size reaches the original rethrow boundary without reading or closing a fabricated file',()=>{
 const f=fixture(),error={nativeCode:4},reported=[];f.world.getFileSize=(_h,high)=>{high.value=1;return 0;};f.world.rethrowNativeWaveFileException=()=>{throw error;};f.world.reportRawMemoryDiagnostic=(...args)=>reported.push(args);f.world.readFile=()=>assert.fail('read after size failure');f.world.closeHandle=()=>assert.fail('no source close on this failure');assert.throws(()=>f.api.load(f.wave,'C:\\Game\\sound.wav'),e=>e===error);assert.deepEqual(reported,[[0,0x63e2cc,0x63e2f4,0xd0]]);assert.equal(f.wave.field10c,null);assert.equal(f.platform.diagnostics().openFiles,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
