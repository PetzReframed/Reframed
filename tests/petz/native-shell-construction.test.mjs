import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeShellConstruction, createNativeShellStorage, bindNativeShellGlobals } from '../../web/petz/native-shell-construction.js';
const text = bytes => new TextDecoder().decode(bytes.subarray(0, bytes.indexOf(0)));
const put = (bytes, value) => bytes.set(new TextEncoder().encode(value + '\0'));
test('application and lifecycle getters read the same live original668a88 owner',()=>{
 const globals={global668a80:null,global668a84:null,global668a88:null},world={};bindNativeShellGlobals(world,globals);assert.equal(world.getNativeApplicationGlobals(),null);const owner={};globals.global668a88=owner;assert.equal(world.getNativeApplicationGlobals(),owner);assert.equal(world.getPetLifecycleGlobals(),owner);
});
function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const events = [], globals = { global668a80: null, global668a84: null, global668a88: null }, module = {}, dc = {};
  let time = 0;
  const world = { ...heap.hostServices,
    allocateNativePetConstruction(size) { events.push(['malloc',size]); return heap.hostServices.allocateNativePetConstruction(size); },
    freeNativePetConstruction(value) { events.push(['free',value]); return heap.hostServices.freeNativePetConstruction(value); },
    getPettingGoalTime() { events.push(['time']); return ++time; },
    nextRandom() { events.push(['rand']); return 32767; },
    createICA(driver, device, output, mode) { assert.equal(driver,'DISPLAY'); assert.deepEqual([device,output,mode],[null,null,null]); return dc; },
    getDeviceCaps(handle,index) { assert.equal(handle,dc); return ({8:800,10:600,12:32})[index]; },
    getNativeShellWorkAreaScratch() { return new Uint8Array(16).fill(0xa5); },
    systemParametersInfoA(action,parameter,output,flags) { assert.deepEqual([action,parameter,flags],[48,0,0]); new Int32Array(output.buffer,output.byteOffset,4).set([1,2,790,580]); return true; },
    getModuleFileNameA(handle,output,size) { assert.equal(handle,module); assert.equal(size,260); put(output,'C:\\Petz\\Petz 5.exe'); return 18; },
    getCurrentDirectoryA(size,output) { assert.equal(size,292); put(output,'C:\\before'); return 9; },
    setCurrentDirectoryA(path) { events.push(['cwd',text(path)]); return true; },
    deleteDC(value) { assert.equal(value,dc); events.push(['deleteDC']); return true; },
    freeLibrary(value) { events.push(['freeLibrary',value]); },
  };
  bindNativeShellGlobals(world, globals);
  return {heap,events,globals,module,world,ops:createNativeShellConstruction(world)};
}
test('actual initializer constructs sparse shell, screensaver configuration, options with shared owner and teardown', () => {
  const f=fixture(); f.ops.initialize(f.module); const shell=f.world.getShlGlobals();
  assert.equal(shell,f.globals.global668a80); assert.equal(f.heap.owner(shell),shell);
  assert.equal(shell.field518,f.module); assert.equal(shell.field24,1); assert.equal(shell.field35c,4); assert.equal(shell.field360,5);
  assert.equal(shell.field370,224); assert.equal(shell.field290,800); assert.equal(shell.field294,600);
  assert.equal(text(shell.field38),'C:\\Petz'); assert.equal(text(shell.field13c),'C:\\Petz\\Petz 5.exe');
  assert.deepEqual([shell.field29c,shell.field2a0,shell.field2a4,shell.field2a8],[1,2,790,580]);
  for (const at of [0x1e,0x1f,0x272,0x273,0x2c5,0x365,0x3e7,0x3f5,0x501,0x756]) assert.equal(shell[at],0xa5,at.toString(16));
  assert.equal(shell.field398.field0,0x5a8bac); assert.equal(shell[0x3a9],0xa5);
  assert.equal(f.globals.global668a84[11],0xa5); assert.equal(f.globals.global668a84.field4,20);
  assert.equal(f.globals.global668a88.field1c,600); assert.equal(f.globals.global668a88[0x178],0xa5);
  assert.deepEqual(f.events.filter(e=>e[0]==='malloc').map(e=>e[1]),[0x764,0,0,0,0,0,0x20,0x124,0x18,0x18c]);
  f.ops.teardown(); assert.equal(f.world.getShlGlobals(),null); assert.equal(f.heap.diagnostics().heapAllocations,0);
  assert.deepEqual(f.events.filter(e=>e[0]==='cwd').map(e=>e[1]),['C:\\Petz','C:\\before']);
});
test('projection does not initialize bytes and stale aliases reject released owner',()=>{
 const f=fixture(), raw=f.world.allocateNativePetConstruction(0x764), shell=createNativeShellStorage(raw);
 assert.ok(raw.every(v=>v===0xa5)); shell.field518=f.module; assert.equal(f.heap.readPointer(raw,0x518),f.module);
 f.world.freeNativePetConstruction(raw); assert.throws(()=>shell.field290,/freed/); assert.throws(()=>shell.field38,/freed/);
});
test('native constructor unwind frees completed vectors and unpublished root; host errors retain prefix',()=>{
 for (const native of [false,true]) { const f=fixture(), failure=Object.assign(new Error('display'),native?{nativeCode:7}:{}); f.world.createICA=()=>{throw failure;};
 assert.throws(()=>f.ops.initialize(f.module),e=>e===failure); assert.equal(f.globals.global668a80,null);
 assert.equal(f.heap.diagnostics().heapAllocations,native?0:6); }
});
test('failed work-area call preserves actual scratch and null root allocation still constructs later globals',()=>{
 const f=fixture(); f.world.systemParametersInfoA=()=>false; f.ops.initialize(f.module);
 assert.equal(f.world.getShlGlobals().field29c,-1515870811); f.ops.teardown();
 const g=fixture(), alloc=g.world.allocateNativePetConstruction; g.world.allocateNativePetConstruction=function(size){return size===0x764?null:alloc.call(this,size);};
 g.ops.initialize(g.module); assert.equal(g.world.getShlGlobals(),null); assert.equal(g.globals.global668a84.field4,20); g.ops.teardown();
});
test('module load destruction reloads vector pointer and count after each callback, skipping current module',()=>{
 const f=fixture(); f.ops.initialize(f.module); const s=f.world.getShlGlobals(), a={},b={};
 f.world.freeNativePetConstruction(s.field51c); s.field51c=f.world.allocateNativePetConstruction(12); s.field520=3;
 const words=f.heap.pointerWords(s.field51c); words[0]=f.module;words[1]=a;words[2]=b;
 f.world.freeLibrary=value=>{f.events.push(['freeLibrary',value]);s.field520=2;};
 f.ops.teardown(); assert.deepEqual(f.events.filter(e=>e[0]==='freeLibrary').map(e=>e[1]),[a]);
});

test('later initializer failure retains the already-published shell, with screensaver configuration/options cells unchanged',()=>{
 const f=fixture(), alloc=f.world.allocateNativePetConstruction, old={}; f.globals.global668a84=old;
 f.world.allocateNativePetConstruction=function(size){if(size===24){assert.ok(f.world.getShlGlobals());throw Object.assign(new Error('screensaver configuration allocation'),{nativeCode:5});}return alloc.call(this,size);};
 assert.throws(()=>f.ops.initialize(f.module),/screensaver configuration allocation/); assert.equal(f.globals.global668a84,old);
 assert.equal(f.heap.diagnostics().heapAllocations,8); f.globals.global668a84=null;f.ops.teardown();assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('GetCurrentDirectory failure leaves an empty owned buffer and never changes directory',()=>{
 const f=fixture(); f.world.getCurrentDirectoryA=()=>0;f.ops.initialize(f.module);
 assert.equal(f.world.getShlGlobals().field760[0],0);assert.equal(f.world.getShlGlobals().field760[1],0xa5);
 f.ops.teardown();assert.deepEqual(f.events.filter(e=>e[0]==='cwd'),[]);
});
test('nonnull file cleanup preserves FormatMessage ordering and live output cell before LocalFree',()=>{
 const f=fixture();f.ops.initialize(f.module);const s=f.world.getShlGlobals(),handle={},first={},second={},scratch={value:first};f.heap.writePointer(s.field2cc,0,handle);
 const seen=[];f.world.closeHandle=value=>{assert.equal(value,handle);seen.push('close');return 0;};
 f.world.getNativeShellCloseErrorScratch=()=>scratch;f.world.getLastError=()=>{seen.push('error');return 99;};
 f.world.formatMessageA=(...args)=>{assert.deepEqual(args,[0x1100,null,99,0x400,scratch,0,null]);seen.push('format');return 0;};
 f.world.outputDebugStringA=value=>{assert.equal(value,first);seen.push('output');scratch.value=second;};
 f.world.localFree=value=>{assert.equal(value,second);seen.push('localFree');};
 f.ops.teardown();assert.deepEqual(seen,['close','error','format','output','localFree']);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('native destructor exception unwinds member vectors without clearing or freeing global shell',()=>{
 const f=fixture();f.ops.initialize(f.module);const shell=f.world.getShlGlobals();f.world.deleteDC=()=>{throw Object.assign(new Error('DC'),{nativeCode:3});};
 assert.throws(()=>f.ops.teardown(),/DC/);assert.equal(f.world.getShlGlobals(),shell);
 assert.equal(shell.field2cc,null);assert.equal(shell.field374,null);assert.equal(shell.field528,null);
 assert.equal(f.heap.diagnostics().heapAllocations,4); // shell, saved directory, screensaver configuration, options
});

test('actual shell defaults compose with actual Oberon, Crib Host and utility actor admission',async()=>{
 const [{createNativeAreaConstruction},{createNativeOberonStorage,createNativeOberonConstruction,bindNativeOberonGlobals},{createNativePetUtilitySprites},{NATIVE_PET_CONSTRUCTION_VTABLES}]=await Promise.all([
 import('../../web/petz/native-area-construction.js'),import('../../web/petz/native-oberon-construction.js'),import('../../web/petz/native-pet-utility-sprites.js'),import('../../web/petz/native-pet-construction.js')]);
 const f=fixture(),options=new Map();f.ops.initialize(f.module);const shell=f.world.getShlGlobals();
 Object.assign(f.world,{
  getScriptCallbackGlobals(){return this.getShlGlobals();},getPettingScene:()=>null,
  getNativeAreaConstructionScratch:()=>new Uint8Array(0x34).fill(0x7d),
  readNativeHostOption(owner,key,cell){if(options.has(key))cell.field0=options.get(key);},
  writeNativeHostOption(owner,key,cell){options.set(key,cell.field0);},
  getReservedAlpoInitializationIds:()=>({entries:[],count:0}),
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`],
 });
 const manager=createNativeOberonStorage(f.heap,f.heap.registerStaticStorage(new Uint8Array(0x64).fill(0xa5)));
 bindNativeOberonGlobals(f.world,manager);createNativeOberonConstruction(f.world).construct(manager);
 f.world.getAlpoInitializationRegistry=()=>({get actors(){return manager.actors;},get count(){return manager.actorCount;},minimumId:100});
 const crib=createNativeAreaConstruction(f.world).createCrib(),pet={execution:{}};
 for(const offset of [0x4ad0,0x4ae0,0x4af0]){const ref={field0:NATIVE_PET_CONSTRUCTION_VTABLES.reference4ad0,fieldc:null};ref.field4=ref;ref.field8=ref;pet.execution[`field${offset.toString(16)}`]=ref;}
 createNativePetUtilitySprites(pet,f.world).setup();
 assert.equal(f.world.getScriptCallbackGlobals(),shell);assert.equal(shell.field4fc,-1);assert.equal(shell.field278,2);assert.equal(shell.flag2b,0);
 assert.equal(crib.field9c4,1);assert.equal(crib.field6a4,0);assert.equal(crib.field10c,3);
 assert.equal(options.get("Host Crib's OnceOnly"),2);
 assert.equal(manager.sceneReferences[0].fieldc,crib);assert.equal(f.world.global66a820,null);
 assert.deepEqual(manager.actors.slice(0,3).map(a=>a.execution.field3694),[4000,4001,4002]);
 assert.deepEqual(f.heap.pointerWords(crib.field110).slice(0,3),manager.actors.slice(0,3));
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 // Area/actor destruction is independently incomplete. These owners remain
 // explicitly live in this isolated fixture; shell teardown frees its own set.
 f.ops.teardown();assert.equal(f.world.getShlGlobals(),null);
});

test('shell WORD gates and client rectangle share bytes with actual admission and haul-point consumers',async()=>{
 const [{createNativeWorldUpdate},{createNativePetStartup}]=await Promise.all([import('../../web/petz/native-world-update.js'),import('../../web/petz/native-pet-startup.js')]);
 const f=fixture();f.ops.initialize(f.module);const shell=f.world.getShlGlobals(),d=new DataView(shell.buffer,shell.byteOffset,shell.length);
 assert.equal(shell.field348,0);assert.equal(shell.field34a,0);d.setUint32(0x348,0x1234ffee,true);
 assert.equal(shell.field348,0xffee);assert.equal(shell.field34a,0x1234);shell.field348=1;assert.equal(d.getUint32(0x348,true),0x12340001);
 shell.field370=0;shell.field368=1;let index;f.world.runWorldAdmissionPrelude=(value,context)=>{assert.equal(value,shell);index=context.startupIndex;return false;};
 createNativeWorldUpdate(shell,f.world).updateAdmission();assert.equal(index,1);assert.equal(shell.field370,620);
 assert.deepEqual([shell.field2ac.left,shell.field2ac.top,shell.field2ac.right,shell.field2ac.bottom],[0,0,0,0]);
 shell.field2ac.left=10;shell.field2b0=20;shell.field2b4=410;shell.field2ac.bottom=320;
 assert.equal(d.getInt32(0x2ac,true),10);assert.equal(shell.field2ac.right,410);assert.equal(shell.field2b8,320);
 f.world.getScriptCallbackGlobals=()=>shell;f.world.nextRandom=()=>40;
 const point={};createNativePetStartup({execution:{}},f.world).getHaulToPoint(point);assert.deepEqual(point,{x:70,y:80});
 assert.equal(shell.field2f8,0);assert.equal(shell.field2fc,0);shell.flag2da=1;assert.equal(shell[0x2da],1);
 const rect=shell.field2ac;f.ops.teardown();assert.throws(()=>rect.left,/freed/);
});

test('random gaze retains scalar-shell behavior and accepts the shared shell rectangle without changing sample/read order',async()=>{
 const {createNativeGazeCommands}=await import('../../web/petz/native-gaze-commands.js');
 for(const raw of [false,true]){
  const f=fixture();f.ops.initialize(f.module);const actual=f.world.getShlGlobals();actual.field2ac.left=-10;actual.field2b0=20;actual.field2b4=90;actual.field2b8=70;
  const shell=raw?actual:{field2ac:-10,field2b0:20,field2b4:90,field2b8:70},events=[];
  const actor={execution:{field3384:null,field337c:'head',field3380:'head'},scriptReferences:{selfNodes:{'0x3378':'head'},nodes:{}}};
  const world={getShlGlobals(){events.push('globals');return shell;},nextRandom(){events.push('random');return 40;},resetHeadEyes(){events.push('reset');},setHeadTarget(owner,point,side){assert.equal(owner,actor);assert.deepEqual(point,{x:0,y:30});assert.equal(side,0);events.push('target');}};
  createNativeGazeCommands(actor,world).execute(0x40000019,()=>{throw Error('unreached');},{});
  assert.deepEqual(events,['reset','random','globals','globals','globals','random','globals','globals','globals','target']);f.ops.teardown();
 }
});


test('mouse button current/history byte aliases share raw Shell input storage without overwriting neighbours',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),raw=heap.registerStaticStorage(new Uint8Array(0x764).fill(0xa5)),shell=createNativeShellStorage(raw);
 for(const offset of [0x2d0,0x2d1,0x2da,0x2db,0x2dc,0x2dd]){
  const name='flag'+offset.toString(16);assert.equal(shell[name],0xa5);raw[offset]=0;assert.equal(shell[name],0);shell[name]=1;assert.equal(raw[offset],1);
 }
 assert.equal(raw[0x2d2],0xa5);assert.equal(raw[0x2d9],0xa5);assert.equal(raw[0x2de],0xa5);
});


test('modal nesting counter is a signed DWORD, including zero and native negative values',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.registerStaticStorage(new Uint8Array(0x764)),shell=createNativeShellStorage(raw),data=new DataView(raw.buffer,raw.byteOffset,raw.length);
 assert.equal(shell.field550,0);shell.field550=-1;assert.equal(data.getInt32(0x550,true),-1);data.setInt32(0x550,7,true);assert.equal(shell.field550,7);
});

test('Shell projects the double-click byte +2ee and the signed click countdown +514',()=>{
 const f=fixture(), raw=f.world.allocateNativePetConstruction(0x764), shell=createNativeShellStorage(raw), d=new DataView(f.heap.bytes(raw).buffer,f.heap.bytes(raw).byteOffset,0x764);
 // 403370 copies Application +2e into Shell +2ee; 4ba770 tests the byte.
 f.heap.bytes(raw)[0x2ee]=1;assert.equal(shell.flag2ee,1);shell.flag2ee=0;assert.equal(f.heap.bytes(raw)[0x2ee],0);
 // Clicks store 10 and 4ba870 decrements toward 0: a signed DWORD, not a pointer.
 shell.field514=10;assert.equal(d.getInt32(0x514,true),10);d.setInt32(0x514,0,true);assert.equal(shell.field514,0);
});
