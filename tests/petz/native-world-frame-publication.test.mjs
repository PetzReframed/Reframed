import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeWorldFramePublication } from '../../web/petz/native-world-frame-publication.js';
import {createNativeWeatherParticles} from '../../web/petz/native-weather-particles.js';
import {registerOutdoorWeatherParticle,fitOutdoorWeatherParticle} from '../../web/petz/native-wide-weather.js';
import {createBrowserNativeStage} from '../../web/petz/browser-native-stage.js';

import {resolveReframedHex} from '../../web/petz/reframed-hex.js';
function fixture() {
  const memory = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size) });
  const world = { ...memory.hostServices, global668e20: 7, global6443bc: 0x3f800000, global663500: {} };
  function alloc(size, pointers = []) {
    const raw = world.allocateNativePetConstruction(size), views = createNativeHeapRecordViews(memory, raw);
    for (const offset of pointers) views.pointers.add(offset);
    return { raw, views, record: views.record(0, size) };
  }
  const renderer = alloc(0xbc, [0, 4, 8, 12]), shell = alloc(0x300).record;
  const screen = { field0: {} }, buffer = { field0: {} }, log = [];
  renderer.record.fieldc = screen; renderer.record.fieldb8 = 0x3f800000;
  const regions = [0x14, 0x48, 0x7c].map(offset => {
    for (const n of [0, 12, 44]) renderer.views.pointers.add(offset + n);
    const r = renderer.views.record(offset, 0x34); r.field0 = alloc(0x100).raw; return r;
  });
  const vector = alloc(12, [0]).record; vector.field0 = alloc(16).raw;
  world.global668e30 = renderer.raw;
  world.getShell = () => shell;
  world.getNativeFramePublicationStackBytes = size => new Uint8Array(size).fill(0xcc);
  world.invokeNativeFramePublicationVirtual = (receiver, table, slot, ...args) => {
    assert.equal(table, receiver.field0); log.push([receiver === screen ? 'screen' : 'buffer', slot, ...args]);
    if (slot === 12) {
      const rect = args[0]; rect.field0 = 1; rect.field4 = 2; rect.field8 = 31; rect.fieldc = 42; return rect;
    }
  };
  // Deliberate region-service double for isolated coordinator ordering tests.
  world.addNativeFramePublicationRegion = (target, source) => {
    log.push(['add', target.backing.byteOffset - memory.bytes(renderer.raw).byteOffset]);
    const views = createNativeHeapRecordViews(memory, target.field0), rect = views.record(target.field4 * 16, 16);
    for (const name of ['field0', 'field4', 'field8', 'fieldc']) rect[name] = source[name];
    target.field4++;
  };
  world.copyNativeFramePublicationBuffer = (...args) => log.push(['copy', ...args]);
  world.blitNativeFramePublicationSurface = (...args) => log.push(['blit', ...args]);
  const api = createNativeWorldFramePublication(world);
  return { memory, world, alloc, renderer, shell, screen, buffer, regions, vector, api, log };
}

for(const wide of [false,true])test(`expanding a cropped ${wide?'wide':'classic'} room replaces pixels from the previous room without dirty actors`,()=>{
 const f=fixture(),left=wide?-448:0,width=wide?1920:1024,height=768;
 const full={left,top:0,right:left+width,bottom:height};
 let shown=null,color=1;
 const logical={field540:{},field2ac:{...full}};
 Object.assign(f.world,{global668e30:f.renderer.record,wideRoomActive:()=>wide,
  getShlGlobals:()=>logical,isWindow:()=>true});
 const stage=createBrowserNativeStage({world:f.world,canvas:{width,height},readViewport:()=>shown});
 const pixels=new Map([f.buffer,f.screen,f.world.global663500].map(surface=>[surface,new Uint8Array(width*height)]));
 const paint=(destination,rect,source)=>{
  const out=pixels.get(destination);
  for(let y=rect.field4;y<rect.fieldc;y++)for(let x=rect.field0;x<rect.field8;x++){
   const at=y*width+x-left;out[at]=source?pixels.get(source)[at]:color;
  }
 };
 f.world.invokeNativeFramePublicationVirtual=(receiver,table,slot,rect)=>{
  if(slot===12){Object.assign(rect,{field0:left,field4:0,field8:left+width,fieldc:height});return rect;}
 };
 f.renderer.record.field4={};f.renderer.record.field8=f.buffer;f.renderer.record.flag10=1;
 f.world.drawNativeFramePublicationBackground=(renderer,destination,rect)=>paint(destination,rect);
 f.world.copyNativeFramePublicationBuffer=(renderer,destination,rect)=>paint(destination,rect,f.buffer);
 f.world.blitNativeFramePublicationSurface=(source,destination,rect)=>paint(destination,rect,source);
 const publish=()=>{
  const r=logical.field2ac;
  Object.assign(f.shell,{field2ac:r.left,field2b0:r.top,field2b4:r.right,field2b8:r.bottom});
  f.api.publish(f.renderer.raw,f.vector);
 };
 stage.clientRectangle(full);stage.apply();publish();
 assert.ok(pixels.get(f.world.global663500).every(pixel=>pixel===1));
 shown={left:200,top:0,right:width-200,bottom:500,wide};stage.changed();stage.apply();
 assert.equal(f.renderer.record.flag10,0,'shrinking does not expose pixels or require a full redraw');publish();
 // Enter a different room while small. Its full buffer is ready, but only
 // the cropped client is copied to the displayed surface.
 color=2;f.world.global66a820={};f.renderer.record.flag10=1;stage.clientRectangle(full);stage.apply();publish();
 const displayed=pixels.get(f.world.global663500);
 assert.equal(displayed[0],1);assert.equal(displayed[300*width+300],2);assert.equal(displayed.at(-1),1);
 shown=null;stage.changed();assert.equal(stage.apply(),true);publish();
 assert.ok(displayed.every(pixel=>pixel===2),'both wings and the bottom must display the current room');
 assert.equal(f.vector.field4,0);
 stage.changed();assert.equal(stage.apply(),false);assert.equal(f.renderer.record.flag10,0,'unchanged bounds do not force another full redraw');
});

test('empty publication prepares surface with captured global and clears actual region lengths', () => {
  const f = fixture();
  f.api.hostServices.publishWorldFrameOutput(f.vector);
  assert.deepEqual(f.log, [['screen', 0x20, 7, 7]]);
  for (const r of f.regions) assert.equal(r.field4, 0);
  assert.equal(f.memory.stackDiagnostics().frames, 0);
});

test('animated room backgrounds redraw and publish without dirty actors and update once per publication',()=>{
 const f=fixture(),wash={field0:-448,field4:600,field8:1472,fieldc:1080};
 f.renderer.record.field4={};f.renderer.record.field8=f.buffer;
 let updates=0,changed=true;
 f.world.updateWideRoomAnimation=(dirty,destination)=>{assert.equal(destination,f.screen);updates++;f.log.push(['animation']);if(changed)dirty(wash);};
 f.world.drawNativeFramePublicationBackground=(renderer,destination,rect)=>{
  assert.equal(renderer,f.renderer.raw);assert.equal(destination,f.buffer);
  f.log.push(['background',rect.field0,rect.field4,rect.field8,rect.fieldc]);
 };
 f.api.publish(f.renderer.raw,f.vector);
 assert.equal(updates,1);assert.equal(f.vector.field4,0);
 assert.deepEqual(f.log.filter(row=>row[0]==='background'),[['background',-448,600,1472,1080]]);
 const events=f.log.map(row=>row[0]);
 assert.ok(events.indexOf('animation')<events.indexOf('background'));
 assert.ok(events.indexOf('background')<events.indexOf('copy'));
 assert.ok(events.indexOf('copy')<events.indexOf('blit'));
 assert.equal(events.filter(event=>event==='copy').length,1);
 const blits=f.log.filter(row=>row[0]==='blit');assert.equal(blits.length,1);
 assert.deepEqual([blits[0][3].field0,blits[0][3].field4,blits[0][3].field8,blits[0][3].fieldc],[-448,600,1472,1080]);
 changed=false;f.log.length=0;f.api.publish(f.renderer.raw,f.vector);
 assert.equal(updates,2);assert.deepEqual(f.log.map(row=>row[0]),['screen','animation']);
 assert.equal(f.memory.stackDiagnostics().frames,0);
});

test('weather changes restore the room once and shade composed pixels after foreground drawing and Case controls',()=>{
 const f=fixture();
 f.renderer.record.field8=f.buffer;
 let changed=true;
 f.world.nativeRareWeather={beginDraw(destination,repaint){
  assert.equal(destination,f.screen);
  if(changed)repaint();
  return ()=>f.log.push(['weather']);
 }};
 f.world.nativeBackyardAnts={dirty(){},beginDraw(){f.log.push(['ants']);}};
 f.world.nativeCaseControls={composing(){f.log.push(['composing']);},composed(){f.log.push(['composed']);}};
 f.api.publish(f.renderer.raw,f.vector);
 const order=f.log.map(row=>row[0]).filter(name=>['copy','composing','ants','composed','weather','blit'].includes(name));
 assert.deepEqual(order,['copy','composing','ants','composed','weather','blit']);
 f.log.length=0;changed=false;
 f.api.publish(f.renderer.raw,f.vector);
 assert.deepEqual(f.log.map(row=>row[0]),['screen']);
});

test('sandstorm tumbleweeds draw among actors before Case controls and the front sandstorm shader',()=>{
 const f=fixture(),roomRect={field0:0,field4:0,field8:40,fieldc:30};
 f.renderer.record.field8=f.buffer;
 f.world.nativeFrameMotion={};
 f.world.nativeCaseControls={composing(){f.log.push(['composing']);},composed(){f.log.push(['composed']);}};
 f.world.nativeSandstorm={
  dirty:add=>add(roomRect),
  beginDraw(destination){
   assert.equal(destination,f.screen);
   return{finish:()=>f.log.push(['tumbleweeds'])};
  },
  frontShader(destination){
   assert.equal(destination,f.screen);
   const shade=()=>{throw Error('expected shadeRects');};
   shade.captureUnshaded=(rects,motion)=>{
    assert.deepEqual(rects,[roomRect]);
    assert.equal(motion,f.world.nativeFrameMotion);
    f.log.push(['captureUnshaded']);
   };
   shade.shadeRects=rects=>{
    assert.deepEqual(rects,[roomRect]);
    f.log.push(['sandstormFront']);
   };
   return shade;
  },
 };
 f.api.publish(f.renderer.raw,f.vector);
 const order=f.log.map(row=>row[0]).filter(name=>['copy','composing','tumbleweeds','composed','captureUnshaded','sandstormFront','blit'].includes(name));
 assert.deepEqual(order,['copy','composing','tumbleweeds','composed','captureUnshaded','sandstormFront','blit']);
 assert.equal(f.memory.stackDiagnostics().frames,0);
});

test('ant footprints restore the composition buffer and draw before the screen copy even with no native actor dirt',()=>{
 const f=fixture(),footprint={field0:2,field4:3,field8:8,fieldc:9};
 f.renderer.record.field8=f.buffer;
 f.world.nativeBackyardAnts={dirty:add=>add(footprint),beginDraw:(destination,clips)=>{
  assert.equal(destination,f.screen);assert.deepEqual(clips,[footprint]);
  return{finish:()=>f.log.push(['ants'])};
 }};
 f.api.publish(f.renderer.raw,f.vector);
 const events=f.log.map(row=>row[0]);
 assert.ok(events.indexOf('copy')>=0);assert.ok(events.indexOf('copy')<events.indexOf('ants'));
 assert.ok(events.indexOf('ants')<events.indexOf('blit'));
 assert.equal(f.regions[2].field4,1);
 assert.equal(f.memory.stackDiagnostics().frames,0);
});

test('full redraw preserves buffer ordering and submits identical live source/destination rectangles', () => {
  const f = fixture(); f.renderer.record.field8 = f.buffer; f.renderer.record.flag10 = 1;
  f.shell.field2ac = 0; f.shell.field2b0 = 0; f.shell.field2b4 = 100; f.shell.field2b8 = 80;
  f.api.publish(f.renderer.raw, f.vector);
  assert.deepEqual(f.log.map(row => row[0] === 'buffer' || row[0] === 'screen' ? [row[0], row[1]] : [row[0]]), [
    ['screen', 0x20], ['buffer', 12], ['add'], ['buffer', 12], ['add'], ['buffer', 0x18],
    ['add'], ['add'], ['copy'], ['blit'],
  ]);
  const blit = f.log.find(row => row[0] === 'blit');
  assert.equal(blit[1], f.screen); assert.equal(blit[2], f.world.global663500);
  assert.equal(blit[3], blit[4]); assert.equal(blit[5], 0);
  assert.equal(blit[3].field8, 100);
  assert.equal(f.renderer.record.flag10, 0); assert.equal(f.renderer.record.flag11, 0);
  assert.equal(f.regions[0].field4, 0); assert.equal(f.regions[1].field4, 0);
  assert.equal(f.regions[2].field4, 1); // background is retained
});

test('a pending room draws offscreen and submits its first complete replacement before acknowledging', () => {
  const f=fixture();
  f.renderer.record.field8=f.buffer;
  f.shell.field2b4=100;f.shell.field2b8=80;
  let waiting=true;
  f.world.holdWideRoomFrame=()=>waiting;
  f.world.wideRoomFrameComposed=()=>f.log.push(['composed']);
  f.renderer.record.flag10=1;
  f.api.publish(f.renderer.raw,f.vector);
  assert.ok(f.log.some(row=>row[0]==='copy'));
  assert.ok(!f.log.some(row=>row[0]==='blit'||row[0]==='composed'));
  waiting=false;f.renderer.record.flag10=1;
  f.api.publish(f.renderer.raw,f.vector);
  assert.deepEqual(f.log.slice(-2).map(row=>row[0]),['blit','composed']);
});

test('default region and buffer-copy bodies compose into full redraw with real heap ownership', () => {
  const f = fixture(); delete f.world.addNativeFramePublicationRegion; delete f.world.copyNativeFramePublicationBuffer;
  f.world.getNativeRegionAddStackBytes = n => new Uint8Array(n).fill(0xcc);
  f.renderer.record.field8 = f.buffer; f.renderer.record.flag10 = 1;
  f.shell.field2ac = 0; f.shell.field2b0 = 0; f.shell.field2b4 = 100; f.shell.field2b8 = 80;
  const oldVectors = f.regions.map(r => r.field0);
  f.api.publish(f.renderer.raw, f.vector);
  const blits = f.log.filter(row => row[0] === 'blit');
  assert.equal(blits.length, 2);
  assert.equal(blits[0][1], f.buffer); assert.equal(blits[0][2], f.screen);
  assert.equal(blits[1][1], f.screen); assert.equal(blits[1][2], f.world.global663500);
  assert.equal(blits[0][3].field8, 100); assert.equal(blits[0][3].fieldc, 80);
  assert.deepEqual(f.regions.map(r => [r.field4, r.field10]), [[0, 0], [0, 0], [1, 1]]);
  for (const old of oldVectors) assert.throws(() => f.memory.bytes(old), /freed/);
  assert.equal(f.memory.stackDiagnostics().frames, 0);
});

test('first actor region callback reloads the actual vector before dirty flag reads', () => {
  const f = fixture(), a = f.alloc(0x1c8), b = f.alloc(0x1c8);
  a.record.field150 = 20; b.record.field138 = 1;
  f.memory.pointerWords(f.vector.field0)[0] = a.raw; f.vector.field4 = 1;
  const reached = [];
  f.world.addNativeFramePublicationRegion = (target, rect) => {
    reached.push([target.backing.byteOffset, rect.backing.byteOffset]);
    if (reached.length === 1) f.memory.pointerWords(f.vector.field0)[0] = b.raw;
  };
  f.api.publish(f.renderer.raw, f.vector);
  assert.deepEqual(reached, [
    [a.raw.byteOffset + 0x194, a.raw.byteOffset + 0x150],
    [b.raw.byteOffset + 0x160, b.raw.byteOffset + 0x140],
  ]);
});

test('extra heads publish a larger damage rectangle without moving the pet or changing contact bounds',()=>{
 const f=fixture(),pet=f.alloc(0x1c8);
 f.memory.pointerWords(f.vector.field0)[0]=pet.raw;f.vector.field4=1;
 Object.assign(pet.record,{field138:1,field140:100,field144:60,field148:180,field14c:140,
  field150:100,field154:60,field158:180,field15c:140});
 const effects=resolveReframedHex({heads:2});
 f.world.nativeHexForPet=actor=>actor===pet.raw?{reframed:effects}:undefined;
 const added=[];
 f.world.addNativeFramePublicationRegion=(_,r)=>added.push([r.field0,r.field4,r.field8,r.fieldc]);
 f.api.publish(f.renderer.raw,f.vector);
 assert.equal(added.length,1);assert.ok(added[0][2]>180);
 assert.deepEqual([pet.record.field140,pet.record.field144,pet.record.field148,pet.record.field14c],[100,60,180,140]);
});

test('partial publication preserves two actors’ rectangle order without re-registering their region pointers', () => {
  const f = fixture(), slots = f.memory.pointerWords(f.vector.field0);
  f.vector.field4 = 2;
  const actorOffsets = new Set();
  for (let i = 0; i < 2; i++) {
    const actor = f.alloc(0x1c8);
    slots[i] = actor.raw;
    actor.record.flag136 = actor.record.flag137 = 1;
    actor.record.flag13d = i;
    for (const [index, offset] of [0x194, 0x160].entries()) {
      for (const n of [0, 12, 44]) {
        actor.views.pointers.add(offset + n);
        actorOffsets.add(offset + n);
      }
      const region = actor.views.record(offset, 0x34), rect = f.alloc(16);
      const x = 2 * i + index;
      rect.record.field0 = x; rect.record.field8 = x + 1; rect.record.fieldc = 1;
      region.field0 = rect.raw; region.field4 = 1;
    }
  }
  const frame = () => {
    const pixels = new Uint8Array(4), rects = [];
    f.world.blitNativeFramePublicationSurface = (_from, _to, src, dst) => {
      assert.equal(src, dst);
      rects.push([src.field0, src.field4, src.field8, src.fieldc]);
      pixels.fill(rects.length, src.field0, src.field8);
    };
    f.api.hostServices.publishWorldFrameOutput(f.vector);
    assert.deepEqual(rects, [0,1,2,3,0,1,2,3].map(x => [x,0,x+1,1]));
    assert.deepEqual([...pixels], [5,6,7,8]);
  };
  frame();
  const add = Set.prototype.add;
  let registrations = 0;
  try {
    Set.prototype.add = function(value) {
      if (actorOffsets.has(value)) registrations++;
      return add.call(this, value);
    };
    frame();
  } finally { Set.prototype.add = add; }
  assert.equal(registrations, 0);
});

test('partial publication erases the previous wide rain footprint and publishes its new location on both wings',()=>{
  const f=fixture(),raw=f.world.allocateNativePetConstruction(0x3c84);
  const actor=createNativeWeatherParticles(f.world).construct(raw,'rain');
  const views=createNativeHeapRecordViews(f.memory,raw);
  const s=actor.execution;
  Object.assign(s,{field3c64:1024,field3c68:768,flag136:1,flag137:1,flag13d:1,field138:0,flag13c:0});
  f.world.wideRoomActive=()=>true;
  registerOutdoorWeatherParticle(actor,0,1024,768,raw);fitOutdoorWeatherParticle(actor,f.world);
  f.memory.pointerWords(f.vector.field0)[0]=actor;f.vector.field4=1;
  for(const [offset,y] of [[0x194,990],[0x160,994]]){
    for(const i of [0,12,44])views.pointers.add(offset+i);
    const region=views.record(offset,0x34),rect=f.alloc(16);
    Object.assign(rect.record,{field0:610,field4:y,field8:614,fieldc:y+6});
    region.field0=rect.raw;region.field4=1;
  }
  const pixels=new Set();
  f.world.blitNativeFramePublicationSurface=(_source,_dest,rect)=>pixels.add([rect.field0,rect.field4].join(','));
  f.api.publish(f.renderer.raw,f.vector);
  assert.deepEqual([...pixels].sort(),['610,990','610,994','1110,990','1110,994','-250,990','-250,994'].sort());
});

test('delegated region indexing ignores index and reloads the live delegate for each call', () => {
  const f = fixture(), region = f.regions[0], first = { field0: {} }, second = { field0: {} };
  region.field2c = first; region.field30 = 81;
  const calls = [];
  f.world.invokeNativeFramePublicationVirtual = (receiver, table, slot, ...args) => {
    calls.push([receiver, table, slot, args]); region.field2c = second; return 9;
  };
  assert.equal(f.api.count(region), 9); assert.equal(f.api.at(region, 99), 9);
  assert.deepEqual(calls, [[first, first.field0, 8, [81]], [second, second.field0, 16, [81]]]);
});

test('region union failure stops at the reached operation without clearing prior native state', () => {
  const f = fixture(), actor = f.alloc(0x1c8);
  actor.record.field150 = 20; f.memory.pointerWords(f.vector.field0)[0] = actor.raw; f.vector.field4 = 1;
  const error = new Error('region service');
  f.world.addNativeFramePublicationRegion = () => { throw error; };
  assert.throws(() => f.api.publish(f.renderer.raw, f.vector), value => value === error);
  assert.deepEqual(f.log, [['screen', 32, 7, 7]]);
  assert.equal(f.vector.field4, 1); assert.equal(f.memory.stackDiagnostics().frames, 1);
});

test('the Case controls take the screen surface around the sprites drawn into it, before 43e770 (port addition)', () => {
  const f = fixture(), actor = f.alloc(0x1c8);
  f.memory.pointerWords(f.vector.field0)[0] = actor.raw; f.vector.field4 = 1;
  f.renderer.record.field8 = f.buffer; f.renderer.record.flag10 = 1; f.renderer.record.fieldb8 = 0x3f000000;
  f.shell.field2ac = 0; f.shell.field2b0 = 0; f.shell.field2b4 = 100; f.shell.field2b8 = 80;
  f.world.drawNativeFramePublicationActor = (_renderer, drawn, surface) => f.log.push(['draw', drawn === actor.raw, surface === f.screen]);
  f.world.scaleNativeFramePublicationSurface = surface => f.log.push(['scale', surface === f.screen]);
  f.world.nativeCaseControls = { composing: surface => f.log.push(['composing', surface === f.screen]), composed: surface => f.log.push(['composed', surface === f.screen]) };
  f.api.publish(f.renderer.raw, f.vector);
  assert.deepEqual(f.log.filter(row => ['composing', 'draw', 'composed', 'scale', 'blit'].includes(row[0])).map(row => row.slice(0, 3)),
    [['composing', true], ['draw', true, true], ['composed', true], ['scale', true], ['blit', f.screen, f.world.global663500]]);
});

test('a scaled frame passes its brightness to the Case search shade right after 43e770 (port addition)', () => {
  const f = fixture(); f.renderer.record.field8 = f.buffer; f.renderer.record.flag10 = 1; f.renderer.record.fieldb8 = 0x3f000000;
  f.shell.field2ac = 0; f.shell.field2b0 = 0; f.shell.field2b4 = 100; f.shell.field2b8 = 80;
  f.world.scaleNativeFramePublicationSurface = (surface, bits) => f.log.push(['scale', surface === f.screen, bits]);
  f.world.nativeCaseSearch = { shade: bits => f.log.push(['shade', bits]) };
  f.api.publish(f.renderer.raw, f.vector);
  const rows = f.log.filter(row => ['scale', 'shade', 'blit'].includes(row[0])).map(row => row.slice(0, 3));
  assert.deepEqual(rows.slice(0, 2), [['scale', true, 0x3f000000], ['shade', 0x3f000000]]);
  assert.equal(rows[2][0], 'blit');
  assert.equal(f.world.global6443bc, 0x3f000000);
});

for(const left of [25,14])test(`open and closed refrigerator damage reaches ${left} wing columns without changing cabinet shelf regions`,()=>{
  const f=fixture(),actor=f.alloc(0x1c8),sent=[];
  f.memory.pointerWords(f.vector.field0)[0]=actor.raw;f.vector.field4=1;
  actor.record.flag136=actor.record.flag137=actor.record.flag13d=1;
  for(const [index,offset] of [0x194,0x160].entries()){
    for(const n of [0,12,44])actor.views.pointers.add(offset+n);
    const region=actor.views.record(offset,0x34),r=f.alloc(16);
    r.record.field0=index?35:0;r.record.field4=8;r.record.field8=200;r.record.fieldc=197;
    region.field0=r.raw;region.field4=1;
  }
  f.world.wideKitchenDoorFor=a=>a===actor.raw?{left}:null;
  f.world.blitNativeFramePublicationSurface=(_src,_dst,rect)=>sent.push(rect.field0);
  f.api.publish(f.renderer.raw,f.vector);
  assert.ok(sent.includes(-left));
  assert.ok(sent.includes(35));
  assert.deepEqual([...new Set(sent)],[-left,35]);
});
