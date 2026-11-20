import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeEditorAreaConstruction,nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
import {createNativeEditorAreaInitialization} from '../../web/petz/native-editor-area-initialization.js';
import {createNativeHostInitialization} from '../../web/petz/native-host-initialization.js';
import {createNativeOberonInitialization} from '../../web/petz/native-oberon-initialization.js';
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
import {isNativeLairTable,NATIVE_LAIR_TABLES} from '../../web/petz/native-family-room-lair.js';
const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),globals=new Map(),events=[];
 const world={...heap.hostServices,updateInitGasGuage(){},getNativeAreaConstructionScratch:()=>new Uint8Array(52),getScriptCallbackGlobals:()=>({field4fc:3,field278:2}),getShlGlobals:()=>({field518:{}}),
  getNativeEditorConstructionStackBytes:(_a,n)=>new Uint8Array(n).fill(0x7d),getNativeEditorStringLoadStackBytes:n=>new Uint8Array(n),
  readNativeEditorModulePointer:(_m,r)=>{assert.equal(r,0x24154);return Buffer.from('Playscene Editor Advanced\0');},
  getNativeEditorModuleStaticBytes:(m,r,n)=>{assert.equal(m,module);if(!globals.has(r))globals.set(r,heap.registerStaticStorage(new Uint8Array(n)));return globals.get(r);},
  readNativeEditorOption:()=>false,loadStringA:(_m,_id,out)=>{out[0]=0;return 0;},getNativeEditorAreaInitializationStackBytes:(_a,n)=>new Uint8Array(n).fill(0x7d),
  initializeNativeEditorDownloadArea:()=>events.push('base'),loadNativeEditorIcons:(strip,path)=>{assert.equal(heap.readPointer(globals.get(0x24f44),0),strip);assert.equal(strip.field0,nativeEditorAreaTables(module).icons);assert.equal(strip.field8,nativeEditorAreaTables(module).iconsDrawing);assert.equal(path,'\\Art\\Sprites\\Area\\editor\\icons.spr');events.push('icons');},
  mapNativeLoadInfoId:id=>{assert.equal(id,1000);return 1234;},initializeNativeEditorLair:(actor,table,id,library,path,rect)=>{assert.equal(table,nativeEditorAreaTables(module).lair);assert.ok(isNativeLairTable(table));assert.equal(actor.execution.field3430.field0,NATIVE_LAIR_TABLES.host);assert.equal(id,1234);assert.equal(path,null);assert.deepEqual([rect.field0,rect.field4,rect.field8,rect.fieldc],[1100,275,1101,276]);events.push('lair');},
  invokeNativeEditorAreaVirtual:(_a,_t,slot,_actor,zero)=>{assert.equal(slot,0x14);assert.equal(zero,0);events.push('admit');},
 };
 const area=createNativeEditorAreaConstruction(world).construct(world.allocateNativePetConstruction(0x102c),module);
 return{heap,world,area,globals,events,api:createNativeEditorAreaInitialization(world)};
}
test('Editor RealInit uses real Filmstrip/Lair constructors, publishes cached icons once and owns one Lair per initialization',()=>{
 const f=fixture();f.api.initialize(f.area);const first=f.heap.readPointer(f.area.field680,0);assert.equal(f.area.field684,1);assert.equal(f.area.field688,1);
 f.api.initialize(f.area);const second=f.heap.readPointer(f.area.field680,0);assert.notEqual(second,first);assert.deepEqual(f.events,['base','icons','lair','admit','base','lair','admit']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Editor captures the Lair table and library before ID lookup and reloads Area vector for admission',()=>{
 const f=fixture(),library={},replacement={},changed={},newRows=f.world.allocateNativePetConstruction(4);let actor,captured;
 f.world.mapNativeLoadInfoId=()=>{actor=f.heap.readPointer(f.area.field680,0);captured=actor.execution.field0;actor.execution.field0=changed;f.area.fieldaec={};return 1234;};
 f.world.loadNativeEditorIcons=()=>{f.area.fieldaec=library;};
 f.world.initializeNativeEditorLair=(a,t,id,l,path,rect)=>{assert.equal(a,actor);assert.equal(t,captured);assert.equal(l,library);assert.equal(id,1234);assert.equal(path,null);assert.equal(rect.field0,1100);f.heap.writePointer(newRows,0,replacement);f.area.field680=newRows;f.area.field0=changed;};
 f.world.invokeNativeEditorAreaVirtual=(a,t,slot,target)=>{assert.equal(a,f.area);assert.equal(t,changed);assert.equal(slot,0x14);assert.equal(target,replacement);};
 f.api.initialize(f.area);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('shrinking pointer vector invokes original empty element destructor and preserves trailing owner pointers',()=>{
 const f=fixture(),old=f.area.field680,rows=f.world.allocateNativePetConstruction(12),tail={};f.world.freeNativePetConstruction(old);f.area.field680=rows;f.area.field684=3;f.area.field688=3;f.heap.writePointer(rows,4,tail);f.heap.writePointer(rows,8,tail);
 f.api.initialize(f.area);assert.equal(f.area.field684,1);assert.equal(f.area.field688,3);assert.equal(f.heap.readPointer(rows,4),tail);assert.equal(f.heap.readPointer(rows,8),tail);
});
test('native Icons load failure retains published module cache and retires automatic frame',()=>{
 const f=fixture(),error=Object.assign(Error('load'),{nativeCode:5});f.world.loadNativeEditorIcons=()=>{throw error;};assert.throws(()=>f.api.initialize(f.area),e=>e===error);assert.ok(f.heap.readPointer(f.globals.get(0x24f44),0));assert.equal(f.area.field684,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('native unfinished Icons/Lair constructor failures free only the caller-owned allocation',()=>{
 for(const which of ['constructNativeEditorIcons','constructNativeEditorLair']){
  const f=fixture(),error=Object.assign(Error('construct'),{nativeCode:5});let unfinished;f.world[which]=raw=>{unfinished=raw;throw error;};assert.throws(()=>f.api.initialize(f.area),e=>e===error);assert.throws(()=>f.heap.bytes(unfinished),/freed|live|released/);assert.equal(f.heap.stackDiagnostics().frames,0);
  if(which==='constructNativeEditorIcons')assert.equal(f.heap.readPointer(f.globals.get(0x24f44),0),null);else assert.equal(f.area.field684,1);
 }
});
test('GetSprite returns canonical adjusted Editor or auxiliary receiver and preserves unsigned selector rejection',()=>{
 const f=fixture(),library={},seen=[];f.world.initializeNativeEditorDownload=(area,info,l)=>{assert.equal(l,library);assert.equal(info.field308,0);seen.push(area);};const receiver=f.api.getSprite(module,{field308:0},library);
 assert.equal(receiver,seen[0].fieldae8);assert.equal(f.heap.bytes(seen[0]).length,0x102c);assert.equal(castNativeStartupArea(seen[0],{}),seen[0]);
 assert.equal(createNativeOberonInitialization({}).castDownload(receiver),seen[0]);
 for(let selector=1;selector<=4;selector++){const p=f.api.getSprite(module,{field308:selector},library);assert.equal(p.field0,nativeEditorAreaTables(module).auxiliary);assert.equal(p.field4,library);assert.equal(f.heap.bytes(p).length,8);}
 f.world.allocateNativePetConstruction=()=>assert.fail('rejected selector allocation');for(const field308 of [-1,5,0x80000000])assert.equal(f.api.getSprite(module,{field308},library),null);
});
test('canonical Editor Host initialization uses actual option path and empty OnceOnly override',()=>{
 const f=fixture(),a=f.area;f.heap.bytes(a).set(Buffer.from('Editor\0'),0x32a);const calls=[];f.world.readNativeHostOption=(_actor,key,cell)=>{assert.equal(key,"Host Editor's OnceOnly");assert.equal(cell.field0,-1);calls.push('read');};f.world.writeNativeHostOption=(_actor,key,cell)=>{assert.equal(cell.field0,2);calls.push('write');};
 createNativeHostInitialization(a,f.world).init(a,3,0,0);assert.deepEqual(calls,['read','write']);assert.equal(a.flag8,1);assert.equal(a.flag109,0);assert.equal(a.field10c,3);
 delete f.world.invokeNativeEditorAreaVirtual;for(const slot of [0x94,0xf4,0x1c])assert.equal(f.api.invoke(a,a.field0,slot),undefined);assert.throws(()=>f.api.invoke(a,{...a.field0},0x94),/invokeUnknownNativeEditorAreaVirtual/);
});


test('shared Application routing retains canonical Editor Area cast and real Host option initialization',()=>{
 const f=fixture(),a=f.area;createNativeSharedWorldRouting(f.world,f.heap).install();
 f.heap.bytes(a).set(Buffer.from('Editor\0'),0x32a);const calls=[];
 f.world.readNativeHostOption=(_actor,key,cell)=>{assert.equal(key,"Host Editor's OnceOnly");assert.equal(cell.field0,-1);calls.push('read');};
 f.world.writeNativeHostOption=(_actor,key,cell)=>{assert.equal(cell.field0,2);calls.push('write');};
 assert.equal(f.world.castNativeHost(null,a,'Area'),a);assert.equal(f.world.castNativeHost(null,a,'AlpoSprite'),null);
 createNativeHostInitialization(a,f.world).init(a,3,0,0);assert.deepEqual(calls,['read','write']);
 assert.equal(a.flag8,1);assert.equal(a.flag109,0);assert.equal(a.field10c,3);
 a.field0={...a.field0};assert.throws(()=>f.world.castNativeHost(null,a,'Area'),/registered embedded Host/);
});
