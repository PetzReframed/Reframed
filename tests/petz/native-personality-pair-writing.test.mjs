import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePersonalityPairWriting} from '../../web/petz/native-personality-pair-writing.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {savedPetForPetz4} from '../../web/petz/browser-export-target.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeRelationshipManager} from '../../web/petz/native-relationship-manager.js';
import {lookupSpriteAffinity} from '../../web/petz/sprite-relationships.js';
import {authoredCurrentSave, setupAuthoredSave} from './native-authored-save-fixture.mjs';
import {readPeerRelationships} from './native-two-pet-relationships.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),alloc=heap.hostServices.allocateNativePetConstruction,personality=alloc(24),manager=alloc(72),actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),frames=[];manager.fill(0);actor.execution.field4b64={field5bb7c:manager};heap.writePointer(personality,20,actor);const world={...heap.hostServices,getNativePersonalityPairWriteStackBytes:n=>{frames.push(n);return new Uint8Array(n).fill(0xa5);},uuidEqual:(a,b)=>Number(a.every((x,i)=>x===b[i]))};const get=o=>new DataView(manager.buffer).getInt32(o,true),put=(o,v)=>new DataView(manager.buffer).setInt32(o,v,true),rows=()=>heap.readPointer(manager,60),row=i=>heap.bytes(rows(),i*36,36),word=(r,o)=>new DataView(r.buffer,r.byteOffset,r.byteLength).getInt32(o,true);return{heap,alloc,personality,manager,actor,world,frames,get,put,rows,row,word,set:(guid,pair)=>createNativePersonalityPairWriting(world).set(personality,guid,pair)};}
const guid=n=>new Uint8Array(16).fill(n);
test('append constructs real36-byte tail rows and preserves both pairs, GUIDs and flags across growth',()=>{const f=fixture();for(let i=1;i<=5;i++){f.set(guid(i),{field0:i*10,field4:-i});assert.equal(f.get(64),i);assert.equal(f.get(68),[1,2,4,4,8][i-1]);for(let j=0;j<i;j++){const r=f.row(j);assert.deepEqual(r.slice(0,16),guid(j+1));assert.deepEqual([16,20,24,28].map(o=>f.word(r,o)),[(j+1)*10,-j-1,1,0]);assert.deepEqual([...r.slice(32)],[0,0,0,0]);}assert.equal(f.heap.stackDiagnostics().frames,0);}assert.ok(f.frames.includes(36)&&f.frames.includes(8));});
test('existing first match writes only selected pair and streams aliasing source reads',()=>{const f=fixture();f.set(guid(1),{field0:3,field4:4});const r=f.row(0),v=new DataView(r.buffer,r.byteOffset);r[32]=255;f.set(guid(1),{field0:7,field4:8});assert.deepEqual([16,20,24,28].map(o=>f.word(r,o)),[3,4,7,8]);r[32]=0;const alias={get field0(){return 99;},get field4(){assert.equal(v.getInt32(16,true),99);return -99;}};f.set(guid(1),alias);assert.equal(f.get(64),1);assert.equal(v.getInt32(20,true),-99);assert.equal(v.getInt32(24,true),7);});
test('new values are captured before allocation; capacity then pointer then count publication',()=>{const f=fixture(),g=guid(1),pair={field0:12,field4:34},alloc=f.world.allocateNativePetConstruction;f.world.allocateNativePetConstruction=n=>{assert.equal(f.get(68),1);assert.equal(f.get(64),0);assert.equal(f.rows(),null);g.fill(9);pair.field0=90;pair.field4=91;return alloc(n);};f.set(g,pair);assert.deepEqual(f.row(0).slice(0,16),guid(1));assert.deepEqual([16,20].map(o=>f.word(f.row(0),o)),[12,34]);assert.deepEqual(f.frames,[36,8,8]);});
test('growth copies only33 live bytes, zeros padding and frees the old vector after publishing replacement',()=>{const f=fixture();f.set(guid(1),{field0:5,field4:6});const old=f.rows(),r=f.row(0);r[32]=3;r.fill(99,33);new DataView(r.buffer,r.byteOffset).setInt32(24,-88,true);const free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{assert.equal(p,old);assert.notEqual(f.rows(),old);assert.equal(f.get(64),1);assert.equal(f.get(68),2);assert.equal(f.row(0)[32],3);assert.equal(f.word(f.row(0),24),-88);free(p);};f.set(guid(2),{field0:7,field4:8});assert.deepEqual([...f.row(0).slice(33)],[0,0,0]);assert.throws(()=>f.heap.bytes(old),/freed/);});
test('allocator failure preserves native capacity prefix, old pointer/count and exception frames',()=>{for(const native of [true,false]){const f=fixture();f.set(guid(1),{field0:2,field4:3});const old=f.rows(),before=f.row(0).slice(),error=Object.assign(Error('allocation'),native?{nativeCode:7}:{});f.world.allocateNativePetConstruction=()=>{throw error;};assert.throws(()=>f.set(guid(2),{field0:4,field4:5}),e=>e===error);assert.equal(f.get(68),2);assert.equal(f.get(64),1);assert.equal(f.rows(),old);assert.deepEqual(f.row(0),before);assert.equal(f.heap.stackDiagnostics().frames,native?0:2);}});
test('UUID callback can replace vector and count; match reloads live pointer and active flag',()=>{const f=fixture();f.set(guid(1),{field0:1,field4:2});const original=f.rows(),replacement=f.alloc(36);replacement.set(f.row(0));replacement[32]=1;f.world.uuidEqual=(a,b)=>{assert.deepEqual(b,guid(1));f.heap.writePointer(f.manager,60,replacement);return 1;};f.set(guid(1),{field0:10,field4:11});assert.equal(f.word(f.row(0),24),10);assert.equal(f.word(f.heap.bytes(original),24),1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native free failure keeps replacement vector with copied rows but does not append or increment count',()=>{const f=fixture();f.set(guid(1),{field0:11,field4:22});const old=f.rows(),error=Object.assign(Error('free'),{nativeCode:9});f.world.freeNativePetConstruction=()=>{throw error;};assert.throws(()=>f.set(guid(2),{field0:33,field4:44}),e=>e===error);assert.notEqual(f.rows(),old);assert.equal(f.get(64),1);assert.equal(f.get(68),2);assert.equal(f.word(f.row(0),16),11);assert.equal(f.heap.bytes(old).length,36);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('UUID failure preserves vector and count and native exception releases automatic storage',()=>{const f=fixture();f.set(guid(1),{field0:1,field4:2});const old=f.rows(),error=Object.assign(Error('uuid'),{nativeCode:10});f.world.uuidEqual=()=>{throw error;};assert.throws(()=>f.set(guid(2),{field0:3,field4:4}),e=>e===error);assert.equal(f.get(64),1);assert.equal(f.rows(),old);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('temporary pair enables only existing row and clear preserves both stored pairs',()=>{const f=fixture(),api=createNativePersonalityPairWriting(f.world);f.set(guid(1),{field0:1,field4:2});const before=f.heap.diagnostics();api.setTemporary(f.personality,guid(2),{field0:9,field4:10});assert.equal(f.get(64),1);assert.equal(f.row(0)[32],0);api.setTemporary(f.personality,guid(1),{field0:7,field4:8});assert.deepEqual([16,20,24,28].map(o=>f.word(f.row(0),o)),[1,2,7,8]);assert.equal(f.row(0)[32],1);api.clearTemporary(f.personality,guid(1));assert.equal(f.row(0)[32],0);assert.deepEqual([16,20,24,28].map(o=>f.word(f.row(0),o)),[1,2,7,8]);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('temporary match reloads vector and writes enabled flag before pair reads',()=>{const f=fixture(),api=createNativePersonalityPairWriting(f.world);f.set(guid(1),{field0:1,field4:2});const old=f.rows(),replacement=f.alloc(36);replacement.set(f.row(0));f.world.uuidEqual=(a,b,status)=>{assert.equal(f.heap.readPointer(status,0),a);new DataView(status.buffer,status.byteOffset,4).setInt32(0,0,true);f.heap.writePointer(f.manager,60,replacement);return 1;};api.setTemporary(f.personality,guid(1),{get field0(){assert.equal(f.row(0)[32],1);return 11;},get field4(){assert.equal(f.word(f.row(0),24),11);return 12;}});assert.equal(f.word(f.row(0),28),12);assert.equal(f.heap.bytes(old)[32],0);});
test('temporary scan reloads count, captures identity despite argument status writes and retains failure prefix',()=>{const f=fixture(),api=createNativePersonalityPairWriting(f.world);f.set(guid(1),{field0:1,field4:2});f.set(guid(2),{field0:3,field4:4});const identity=guid(2);let calls=0;f.world.uuidEqual=(a,b,status)=>{assert.equal(a,identity);new DataView(status.buffer,status.byteOffset,4).setInt32(0,99,true);calls++;if(calls===1){f.put(64,1);return 0;}return 1;};api.setTemporary(f.personality,identity,{field0:7,field4:8});assert.equal(calls,1);assert.equal(f.row(1)[32],0);const error={nativeCode:1};f.world.uuidEqual=()=>1;assert.throws(()=>api.setTemporary(f.personality,identity,{get field0(){throw error;}}),e=>e===error);assert.equal(f.row(0)[32],1);assert.equal(f.word(f.row(0),24),1);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('authored Petz 4 download preserves both peers with the same class ID and their saved affinities', () => {
  const first = {id: 1001, guid: guid(7)}, second = {id: 1001, guid: guid(8)};
  const equal = (a, b) => a.every((byte, i) => byte === b[i]);
  const guidHex = bytes => Buffer.from(bytes).toString('hex');
  const dispatch = {isPet: () => true, identifier: peer => peer.id, guid: peer => peer.guid, equal};
  function pairs({world, info}) {
    world.getNativePersonalityPairWriteStackBytes = size => new Uint8Array(size);
    world.uuidEqual = (a, b) => Number(equal(a, b));
    return {api: createNativePersonalityPairWriting(world), personality: {field14: {execution: {field4b64: info}}}};
  }
  function serialize({world, info}) {
    const output = createNativePetSaveOutput();
    createNativePetSaveWriting(world).writeRelationships(info.field5bb7c, output);
    return output.copyBytes();
  }
  function assertPeers({heap, info}) {
    const manager = info.field5bb7c;
    assert.deepEqual(readPeerRelationships(heap, manager, first.id, first.guid), [
      {category: 21, value: 5}, {category: 22, value: -4},
    ]);
    assert.deepEqual(readPeerRelationships(heap, manager, second.id, second.guid), [{category: 21, value: 70}]);
  }
  function affinities({heap, info}) {
    const owner = info.field5bb7c, words = heap.bytes(owner);
    const count = new DataView(words.buffer, words.byteOffset, words.byteLength).getInt32(64, true);
    const vector = heap.readPointer(owner, 60);
    return Array.from({length: count}, (_, index) => {
      const bytes = heap.bytes(vector, index * 36, 36), row = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      return {guidHex: guidHex(bytes.subarray(0, 16)), field10: row.getInt32(16, true), field14: row.getInt32(20, true),
        field18: row.getInt32(24, true), field1c: row.getInt32(28, true), flag20: row.getUint8(32)};
    });
  }

  const source = setupAuthoredSave(authoredCurrentSave(undefined, {breed: 'Calico'}));
  assert.equal(source.read(false), true);
  const relationships = createNativeRelationshipManager(source.world);
  for (const [peer, category, value] of [[first, 21, 2], [second, 21, 70], [first, 22, -4], [first, 21, 3]]) {
    const reference = constructNativeSpriteReference({});
    reference.fieldc = peer;
    relationships.add(source.info.field5bb7c, reference, category, value, dispatch);
  }
  const {api, personality} = pairs(source);
  api.set(personality, first.guid, {field0: 2, field4: -9});
  api.set(personality, second.guid, {field0: 1, field4: 21});
  api.setTemporary(personality, first.guid, {field0: 3, field4: 18});
  const savedRelationships = serialize(source);
  const current = createNativePetSaveFraming(source.world).frame(source.header, source.info);
  assert.equal(current.success, true);
  const before = current.bytes.slice(), {bytes, lost, ignored} = savedPetForPetz4(current.bytes);
  assert.deepEqual(lost, ['scores']);
  assert.deepEqual(ignored, []);

  const imported = setupAuthoredSave(bytes);
  assert.equal(imported.read(false), true);
  assert.equal(imported.input.position, bytes.length);
  assert.equal(imported.world.global66aa28, 0xacb0002);
  assert.deepEqual(serialize(imported), savedRelationships);
  assertPeers(imported);
  const saved = affinities(imported);
  assert.deepEqual(lookupSpriteAffinity(saved, guidHex(first.guid)), {found: true, index: 0, type: 3, modifier: 18, temporary: true});
  assert.deepEqual(lookupSpriteAffinity(saved, guidHex(second.guid)), {found: true, index: 1, type: 1, modifier: 21, temporary: false});

  const restored = pairs(imported);
  restored.api.clearTemporary(restored.personality, first.guid);
  const next = createNativePetSaveFraming(imported.world).frame(imported.header, imported.info);
  assert.equal(next.success, true);
  const reopened = setupAuthoredSave(next.bytes);
  assert.equal(reopened.read(false), true);
  assert.equal(reopened.world.global66aa28, 0xacb0003);
  assertPeers(reopened);
  const final = affinities(reopened);
  assert.deepEqual(final, [{...saved[0], flag20: 0}, saved[1]]);
  assert.deepEqual(lookupSpriteAffinity(final, guidHex(first.guid)), {found: true, index: 0, type: 2, modifier: -9, temporary: false});
  assert.deepEqual(current.bytes, before);
  reopened.retire();
  imported.retire();
  source.retire();
});
