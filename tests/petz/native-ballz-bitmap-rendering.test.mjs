import {invokeNativeFramePublicationVirtual} from '../../web/petz/native-surface-virtuals.js';
import {createNativeScriptAttachmentCore} from '../../web/petz/native-script-attachment-core.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {nativePetPortraitCoverage} from '../../web/petz/native-pet-portrait-coverage.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeSurfaceDestruction} from '../../web/petz/native-surface-destruction.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeBallzBitmapRendering} from '../../web/petz/native-ballz-bitmap-rendering.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),platform=createBrowserSurfacePlatform(heap),errors={code:7},events=[],world={...heap.hostServices,...platform.hostServices,nextRandom:()=>8,getShell:()=>({field298:24}),getRawMemoryErrorState:()=>errors,reportRawMemoryDiagnostic:(...a)=>events.push(['error',...a])};for(const n of ['SurfaceFill','SurfaceBlit','SurfaceDibExport','BallzDrawing','BallzDrawOrder'])world['getNative'+n+'StackBytes']=n=>new Uint8Array(n).fill(165);world.getNativeBallzBitmapStackBytes=(_a,n)=>new Uint8Array(n).fill(165);world.global6626b0=platform.createDisplayContext();world.global6626b4=platform.createMemoryContext();world.global6626b8=platform.createMemoryContext();world.global662cb0=heap.registerStaticStorage(new Uint8Array(1064));const info=new DataView(world.global662cb0.buffer);info.setUint32(0,40,true);info.setUint16(12,1,true);world.global662cb0.set([16,32,48,0],56);
 const screen=createNativeScreenSurface(world);world.global663328=heap.registerStaticStorage(new Uint8Array(96));screen.constructGlobals(world.global663328);world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;const surfaces=createNativeWorldRendererSurfaces(world),warm=surfaces.constructSurface(world.allocateNativePetConstruction(172));surfaces.initializeSurface(warm,{field0:0,field4:0,field8:8,fieldc:8},24,1,1,1);createNativeSurfaceDestruction(world).invoke(warm,warm.field0,0,1);
 const actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),pv=createNativeHeapRecordViews(heap,actor);pv.pointers.add(0x329c);const source=pv.record(0x31b8,0x134),alloc=n=>world.allocateNativePetConstruction(n),record=n=>createNativeHeapRecordViews(heap,alloc(n)).record(0,n),ballz=prepareNativeBallzStorage(heap,alloc(0xb220)),model=record(0x1e274),frame=record(0x550);Object.assign(model,{field874:-1,field878:-1,field894:-1,field8a0:-1,field8a4:-1,field8a8:-1,field8ac:-1});ballz.field184=model;ballz.field150=0;ballz.field10c0=0;world.getNativeBallzDrawingCartesian=()=>{events.push(['draw']);return frame;};const api=createNativeBallzBitmapRendering(world),baseline=heap.diagnostics();return{heap,world,platform,actor,source,ballz,api,events,errors,baseline,run:(src={field0:0,field4:0,field8:3,fieldc:2},dst={field0:2,field4:3,field8:5,fieldc:5})=>api.render(actor,ballz,source,src,dst,4,null,null)};}
test('actual surface fill and DIB export preserve aligned crop and release copied retained owners',()=>{const f=fixture(),original=f.heap.bytes(f.source).slice(),h=f.run(),b=f.world.globalLock(h),d=new DataView(b.buffer,b.byteOffset);assert.equal(d.getInt32(4,true),4);assert.equal(d.getInt32(8,true),2);for(let i=40;i<64;i+=3)assert.deepEqual([...b.subarray(i,i+3)],[16,32,48]);assert.deepEqual(f.heap.bytes(f.source),original);assert.deepEqual(f.events,[['draw']]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,f.baseline.heapAllocations);assert.equal(f.platform.diagnostics().ownedBitmaps,0);f.world.globalUnlock(h);f.world.globalFree(h);assert.deepEqual(f.heap.diagnostics(),f.baseline);});
test('native draw error deletes the owned surface and copied pose before rethrow; host error preserves prefix',()=>{for(const native of[true,false]){const f=fixture(),error=Object.assign(Error('drawing'),native?{nativeCode:7}:{});f.world.drawNativeBallz459140=()=>{throw error;};assert.throws(f.run,native?/bitmap rendering failed/:e=>e===error);if(native){assert.deepEqual(f.heap.diagnostics(),f.baseline);assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(f.events,[['error',0x63ac58,0x63fb90,0xd86,7]]);}else{assert.equal(f.heap.stackDiagnostics().frames,1);assert.ok(f.heap.diagnostics().heapAllocations>f.baseline.heapAllocations);}}});

test('copying populated retained BallState rows keeps original ownership after export cleanup',()=>{const f=fixture(),target=createNativeMouseSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3dd4));createNativeScriptAttachmentCore(f.world).ballAttach(f.actor,target,0,0);const head=target.execution.field3dc8,prior=head.field4,baseline=f.heap.diagnostics();assert.equal(prior.fieldc,target);const h=f.run();assert.equal(head.field4,prior);assert.equal(prior.field4,head);assert.equal(prior.field8,head);f.world.globalFree(h);assert.deepEqual(f.heap.diagnostics(),baseline);});
test('missing destination keeps unaligned source size while auto bounds align the measured width',()=>{const f=fixture(),exported=[];f.world.exportNativeSurfaceDib440a60=(surface,rect)=>{exported.push([rect.field0,rect.field4,rect.field8,rect.fieldc]);return 123;};assert.equal(f.run({field0:7,field4:9,field8:10,fieldc:11},null),123);f.world.getNativeBitmapCartesian=(_a,_b,pose)=>{pose.words[0x104/4]=7;pose.words[0x108/4]=9;pose.words[0x10c/4]=10;pose.words[0x110/4]=11;};assert.equal(f.run(null,null),123);assert.deepEqual(exported,[[0,0,3,2],[0,0,4,2]]);assert.deepEqual(f.heap.diagnostics(),f.baseline);});
test('failed surface member construction frees unpublished allocation and copied pose through native catch',()=>{const f=fixture(),allocate=f.world.allocateNativePetConstruction;let calls=0;f.world.allocateNativePetConstruction=n=>{if(++calls===5)throw Object.assign(Error('surface vector'),{nativeCode:7});return allocate(n);};assert.throws(f.run,/bitmap rendering failed/);assert.deepEqual(f.heap.diagnostics(),f.baseline);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('origin reads coordinates before its table; overlay bottom publishes after its table capture',()=>{const f=fixture(),originalScratch=f.world.getNativeBallzBitmapStackBytes,under={execution:{}},captured={tag:'overlay'},events=[];let automatic;f.world.getNativeBallzBitmapStackBytes=(...a)=>automatic=originalScratch(...a);f.world.initializeNativeScreenSurface464790=surface=>{createNativeScreenSurface(f.world).initializeNativeScreenSurface464790(surface);const table=surface.field0;let first=true;Object.defineProperty(surface,'field0',{get(){if(first){first=false;new DataView(automatic.buffer,automatic.byteOffset).setInt32(0x174,4,true);}return table;},set(){},configurable:true});};Object.defineProperty(under.execution,'field0',{get(){new DataView(automatic.buffer,automatic.byteOffset).setInt32(0x15c,999,true);return captured;}});f.world.invokeNativeFramePublicationVirtual=function dispatch(surface,table,slot,...args){if(slot===0x20&&args[0]===-2)events.push(['origin',...args]);delete f.world.invokeNativeFramePublicationVirtual;try{return invokeNativeFramePublicationVirtual(f.world,surface,table,slot,...args);}finally{f.world.invokeNativeFramePublicationVirtual=dispatch;}};f.world.invokeNativeBitmapActorVirtual=(a,table,slot,...args)=>{if(slot===0x28)return{field0:1,field4:2,field8:3,fieldc:4};assert.equal(slot,0x74);assert.equal(table,captured);assert.equal(args[0].fieldc,4);events.push(['overlay']);};f.world.exportNativeSurfaceDib440a60=()=>123;assert.equal(f.api.render(f.actor,f.ballz,f.source,{field0:0,field4:0,field8:3,fieldc:2},{field0:2,field4:3,field8:5,fieldc:5},4,under,null),123);assert.deepEqual(events,[['origin',-2,-3],['overlay']]);});

test('native Cartesian failure inside the actual drawing child releases nested automatic frames and bitmap owners',()=>{const f=fixture();f.world.getNativeBallzDrawingCartesian=()=>{throw Object.assign(Error('Cartesian'),{nativeCode:7});};assert.throws(f.run,/bitmap rendering failed/);assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(f.heap.diagnostics(),f.baseline);assert.equal(f.platform.diagnostics().ownedBitmaps,0);});

test('retained hoop headshot keeps indexed ink, skips holes and restores native RGB for blended frames',()=>{
 const {world,heap,api,actor,ballz,source}=fixture();
 world.global662cd8=world.global662cb0.subarray(40);world.global6626a8={};
 world.getNativeBitmapDibPalette=()=>world.global662cd8;
 world.getNativeTextureSpritePaletteEntries=()=>0;
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Gold Hoop.toy');
 const hoop=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),'hoop',module);
 const bounds={field0:0,field4:0,field8:4,fieldc:2};
 Object.assign(hoop.execution,{field140:0,field144:0,field148:2,field14c:1});
 createNativeScriptAttachmentCore(world).ballAttach(actor,hoop,0,0);
 ballz.field150=1;heap.bytes(ballz.field184,0x35cc,1)[0]=1;
 const descriptors=new Uint8Array(24),descriptor=new DataView(descriptors.buffer);
 descriptor.setUint16(8,1,true);descriptor.setUint16(10,2,true);
 const sprite={field14:0,field1c:1,field18:descriptors};
 hoop.execution.field3c24={fieldc:1,field112:0,field148:{field88:1,field84:[sprite]}};
 for(const [mode,payload] of [[1,[1,4,0x81]],[4,[2,4,253]],[3,[0x41,90,80,70,1]]]){
  descriptor.setUint32(20,mode,true);sprite.field8=Uint8Array.of(4+payload.length,0,0,0,...payload);
  const snapshot=capture=>{
   const h=api.render(actor,ballz,source,bounds,bounds,4,null,null,capture);
   const bytes=world.globalLock(h).slice(),mask=nativePetPortraitCoverage(h);world.globalUnlock(h);world.globalFree(h);
   return {bytes,mask};
  };
  const original=snapshot(false),captured=snapshot(true);
  assert.deepEqual(captured.bytes,original.bytes);
  if(mode===3){
   assert.equal(captured.mask,null);
   assert.deepEqual([...captured.bytes.subarray(52,55)],[40,48,55]);
  }else{
   assert.deepEqual(captured.mask,Uint8Array.of(1));
   assert.deepEqual([...captured.bytes.subarray(52,58)],[16,32,48,16,32,48]);
  }
 }
});

test('captured and original XBallz snapshots export identical bytes from an offset crop',async()=>{
 const {nativePetPortraitCoverage}=await import('../../web/petz/native-pet-portrait-coverage.js');
 const {world,api,actor,ballz,source}=fixture();
 world.global662cd8=world.global662cb0.subarray(40);
 const src={field0:0,field4:0,field8:3,fieldc:2},dst={field0:2,field4:3,field8:5,fieldc:5};
 const snapshot=capture=>api.render(actor,ballz,source,src,dst,4,null,null,capture);
 const original=snapshot(false);
 world.nativeHexForPet=()=>({reframed:{heads:2}});
 world.nativeHexSurface={bitmapForSurface:()=>assert.fail('a portrait must not use live overlays')};
 const captured=snapshot(true);
 try{
  const saved=world.globalLock(original).slice();world.globalUnlock(original);
  const actual=world.globalLock(captured).slice();world.globalUnlock(captured);
  assert.deepEqual(actual,saved);
  assert.deepEqual(nativePetPortraitCoverage(captured),Uint8Array.of(0));
  assert.equal(nativePetPortraitCoverage(original),null);
 }finally{
  world.globalFree(original);world.globalFree(captured);
 }
});
