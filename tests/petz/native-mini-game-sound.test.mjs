import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeMiniGameSound} from '../../web/petz/native-mini-game-sound.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {NATIVE_SPRITE_CONSTRUCTION_VTABLES} from '../../web/petz/native-sprite-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),exits=[],world={...heap.hostServices,registerNativeExitHandler:fn=>exits.push(fn),getNativeMiniGameSoundStackBytes:n=>new Uint8Array(n).fill(165)},api=createNativeMiniGameSound(world),raw=heap.registerStaticStorage(new Uint8Array(0x144).fill(165));raw[0]=2;raw[0x140]=0;const sound=api.initialize(raw),out=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(24).fill(165))).record(0,24);return{heap,world,api,raw,sound,out,exits};}

test('static XSound construction aliases original bytes, preserves adjacent constants and registers guarded teardown',()=>{
 const f=fixture();assert.equal(f.sound.field0,NATIVE_SPRITE_CONSTRUCTION_VTABLES.base);assert.deepEqual([f.sound.field4,f.sound.field20,f.sound.field24,f.sound.field28],[null,null,null,null]);assert.equal(f.sound.field8,100);assert.equal(f.sound.field2c.length,260);assert.equal(f.sound.field2c[0],0);assert.equal(f.sound.field2c[1],165);assert.deepEqual([...f.raw.slice(0x138,0x140)],new Array(8).fill(165));
 f.world.global66c0a8=7;assert.equal(f.raw[0x140],7);let calls=0;f.world.destroyNativeMiniGameSound48ba10=sound=>{assert.equal(sound,f.sound);assert.equal(f.world.global66bf68,3);calls++;f.exits[0]();};f.exits[0]();f.exits[0]();assert.equal(calls,1);
});

test('lazy global load retries false AL and caches the returned byte until native constructor resets it',()=>{
 const f=fixture();let calls=0;f.world.loadNativeMiniGameSound48ba90=(owner,path)=>{assert.equal(owner.execution,f.sound);assert.equal(path,'\\Art\\Sprites\\MiniGames\\Sounds_MiniGame.txt');calls++;return calls<2?256:259;};
 assert.equal(f.api.load(),0);assert.equal(f.api.load(),3);assert.equal(f.api.load(),3);assert.equal(calls,2);f.world.global66c0a8=0;assert.equal(f.api.load(),3);assert.equal(calls,3);
});

test('playback builds the original automatic FX record and returns the live twenty-byte handle',()=>{
 const f=fixture();f.world.playNativeMiniGameSound48c040=(owner,out,id,fx,context)=>{assert.equal(owner.execution,f.sound);assert.deepEqual([id,fx.flagc,fx.field0,fx.field4,fx.field8,context],[42,255,80,-30,7,0]);assert.deepEqual([...f.heap.bytes(fx).slice(13)], [165,165,165]);for(let i=0;i<5;i++)out[i]=i+10;};
 assert.equal(f.api.play(f.out,42,511,80,-30,7),f.out);assert.deepEqual([...new Int32Array(f.heap.bytes(f.out).buffer,f.heap.bytes(f.out).byteOffset,5)],[10,11,12,13,14]);assert.deepEqual([...f.heap.bytes(f.out).slice(20)],[165,165,165,165]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('actual XSound playback uses independent mini-game owner and native volume/pan/frequency conversion',()=>{
 const f=fixture();f.sound.flag18=1;f.sound.field24={};f.sound.field28={};Object.assign(f.world,{getSoundShlGlobals:()=>({flag2b:0,flag2e:1}),getSoundName:()=>({value:'art\\sprites\\minigames\\sounds\\WW_JingleStart.wav'}),getNativeSoundPlaybackFxScratch:(_a,n)=>new Uint8Array(n),playCachedSound:(owner,mixer,name,fx,context)=>{assert.equal(owner.execution,f.sound);assert.equal(mixer,f.sound.field28);assert.deepEqual([fx.field0,fx.field4,fx.field8,fx.flagc,context],[-2000,10000,-210,1,0]);return[1,2,3,4,5];},isSoundHandleValid:()=>1});
 f.api.play(f.out,12,1,80,100,-21);assert.equal(f.out.field0,1);assert.equal(f.out.field10,5);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('disabled native XSound clears output and native exceptions unwind only automatic playback bytes',()=>{
 const f=fixture();f.api.play(f.out,0,0,100,0,0);assert.deepEqual([...f.heap.bytes(f.out,0,20)],new Array(20).fill(0));const error=Object.assign(Error('native'),{nativeCode:7});f.world.playNativeMiniGameSound48c040=()=>{throw error;};assert.throws(()=>f.api.play(f.out,0,0,100,0,0),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('actual static exit destroys sound memory owners once while retaining original global storage',()=>{
 const f=fixture();f.world.getShlGlobals=()=>null;f.world.freeRawMemoryObject=f.world.freeNativePetConstruction;const before=f.heap.diagnostics();for(const key of['field24','field20'])f.sound[key]=createNativeRawMemory(f.world).construct(f.world.allocateNativePetConstruction(32),null);assert.equal(f.heap.diagnostics().heapAllocations,before.heapAllocations+2);f.exits[0]();f.exits[0]();assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.sound.field24,null);assert.equal(f.sound.field20,null);assert.equal(f.sound.field0,NATIVE_SPRITE_CONSTRUCTION_VTABLES.baseRoot);
});
