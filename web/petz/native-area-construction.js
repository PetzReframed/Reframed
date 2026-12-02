import {createNativeMiniGameController} from './native-mini-game-controller.js';
import {retireNativeAreaBackdrops} from './native-area-backdrop-ownership.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeTextureBitmap,NATIVE_TEXTURE_BITMAP_VTABLE} from './native-texture-bitmap.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAreaWeather} from './native-area-weather.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeUpdateInterfaceConstruction, NATIVE_UPDATE_INTERFACE_VTABLE,
  NATIVE_UPDATE_INTERFACE_HEAD_VTABLE } from './native-update-interface-construction.js';
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE } from './native-reference-link.js';
import { createNativeHostInitialization } from './native-host-initialization.js';
import { createNativeAreaRegistration } from './native-area-registration.js';
import { createNativeHostSavedObjects } from './native-host-saved-objects.js';

// Area4ad0e0 and the inline Area_Crib construction4ccb37..4ccb78. Crib
// initialization4cd1a0->4ad790 owns its name bytes and manager registration;
// it does not acquire an ENV resource. This is the hidden utility scene, not
// a replacement for loading the interactive playset Areas.
//
// getNativeAreaConstructionScratch(area) supplies the actual0x34-byte local
// record, including untouched scalar bytes+1c..28. The same frame is reused
// across31 iterations; no guessed zero initialization. getScriptCallbackGlobals
// supplies the existing shell, whose field4fc is read twice at native points.
const table = address => Object.freeze({ address });
export const NATIVE_AREA_TABLES = Object.freeze({ root: table(0x5b590c), head: table(0x5b58fc),
  crib: table(0x5b7c54), cribHead: table(0x5b7c44), linkHead: table(0x5a76d0),
  vbtable: Object.freeze({ address: 0x5b5a30, field0: -4, field4: 0xae4 }),
  cribVbtable: Object.freeze({ address: 0x5b7d78, field0: -4, field4: 0xae4 }) });
const fail = detail => { throw new Error(`Native Area construction requires ${detail}.`); };
const nil = value => value === null || value === 0;
const nativeError = error => Number.isInteger(error?.nativeCode);
const integer = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed DWORD');
  return value;
};
const key = n => `field${n.toString(16)}`;
const views = new WeakMap();
export function createNativeAreaStorage(memory, allocation, layout = 'area') {
  if (views.has(allocation)) return views.get(allocation);
  const layouts = { area: [0xaf4, 0xae8], download: [0xc78, 0xc6c], restoredTransition: [0xc90, 0xc84], adoption: [0xc84, 0xc78], nursery: [0xc84, 0xc78], kitchen: [0xcc0, 0xcb4], arabia: [0xcb4, 0xca8], backYard: [0xd00, 0xcf4], asianTemple: [0xca0, 0xc94], fantasyCastle: [0xca8, 0xc9c], salon: [0xca0, 0xc94], beach: [0xcb4, 0xca8], southSeas: [0xcac, 0xca0], snowScene: [0xcf4, 0xce8], circus: [0xcc8, 0xcbc], wildWest: [0xcb0, 0xca4], hauntedMansion: [0xc8c, 0xc80], familyRoom: [0xc8c, 0xc80], screenSaver: [0xb34, 0xb28], transitory: [0xb08, 0xafc], editor: [0x102c, 0x1020] };
  const selected = layouts[layout];
  if (!selected || memory.bytes(allocation).length !== selected[0]) fail('actual allocation for explicit Area layout');
  const [length, head] = selected;
  const { record, embed, backing, pointers } = createNativeHeapRecordViews(memory, allocation);
  const area = record(0, length);
  for (const offset of [0, 4, 0x110, 0x21c, 0x224, 0x658, 0x668, 0x680, 0x690, 0x9b8, 0x9d4, head, head + 4, head + 8]) pointers.add(offset);
  for (const [offset, length] of [[9, 256], [0x11c, 256], [0x228, 0x430], [0x32a, 256]]) {
    embed(area, key(offset), backing.subarray(offset, offset + length));
  }
  embed(area, key(head), record(head, 12));
  if (['download', 'restoredTransition', 'adoption', 'nursery', 'kitchen', 'arabia', 'backYard', 'asianTemple', 'fantasyCastle', 'salon', 'beach', 'southSeas', 'snowScene', 'circus', 'wildWest', 'hauntedMansion', 'familyRoom', 'editor'].includes(layout)) {
    for (const offset of [0xae8, 0xaec, 0xb08, 0xb0c, 0xb10, 0xc18, 0xc1c, 0xc28]) pointers.add(offset);
    embed(area, 'fieldae8', record(0xae8, 0x130));
    embed(area.fieldae8, 'field2c', backing.subarray(0xb14, 0xc18));
    embed(area, 'fieldc18', record(0xc18, 16));
  }
  if (layout === 'screenSaver' || layout === 'transitory') {
    for (const offset of [0xae8, 0xaec, 0xaf0, 0xaf4]) pointers.add(offset);
    embed(area, 'fieldae8', record(0xae8, 16));
  }
  if(layout==='adoption')pointers.add(0xc74);
  if(layout==='nursery')for(const offset of [0xc6c,0xc70])pointers.add(offset);
  if(layout==='editor')for(const offset of [0xcf0,0xf24])pointers.add(offset); // Editor.env 1000c510: owned Horizon and drawing port
  if(layout==='familyRoom')for(const offset of [0xc74,0xc78,0xc7c])pointers.add(offset);
  if(layout==='kitchen')for(let offset=0xc6c;offset<=0xc90;offset+=4)pointers.add(offset); // Kitchen.env 10002310: cabinets, sink, windows, handles
  if(layout==='arabia'){for(const offset of [0xc6c,0xc70,0xc74,0xc78,0xc88,0xc8c,0xc90,0xc94,0xc98,0xc9c,0xca0,0xca4])pointers.add(offset);embed(area,'fieldc6c',record(0xc6c,16));embed(area,'fieldc98',record(0xc98,16));} // Arabia.env 10001110: host and toy XTSmartPtr links, four vase lids
  if(layout==='backYard'){for(const offset of [0xc6c,0xc70,0xc74,0xc78,0xcac,0xcb0,0xcb8,0xcbc,0xcc0,0xcc4])pointers.add(offset);embed(area,'fieldcb8',record(0xcb8,16));} // Back Yard.env 10001960: blinds, three leaves, patched pet, DistantDog utility, host XTSmartPtr link
  if(layout==='asianTemple'){for(const offset of [0xc6c,0xc70,0xc74,0xc78,0xc88,0xc8c,0xc90])pointers.add(offset);embed(area,'fieldc6c',record(0xc6c,16));} // AsianTemple.env 10001dc0: host XTSmartPtr link, Snow and Rain Sprite_AT_Weather, Sprite_DayToCloudy_AT
  if(layout==='fantasyCastle'){for(const offset of [0xc6c,0xc70,0xc74,0xc78,0xc7c,0xc8c,0xc90,0xc94,0xc98])pointers.add(offset);embed(area,'fieldc70',record(0xc70,16));embed(area,'fieldc8c',record(0xc8c,16));} // Fantasy Castle.env 100021a0: Sprite_SpellBook, host and toy XTSmartPtr links
  if(layout==='salon')for(let offset=0xc6c;offset<=0xc90;offset+=4)pointers.add(offset); // Salon.env 100042c0: Sponge, Towel, two unused slots, windows, Snow, Rain, cloud, Sprite_Shower
  if(layout==='beach'){for(const offset of [0xc6c,0xc70,0xc74,0xc78,0xc94,0xc98,0xc9c,0xca0,0xca4])pointers.add(offset);embed(area,'fieldc6c',record(0xc6c,16));} // Beach.env 10002660: themed toy XTSmartPtr link, clouds, plane, wave, Hermit Crab
  if(layout==='hauntedMansion')for(const offset of [0xc6c,0xc70,0xc74,0xc78])pointers.add(offset); // Haunted Mansion.env 10003210: the clock, the bat, the eyes, the hourly toy
  if(layout==='southSeas'){for(const offset of [0xc6c,0xc70,0xc74,0xc78,0xc8c,0xc90,0xc94,0xc98,0xc9c])pointers.add(offset);embed(area,'fieldc6c',record(0xc6c,16));embed(area,'fieldc90',record(0xc90,16));} // South Seas.env 10001550: host and themed toy XTSmartPtr links, the ship
  if(layout==='snowScene'){for(const offset of [0xae4,0xc6c,0xc70,0xc74,0xc78,0xcb0,0xcb4,0xcb8,0xce0,0xce4])pointers.add(offset);embed(area,'fieldc6c',record(0xc6c,16));} // Snow Scene.env 10002360: host link, current pet, utilities, Snow, Smoke and lights; cc0..cdc remain scalar cooldowns
  if(layout==='circus'){for(const offset of [0xc6c,0xc70,0xc74,0xc78])pointers.add(offset);for(let offset=0xc88;offset<=0xcb8;offset+=4)pointers.add(offset);embed(area,'fieldc6c',record(0xc6c,16));} // Circus.env 10002de0: host reference, machine, band and shelves
  if(layout==='wildWest'){for(const offset of [0xc6c,0xc70,0xc74,0xc78,0xc88,0xc8c,0xc90,0xc94,0xc98,0xc9c,0xca0])pointers.add(offset);embed(area,'fieldc6c',record(0xc6c,16));} // Wild West.env4990/4bb0: host link, temporary props and owned minigame
  views.set(allocation, area); return area;
}
function vector(owner, offset) {
  const result = {};
  for (let i = 0; i < 12; i += 4) Object.defineProperty(result, key(i), {
    get: () => owner[key(offset + i)], set: value => { owner[key(offset + i)] = value; },
  });
  return result;
}

export function createNativeAreaConstruction(world) {
  const links = createNativeReferenceLink(world), recordViews = new WeakMap();
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const value = world[name].call(world, ...args);
    if (value && typeof value.then === 'function') fail(`synchronous ${name}`);
    return value;
  };
  const malloc = size => call('allocateNativePetConstruction', size >>> 0);
  const release = owner => { if (!nil(owner)) call('freeNativePetConstruction', nativeRuntimeMemoryFor(owner)?.owner(owner) ?? owner); };
  function bytes(owner, offset = 0, size) {
    const memory = nativeRuntimeMemoryFor(owner);
    if (!memory) fail('shared heap byte backing');
    return memory.bytes(owner, offset, size);
  }
  function row(owner, index) {
    const raw = bytes(owner), offset = index * 0x34;
    if (!Number.isInteger(index) || index < 0 || offset + 0x34 > raw.length) fail('allocated0x34-byte record');
    if (!recordViews.has(owner)) recordViews.set(owner, createNativeHeapRecordViews(nativeRuntimeMemoryFor(owner), owner));
    const view = recordViews.get(owner); view.pointers.add(offset); view.pointers.add(offset + 12);
    return view.record(offset, 0x34);
  }
  function freeVector(v) { const owner = v.field0; if (!nil(owner)) { release(owner); v.field0 = null; } }
  function constructVector(v, capacity, width, capacityFirst = false) {
    if (capacityFirst) { v.field8 = capacity; v.field0 = null; v.field4 = 0; }
    else { v.field0 = null; v.field4 = 0; v.field8 = capacity; }
    v.field0 = malloc(capacity * width);
  }
  function copyElements(destination, source, count, width) {
    for (let index = 0; index < count; index++) {
      for (const offset of width === 16 ? [0, 8, 4, 12] : [0]) {
        const input = bytes(source, index * width + offset, 4);
        const value = new DataView(input.buffer, input.byteOffset, 4).getUint32(0, true);
        const output = bytes(destination, index * width + offset, 4);
        new DataView(output.buffer, output.byteOffset, 4).setUint32(0, value, true);
      }
    }
  }
  function reserveSimple(v, requested, width) {
    const capacity = integer(v.field8);
    if (requested <= capacity) return;
    const old = v.field0;
    v.field8 = Math.max(requested, 1, (capacity * 2) | 0);
    const next = malloc(v.field8 * width), count = integer(v.field4);
    v.field0 = next;
    if (count !== 0) bytes(next, 0, (count * width) >>> 0).fill(0);
    copyElements(v.field0, old, integer(v.field4), width);
    release(old);
  }
  function copyVector(destination, source, width, grow = false) {
    const count = integer(source.field4);
    reserveSimple(destination, count, width);
    const previous = integer(destination.field4);
    if (count > previous) bytes(destination.field0, previous * width, (count - previous) * width).fill(0);
    let output;
    if ((width === 16 && !grow) || (width === 4 && grow)) output = destination.field0;
    destination.field4 = count;
    const copied = width === 16 && grow ? integer(destination.field4) : count;
    const input = source.field0;
    if ((width === 4 && !grow) || (width === 16 && grow)) output = destination.field0;
    copyElements(output, input, copied, width);
  }
  function destroyRow(value) {
    let firstPending = true;
    try { freeVector(vector(value, 12)); firstPending = false; freeVector(value); }
    catch (error) { if (nativeError(error) && firstPending) freeVector(value); throw error; }
  }
  function initializeRows(owner, first, count) {
    if (count !== 0) bytes(owner, first * 0x34, (count * 0x34) >>> 0).fill(0);
    for (let i = 0; i < (count >>> 0); i++) {
      const value = row(owner, first + i);
      constructVector(value, 50, 16);
      try { constructVector(vector(value, 12), 50, 4); }
      catch (error) { if (nativeError(error)) freeVector(value); throw error; }
      value.field18 = 2000; value.field2c = 0; value.field30 = -1;
    }
  }
  function copyRow(destination, source, grow = false) {
    copyVector(destination, source, 16, grow); copyVector(vector(destination, 12), vector(source, 12), 4, grow);
    for (const offset of [0x18, 0x1c, 0x24, 0x20, 0x28, 0x2c, 0x30]) destination[key(offset)] = source[key(offset)];
  }
  function destroyRows(owner, count) { for (let i = 0; i < (count >>> 0); i++) destroyRow(row(owner, i)); }
  function releaseRows(v) {
    const count = integer(v.field4), owner = v.field0;
    destroyRows(owner, count); freeVector(v);
  }
  function reserveRows(v, capacity, exact = false) {
    if (!exact && capacity <= integer(v.field8)) return;
    const old = v.field0;
    v.field8 = exact ? capacity : Math.max(capacity, 1, (integer(v.field8) * 2) | 0);
    const next = malloc(v.field8 * 0x34), count = integer(v.field4);
    v.field0 = next; initializeRows(next, 0, count);
    const copied = integer(v.field4), output = v.field0;
    for (let i = 0; i < copied; i++) copyRow(row(output, i), row(old, i), !exact);
    destroyRows(old, integer(v.field4)); release(old);
  }
  function destroyHead(head) {
    head.field0 = NATIVE_AREA_TABLES.linkHead;
    while (head.field4 !== head) call('unlinkReferenceLink', head.field4, head.field4.field0);
    head.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE; links.detach(head);
  }
  function destroyConstructedHost(area) {
    const head=()=>area[key((integer(area.field4.field4)+4)|0)];
    if(area.flag8!==0&&world.destroyActiveNativeAreaHost!==undefined){area.field0=NATIVE_UPDATE_INTERFACE_VTABLE;head().field0=NATIVE_UPDATE_INTERFACE_HEAD_VTABLE;call('destroyActiveNativeAreaHost',area);return;}
    createNativeAlpoDestruction(world).destroyHost(null,area,head);
  }
  //Complete4ad5d0..4ad781, including EH map5dcd10 states0..4.
  // Direct body-owned objects are not retried by the member unwind chain.
  function destroyOwned(owner,table,flags){
    if(world.destroyNativeAreaOwnedVirtual!==undefined)return call('destroyNativeAreaOwnedVirtual',owner,table,flags);
    if(table===NATIVE_TEXTURE_BITMAP_VTABLE)return createNativeTextureBitmap(world).destroy(owner,flags);
    return createNativeActorDeletion(world).invoke(owner,table,0,flags);
  }
  function destroyConstructed(area) {
    area.field0=NATIVE_AREA_TABLES.root;
    area[key((integer(area.field4.field4)+4)|0)].field0=NATIVE_AREA_TABLES.head;
    const steps=[()=>destroyConstructedHost(area),()=>{if(!nil(area.field224)){release(area.field224);area.field224=null;}},()=>freeVector(vector(area,0x658)),()=>releaseRows(vector(area,0x668)),()=>freeVector(vector(area,0x680))];
    let stage=4;
    try{
      retireNativeAreaBackdrops(world,area);
      if(!nil(area.field21c)){destroyOwned(area.field21c,(area.field21c.execution??area.field21c).field0,1);area.field21c=null;}
      if(!nil(area.field690)){release(area.field690);area.field690=null;}
      for(const [offset,body] of [[0x9b8,0x4f1950],[0x9d4,0x5933d0]]){
        const owner=area[key(offset)];
        if(!nil(owner)){
          if(world.destroyNativeAreaOwnedBody!==undefined)call('destroyNativeAreaOwnedBody',owner,body);
          else if(body===0x4f1950)createNativeAreaWeather(world).destroy(owner);
          else createNativeMiniGameController(world,{invokeVirtual:(child,table,slot,flags)=>destroyOwned(child,table,flags)}).destroy(owner);
          release(owner);area[key(offset)]=null;
        }
      }
      const count=integer(area.field684),allocation=area.field680;
      if(count!==0){const entries=nativeRuntimeMemoryFor(allocation).pointerWords(allocation);for(let i=0;i<count;i++){const owner=entries[i];if(!nil(owner)){destroyOwned(owner,(owner.execution??owner).field0,1);entries[i]=null;}}}
      area.field684=0;
      stage=3;steps[4]();stage=2;steps[3]();stage=1;steps[2]();stage=0;steps[1]();stage=-1;steps[0]();
    }catch(error){if(nativeError(error))while(stage>=0){const current=stage--;steps[current]();}throw error;}
  }
  function construct(area, flag) {
    const memory = nativeRuntimeMemoryFor(area);
    if (!memory) fail('Area in shared runtime heap');
    if (area instanceof Uint8Array) area = createNativeAreaStorage(memory, area);
    integer(flag);
    const scratch = call('getNativeAreaConstructionScratch', area);
    if (!(scratch instanceof Uint8Array) || scratch.length !== 0x34) fail('explicit0x34-byte stack scratch');
    if (!nativeRuntimeMemoryFor(scratch)) memory.registerStackStorage(scratch);
    if (nativeRuntimeMemoryFor(scratch) !== memory) fail('scratch in the Area pointer address space');
    const temporary = row(scratch, 0), v = vector(area, 0x668);
    let stage = -1;
    if (flag) {
      area.field4 = NATIVE_AREA_TABLES.vbtable;
      area.fieldae8.field8 = area.fieldae8; area.fieldae8.field4 = area.fieldae8;
      area.fieldae8.field0 = NATIVE_AREA_TABLES.linkHead; stage = 0;
    }
    try {
      createNativeUpdateInterfaceConstruction(world).construct(area, 0); stage = 1;
      area.field224 = malloc(1); bytes(area.field224, 0, 1)[0] = 0; stage = 2;
      // 4c8f70(-1,null): initialized ranges only; +306..307 remain untouched.
      const info = area.field228, data = new DataView(info.buffer, info.byteOffset, info.length);
      data.setInt16(0, -1, true); info.fill(0, 2, 0x306);
      for (const offset of [0x308, 0x30c, 0x310]) data.setInt32(offset, -1, true);
      data.setInt32(0x314, 0, true); data.setInt32(0x318, 0x0acb0003, true);
      data.setInt16(0x31c, 0, true); data.setInt16(0x31e, 0, true); info.fill(0, 0x320, 0x330);
      data.setInt16(0, -1, true); info.fill(0, 0x330, 0x430);
      constructVector(vector(area, 0x658), 0, 4); stage = 3;
      constructVector(v, 0, 0x34); stage = 4;
      constructVector(vector(area, 0x680), 0, 4); stage = 5;
      area.field0 = NATIVE_AREA_TABLES.root;
      area[key((integer(area.field4.field4) + 4) | 0)].field0 = NATIVE_AREA_TABLES.head;
      area.field9b8 = null;
      for (const offset of [0x9bc, 0x9bd, 0x694, 0x220, 0x6a8, 0x9be]) area[`flag${offset.toString(16)}`] = 0;
      area.field690 = null; area.field698 = 0; area.field69c = 0; area.field6a0 = 0;
      area.field9c4 = Number(integer(call('getScriptCallbackGlobals', area).field4fc) === 3) + 1;
      const second = integer(call('getScriptCallbackGlobals', area).field4fc);
      area.flag9c8 = 0; area.field6a4 = Number(second === 3); area.flag9c9 = 1;
      area.field9cc = 0; area.field9d0 = 0x3e000000;
      for (const offset of [0x6aa, 0x7ae, 0x8b2, 0x6a9, 0x9bf]) area[`flag${offset.toString(16)}`] = 0;
      area.field9c0 = 0; area.field9d4 = null; area.flag9d8 = 0; area.flag9d9 = 0;
      area.fieldae0 = 0; area.field21c = 0; area.field678 = 100; area.field67c = 500; area.flag68c = 0;
      reserveRows(v, 31, true);
      for (let index = 0; index < 31; index++) {
        constructVector(temporary, 50, 16, true); stage = 7;
        constructVector(vector(temporary, 12), 50, 4, true);
        temporary.field18 = 0; temporary.field2c = 0; temporary.field30 = -1; stage = 8;
        reserveRows(v, (integer(v.field4) + 1) | 0);
        const size = (integer(v.field4) + 1) | 0, output = v.field0;
        v.field4 = size; initializeRows(output, size - 1, 1);
        copyRow(row(output, size - 1), temporary);
        integer(temporary.field10); stage = 9; freeVector(vector(temporary, 12));
        integer(temporary.field4); stage = 5; freeVector(temporary);
        row(v.field0, index).field30 = index;
      }
      memory.releaseStackStorage(scratch); return area;
    } catch (error) {
      if (nativeError(error)) {
        if (stage === 8) destroyRow(temporary);
        else if (stage === 7 || stage === 9) freeVector(temporary);
        if (stage >= 5) freeVector(vector(area, 0x680));
        if (stage >= 4) releaseRows(v);
        if (stage >= 3) freeVector(vector(area, 0x658));
        if (stage >= 2) { const owner = area.field224; if (!nil(owner)) { release(owner); area.field224 = null; } }
        if (stage >= 1) destroyConstructedHost(area);
        if (flag && stage >= 0) destroyHead(area.fieldae8);
        memory.releaseStackStorage(scratch);
      }
      throw error;
    }
  }
  function constructCrib(area) {
    if (area instanceof Uint8Array) area = createNativeAreaStorage(nativeRuntimeMemoryFor(area), area);
    area.field4 = NATIVE_AREA_TABLES.cribVbtable;
    area.fieldae8.field8 = area.fieldae8; area.fieldae8.field4 = area.fieldae8;
    area.fieldae8.field0 = NATIVE_AREA_TABLES.linkHead;
    try { construct(area, 0); }
    catch (error) { if (nativeError(error)) destroyHead(area.fieldae8); throw error; }
    const base = area.field4;
    area.field0 = NATIVE_AREA_TABLES.crib;
    area[key((integer(base.field4) + 4) | 0)].field0 = NATIVE_AREA_TABLES.cribHead;
    return area;
  }
  function initialize(area) {
    createNativeAreaRegistration(world).add(world.global66a810, area);
    createNativeHostInitialization(area, world).init(area, 3, 0, 0);
    if (area.field0 !== NATIVE_AREA_TABLES.crib && area.field0 !== NATIVE_AREA_TABLES.root)
      call('initializeNativeAreaVirtual', area, 0xf4);
    // The second table is reloaded after virtualf4.
    if (area.field0 === NATIVE_AREA_TABLES.root) createNativeHostSavedObjects(world).load(area);
    else if (area.field0 !== NATIVE_AREA_TABLES.crib) call('initializeNativeAreaVirtual', area, 0xc);
    return area;
  }
  function initializeCrib(area) {
    const name = area.field32a;
    if (!(name instanceof Uint8Array) || name.length < 5) fail('Area name backing');
    name.set([67, 114, 105, 98, 0]);
    return initialize(area);
  }
  function createCrib() {
    const owner = malloc(0xaf4);
    let area = null;
    try { if (!nil(owner)) area = constructCrib(owner); }
    catch (error) { if (nativeError(error)) release(owner); throw error; }
    if (!area) fail('nonnull Area receiver for startup virtual+94');
    return initializeCrib(area);
  }
  return { construct, constructCrib, initialize, initializeCrib, createCrib, destroyConstructed };
}
