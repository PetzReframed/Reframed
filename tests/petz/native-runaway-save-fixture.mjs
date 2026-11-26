// A separate initial test save of the test male cat (built through the port), framed by native code.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {builtPetBytes,BUILT_PET_REQUIRED} from './native-built-pet-fixture.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../../web/shared/browser-palette-platform.js';
import {createNativePaletteGlobals,createNativePaletteState,NATIVE_PALETTE_SOURCE} from '../../web/petz/native-palette-state.js';

if(!process.env.PETZ_GAME_DIR)throw Error('Set PETZ_GAME_DIR to the original Petz 5 folder.');
const game=process.env.PETZ_GAME_DIR,source=await builtPetBytes('maleCat'),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});let info;if(!source)throw Error(BUILT_PET_REQUIRED);
const world={...heap.hostServices,...nativePetSaveInputHostServices,...nativePetSaveOutputHostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),global66a598:null,global66a59c:0,getShell:()=>({field278:2}),nextUnixTime:()=>info?.field48??0,nextMilliseconds:()=>123};
Object.assign(world,createNativeLnzSaveStreamPlatform(world).hostServices);
const surface=createBrowserSurfacePlatform(heap),window={},context={canvas:{width:160,height:160},createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData:()=>assert.fail('save setup must not render')};surface.bindWindow(window,context);surface.setDesktopWindow(window);Object.assign(world,surface.hostServices,createNativePaletteGlobals());installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:Array.from({length:20},(_,i)=>i*0x0a0a0a)}));
const palette=readFileSync(game+'/Petz 5.exe').subarray(8233768,8233768+1630);assert.equal(createHash('sha256').update(palette).digest('hex'),NATIVE_PALETTE_SOURCE.bitmapSha256);world.getShlGlobals=()=>({field298:0,field38:Uint8Array.of(46,0)});world.getNativeApplicationPaletteSource=()=>new Uint8Array(palette);createNativePaletteState(world,world).ensurePalette();let cursor={};world.loadCursorA=()=>({});world.setCursor=next=>{const old=cursor;cursor=next;return old;};
const platformAllocations=heap.diagnostics().heapAllocations,header=world.allocateNativePetConstruction(0x430);info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world);const input=createNativePetSaveInput(source);assert.equal(createNativePetSaveDeserialization(world).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,source.length);
const trait=nativePetzInfoTraits(info.field9b0.field0)[7],prior=trait.field4,limit=info.field28,raw=heap.bytes(info),view=new DataView(raw.buffer,raw.byteOffset,raw.length);assert.ok(limit>0&&limit<=100);assert.notEqual(view.getInt32(0x5bc6c,true),2);assert.equal(view.getUint8(0x5bbb2),0);assert.equal(view.getUint32(0x5bc10,true),0);
// This is the sole synthetic initial saved-state change. No running pet or RNG is touched.
trait.field4=100;const framed=createNativePetSaveFraming(world).frame(header,info);assert.equal(framed.success,true);createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);
info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world);const fresh=createNativePetSaveInput(framed.bytes);assert.equal(createNativePetSaveDeserialization(world).read(fresh,header,info,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(fresh.position,framed.bytes.length);assert.equal(nativePetzInfoTraits(info.field9b0.field0)[7].field4,100);assert.equal(info.field28,limit);createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);assert.equal(heap.diagnostics().heapAllocations,platformAllocations);assert.equal(heap.diagnostics().globalAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);assert.deepEqual(await builtPetBytes('maleCat'),source);
const output=resolve(process.argv[2]??'');assert.ok(output.startsWith(resolve('local')+sep),'fixture output must stay inside repository local directory');writeFileSync(output,framed.bytes);console.log(JSON.stringify({bytes:framed.bytes.length,initialTrait7:prior,syntheticTrait7:100,threshold:limit,sha256:createHash('sha256').update(framed.bytes).digest('hex'),originalUnchanged:true}));
