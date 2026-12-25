import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import { createNativePetCasePosition } from './native-pet-case-position.js';
import { createNativeFrameConstraints } from './native-frame-constraints.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { createNativePetStartupWorldReferences } from './native-pet-startup-world-references.js';
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE } from './native-reference-link.js';
import { createNativeFramePointVirtuals } from './native-frame-point-virtuals.js';
import { nativePettingModelBall } from './native-petting-contact.js';
import { randomSample } from './goal-selection.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeCaseGeometry} from './native-case-geometry.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';

// Complete CaseZSort51d9d0..51e1e8 and foot selector51e1f0..51e2ea.
// Case references are real owning rings. Each temporary has its original
// normal retirement style; only native exceptions invoke its destructor.
const KNOWN_ADDRESSES = new Set([0x5b7e28, 0x5b88c0, 0x5b92d8]);
const BLOCKED_CASE_Z_STATES = new Set([16, 13, 9, 10, 44, 47, 48]);
// +28's RECT as field0/4/8/c getters over the live left/top/right/bottom (read
// only; callers read each field): a literal, not defineProperties per call.
const rectFields = rect => ({ get field0() { return rect.left; }, get field4() { return rect.top; },
  get field8() { return rect.right; }, get fieldc() { return rect.bottom; } });
export function createNativePetCaseZSort(world) {
  let framePoints, frameConstraints, caseGeometry, casePhases, goalPause, locomotionVirtuals, backgroundPhases, casePosition, spriteHolderQuery, petRestoredAdmission;
  const points = () => framePoints ??= createNativeFramePointVirtuals(world, false);
  const constraints = () => frameConstraints ??= createNativeFrameConstraints(world, points());
  const fail = name => { throw new Error(`Native pet case z-sort requires ${name}.`); };
  const call = (name, ...args) => {
    if (typeof world[name] !== 'function') fail(name);
    const result = world[name](...args); if (result?.then) fail(`synchronous ${name}`); return result;
  };
  const known = table => isNativeBreedVtable(table) || KNOWN_ADDRESSES.has(table?.address);
  const nil = value => value === null || value === 0;
  const low = value => (Number(value) & 255) !== 0;
  const i32 = value => { if (!Number.isInteger(value)) fail('signed DWORD'); return value | 0; };
  const links = createNativeReferenceLink(world), references = createNativePetStartupWorldReferences(world);
  const point = value => ({ field0: i32(value.field0), field4: i32(value.field4) });
  const rectangle = value => ({ field0: i32(value.field0), field4: i32(value.field4), field8: i32(value.field8), fieldc: i32(value.fieldc) });
  function invoke(actor, table, slot, ...args) {
    if(table===NATIVE_CASE_TABLES.root&&world.invokeNativePetCaseVirtual===undefined){
      if(slot===0x28)return rectFields(points().readRect(actor,table));
      if(slot===0x34){const point=points().invoke(actor,table,slot);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
      if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
      if(slot===0x1ac)return (caseGeometry??=createNativeCaseGeometry(world)).update(actor,...args);
      if(slot===0x298)return (casePhases??=createNativeCasePhases(world)).root(actor,table,slot,...args);
    }
    if (known(table)) {
      if(world.invokeNativePetCaseVirtual===undefined){
        if(slot===0x518)return alignToCase(actor,...args);
        if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
        if(slot===0x47c)return (goalPause??=createNativePetGoalPause(world)).child(actor,table,slot,...args);
        if(slot===0x480||slot===0x72c||slot===0x18c)return (locomotionVirtuals??=createNativePetLocomotionVirtuals(world)).invoke(actor,table,slot,...args);
        if(slot===0x2a4)return (backgroundPhases??=createNativeFamilyRoomBackgroundPhases(world)).sound(actor,...args);
        // AlpoSprite::GetGrabbing 420960 is Pet +21c in 5b7e28/5b88c0/5b92d8 (5b8044/5b8adc/5b94f4)
        // and the breed tables; CaseZSort asks it only in state 65.
        if(slot===0x21c)return actor.execution.field3c38;
      }
      if (slot === 0x354) return (casePosition??=createNativePetCasePosition(world)).test(actor, ...args);
      if (slot === 0xec) return constraints().invoke(actor, table, slot, ...args);
      if (slot === 0xf8) {
        const value = constraints().invoke(actor, table, slot, args[1]);
        args[0].field0 = value.x; args[0].field4 = value.y; return args[0];
      }
      if (slot === 0x514) return footPoint(actor, args[0]);
      if (slot === 0x350) return references.shelfHere();
      if (slot === 0x330) {
        const target = args[0]; if (nil(target)) return false;
        const holder = world.invokeNativePetCaseVirtual === undefined ? (spriteHolderQuery??=createNativeSpriteHolderQuery(world)).child(target, target.execution.field0, 0x21c) : invoke(target, target.execution.field0, 0x21c);
        if (world.global66a338 === undefined) fail('global66a338');
        return holder === world.global66a338 || target === world.global66a338;
      }
      if (slot === 0x374 && known(args[0]?.execution?.field0)) return args[0].execution.field32dc;
      if (slot === 0x2b8) return (randomSample(() => call('nextRandom')) >> 2) % 100 < args[0];
      if (slot === 0xe8) return nativePettingModelBall(actor, world, args[0]);
      if (slot === 0x34) {
        const value = points().invoke(actor, table, slot);
        Object.assign(args[0], { field0: value.x, field4: value.y }); return args[0];
      }
      if (slot === 0x28) return rectFields(points().readRect(actor, table));
    }
    return call('invokeNativePetCaseVirtual', actor, table, slot, ...args);
  }
  function footPoint(actor, output) {
    const s = actor.execution, v = (slot, ...args) => invoke(actor, s.field0, slot, ...args);
    const outside = !low(v(0x354, actor, 0));
    const ballPoint = model => {
      const table = s.field0, ball = invoke(actor, table, 0xe8, model);
      return point(invoke(actor, table, 0xf8, {}, ball));
    };
    const first = ballPoint(!outside && low(v(0xec, 8)) ? 8 : 6);
    const second = ballPoint(!outside && low(v(0xec, 16)) ? 9 : 7);
    const angle = i32(v(0x374, actor));
    const chosen = angle >= -64 && angle <= 64
      ? (first.field4 > second.field4 ? first : second)
      : (first.field4 < second.field4 ? first : second);
    Object.assign(output, chosen); return output;
  }
  function withCase(work, base = true, destination = null) {
    const reference = references.caseReference(destination);
    let result;
    try { result = work(reference.fieldc); }
    catch (error) { if (Number.isInteger(error?.nativeCode)) links.destroy(reference, 0); throw error; }
    if (base) { reference.field0 = NATIVE_REFERENCE_LINK_BASE_VTABLE; links.detach(reference); }
    else if (reference.field4 !== reference) {
      reference.field4.field8 = reference.field8; reference.field8.field4 = reference.field4;
    }
    return result;
  }
  // Pet+518,51e2f0..51e405. Only feetY participates; the other three
  // arguments are nevertheless consumed by the original callee (RET16).
  function alignToCase(actor, feetX, feetY, dx, dy) {
    const s = actor.execution, v = (slot, ...args) => invoke(actor, s.field0, slot, ...args);
    const bounds = withCase(target => rectangle(invoke(target, target.execution.field0, 0x28)), false);
    const center = {}; v(0x34, center);
    const delta = (bounds.fieldc - i32(feetY)) | 0;
    const absAngle = () => { const angle = i32(v(0x374, actor)); return angle < 0 ? (-angle) | 0 : angle; };
    const behind = s.field492c === 2 && delta > 0 && absAngle() > 96;
    // The source reloads the side after the first angle callback.
    const inFront = s.field492c === 1 && delta < 0 && absAngle() < 32;
    if (!behind && !inFront) {
      center.field4 = (i32(center.field4) + delta) | 0;
      v(0x38, {}, i32(center.field0), center.field4);
    }
  }
  function handleCaseZSort(actor) {
    const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared CaseZSort actor');
    if(typeof world.getNativePetCaseZSortStackBytes!=='function')fail('getNativePetCaseZSortStackBytes');
    let raw=null,views=null;
    const ensureViews=()=>{
      if(views!==null)return views;
      const bytes=call('getNativePetCaseZSortStackBytes',0x58);if(!(bytes instanceof Uint8Array)||bytes.length!==0x58)fail('exact88-byte automatic frame');
      raw=heap.registerStackStorage(bytes);
      return views=createNativeHeapRecordViews(heap,raw);
    };
    try{handleCaseBody(actor,ensureViews);if(raw!==null)heap.releaseStackStorage(raw);}
    catch(error){
      if(Number.isInteger(error?.nativeCode)){if(raw!==null)heap.releaseStackStorage(raw);}
      else if(raw===null){try{ensureViews();}catch{}}
      throw error;
    }
  }
  function handleCaseBody(actor,ensureViews) {
    const s = actor.execution, v = (slot, ...args) => invoke(actor, s.field0, slot, ...args);
    const cv = (target, slot, ...args) => invoke(target, target.execution.field0, slot, ...args);
    const shell = () => call('getScriptCallbackGlobals', actor);
    s.field4924 = 0;
    const feet = {}; v(0x514, feet);
    const grabbed = withCase(target => low(v(0x330, target)));
    if (grabbed) s.field492c = 0;
    function enabled() {
      if (!low(v(0x350)) || !s.flag4920 || grabbed) return false;
      if (!nil(shell()) && shell().flag2b) return false;
      if (s.flag3e0c || BLOCKED_CASE_Z_STATES.has(s.field3d04)) return false;
      if (s.field3d04 === 65 && !nil(v(0x21c))) return false;
      const host = s.field3b64;
      if (!nil(host) && host.field0 !== NATIVE_AREA_TABLES.root && host.field0 !== NATIVE_AREA_TABLES.crib &&
          !nil(call('castNativeHost', actor, host, 'AlpoSprite'))) return false;
      return true;
    }
    if (enabled()) {
      const rect = withCase(target => rectangle(cv(target, 0x28)));
      const within = feet.field0 > ((rect.field0 - 25) | 0) && feet.field0 < ((rect.field8 + 25) | 0);
      const down = feet.field4 >= ((rect.fieldc - 2) | 0) && s.field3dec <= ((rect.fieldc + 2) | 0);
      const up = feet.field4 <= ((rect.fieldc + 2) | 0) && s.field3dec >= ((rect.fieldc - 2) | 0);
      const crossing = within && (down || up);
      if (s.field492c === 0 && !crossing) {
        if (s.field3df8 !== 0 || s.field3dfc !== 0)
          withCase(target => cv(target, 0x298, {}, s.field3df8, s.field3dfc), false);
        s.field3df8 = 0; s.field3dfc = 0; s.field3e00 = 0;
      } else {
        if (crossing) { s.field4924 = up ? 1 : 2; if (s.field492c === 0) s.field492c = s.field4924; }
        const angle = i32(v(0x374, actor));
        let speed = low(v(0x47c)) || low(v(0x480)) ? 0
          : low(v(0x2b8, 25)) ? 1 : Math.trunc(i32(v(0x72c, actor, 8)) / 50);
        const midpoint = { field0: Math.trunc(((rect.field0 + rect.field8) | 0) / 2), field4: Math.trunc(((rect.field4 + rect.fieldc) | 0) / 2) };
        const area = world.global66a820;
        const floor = world.invokeNativePetCaseAreaVirtual===undefined?(petRestoredAdmission??=createNativePetRestoredAdmission(world)).floor(area,area.field0,midpoint):call('invokeNativePetCaseAreaVirtual', area, area.field0, 0xbc, midpoint);
        if (((rect.fieldc - floor) | 0) < 75) speed = 0;
        const limit = old => Math.min(speed, ((old < 0 ? -old : old) + 1) | 0);
        const clamp = (delta, maximum) => delta > maximum ? maximum : delta < -maximum ? -maximum : delta;
        let dx = clamp((feet.field0 - s.field3de8) | 0, limit(s.field3df8));
        let dy = clamp((feet.field4 - s.field3dec) | 0, limit(s.field3dfc));
        if ((dy > 0 && s.field492c === 1) || (dy < 0 && s.field492c === 2)) dy = 0;
        if ((dx > 0 && angle > 0) || (dx < 0 && angle <= 0)) dx = 0;
        const origin = withCase(target => { const output = {}; cv(target, 0x34, output); return point(output); });
        origin.field0 = (origin.field0 + dx) | 0; origin.field4 = (origin.field4 + dy) | 0;
        withCase(target => cv(target, 0x38, {}, origin.field0, origin.field4));
        // The geometry temporary at automatic+1c is retired in place and then
        // reused as the20-byte sound result (51dea4/51df44).
        const views=ensureViews();
        for(const offset of [0x1c,0x20,0x24,0x28])views.pointers.add(offset);
        withCase(target => cv(target, 0x1ac, 0),true,views.record(0x1c,20));
        if ((dx > 0 || dy > 0) && i32(shell().field368) % 5 === 0) {
          const subtype = v(0x18c, 1), table = s.field0;
          const sample = randomSample(() => call('nextRandom')) >> 2;
          invoke(actor, table, 0x2a4, views.record(0x1c,20), sample % 7 + (subtype === 0 ? 306 : 357), 0, 90, 0, 0);
        }
        v(0x518, feet.field0, feet.field4, dx, dy);
        s.field3df8 = dx; s.field3dfc = dy;
      }
      const current = withCase(target => rectangle(cv(target, 0x28)), false), own = v(0x28);
      const overlap = current.field0 < own.field8 && current.field4 < own.fieldc && current.field8 > own.field0 && current.fieldc > own.field4;
      if (!overlap) s.field492c = 0;
      if (crossing || overlap) {
        let behind = s.field492c === 2;
        if (s.field492c !== 1 && s.field492c !== 2) {
          const currentFeet = point(v(0x514, {}));
          Object.assign(feet, currentFeet); behind = currentFeet.field4 < current.fieldc;
        }
        withCase(target => { links.assign(s.field3b7c, target); s.field3b8c = nil(target) ? -1 : behind ? 0 : 3; }, false);
        s.flag3b78 = 1;
      }
    }
    const currentFeet = v(0x514, {});
    s.field3de8 = i32(currentFeet.field0); s.field3dec = i32(currentFeet.field4);
    const center = v(0x34, {});
    s.field3df0 = i32(center.field0); s.field3df4 = i32(center.field4);
  }
  return { invoke, handleCaseZSort, footPoint, alignToCase, hostServices: { handleCaseZSort } };
}
