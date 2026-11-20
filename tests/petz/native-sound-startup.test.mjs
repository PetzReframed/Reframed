import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createNativeSoundStartup } from "../../web/petz/native-sound-startup.js";
import { createNativeSoundList } from "../../web/petz/native-sound-list.js";
import { createNativeSoundNames, NativeSoundNameError } from "../../web/petz/native-sound-names.js";
import { createNativeMemoryLines } from "../../web/petz/native-memory-lines.js";
import { createNativeMemoryDestruction } from "../../web/petz/native-memory-destruction.js";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeSoundMixer, createNativeSoundBufferPool } from "../../web/petz/native-sound-mixer.js";

const encode = value => Uint8Array.from(value, c => c.charCodeAt(0));
function fixture(input = "Sounds root path=Sounds\r\nbark.WAV\r\nmeow.WAV\r\n") {
  const source = typeof input === "string" ? encode(input) : input;
  const actor = { execution: { field4: null, field20: 0, field24: 0, field28: 0, flag18: 0, field2c: new Uint8Array(260).fill(0xa5) } };
  const objects = new Set(), heaps = new Set(), leases = new Set(), events = [], shared = {value:""};
  const globals = {flag18:0,field518:{},field520:0,field38:"Game\\",field544:{}}, flags = {flag668d78:0,flag668d79:0}, mixerGlobals={field662060:0};
  const errorState = {code:0,previousCode:0,parameter:""};
  const world = {
    getShlGlobals:()=>globals, updateInitGasGuage(){}, getRawMemoryErrorState:()=>errorState,
    getNativeSoundStartupGlobals:()=>flags, getNativeSoundMixerGlobals:()=>mixerGlobals,
    reportRawMemoryDiagnostic(){}, getLastError:()=>0,
    allocateNativePetConstruction(size) {
      const object = size === 0x29c ? { field4:new Uint8Array(96).fill(0xa5),field6c:new Uint8Array(24).fill(0xa5),field98:Array(64).fill(7),field198:Array(64).fill(8),field90:123,field94:456 } : {};
      objects.add(object); events.push(["new",size,object]); return object;
    },
    freeNativePetConstruction(object){assert.ok(objects.delete(object));events.push(["free",object]);},
    freeRawMemoryObject(object){assert.ok(objects.delete(object));events.push(["freeMemory",object]);},
    findResource(module,name,type){assert.equal(module,globals.field518);assert.equal(type,"txt");return {source};},
    sizeofResource:(module,resource)=>resource.source.length,
    loadResource(module,resource){leases.add(resource);return resource;}, lockResource:resource=>resource.source,
    freeResource(resource){assert.ok(leases.delete(resource));},
    globalAlloc(flags,size){const handle={bytes:new Uint8Array(size)};heaps.add(handle);return handle;},
    globalLock(handle){assert.ok(heaps.has(handle));return handle.bytes;},
    globalUnlock(handle){assert.ok(heaps.has(handle));events.push(["unlock"]);},
    globalFree(handle){assert.ok(heaps.delete(handle));}, fopen:()=>null,
    initializeNativeSoundMixer(a,mixer,window,mode){assert.equal(a,actor);assert.equal(window,globals.field544);assert.equal(mode,2);mixer.field6a=16;events.push(["initialize"]);return 1;},
    deleteNativeSoundMixer(a,mixer,flag){assert.equal(a,actor);assert.equal(flag,1);assert.ok(objects.delete(mixer));mixerGlobals.field662060--;events.push(["deleteMixer"]);},
    reportNativeSoundDeviceWarning(a,...args){assert.equal(a,actor);events.push(["warning",...args]);},
    getSoundNameBuffer:()=>shared,
  };
  function clear() {
    for(const field of ["field24","field20"]){if(actor.execution[field])createNativeMemoryDestruction(world).deleteMemory(actor.execution[field],1);actor.execution[field]=0;}
    if(actor.execution.field28)world.deleteNativeSoundMixer(actor,actor.execution.field28,1);actor.execution.field28=0;
    assert.equal(objects.size,0);assert.equal(heaps.size,0);assert.equal(leases.size,0);
  }
  return {actor,world,objects,heaps,leases,events,globals,flags,mixerGlobals,shared,source,clear,
    api:createNativeSoundStartup(actor,world),list:createNativeSoundList(actor,world),names:createNativeSoundNames(actor,world)};
}

test("startup owns real rt sound-list memory, counts names and feeds native lookup without cursor callbacks",()=>{
  const f=fixture();assert.equal(f.api.load("sounds.txt"),true);
  assert.equal(f.actor.execution.field1c,2);assert.equal(f.actor.execution.field20.field14,0);
  assert.equal(f.actor.execution.field20.fieldc,0);assert.equal(f.actor.execution.flag18,1);
  assert.equal(f.names.getSoundName(1).value,"\\Sounds\\meow.WAV");
  const mixer=f.actor.execution.field28;
  assert.deepEqual([mixer.field64,mixer.field90,mixer.field94],[1,123,456]);
  assert.equal(new DataView(mixer.field4.buffer).getInt32(0,true),96);assert.ok(mixer.field198.every(x=>x===0));
  assert.equal(f.objects.size,3);assert.equal(f.leases.size,0);f.clear();
});
test("blank line stops counting and a development path uses exact reverse/concatenate behavior",()=>{
  const f=fixture("Sounds root path=aBc\nfirst\n\nignored\n");f.globals.flag18=1;f.list.load("sounds.txt");
  assert.equal(f.actor.execution.field1c,1);assert.equal(f.names.getSoundName(0).value,"\\..\\AlpoSounds\\aBc\\first");f.clear();
});
test("header mismatch unlocks before Exceptf, caller destroys owners and disables sound",()=>{
  const f=fixture("Invalid header\nitem\n");assert.equal(f.api.load("sounds.txt"),false);
  assert.equal(f.actor.execution.flag18,0);assert.deepEqual([f.actor.execution.field24,f.actor.execution.field20,f.actor.execution.field28],[0,0,0]);
  assert.equal(f.objects.size,0);assert.equal(f.heaps.size,0);assert.equal(f.flags.flag668d79,0);
});
test("unterminated header retains prefix, lock and published owners as a native pointer boundary",()=>{
  const f=fixture("Sounds root path=tail"),allocate=f.world.globalAlloc;
  // Supply an explicit readable heap tail; fgets otherwise reaches the native
  // one-byte-past-allocation read before the missing-newline dereference.
  f.world.globalAlloc=(flags,size)=>allocate(flags,size+1);
  assert.throws(()=>f.api.load("sounds.txt"),/header newline pointer/);
  assert.equal(f.actor.execution.field20.fieldc,1);assert.equal(f.objects.size,2);f.clear();
});
test("mixer failure warning runs once and caught Exceptf clears all owned startup state",()=>{
  const f=fixture();f.world.initializeNativeSoundMixer=()=>0;
  assert.equal(f.api.load("sounds.txt"),false);assert.equal(f.api.load("sounds.txt"),false);
  assert.equal(f.events.filter(e=>e[0]==="warning").length,1);assert.equal(f.flags.flag668d78,1);
  assert.equal(f.mixerGlobals.field662060,0);assert.equal(f.objects.size,0);
});
test("final 8-bit warning lies outside catch and preserves completed ownership on Exceptf",()=>{
  const f=fixture();f.world.initializeNativeSoundMixer=(a,m)=>{m.field6a=8;return 1;};
  const error=new NativeSoundNameError("warning");f.world.reportNativeSoundDeviceWarning=()=>{throw error;};
  assert.throws(()=>f.api.load(null),e=>e===error);assert.equal(f.objects.size,1);assert.equal(f.flags.flag668d79,0);f.clear();
});
test("native constructor errors free unpublished memory, escape Exceptf catch and retain mixer",()=>{
  const f=fixture(),error=Object.assign(new Error("native"),{nativeCode:5});
  f.world.updateInitGasGuage=()=>{throw error;};
  assert.throws(()=>f.api.load("sounds.txt"),e=>e===error);assert.equal(f.objects.size,1);assert.equal(f.actor.execution.field20,0);f.clear();
});
test("ordinary mixer backend boundary errors do not fabricate disabled-success cleanup",()=>{
  const f=fixture();delete f.world.initializeNativeSoundMixer;f.mixerGlobals.field6620b0=null;
  assert.throws(()=>f.api.load("sounds.txt"),/initializeCriticalSection/);assert.equal(f.objects.size,1);f.clear();
});
test("fgets retains CR-skip quirks, embedded NULs and length-plus-terminator writes",()=>{
  const api=createNativeMemoryLines(),memory={field4:encode("\rA\rB\0C\n\rZ\0"),field14:0,field8:9},out=new Uint8Array(12).fill(0xa5);
  assert.equal(api.read(memory,out,10),out);assert.deepEqual([...out.subarray(0,7)],[13,65,66,0,67,10,0]);assert.equal(memory.field14,8);
  assert.equal(api.read(memory,out,10),out);assert.equal(out[0],90);assert.equal(api.read(memory,out,10),null);assert.equal(out[0],0);
  const short={field4:encode("ABCD\0"),field14:0,field8:5},target=new Uint8Array(4);
  assert.throws(()=>api.read(short,target,4),/allocated byte/);assert.equal(short.field14,4);assert.deepEqual([...target],[65,66,67,68]);
});
test("reinitialization deletes previous data, list and mixer before constructing replacements",()=>{
  const f=fixture();f.api.load("sounds.txt");f.events.length=0;f.api.load(null);
  assert.deepEqual(f.events.slice(0,3).map(e=>e[0]),["freeMemory","freeMemory","deleteMixer"]);assert.equal(f.objects.size,1);f.clear();
});
test("pre-try owner deletion is not caught even for native Exceptf",()=>{
  const f=fixture(),old={};f.actor.execution.field24=old;
  const error=new NativeSoundNameError("destructor");f.world.deleteNativeSoundMemory=()=>{throw error;};
  assert.throws(()=>f.api.load(null),e=>e===error);assert.equal(f.actor.execution.field24,old);assert.equal(f.events.length,0);
});
test("failed mixer allocation is published before caught Exceptf and never initializes a backend",()=>{
  const f=fixture();f.world.allocateNativePetConstruction=()=>null;
  assert.equal(f.api.load("sounds.txt"),false);assert.equal(f.actor.execution.field28,null);
  assert.equal(f.actor.execution.flag18,0);assert.equal(f.events.length,0);
});
test("missing final warning globals fails after startup without rolling back owners",()=>{
  const f=fixture();delete f.world.getNativeSoundStartupGlobals;
  assert.throws(()=>f.api.load(null),/getNativeSoundStartupGlobals/);assert.equal(f.objects.size,1);f.clear();
});
test("sound-list loading retains its captured XSound even if a callback replaces actor.execution",()=>{
  const f=fixture(),original=f.actor.execution,replacement={};
  f.world.updateInitGasGuage=()=>{f.actor.execution=replacement;};
  f.list.load("sounds.txt");assert.equal(original.field1c,2);assert.equal(original.field2c[0],92);
  assert.deepEqual(replacement,{});f.actor.execution=original;f.clear();
});
test("fgets zero length clears output before returning null without reading absent source",()=>{
  const output=new Uint8Array([9,8]),memory={field14:0,field8:0,field4:null};
  assert.equal(createNativeMemoryLines().read(memory,output,0),null);assert.deepEqual([...output],[0,8]);
});
test("sound-list captures the next memory before publishing its live count",()=>{
  const f=fixture(),state=f.actor.execution;let count=0,original;
  Object.defineProperty(state,"field1c",{get:()=>count,set(value){count=value;if(value===1){original=state.field20;state.field20={field14:0,field8:0,field4:null,fieldc:0};}}});
  f.list.load("sounds.txt");assert.equal(count,2);assert.equal(original.fieldc,1);
  state.field20=original;f.clear();
});
test("sound-name lookup retains its captured receiver across platform lock callbacks",()=>{
  const f=fixture();f.api.load("sounds.txt");const original=f.actor.execution,lock=f.world.globalLock;
  f.world.globalLock=handle=>{f.actor.execution={};return lock(handle);};
  assert.equal(f.names.getSoundName(1).value,"\\Sounds\\meow.WAV");assert.equal(original.field20.fieldc,0);
  f.actor.execution=original;f.clear();
});
test("original Alley Cat ACSND loads all623 sound names through native resources and shared XMemory",{skip:!process.env.PETZ_GAME_DIR},()=>{
  const script='from server.petz.assets import PeFile;from tools.petz.assets.source import game_file;from pathlib import Path;import os,sys;sys.stdout.buffer.write(PeFile(Path(os.environ["PETZ_GAME_DIR"])/"Resource"/"Catz"/"Alley Cat.cat").get("TXT","ACSND"))';
  const result=spawnSync(".venv/Scripts/python.exe",["-c",script]);assert.equal(result.status,0,result.stderr.toString());
  assert.equal(createHash("sha256").update(result.stdout).digest("hex"),"c1a4ff8b5388d9a496b750309a0e457f415ac066a4eaa2f63c3ebc8b9e323ea5");
  const f=fixture(new Uint8Array(result.stdout));f.api.load("ACSND.txt");assert.equal(f.actor.execution.field1c,623);
  assert.equal(f.names.getSoundName(0).value,"\\ptzfiles\\cat\\toy00.WAV");assert.equal(f.names.getSoundName(622).value,"\\ptzfiles\\cat\\none.WAV");
  const names=result.stdout.toString("latin1").split(/\r?\n/).slice(1).filter(Boolean);
  assert.equal(names.length,623);
  for(let index=0;index<names.length;index++)assert.equal(f.names.getSoundName(index).value,"\\ptzfiles\\cat\\"+names[index]);
  assert.equal(f.actor.execution.field20.fieldc,0);f.clear();

  // Run complete sound startup and mixer initialization with one generic byte
  // allocator and explicit platform event/DirectSound backends.
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const shared = fixture(new Uint8Array(result.stdout));
  Object.assign(shared.world, heap.hostServices, {
    freeRawMemoryObject: heap.hostServices.freeNativePetConstruction,
    coUninitialize() {},
  });
  Object.assign(shared.mixerGlobals, { field65b390: 0, field6620b0: null, field662058: null,
    field65b4c0: createNativeSoundBufferPool(heap.registerStaticStorage(new Uint8Array(80 * 0x15c))) });
  delete shared.world.deleteNativeSoundMixer;
  delete shared.world.initializeNativeSoundMixer;
  const handles = new Set(), device = { field0: {} }, primary = { field0: {} };
  const comCalls = [];
  shared.mixerGlobals.field662070 = {};
  Object.assign(shared.world, {
    initializeCriticalSection() {}, enterCriticalSection() {}, leaveCriticalSection() {}, deleteCriticalSection() {},
    createEvent: () => { const handle = {}; handles.add(handle); return handle; },
    closeHandle: handle => { assert.ok(handles.delete(handle)); return true; },
    setEvent: handle => { assert.ok(handles.has(handle)); return true; },
    waitForMultipleObjects: (count, values, all, timeout) => {
      assert.deepEqual([count, all, timeout], [64, true, 2000]);
      assert.ok(values.every(value => handles.has(value))); return 0;
    },
    coInitialize: () => 0,
    coCreateInstance: (_class, _outer, _context, _interface, out) => { out.value = device; return 0; },
    getNativeSoundMixerCapsScratch: () => new Uint8Array(96).fill(0xa5),
    invokeNativeSoundBuffer(receiver, table, offset, ...args) {
      assert.equal(receiver.field0, table); comCalls.push(offset);
      if (offset === 0x10) new DataView(args[0].buffer, args[0].byteOffset).setUint32(4, 8, true);
      if (offset === 0xc) args[1].value = primary;
      return 0;
    },
  });
  assert.equal(shared.api.load("ACSND.txt"), true);
  assert.ok(shared.actor.execution.field28 instanceof Uint8Array);
  assert.equal(shared.actor.execution.field28.field64, 1);
  assert.equal(shared.actor.execution.field28.flag68, 1);
  assert.deepEqual(comCalls, [0x28,0x10,0x10,0x18,0xc,0x38,0x30]);
  const memory = shared.actor.execution.field20;
  assert.ok(memory instanceof Uint8Array);
  assert.equal(heap.readPointer(memory, 0x18), memory.field18);
  assert.equal(shared.actor.execution.field1c, 623);
  for (let index = 0; index < names.length; index++) {
    assert.equal(shared.names.getSoundName(index).value, "\\ptzfiles\\cat\\" + names[index]);
  }
  createNativeMemoryDestruction(shared.world).deleteMemory(memory, 1);
  createNativeMemoryDestruction(shared.world).deleteMemory(shared.actor.execution.field24, 1);
  createNativeSoundMixer(shared.world).deleteMixer(shared.actor.execution.field28, 1);
  assert.equal(shared.mixerGlobals.field662060, 0);
  assert.deepEqual(heap.diagnostics(), { heapAllocations: 0, globalAllocations: 0, globalLocks: 0, allocatedBytes: 0 });
  assert.equal(shared.leases.size, 0);
  assert.equal(handles.size, 0);
  assert.deepEqual(heap.stackDiagnostics(), { frames: 0, bytes: 0 });
});

import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
test('global event XSound retains full native prefix and loads original Sounds_Global through real startup', {skip:!process.env.PETZ_GAME_DIR},()=>{
 const script='from server.petz.assets import PeFile;from tools.petz.assets.source import game_file;from pathlib import Path;import os,sys;sys.stdout.buffer.write(PeFile(Path(os.environ["PETZ_GAME_DIR"])/"Resource"/"Petz 5 Rez.dll").get("TXT","SOUNDS_GLOBAL"))';
 const result=spawnSync('.venv/Scripts/python.exe',['-c',script]);assert.equal(result.status,0,result.stderr.toString());
 assert.equal(createHash('sha256').update(result.stdout).digest('hex'),'23f7623f005f1f1b81400e7ef5885d298ec8e5de9c9b6421815931b91774788b');
 const f=fixture(new Uint8Array(result.stdout)),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),exits=[];
 f.world.registerNativeExitHandler=callback=>exits.push(callback);
 const sound=createNativeAlpoEventSound(f.world).initialize(heap.registerStaticStorage(new Uint8Array(0x194)));
 f.actor.execution=sound;
 assert.equal(sound.backing.length,0x180);assert.equal(sound.field2c.length,260);assert.equal(sound.field4,null);
 assert.equal(f.api.load('\\Art\\AutoBuild\\Sounds_Global.txt'),true);
 assert.equal(sound.field1c,86);assert.equal(sound.flag18,1);assert.equal(sound.field20.fieldc,0);
 const expected=result.stdout.toString('latin1').split(/\r?\n/).slice(1).filter(Boolean);
 for(let i=0;i<86;i++)assert.ok(f.names.getSoundName(i).value.endsWith(expected[i]));
 assert.equal(exits.length,1);f.clear();
});


test("fgets finishes an unterminated final line without peeking outside exact allocated memory",()=>{
 const api=createNativeMemoryLines(),source=Uint8Array.from([65,0,66,0]),memory={field4:source,field14:0,field8:4},out=new Uint8Array(8);
 assert.equal(api.read(memory,out,8),out);assert.deepEqual([...out.subarray(0,5)],[65,0,66,0,0]);
 assert.equal(memory.field14,4);assert.equal(api.read(memory,out,8),null);
 // A declared size exceeding real backing remains an error, not an implicit terminator.
 const truncated={field4:Uint8Array.of(65),field14:0,field8:2};
 assert.throws(()=>api.read(truncated,out,8),/allocated byte backing/);
 // Preserve the original CR peek beyond a shorter logical length when bytes actually exist.
 const extra={field4:Uint8Array.of(65,13,90),field14:0,field8:1};
 api.read(extra,out,8);assert.equal(extra.field14,2);assert.equal(out[0],65);
});

test("original Editor sound-list final bird-call line survives bounded XMemory line reading",async context=>{
 const {existsSync}=await import('node:fs'),{spawnSync}=await import('node:child_process');
 if(!existsSync('resources/petz/index.json')){context.skip('Imported original Editor required');return;}
 const python=process.env.PETZ_TEST_PYTHON??(process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python');
 const result=spawnSync(python,['-c',"from pathlib import Path; import base64; from server.petz.assets import PeFile;from tools.petz.assets.source import game_file; print(base64.b64encode(PeFile(game_file('Resource/Area/Editor.env')).get('TXT','SOUNDS_AREA_EDITOR')).decode())"],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);const original=Buffer.from(result.stdout.trim(),'base64');
 const {createHash}=await import('node:crypto');
 assert.equal(createHash('sha256').update(original).digest('hex'),'4929065b432de86b1435a90a84e37d2c059fcc75a984b3d1c511b6f0353bcefb');
 assert.equal(original.length,11246);assert.equal(original.at(-1),118);
 const source=Uint8Array.from([...original].filter(byte=>byte!==13).concat(0));
 const memory={field4:source,field8:source.length,field14:0},api=createNativeMemoryLines(),out=new Uint8Array(261),lines=[];
 while(api.read(memory,out,260)!==null){const end=out.indexOf(0);lines.push(new TextDecoder().decode(out.subarray(0,end)));}
 assert.equal(lines[0],'Sounds root path=.\n');
 assert.equal(lines.at(-1),'Art\\Sprites\\Area\\Editor\\Sounds\\env_birdcalls09.wav');
 assert.equal(memory.field14,source.length);assert.equal(lines.length,250);
});


import {createNativeMiniGameSound} from '../../web/petz/native-mini-game-sound.js';
test('original mini-game sound list loads all43 names through native startup and lazy global ownership', {skip:!process.env.PETZ_GAME_DIR},()=>{
 const script='from server.petz.assets import PeFile;from tools.petz.assets.source import game_file;from pathlib import Path;import os,sys;sys.stdout.buffer.write(PeFile(Path(os.environ["PETZ_GAME_DIR"])/"Resource"/"Petz 5 Rez.dll").get("TXT","SOUNDS_MINIGAME"))';
 const result=spawnSync('.venv/Scripts/python.exe',['-c',script]);assert.equal(result.status,0,result.stderr.toString());assert.equal(createHash('sha256').update(result.stdout).digest('hex'),'8fc70daf6f59e943652383188807891e79c434cb1e3b5acf7aa8a4598194c851');
 const f=fixture(new Uint8Array(result.stdout)),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),exits=[];f.world.registerNativeExitHandler=fn=>exits.push(fn);
 const api=createNativeMiniGameSound(f.world),sound=api.initialize(heap.registerStaticStorage(new Uint8Array(0x144)));f.actor.execution=sound;
 f.world.loadNativeMiniGameSound48ba90=(owner,path)=>{assert.equal(owner.execution,sound);assert.equal(path,'\\Art\\Sprites\\MiniGames\\Sounds_MiniGame.txt');return f.api.load(path);};
 assert.equal(api.load(),1);assert.equal(sound.field1c,43);assert.equal(sound.flag18,1);assert.equal(sound.field20.fieldc,0);assert.equal(sound.field2c.length,260);
 const expected=result.stdout.toString('latin1').split(/\r?\n/).slice(1).filter(Boolean);assert.equal(expected.length,43);
 for(let i=0;i<43;i++)assert.ok(f.names.getSoundName(i).value.endsWith(expected[i]),String(i));
 const owners=f.objects.size;assert.equal(api.load(),1);assert.equal(f.objects.size,owners);f.clear();exits[0]();exits[0]();assert.equal(f.world.global66bf68&1,1);assert.equal(heap.diagnostics().heapAllocations,0);
});
