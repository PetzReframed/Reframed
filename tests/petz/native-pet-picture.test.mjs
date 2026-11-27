import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRetainedView} from '../../web/petz/native-actor-storage.js';
import {NATIVE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
import {createNativePetPicture} from '../../web/petz/native-pet-picture.js';
import {beginPortraitCoverage,bindNativePetPortraitCoverage,nativePetPortraitCoverage} from '../../web/petz/native-pet-portrait-coverage.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeBallzDrawOrder} from '../../web/petz/native-ballz-draw-order.js';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],world={...heap.hostServices,getNativePetPictureStackBytes:n=>new Uint8Array(n).fill(0xa5),global6626a8:{},global662cd8:new Uint8Array(1024)};
 const raw=world.allocateNativePetConstruction(0x5000),actor={execution:{field0:NATIVE_PET_CONSTRUCTION_VTABLES.root,field4900:-1,field3080:prepareNativeBallzStorage(heap,world.allocateNativePetConstruction(0xb220))}};heap.bindView(actor,raw);
 const infoRaw=world.allocateNativePetConstruction(0x12d18),views=createNativeHeapRecordViews(heap,infoRaw);views.pointers.add(0x1404);const info=views.record(0,0x12d18);actor.execution.field4b64=info;info.field1404=null;info.field12d10=256;info.field12d14=128;
 const retained=nativeActorRetainedView(world.allocateNativePetConstruction(28));retained.field0=world.allocateNativePetConstruction(0);retained.field4=retained.field8=0;retained.fieldc.field0=NATIVE_REFERENCE_LINK_VTABLE;retained.fieldc.field4=retained.fieldc;retained.fieldc.field8=retained.fieldc;retained.fieldc.fieldc=null;heap.writePointer(info,0x44f0+0xe4,retained);
 world.computeNativePetPicturePose4564b0=(p,state)=>{events.push(['pose',state.field14,state.field3c]);state.field104=-20;state.field108=-10;state.field10c=20;state.field110=10;};
 world.renderNativePetPicture45a960=(model,state,bounds,rect,color,u,o)=>{events.push(['render',{...rect},{...bounds},color,u,o]);const handle=world.globalAlloc(2,40+108*80*3);world.globalLock(handle).fill(0);world.globalUnlock(handle);return handle;};
 world.createNativeSavedBitmapFromDib43d290=(handle,palette,from,to)=>{events.push(['install',handle,palette,from,to]);return {bitmap:true};};world.deleteObject=()=>events.push(['delete']);
 return{world,heap,actor,info,events,api:createNativePetPicture(world)};}
test('portrait coverage preserves backdrop-coloured ink and every original DIB byte',()=>{
 const palette=new Uint8Array(1024);palette.set([254,1,254,0]);palette.set([128,0,0],16);
 const pixels=new Uint8Array(4*16).fill(113),original=pixels.slice(),width=3,height=2;
 original.set([128,0,0],3*16+6);pixels.set(original);
 const finish=beginPortraitCoverage(pixels,16,4,width,height,[palette]);
 pixels.set([128,0,0],3*16+6);pixels.set([254,1,254],2*16);
 original.set([254,1,254],2*16);
 assert.deepEqual([...finish()],[0b001100]);assert.deepEqual(pixels,original);
});
test('paired portrait coverage follows native row shifts and newborn placement through XBitmap installation',()=>{
 const f=setup(),saved=[];
 f.actor.execution.field4900=f.actor.execution.field3694=77;f.world.global66a860=1;
 f.world.global66a85c=f.world.allocateNativePetConstruction(4);f.heap.writePointer(f.world.global66a85c,0,f.actor);
 f.world.renderNativePetPicture45a960=(_model,_state,_bounds,rect)=>{
  const w=rect.right-rect.left,h=rect.bottom-rect.top,handle=f.world.globalAlloc(0x42,40+w*h*3),mask=new Uint8Array(Math.ceil(w*h/8));
  const ink=(x,y)=>{const i=y*w+x;mask[i>>3]|=1<<(i&7);};
  if(w===108){const bytes=f.world.globalLock(handle);bytes[40+((h-1)*w+6)*3]=12;f.world.globalUnlock(handle);ink(6,0);ink(7,0);}
  else ink(71,0);
  bindNativePetPortraitCoverage(handle,mask);return handle;
 };
 f.world.savePetPortraitCoverage=(bytes,mask)=>saved.push({bytes:bytes.slice(),mask});
 f.api.capture(f.actor);
 const owner=f.info.field1404,bitmap=f.heap.readPointer(owner,0),dib=f.heap.readPointer(owner,4);
 const mask=nativePetPortraitCoverage(bitmap),expected=new Uint8Array(1080);expected[0]=6;
 const corner=26*108+107;expected[corner>>3]|=1<<(corner&7);
 assert.deepEqual(mask,expected);assert.equal(nativePetPortraitCoverage(dib),mask);assert.equal(saved[0].mask,mask);
 assert.equal(saved[0].bytes[40+(79*108+1)*3],12);assert.equal(f.heap.diagnostics().globalLocks,0);
});
test('portrait copies the saved pose, fits twice, transfers real DIB ownership and releases temporary retained owners',()=>{const f=setup(),before=f.heap.diagnostics().heapAllocations;f.api.capture(f.actor);assert.deepEqual(f.events.slice(0,2),[['pose',256,128],['pose',691,345]]);assert.deepEqual(f.events[2],['render',{left:-54,top:-40,right:54,bottom:40},{left:-20,top:-10,right:20,bottom:10},4,0,0]);assert.equal(f.events[3][4],243);assert.equal(f.heap.diagnostics().heapAllocations,before+1);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().globalLocks,0);assert.equal(f.heap.bytes(f.actor.execution.field3080,0x78e8,1)[0],1);assert.equal(f.heap.readPointer(f.info.field1404,0).bitmap,true);});
test('old picture is destroyed before replacement, and conversion failure preserves new DIB ownership while unwinding copied pose',()=>{const f=setup(),old=f.world.allocateNativePetConstruction(8),handle=f.world.globalAlloc(2,4);f.heap.writePointer(old,0,{});f.heap.writePointer(old,4,handle);f.info.field1404=old;const error={nativeCode:5};f.world.createNativeSavedBitmapFromDib43d290=()=>{throw error;};const before=f.heap.diagnostics().heapAllocations;assert.throws(()=>f.api.capture(f.actor),e=>e===error);assert.equal(f.events.filter(x=>x[0]==='delete').length,1);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.diagnostics().globalAllocations,1);assert.equal(f.heap.readPointer(f.info.field1404,0),null);assert.ok(f.heap.readPointer(f.info.field1404,4));});
test('contract failure preserves reached automatic/retained owners instead of inventing native unwind',()=>{const f=setup();f.world.computeNativePetPicturePose4564b0=()=>{throw Error('host contract');};assert.throws(()=>f.api.capture(f.actor),/host contract/);assert.equal(f.heap.stackDiagnostics().frames,1);});

test('paired portrait uses actual retained assignment, transparent pixels, native placement and releases only second DIB',()=>{const f=setup();f.actor.execution.field4900=77;f.actor.execution.field3694=77;f.world.global66a85c=f.world.allocateNativePetConstruction(4);f.heap.writePointer(f.world.global66a85c,0,f.actor);f.world.global66a860=1;let renders=0,first;
 f.world.renderNativePetPicture45a960=(_model,_state,_bounds,rect)=>{const width=rect.right-rect.left,height=rect.bottom-rect.top,handle=f.world.globalAlloc(2,40+width*height*3),b=f.world.globalLock(handle);b.fill(0);if(renders++===0){first=handle;b[40]=9;}else{b[40]=1;b[41]=2;b[42]=3;}f.world.globalUnlock(handle);return handle;};
 const before=f.heap.diagnostics().heapAllocations;f.api.capture(f.actor);assert.equal(renders,2);assert.equal(f.heap.diagnostics().heapAllocations,before+1);assert.equal(f.heap.diagnostics().globalAllocations,1);assert.equal(f.heap.diagnostics().globalLocks,0);const b=f.world.globalLock(first);assert.deepEqual([...b.subarray(40+144*3,43+144*3)],[1,2,3]);assert.equal(b[40],9);f.world.globalUnlock(first);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('paired portrait clears every pixel in the original trailing span after shifting',()=>{const f=setup(),background=[3,7,11];f.world.global662cd8.set(background,16);f.actor.execution.field4900=77;f.actor.execution.field3694=77;f.world.global66a85c=f.world.allocateNativePetConstruction(4);f.heap.writePointer(f.world.global66a85c,0,f.actor);f.world.global66a860=1;let first,renders=0;f.world.renderNativePetPicture45a960=(_model,_state,_bounds,rect)=>{const width=rect.right-rect.left,height=rect.bottom-rect.top,h=f.world.globalAlloc(0x42,40+width*height*3),b=f.world.globalLock(h),primary=renders++===0;if(primary)first=h;for(let y=0;y<height;y++)for(let x=0;x<width;x++)b.set(primary&&x>=6?[x,y,200]:background,40+(y*width+x)*3);f.world.globalUnlock(h);return h;};f.api.capture(f.actor);const b=f.world.globalLock(first);for(let y=0;y<80;y++){const pixel=x=>[...b.subarray(40+(y*108+x)*3,43+(y*108+x)*3)];assert.deepEqual(pixel(0),background);assert.deepEqual(pixel(1),[6,y,200]);assert.deepEqual(pixel(102),[107,y,200]);assert.deepEqual(pixel(103),[103,y,200]);for(let x=104;x<108;x++)assert.deepEqual(pixel(x),background);}f.world.globalUnlock(first);assert.equal(f.heap.diagnostics().globalAllocations,1);assert.equal(f.heap.diagnostics().globalLocks,0);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('saved scale reads share one captured info and WORD sentinel avoids registry lookup',()=>{const f=setup();let reads=0,calls=0;Object.defineProperty(f.actor.execution,'field4b64',{get(){reads++;return f.info;}});f.actor.execution.field4900=0x1234ffff;Object.defineProperty(f.world,'global66a860',{get(){assert.fail('WORD -1 must skip registry');}});const compute=f.world.computeNativePetPicturePose4564b0;f.world.computeNativePetPicturePose4564b0=(p,s)=>{if(!calls++)assert.equal(reads,2);return compute(p,s);};f.api.capture(f.actor);assert.equal(calls,2);});
test('nonpositive partner count does not load backing before native cast and unwinds pose on native failure',()=>{const f=setup(),error={nativeCode:17},events=[];f.actor.execution.field4900=7;Object.defineProperty(f.world,'global66a860',{get(){events.push('count');return 0;}});Object.defineProperty(f.world,'global66a85c',{get(){assert.fail('unused backing');}});f.world.castNativePetPicturePartner=p=>{assert.equal(p,null);events.push('cast');throw error;};assert.throws(()=>f.api.capture(f.actor),e=>e===error);assert.deepEqual(events,['count','cast']);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('paired scanner keeps foreground in the final column instead of discarding it',()=>{const f=setup();f.actor.execution.field4900=77;f.actor.execution.field3694=77;f.world.global66a85c=f.world.allocateNativePetConstruction(4);f.heap.writePointer(f.world.global66a85c,0,f.actor);f.world.global66a860=1;let first,renders=0;f.world.renderNativePetPicture45a960=(_m,_s,_b,r)=>{const w=r.right-r.left,h=r.bottom-r.top,handle=f.world.globalAlloc(2,40+w*h*3),b=f.world.globalLock(handle);b.fill(0);if(renders++===0){first=handle;b.set([11,22,33],40+107*3);}f.world.globalUnlock(handle);return handle;};f.api.capture(f.actor);const b=f.world.globalLock(first);assert.deepEqual([...b.subarray(43,46)],[11,22,33]);assert.deepEqual([...b.subarray(40+107*3,43+107*3)],[0,0,0]);f.world.globalUnlock(first);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('partner scale radius reloads the live PetzInfo unlike the primary capture',()=>{const f=setup();f.actor.execution.field4900=77;f.actor.execution.field3694=77;f.world.global66a85c=f.world.allocateNativePetConstruction(4);f.heap.writePointer(f.world.global66a85c,0,f.actor);f.world.global66a860=1;let partner=false,reads=0,poses=0;const render=f.world.renderNativePetPicture45a960;f.world.renderNativePetPicture45a960=(...args)=>{const result=render(...args);partner=true;return result;};Object.defineProperty(f.actor.execution,'field4b64',{get(){if(partner)reads++;return f.info;}});const compute=f.world.computeNativePetPicturePose4564b0;f.world.computeNativePetPicturePose4564b0=(p,s)=>{if(++poses===3)assert.equal(reads,3);return compute(p,s);};f.api.capture(f.actor);assert.equal(poses,4);});


test('each parent and newborn capture sets only the actual depth-sort dirty byte before rendering, including after draw resets it',()=>{
 const f=setup(),parent=f.actor.execution.field3080,newborn=prepareNativeBallzStorage(f.heap,f.world.allocateNativePetConstruction(0xb220));
 const child={execution:{field0:NATIVE_PET_CONSTRUCTION_VTABLES.root,field3694:77,field3080:newborn,field4b64:f.info}};
 f.heap.bindView(child,f.world.allocateNativePetConstruction(0x5000));
 f.actor.execution.field4900=77;f.world.global66a85c=f.world.allocateNativePetConstruction(4);f.heap.writePointer(f.world.global66a85c,0,child);f.world.global66a860=1;
 for(const model of[parent,newborn])f.heap.bytes(model,0x78e7,3).set([0x37,0,0x9b]);
 const render=f.world.renderNativePetPicture45a960,seen=[];
 f.world.renderNativePetPicture45a960=(model,...args)=>{
  assert.deepEqual([...f.heap.bytes(model,0x78e7,3)],[0x37,1,0x9b]);
  assert.equal(model.field78e8,1);seen.push(model);
  f.heap.bytes(model,0x78e8,1)[0]=0;
  return render(model,...args);
 };
 f.api.capture(f.actor);f.api.capture(f.actor);
 assert.deepEqual(seen,[parent,newborn,parent,newborn]);
 for(const model of[parent,newborn])assert.deepEqual([...f.heap.bytes(model,0x78e7,3)],[0x37,0,0x9b]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('portrait resolves overlapping eye/body depth ties independently of room order and restores that order',()=>{
 for(const reversed of [false,true]){
  const f=setup(),ballz=f.actor.execution.field3080,count=57;
  ballz.field150=count;ballz.field10c0=0;
  const model=createNativeHeapRecordViews(f.heap,f.world.allocateNativePetConstruction(0x4000)).record(0,0x4000);
  model.field878=-1;model.field874=-1;model.field8a0=32;model.field8a4=8;model.field8a8=38;model.field8ac=14;ballz.field184=model;
  const points=Array.from({length:count},(_,i)=>[1000,1000,100-i]),radii=new Int16Array(count).fill(1);
  points[32]=[-42,-42,-35];points[56]=[-33,-41,-35];radii[32]=5;radii[56]=9;
  points[8]=[-23,-43,-36];radii[8]=5;
  points[38]=[-42,-42,-41];points[14]=[-23,-42,-40];
  const frame={field544:{points},field144:radii,field12c:103};
  for(let i=0;i<count;i++)ballz.field9a20[i]=i;
  if(reversed)[ballz.field9a20[32],ballz.field9a20[56]]=[56,32];
  if(reversed){
   f.actor.execution.field4900=77;f.actor.execution.field3694=77;f.world.global66a85c=f.world.allocateNativePetConstruction(4);
   f.heap.writePointer(f.world.global66a85c,0,f.actor);f.world.global66a860=1;
  }
  const initial=ballz.field9a20.slice(),compute=f.world.computeNativePetPicturePose4564b0;
  f.world.computeNativePetPicturePose4564b0=(p,state)=>{compute(p,state);return frame;};
  const render=f.world.renderNativePetPicture45a960;let checked=0;
  f.world.renderNativePetPicture45a960=(...args)=>{
   createNativeBallzDrawOrder(f.world).sort(ballz,frame,0);
   const order=[...ballz.field9a20.subarray(0,count)];
   assert.ok(order.indexOf(56)<order.indexOf(32),'overlapping equal-depth body must precede eye');
   assert.ok(order.indexOf(32)<order.indexOf(8),'different-depth eye retains native ordering');
   checked++;return render(...args);
  };
  f.world.nextRandom=()=>assert.fail('portrait ordering must not consume RNG');
  f.api.capture(f.actor);assert.equal(checked,reversed?2:1);assert.deepEqual(ballz.field9a20,initial);
  if(!reversed)for(const excluded of ['separated','different depth','zero radius','pupil','other eye']){
   points[56]=excluded==='separated'?[1000,1000,-35]:[-33,-41,excluded==='different depth'?-34:-35];
   radii[56]=excluded==='zero radius'?0:9;
   model.field8a8=excluded==='pupil'?56:38;model.field8a4=excluded==='other eye'?56:8;
   f.world.renderNativePetPicture45a960=(...args)=>{assert.deepEqual(ballz.field9a20,initial,excluded);return render(...args);};
   f.api.capture(f.actor);assert.deepEqual(ballz.field9a20,initial);
  }
  points[56]=[-33,-41,-35];radii[56]=9;model.field8a8=38;model.field8a4=8;
  const nativeError={nativeCode:17};
  f.world.renderNativePetPicture45a960=()=>{ballz.field9a20[0]=55;throw nativeError;};
  assert.throws(()=>f.api.capture(f.actor),e=>e===nativeError);assert.deepEqual(ballz.field9a20,initial);
 }
});
