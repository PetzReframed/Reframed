import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import { createNativeGoalTokens } from './native-petting-cleanup.js';
import { createNativeRelationshipManager } from './native-relationship-manager.js';
import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeReferenceLink, NATIVE_SPRITE_REFERENCE_LINK_VTABLE } from './native-reference-link.js';
import { createNativeTraitMapping } from './native-trait-mapping.js';

// Personality52f950, Knows5300d0 and DataValue copy4be180. The receiver
// remains the allocator's original24-byte object, including its embedded link.
// time(NULL) and RPCRT4 UuidEqual are synchronous platform services.
// Required when reached: nextUnixTime(null), uuidEqual(aGuid,bGuid,statusOut),
// getNativeNullSprite(), getPersonalityLearningScratch(personality,0x170).
// Scratch is caller-initialized Uint8Array storage, borrowed until return or
// native unwind. Missing host services preserve the reached failure prefix.
// Canonical target virtuals use the shared class query bodies. Explicit
// isPersonalityRelationshipPet(target,target) and getPersonalityRelationshipId
// callbacks retain priority; unknown tables are never assigned a guessed ID.
// Relationship allocation/free use the shared heap construction services.
const fail = detail => { throw new Error(`Native personality startup requires ${detail}.`); };
const object = value => { if (!value || typeof value !== 'object') fail('live record'); return value; };
const nil = value => value === null || value === 0;
const contexts = new WeakMap();
function context(storage) {
  const heap = nativeRuntimeMemoryFor(storage);
  if (!heap) return null;
  if (!contexts.has(storage)) contexts.set(storage, createNativeHeapRecordViews(heap, storage));
  return contexts.get(storage);
}
function read(storage, offset) {
  const c = context(object(storage));
  return c ? nativeRuntimeMemoryFor(storage).readPointer(storage, offset) : storage[`field${offset.toString(16)}`];
}
function view(storage, offset, length, types) {
  const c = context(object(storage));
  return c ? c.record(offset, length, types) : storage[offset / length];
}
function receiver(raw) {
  const c = context(object(raw));
  if (!c) { object(raw.field8); return raw; }
  const body = c.record(0,24), reference = c.record(8,16);
  for (const offset of [8,12,16,20]) c.pointers.add(offset);
  for (const field of ['field0','field4','field14']) {
    if (!Object.hasOwn(raw,field)) Object.defineProperty(raw,field,{configurable:true,
      get:()=>body[field],set:value=>{body[field]=value;}});
  }
  if (!Object.hasOwn(raw,'field8')) Object.defineProperty(raw,'field8',{value:reference,configurable:true});
  return raw;
}
export function copyNativePersonalityDataValue(destination, source) {
  destination.fieldc=source.fieldc;
  destination.flag10=source.flag10; destination.flag11=source.flag11;
  const flag=source.flag12; destination.flag12=flag;
  destination.field0=0x5b6888; destination.field4=source.field4;
  if (flag===0) destination.field8=source.field8;
  destination.field14=0; destination.field18=60;
  const stamp=source.field1c; destination.field0=0x5b68a0; destination.field1c=stamp;
  return destination;
}
export function createNativePersonalityStartup(world) {
  const call=(name,...args)=>{
    if(typeof world?.[name]!=='function')fail(name);
    const result=world[name](...args);
    if(result&&typeof result.then==='function')fail(`synchronous ${name}`);
    return result;
  };
  const links=createNativeReferenceLink(world);
  function construct(raw, argument) {
    const personality=receiver(raw);
    const stamp=call('nextUnixTime',null);
    if(!Number.isInteger(stamp)||stamp < -0x80000000||stamp>0x7fffffff)fail('signed time_t');
    personality.field0=stamp;
    const reference=personality.field8;
    reference.field8=reference; reference.field4=reference; reference.fieldc=null;
    reference.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
    try {
      const target=object(argument).fieldc;
      if(!nil(target)) {
        reference.fieldc=target;
        const displacement=object(object(target).field130).field4;
        if(!Number.isInteger(displacement))fail('reference virtual-base displacement');
        links.link(reference,call('resolveReferenceLinkHead',target,(displacement+0x130)|0));
      }
      const owner=object(personality.field14), info=object(object(owner.execution).field4b64);
      const attitudes=object(info.field5bb84), values=read(attitudes,4);
      const source=view(values,0x140,32,{unsigned:[0x1c]});
      const local=copyNativePersonalityDataValue({},object(source));
      createNativeTraitMapping(owner,world).decay(local);
      if(!Number.isInteger(local.field4))fail('signed DataValue base');
      personality.field4=(local.field4+local.field14+10)|0;
      local.field0=0x5b6888;
      return personality;
    } catch(error) {
      if(Number.isInteger(error?.nativeCode))links.destroy(reference,0);
      throw error;
    }
  }
  function relationships(personality) {
    const owner=object(read(personality,0x14));
    return object(object(object(owner.execution).field4b64).field5bb7c);
  }
  function isPet(target) {
    if(world?.isPersonalityRelationshipPet!==undefined) {
      const value=call('isPersonalityRelationshipPet',target,target);
      if(typeof value==='boolean')return value;
      if(!Number.isInteger(value))fail('virtual26c byte result');
      return (value&255)!==0;
    }
    const table=object(target.execution).field0;
    return (Number(createNativeGoalTargetTypes(world).invoke(target,table,0x26c,target))&255)!==0;
  }
  function identifier(target) {
    if(world?.getPersonalityRelationshipId!==undefined)return call('getPersonalityRelationshipId',target);
    const table=object(target.execution).field0;
    return createNativeGoalTargetTypes(world).invoke(target,table,0x188);
  }
  function guid(target) {
    const state=object(target.execution), heap=nativeRuntimeMemoryFor(state);
    return heap ? heap.bytes(state).subarray(0x39b4,0x39c4) : object(state.field39b4);
  }
  function knows(personality, reference) {
    if(nil(object(reference).fieldc))return false;
    const manager=relationships(personality), heap=nativeRuntimeMemoryFor(manager);
    const count=()=>{
      const value=heap ? new DataView(heap.bytes(manager).buffer,heap.bytes(manager).byteOffset).getInt32(0x10,true) : manager.field10;
      if(!Number.isInteger(value))fail('signed relationship row count');
      return value;
    };
    for(let index=0;index<count();index++) {
      if(isPet(object(reference.fieldc))) {
        const rows=read(manager,0xc), c=context(rows);
        const identity=c ? c.backing.subarray(index*36+16,index*36+32) : object(rows[index]).field10;
        const equal=call('uuidEqual',guid(object(reference.fieldc)),identity,{});
        if(!Number.isInteger(equal))fail('UuidEqual integer result');
        if(equal!==0)return true;
      } else {
        const rows=read(manager,0xc), row=view(rows,index*36,36,{words:[0x20]});
        const id=row.field20;
        if((identifier(object(reference.fieldc))&0xffff)===(id&0xffff))return true;
      }
    }
    return false;
  }
  function equal(first,second) {
    const result=call('uuidEqual',first,second,{});
    if(!Number.isInteger(result))fail('UuidEqual integer result');
    return result!==0;
  }
  function learn(personality,reference) {
    if(nil(object(reference).fieldc))return;
    const nullSprite=call('getNativeNullSprite');
    if(reference.fieldc===nullSprite)return;
    if(knows(personality,reference))return;
    const heap=nativeRuntimeMemoryFor(personality);
    if(!heap)fail('shared Personality heap for learning frame');
    const scratch=call('getPersonalityLearningScratch',personality,0x170);
    if(!(scratch instanceof Uint8Array)||scratch.length!==0x170)fail('0x170-byte learning scratch');
    heap.registerStackStorage(scratch);
    const c=createNativeHeapRecordViews(heap,scratch),token=c.record(0,0x140),plan=c.record(0x40,0xf4);
    c.embed(token,'field40',plan);
    function embedded(owner,key,offset) {
      const ref=c.record(offset,16);c.embed(owner,key,ref);
      for(let i=0;i<16;i+=4)c.pointers.add(offset+i);
      return ref;
    }
    for(const offset of [8,0x18])embedded(token,`field${offset.toString(16)}`,offset);
    for(const offset of [8,0x18,0xc0,0xd0,0xe4])embedded(plan,`field${offset.toString(16)}`,0x40+offset);
    let outgoing=[];
    function copy(source,offset) {
      const ref=c.record(offset,16);
      for(let i=0;i<16;i+=4)c.pointers.add(offset+i);
      ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
      outgoing.push(ref);links.assign(ref,source.fieldc);return ref;
    }
    function retire(ref) {
      if(ref.field4!==ref) {ref.field4.field8=ref.field8;ref.field8.field4=ref.field4;}
    }
    function destroyToken() {
      token.field0={address:0x5b8830};plan.field0={address:0x5b8824};
      plan.fielde4.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.destroy(plan.fielde4,0);
      plan.fieldd0.field0={address:0x5b5a3c};links.destroy(plan.fieldd0,0);
      links.destroy(plan.fieldc0,0);
      plan.field0={address:0x5b87c8};plan.field18.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;
      links.destroy(plan.field18,0);links.destroy(plan.field8,0);
      retire(token.field18);retire(token.field8);
    }
    let constructed=false;
    try {
      const owner=copy(receiver(personality).field8,0x140),target=copy(reference,0x150);
      outgoing=[];
      createNativeGoalTokens(read(personality,0x14),world).constructParameterizedGoal(token,-1,0,target,owner,-1,-1,-1);
      constructed=true;
      const argument=copy(reference,0x160);
      const manager=relationships(personality);outgoing=[];
      createNativeRelationshipManager(world).add(manager,argument,20000,0,{isPet,identifier,guid,equal});
      destroyToken();heap.releaseStackStorage(scratch);
    } catch(error) {
      if(Number.isInteger(error?.nativeCode)) {
        for(const ref of outgoing.reverse())links.destroy(ref,0);
        if(constructed)destroyToken();
        heap.releaseStackStorage(scratch);
      }
      throw error;
    }
  }
  // 52fa60 destroys only the embedded reference; the owner pointer and
  // timestamp survive. The caller owns release of the24-byte allocation.
  function destroy(raw) { links.destroy(receiver(raw).field8, 0); }
  return {construct,destroy,knows,relationships,learn};
}

