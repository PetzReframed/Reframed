import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeFamilyRoomPictureFrame} from '../../web/petz/native-family-room-picture-frame.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
test('Clock hands reuse the phase owner raster and respect an override installed by the minute hand',async()=>{
 const {registerHooks}=await import('node:module');
 const subject=new URL('../../web/petz/native-family-room-toy-phases.js?clock-raster-count',import.meta.url);
 const original=new URL('../../web/petz/native-ballz-whiskers.js',import.meta.url);
 const wrapper='data:text/javascript,'+encodeURIComponent(`import {createNativeBallzWhiskers as create} from ${JSON.stringify(original.href)};
 export let constructions=0;
 export function createNativeBallzWhiskers(world){constructions++;return create(world);}`);
 const hooks=registerHooks({resolve(specifier,context,next){
  if(context.parentURL===subject.href&&specifier==='./native-ballz-whiskers.js')return {url:wrapper,shortCircuit:true};
  return next(specifier);
 }});
 let create;try{({createNativeFamilyRoomToyPhases:create}=await import(subject));}finally{hooks.deregister();}
 const count=await import(wrapper),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const alloc=n=>world.allocateNativePetConstruction(n);
 const actor=createNativeFamilyRoomToyConstruction(world).construct(alloc(0x3cac),inventory[0]);
 Object.assign(actor.execution,{field3c68:8,field3c6c:8,field3c70:24,field3c74:24});
 const views=createNativeHeapRecordViews(heap,alloc(0xac));views.pointers.add(0);views.pointers.add(0x94);
 const surface=views.record(0,0xac),pixels=alloc(32*32*3),palette=alloc(1024),ink=[12,34,56];
 Object.assign(surface,{field0:{address:0x5aa34c},fieldc:0,field10:0,field14:32,field18:32,field1c:96,field94:pixels});
 palette.set(ink,244*4);
 const calls=[];
 world.getNativeClockHandsStackBytes=()=>new Uint8Array(32);world.nextUnixTime=()=>123;world.localtime=()=>({field4:0,field8:3});
 world.getNativeBitmapDibPalette=()=>{
  world.drawNativeClockHand=(d,a,b,c)=>{assert.equal(d,surface);calls.push([a.field0,a.field4,b.field0,b.field4,c]);};
  return palette;
 };
 const phases=create(world),expected=new Uint8Array(pixels.length),paint=(x,y)=>expected.set(ink,(31-y)*96+x*3);
 phases.clockHands(actor,surface);
 assert.deepEqual(calls,[[16,16,22,16,244]]);
 for(let y=7;y<=16;y++)paint(16,y);
 assert.deepEqual(pixels,expected);
 delete world.drawNativeClockHand;world.global662cd8=palette;
 create(world).clockHands(actor,surface);
 for(let x=16;x<=22;x++)paint(x,16);
 assert.deepEqual(pixels,expected);assert.equal(heap.stackDiagnostics().frames,0);
 assert.equal(count.constructions,1);
});
test('Post captured RunUpdate invokes real base seam before reloading refresh root',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[3]),host=actor.execution.field3430.field0,foreign={},trace=[];
 world.runNativeFamilyRoomToyBaseUpdate=a=>{assert.equal(a,actor);trace.push('base');a.execution.field0=foreign;};world.invokeNativeFamilyRoomToyUpdateVirtual=(a,t,slot)=>{assert.equal(t,foreign);assert.equal(slot,0x1f8);trace.push('refresh');};
 createNativeFamilyRoomToyPhases(world).invokeHost(actor,host,8);assert.deepEqual(trace,['base','refresh']);
});
test('Pillow actual Filmstrip stack exhaustion and holder query order select Grabbed before refresh',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[2]),trace=[],cursor={};
 const raw=world.allocateNativePetConstruction(0x150),film=createNativeHeapRecordViews(heap,raw).record(0,0x150,{pointerFields:[0x114]}),stackRaw=world.allocateNativePetConstruction(0xa4),stack=createNativeHeapRecordViews(heap,stackRaw).record(0,0xa4);stack.field90=2;stack.field98=2;film.field114=stack;actor.execution.field3c24=film;world.global66a338=cursor;
 world.runNativeFamilyRoomToyBaseUpdate=()=>trace.push('base');world.invokeNativeFamilyRoomToyUpdateVirtual=(_a,_t,slot)=>{trace.push(slot);return slot===0x21c?cursor:undefined;};world.selectNativeFamilyRoomToyFrame=(f,name)=>{assert.equal(f,film);trace.push(name);};
 createNativeFamilyRoomToyPhases(world).invokeHost(actor,actor.execution.field3430.field0,8);assert.deepEqual(trace,['base',0x21c,0x21c,'GrabbedA',0x1f8]);
});


test('Clock quarter-hour update uses actual shared tm and queues hour-count Bird sequences',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cac),inventory[0]),s=actor.execution,trace=[];
 const film=world.allocateNativePetConstruction(0x150),bitmap=createNativeTextureBitmapStorage(film);
 bitmap.fieldc=2;bitmap.field112=5;bitmap.field11c.field4=7;bitmap.field11c.field0=9;s.field3c24=film;s.field3c80=6;const b=heap.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.length);d.setInt16(0x3c78,5,true);d.setInt16(0x3c7a,10,true);d.setUint8(0x3c94,1);
 const tm=heap.registerStaticStorage(new Uint8Array(36)),td=new DataView(heap.bytes(tm).buffer,heap.bytes(tm).byteOffset,36);td.setInt32(4,0,true);td.setInt32(8,3,true);
 world.getNativeClockUpdateStackBytes=()=>new Uint8Array(24);world.runNativeFamilyRoomToyBaseUpdate=()=>trace.push('base');world.invokeNativeFamilyRoomToyUpdateVirtual=(_a,_t,slot)=>slot===0x21c?null:slot===0x28?{field0:100,field4:200}:undefined;
 world.nextUnixTime=()=>123;world.localtime=p=>{assert.equal(new DataView(p.buffer,p.byteOffset,4).getInt32(0,true),123);return tm;};world.selectNativeClockUpdateFrame=(_f,n)=>trace.push(n);
 createNativeFamilyRoomToyPhases(world).clock(actor);assert.deepEqual(trace,['base','BirdA','BirdA','BirdA','HangingA']);assert.deepEqual([0x3c84,0x3c88,0x3c8c,0x3c90].map(o=>d.getInt32(o,true)),[100,200,107,209]);assert.equal(s.field3c98,39);assert.equal(d.getUint8(0x3c94),0);assert.equal(d.getInt16(0x3c7c,true),1);
});

test('Clock hand drawing uses original radius, signed rounding and live tm after first line',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cac),inventory[0]),s=actor.execution,lines=[],tm={field4:0,field8:3};
 s.field3c68=0;s.field3c6c=0;s.field3c70=16;s.field3c74=16;world.getNativeClockHandsStackBytes=()=>new Uint8Array(32);world.nextUnixTime=()=>123;world.localtime=()=>tm;
 world.drawNativeClockHand=(_d,a,b,color)=>{lines.push([a.field0,a.field4,b.field0,b.field4,color]);if(lines.length===1)tm.field8=6;};
 createNativeFamilyRoomToyPhases(world).clockHands(actor,{});assert.deepEqual(lines,[[8,8,8,-1,244],[8,8,8,14,244]]);
});

test('unheld Brush completes real owned empty vector lifecycle before returning',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[5]),s=actor.execution,trace=[];
 const raw=world.allocateNativePetConstruction(0x150),film=createNativeHeapRecordViews(heap,raw).record(0,0x150,{pointerFields:[0x114]}),stackRaw=world.allocateNativePetConstruction(0xa4),stack=createNativeHeapRecordViews(heap,stackRaw).record(0,0xa4);stack.field90=0;stack.field98=0;film.field114=stack;s.field3c24=film;
 world.getNativeBrushUpdateStackBytes=()=>new Uint8Array(28);world.runNativeFamilyRoomToyBaseUpdate=()=>trace.push('base');world.invokeNativeFamilyRoomToyUpdateVirtual=(_a,_t,slot)=>{trace.push(slot);return null;};
 const allocate=world.allocateNativePetConstruction,free=world.freeNativePetConstruction;let owned;world.allocateNativePetConstruction=n=>{assert.equal(n,1);owned=allocate(n);return owned;};world.freeNativePetConstruction=p=>{assert.equal(p,owned);trace.push('free');return free(p);};
 createNativeFamilyRoomToyPhases(world).brush(actor);assert.deepEqual(trace,['base',0x21c,0x1f8,'free']);
});

test('Picture draw reads both returned dimensions before width mismatch rebuild',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomPictureFrame(world).construct(world.allocateNativePetConstruction(0x402c),inventory[1]),s=actor.execution,trace=[],failure=Object.assign(new Error('build failure'),{nativeCode:7});s.field3c68=0;s.field3c70=10;s.field3c6c=0;s.field3c74=10;
 world.getNativePictureFrameDrawStackBytes=()=>new Uint8Array(32);
 world.invokeNativePictureFrameSurfaceVirtual=()=>{const r={};for(const [key,value]of [['field8',2],['field0',0],['fieldc',3],['field4',0]])Object.defineProperty(r,key,{get:()=>{trace.push(key);return value;}});return r;};
 world.invokeNativePictureFrameVirtual=(_a,_t,slot)=>{assert.equal(slot,0x2f8);assert.deepEqual(trace,['field8','field0','fieldc','field4']);throw failure;};
 assert.throws(()=>createNativeFamilyRoomToyPhases(world).pictureDraw(actor,{},{},{},0),e=>e===failure);
});

test('held Brush queries actual empty scene and retires its shared predicate and both vector owners',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[5]),s=actor.execution,cursor={},trace=[];
 const raw=world.allocateNativePetConstruction(0x150),film=createNativeHeapRecordViews(heap,raw).record(0,0x150,{pointerFields:[0x114]}),stackRaw=world.allocateNativePetConstruction(0xa4),stack=createNativeHeapRecordViews(heap,stackRaw).record(0,0xa4);film.field114=stack;stack.field90=0;stack.field98=0;s.field3c24=film;
 world.global66a338=cursor;world.global66a820={field114:0};world.getNativeBrushUpdateStackBytes=()=>new Uint8Array(28);world.runNativeFamilyRoomToyBaseUpdate=()=>trace.push('base');world.invokeNativeFamilyRoomToyUpdateVirtual=(_a,_t,slot)=>slot===0x21c?cursor:trace.push('refresh');
 const allocate=world.allocateNativePetConstruction,free=world.freeNativePetConstruction,owners=[];world.allocateNativePetConstruction=n=>{const p=allocate(n);owners.push(p);return p;};world.freeNativePetConstruction=p=>{assert.ok(owners.includes(p));owners.splice(owners.indexOf(p),1);free(p);};
 createNativeFamilyRoomToyPhases(world).brush(actor);assert.deepEqual(trace,['base','refresh']);assert.equal(owners.length,0);
});

test('module toy sound selector retains pre-random root and exact automatic output slot',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cac),inventory[0]),table=actor.execution.field0,foreign={};let scratch;
 world.getNativeFamilyRoomToySoundStackBytes=(_a,size)=>{assert.equal(size,40);scratch=new Uint8Array(size);return scratch;};world.nextRandom=()=>{actor.execution.field0=foreign;return 8;};
 world.invokeNativeFamilyRoomToyUpdateVirtual=(a,t,slot,out,...args)=>{assert.equal(a,actor);assert.equal(t,table);assert.equal(slot,0x2a4);assert.deepEqual(args,[3,0,100,0,0]);assert.equal(heap.bytes(out).byteOffset-scratch.byteOffset,20);};
 createNativeFamilyRoomToyPhases(world).soundEvent(actor,'clock',5);
});


test('Brush target rectangle dispatch accepts actual Pet storage and remains a live view',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),table={address:0x5b88c0};pet.execution.field0=table;
 const api=createNativeFamilyRoomToyPhases(world),r=api.virtual(pet,table,0x28);pet.execution.field140=11;pet.execution.field144=22;pet.execution.field148=33;pet.execution.field14c=44;
 assert.deepEqual([r.field0,r.field4,r.field8,r.fieldc],[11,22,33,44]);r.field8=55;assert.equal(pet.execution.field148,55);
 assert.throws(()=>api.virtual(pet,{module:{},rva:0x88c0},0x28),/invokeUnknownNativeFramePointVirtual/);
});


test('held Brush actual scene query finds overlapping Pet before UsedA and sound, releasing snapshots',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[5]),s=actor.execution,trace=[];
 const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');pet.execution.field0={address:0x5b88c0};
 for(const a of [actor,pet]){a.execution.field140=10;a.execution.field144=20;a.execution.field148=30;a.execution.field14c=40;}
 const cursor=world.allocateNativePetConstruction(4);s.field3c38=cursor;world.global66a338=cursor;
 const film=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(0x150)).record(0,0x150,{pointerFields:[0x114]}),stack=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(0xa4)).record(0,0xa4);film.field114=stack;s.field3c24=film;
 const rows=world.allocateNativePetConstruction(4);heap.pointerWords(rows)[0]=pet;world.global66a820={field110:rows,field114:1};
 world.getNativeBrushUpdateStackBytes=()=>new Uint8Array(28);world.runNativeFamilyRoomToyBaseUpdate=()=>{};world.selectNativeFamilyRoomToyFrame=(_f,n)=>trace.push(n);
 const nativeWorld=Object.create(world);nativeWorld.invokeNativeFamilyRoomToyUpdateVirtual=undefined;const actual=createNativeFamilyRoomToyPhases(nativeWorld);
 world.invokeNativeFamilyRoomToyUpdateVirtual=(a,t,slot,...args)=>{if(slot===0x1f8){trace.push('refresh');return;}if(slot===0x2a8){assert.deepEqual(args,[5,-1]);trace.push('sound');return;}return actual.virtual(a,t,slot,...args);};
 const before=heap.diagnostics();createNativeFamilyRoomToyPhases(world).brush(actor);assert.deepEqual(trace,['UsedA','sound','refresh']);assert.deepEqual(heap.diagnostics(),before);assert.equal(heap.stackDiagnostics().frames,0);
});


test('source-shared toy cursor getter stays live and only verified double-click RET is defaulted',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[5]),call=createNativeToyUpdateVirtuals(world),table=actor.execution.field0;
 actor.execution.field366c=13;assert.equal(call(actor,table,0x180),13);actor.execution.field366c=7;assert.equal(call(actor,table,0x180),7);assert.equal(call(actor,table,0x194),undefined);
 const picture=createNativeFamilyRoomPictureFrame(world).construct(world.allocateNativePetConstruction(0x402c),inventory[1]);let notices=0;world.getNativePictureFrameStackBytes=(_a,n)=>new Uint8Array(n);world.queueNativePictureFrameNotice=(_owner,raw)=>{notices++;const bytes=heap.bytes(raw);assert.equal(new DataView(bytes.buffer,bytes.byteOffset,20).getInt32(0,true),13);assert.equal(heap.readPointer(raw,12),picture);};call(picture,picture.execution.field0,0x194);assert.equal(notices,1);assert.equal(heap.stackDiagnostics().frames,0);
});


test('native fling stores speed and rounded-y angle then copies both doubles into actual sixteen-byte output',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[5]),call=createNativeToyUpdateVirtuals(world),b=heap.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.byteLength),raw=heap.registerStackStorage(new Uint8Array(28).fill(0xa5)),out=createNativeHeapRecordViews(heap,raw).record(12,16);
 for(const [x,y] of [[3,4],[-8,16777217],[0,0]]){
  d.setFloat64(0x3be0,123,true);d.setFloat64(0x3be8,-42,true);assert.equal(call(actor,actor.execution.field0,0x298,out,x,y),out);
  assert.equal(d.getFloat64(0x3bd0,true),Math.sqrt(x*x+y*y));assert.equal(d.getFloat64(0x3bd8,true),x===0&&y===0?0:Math.atan2(Math.fround(y),x));assert.equal(d.getFloat64(0x3be0,true),0);assert.equal(d.getFloat64(0x3be8,true),0);
  const bytes=heap.bytes(raw),v=new DataView(bytes.buffer,bytes.byteOffset,28);assert.equal(v.getFloat64(12,true),x);assert.equal(v.getFloat64(20,true),y);assert.ok(bytes.subarray(0,12).every(n=>n===0xa5));
 }
 heap.releaseStackStorage(raw);
});


test('toy cursor grab and release maintain actual holder and global intrusive reference owners',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)]},make=()=>createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[5]),actor=make(),cursor=make(),pending=make(),api=createNativeToyUpdateVirtuals(world),s=actor.execution;
 const raw=heap.registerStaticStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(const n of [0,4,8,12])views.pointers.add(n);world.global66a088=constructNativeSpriteReference(views.record(0,16));let reads=0;Object.defineProperty(world,'global66a338',{get(){reads++;return cursor;}});
 s.field3b6c=17;assert.equal(api(actor,s.field0,0x220,cursor,pending),cursor);assert.equal(reads,2);assert.equal(s.field3b70,17);assert.equal(s.field3b6c,10000);assert.equal(s.field3b8c,-1);assert.equal(s.field3c10,1);assert.equal(s.field3c38,cursor);assert.equal(s.field3c58,pending);assert.equal(world.global66a088.fieldc,actor);assert.notEqual(world.global66a088.field4,world.global66a088);
 assert.equal(api(actor,s.field0,0x220,null,0),null);assert.equal(reads,4);assert.equal(s.field3b6c,17);assert.equal(s.field3c58,null);assert.equal(world.global66a088.fieldc,null);assert.equal(world.global66a088.field4,world.global66a088);assert.equal(s.field3c2c.field4,s.field3c2c);assert.equal(s.field3c4c.field4,s.field3c4c);
});
test('Post scratch and Picture hit preserve their original eight/three sound choices',()=>{for(const[kind,event,expected]of[['post',8,7],['picture',5,1]]){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cac),inventory[0]),table=actor.execution.field0;world.getNativeFamilyRoomToySoundStackBytes=(_a,n)=>{assert.equal(n,20);return new Uint8Array(n);};world.nextRandom=()=>28;world.invokeNativeFamilyRoomToyUpdateVirtual=(a,t,slot,out,...args)=>{assert.equal(t,table);assert.equal(slot,0x2a4);assert.deepEqual(args,[expected,0,100,0,0]);};createNativeFamilyRoomToyPhases(world).soundEvent(actor,kind,event);assert.equal(heap.stackDiagnostics().frames,0);}});

test('Clock cycle sound writes all five shared result words while subsequent rectangle reuses first four',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cac),inventory[0]),s=actor.execution;
 const film=world.allocateNativePetConstruction(0x150);Object.defineProperty(film,'field112',{value:5});s.field3c24=film;s.field3c80=1;const b=heap.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.length);d.setInt16(0x3c78,5,true);
 let storage,sound=0;world.getNativeClockUpdateStackBytes=()=>storage=new Uint8Array(24).fill(0xa5);world.runNativeFamilyRoomToyBaseUpdate=()=>{};
 world.invokeNativeFamilyRoomToyUpdateVirtual=(_a,_t,slot,...args)=>{if(slot===0x21c)return null;if(slot===0x28)return{field0:0,field4:0};if(slot===0x2a4){const out=heap.bytes(args[0],0,20);assert.equal(out.byteOffset,storage.byteOffset+4);assert.deepEqual(args.slice(1),[4,0,100,0,0]);out.fill(0x37);sound++;}};
 world.getNativeClockUpdateRectangle=()=>({field0:1,field4:2,field8:4,fieldc:6});world.nextUnixTime=()=>123;world.localtime=()=>({field4:1});
 createNativeFamilyRoomToyPhases(world).clock(actor);assert.equal(sound,1);assert.ok(storage.subarray(20).every(v=>v===0x37));assert.equal(heap.stackDiagnostics().frames,0);
});

test('Brush direct draw passes one live member rectangle as both clipping and bounds',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory.find(m=>m.container==='Toyz/Blue Dog Brush.toy')),s=actor.execution,table=s.field0,destination={};
 s.field140=17;s.field144=21;s.field148=63;s.field14c=40;s.field3c24={fieldc:1,field112:4};
 world.drawNativeBitmap=(film,frame,target,bounds,clip,color)=>{assert.ok(bounds===clip);assert.ok(target===destination);assert.equal(frame,4);assert.equal(color,253);assert.equal(bounds.field0,17);s.field140=29;assert.equal(bounds.field0,29);assert.equal(heap.bytes(bounds).byteOffset,heap.bytes(actor).byteOffset+0x140);return 73;};
 assert.equal(createNativeFamilyRoomToyPhases(world).invoke(actor,table,0x70,destination,2),73);
 assert.throws(()=>createNativeFamilyRoomToyPhases(world).invoke(actor,{...table},0x70,destination,0),/invokeUnknownNativeFamilyRoomToyDrawing/);
});

test('Post and Pillow +274 both reach the exe SetUsed body instead of the unknown hook',()=>{for(const index of [2,3]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,resolveReferenceLinkHead:(a,o)=>a.execution['field'+o.toString(16)]},make=i=>createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),inventory[i]),actor=make(index),cursor=make(5),pending=make(5),s=actor.execution,api=createNativeToyUpdateVirtuals(world);
 const raw=heap.registerStaticStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(const n of [0,4,8,12])views.pointers.add(n);world.global66a088=constructNativeSpriteReference(views.record(0,16));world.global66a338=cursor;
 world.invokeUnknownNativeToyUpdateVirtual=(_a,_t,slot)=>assert.fail(`unknown slot 0x${slot.toString(16)}`);
 s.field3c24=null;s.field3b6c=17;api(actor,s.field0,0x220,cursor,pending);assert.equal(s.field3c58,pending);api(actor,s.field0,0x274,0);assert.equal(s.field3b6c,17);assert.equal(s.field3c58,null);assert.equal(s.field3c38,null);assert.equal(world.global66a088.fieldc,null);
}});

test('Bowl head draw +70 reaches Sprite_Bowl +74 like the brush instead of the unknown hook',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c94),inventory.find(m=>m.container==='Toyz/Red Cat Food Bowl.toy')),table=actor.execution.field0;
 world.invokeUnknownNativeFamilyRoomToyDrawing=(_a,_t,slot)=>assert.fail(`unknown slot 0x${slot.toString(16)}`);
 //494f60 returns before drawing for a negative mode and for modes above 2.
 assert.equal(createNativeFamilyRoomToyPhases(world).invoke(actor,table,0x70,{},-1),undefined);
 assert.equal(createNativeFamilyRoomToyPhases(world).invoke(actor,table,0x70,{},3),undefined);
});


test('Picture draw shades its rebuilt portrait separately without moving or replacing the source bitmap',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const actor=createNativeFamilyRoomPictureFrame(world).construct(world.allocateNativePetConstruction(0x402c),inventory[1]),s=actor.execution,trace=[],projection={};
 s.field3c68=20;s.field3c70=26;s.field3c6c=30;s.field3c74=31;
 const original=createNativeTextureBitmapStorage(heap.bytes(heap.owner(actor),0x3ecc,0x150));original.field112=4;
 world.getNativePictureFrameDrawStackBytes=()=>new Uint8Array(32);
 world.invokeNativePictureFrameSurfaceVirtual=(_surface,_table,_slot,out)=>Object.assign(out,{field0:0,field4:0,field8:6,fieldc:1});
 world.drawNativeFamilyRoomToyBase=()=>trace.push('base');
 world.shadeWideRoomFixture=(receiver,bitmap,index)=>{assert.equal(receiver,actor);assert.equal(bitmap.field112,4);assert.equal(index,4);trace.push('shade');return projection;};
 world.drawNativeFamilyRoomToyFilmstrip=(bitmap,index,_destination,bounds,clip,color)=>{assert.equal(bitmap,projection);assert.equal(index,4);assert.equal(bounds,clip);assert.deepEqual([bounds.field0,bounds.field4,bounds.field8,bounds.fieldc],[20,30,26,31]);assert.equal(color,-1);trace.push('portrait');};
 createNativeFamilyRoomToyPhases(world).pictureDraw(actor,{},{},{},0);
 assert.deepEqual(trace,['base','shade','portrait']);assert.equal(original.field112,4);assert.equal(heap.stackDiagnostics().frames,0);
});
