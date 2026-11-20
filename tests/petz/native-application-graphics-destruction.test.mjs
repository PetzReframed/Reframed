import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeWorldCursor,NATIVE_CURSOR_MANAGER_TABLE} from '../../web/petz/native-world-cursor.js';
import {createNativeApplicationGraphicsDestruction} from '../../web/petz/native-application-graphics-destruction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),baseline=heap.diagnostics(),events=[],shell={field274:3,flag28:1,flag29:0,flag2b:0,field2ac:{left:0,top:0,right:100,bottom:100},field2f8:10,field2fc:20},resource={},world={...heap.hostServices,getCursorFrameMainWindow:()=>shell,loadSystemCursorResource:(_actor,id)=>{events.push(['load',id]);return resource;},setCursorWindowClass:(_actor,s,r)=>{assert.equal(s,shell);assert.equal(r,resource);events.push(['class']);},setCursorWindowHandle:(_actor,s,r)=>{assert.equal(s,shell);assert.equal(r,resource);events.push(['handle']);}},api=createNativeWorldCursor(world),manager=api.constructManager(world.allocateNativePetConstruction(0x13c));api.initializeManager(manager);return{heap,world,manager,events,shell,baseline,destruction:createNativeApplicationGraphicsDestruction(world)};}
test('actual initialized cursor restores system arrow and deletes its native Stack and4096words before scalarfree',()=>{const f=fixture();assert.equal(f.destruction.deleteCursor(f.manager,1),f.manager);assert.deepEqual(f.events,[['load',32512],['class'],['handle']]);assert.deepEqual(f.heap.diagnostics(),f.baseline);});
test('flag0 destroys owned stack but retains manager allocation and completed frame state',()=>{const f=fixture();f.destruction.deleteCursor(f.manager,0);assert.equal(f.manager.field120,-100);assert.equal(f.heap.diagnostics().heapAllocations,f.baseline.heapAllocations+1);f.world.freeNativePetConstruction(f.manager);assert.deepEqual(f.heap.diagnostics(),f.baseline);});
test('cursor resource failure retains native stack and manager, with no fabricated cursor',()=>{const f=fixture(),before=f.heap.diagnostics(),error=Error('system cursor');f.world.loadSystemCursorResource=()=>{throw error;};assert.throws(()=>f.destruction.deleteCursor(f.manager,1),e=>e===error);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.manager.field0,NATIVE_CURSOR_MANAGER_TABLE);assert.equal(f.manager.field120,-1);});
test('global graphics destruction reloads each owner and clears only after successful canonical deletion',()=>{const f=fixture(),renderer={field0:{}},display={field0:{}},error=Error('display');Object.assign(f.world,{global668e30:renderer,global663500:display,global663238:f.manager,invokeNativeGraphicsDestructor:(owner,table,slot,flags)=>{assert.equal(slot,0);assert.equal(flags,1);assert.equal(table,owner.field0);if(owner===display)throw error;}});assert.throws(()=>f.destruction.destroy(),e=>e===error);assert.equal(f.world.global668e30,null);assert.equal(f.world.global663500,display);assert.equal(f.world.global663238,f.manager);assert.deepEqual(f.events,[]);});


test('actual renderer and three constructed surfaces retire all six region buffers and24 surface vectors',()=>{
 const f=fixture();f.destruction.deleteCursor(f.manager,1);const before=f.heap.diagnostics(),renderer=constructNativeWorldRenderer(f.world.allocateNativePetConstruction(0xbc),f.world),surfaces=createNativeWorldRendererSurfaces(f.world);
 for(const field of ['field4','field8','fieldc'])renderer[field]=surfaces.constructSurface(f.world.allocateNativePetConstruction(0xac));
 f.destruction.deleteRenderer(renderer,1);assert.deepEqual(f.heap.diagnostics(),before);
});
test('renderer native child failure retires only owned regions; host failure preserves entire reached prefix',()=>{
 for(const native of [false,true]){const f=fixture(),renderer=constructNativeWorldRenderer(f.world.allocateNativePetConstruction(0xbc),f.world),before=f.heap.diagnostics(),child={field0:{}},error=Object.assign(Error('child'),native?{nativeCode:7}:{});renderer.fieldc=child;f.world.invokeNativeGraphicsDestructor=()=>{throw error;};assert.throws(()=>f.destruction.deleteRenderer(renderer,1),e=>e===error);assert.equal(renderer.fieldc,child);assert.equal(f.heap.diagnostics().heapAllocations,before.heapAllocations-(native?6:0));}
});
test('native area-vector free failure follows exact renderer EH map and never retries failed pointer',()=>{
 const f=fixture(),renderer=constructNativeWorldRenderer(f.world.allocateNativePetConstruction(0xbc),f.world),failed=renderer.field48.fieldc,before=f.heap.diagnostics(),original=f.world.freeNativePetConstruction,error=Object.assign(Error('free'),{nativeCode:7});let calls=0;
 f.world.freeNativePetConstruction=p=>{if(p===failed){calls++;throw error;}original(p);};
 assert.throws(()=>f.destruction.deleteRenderer(renderer,1),e=>e===error);assert.equal(calls,1);assert.equal(renderer.field48.fieldc,failed);assert.equal(renderer.field48.field0,null);assert.equal(renderer.field14.field0,null);assert.equal(f.heap.diagnostics().heapAllocations,before.heapAllocations-5);
});


import {nativeEditorAreaTables} from '../../web/petz/native-editor-area-construction.js';
const editorModule={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
test('renderer retires canonical Editor backdrop draw port through its existing surface destructor',()=>{
 const f=fixture();f.destruction.deleteCursor(f.manager,1);const before=f.heap.diagnostics(),renderer=constructNativeWorldRenderer(f.world.allocateNativePetConstruction(0xbc),f.world),surfaces=createNativeWorldRendererSurfaces(f.world);
 for(const key of['field8','fieldc'])renderer[key]=surfaces.constructSurface(f.world.allocateNativePetConstruction(0xac));
 // Editor backdrop publishes raw to its automatic +10 slot before constructing the view.
 const raw=f.world.allocateNativePetConstruction(0xac),scratch=f.heap.registerStackStorage(new Uint8Array(20));
 f.heap.writePointer(scratch,0x10,raw);const surface=surfaces.constructSurface(raw);surface.field0=nativeEditorAreaTables(editorModule).drawPort;renderer.field4=surface;f.heap.releaseStackStorage(scratch);
 assert.equal(renderer.field4,raw);assert.equal(raw.field0,undefined);assert.equal(f.heap.readPointer(raw,0),nativeEditorAreaTables(editorModule).drawPort);
 const ports=[renderer.fieldc,renderer.field8,renderer.field4],freed=[],release=f.world.freeNativePetConstruction;
 f.world.freeNativePetConstruction=p=>{if(ports.includes(p))freed.push(p);return release(p);};
 f.destruction.deleteRenderer(renderer,1);
 assert.deepEqual(freed,ports);assert.deepEqual(f.heap.diagnostics(),before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('renderer does not accept a copied Editor draw-port table',()=>{
 const f=fixture(),renderer=constructNativeWorldRenderer(f.world.allocateNativePetConstruction(0xbc),f.world),surface=createNativeWorldRendererSurfaces(f.world).constructSurface(f.world.allocateNativePetConstruction(0xac));
 surface.field0={...nativeEditorAreaTables(editorModule).drawPort};renderer.fieldc=surface;
 const before=f.heap.diagnostics();assert.throws(()=>f.destruction.deleteRenderer(renderer,1),/invokeNativeGraphicsDestructor/);
 assert.deepEqual(f.heap.diagnostics(),before);assert.equal(renderer.fieldc,surface);
});

test('renderer reads the native table of a stock surface published raw before construction',()=>{
 const f=fixture();f.destruction.deleteCursor(f.manager,1);const before=f.heap.diagnostics(),renderer=constructNativeWorldRenderer(f.world.allocateNativePetConstruction(0xbc),f.world),raw=f.world.allocateNativePetConstruction(0xac);
 renderer.fieldc=raw;createNativeWorldRendererSurfaces(f.world).constructSurface(raw);
 assert.equal(renderer.fieldc,raw);assert.equal(raw.field0,undefined);assert.equal(f.heap.readPointer(raw,0).address,0x5aa34c);
 f.destruction.deleteRenderer(renderer,1);assert.deepEqual(f.heap.diagnostics(),before);
});
