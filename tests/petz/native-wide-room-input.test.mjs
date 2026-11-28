import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {NATIVE_ADOPTION_SPRITE_TABLES} from '../../web/petz/native-adoption-sprite-construction.js';
import {NATIVE_CURSOR_TABLES} from '../../web/petz/native-cursor-construction.js';
import {isWideRoomFixture,wideRoomActorRoot} from '../../web/petz/native-wide-room-fixture.js';
import {enterWideRoomActorInput,projectWideRoomPopupPoint} from '../../web/petz/native-wide-room-input.js';

function scene() {
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 function actor(table, parent=null) {
  const raw=heap.hostServices.allocateNativePetConstruction(0x3ca4);
  const a=createNativeActorStorage(heap,raw);
  a.execution.field0=table;
  a.execution.field140=100; a.execution.field148=200; a.execution.field14c=200;
  a.execution.field3b64=parent?.execution.field3430??null;
  return a;
 }
 return {heap,actor};
}

test('fixtures grow with their ENV, while panel parts share the panel anchor',()=>{
 const {heap,actor}=scene();
 const room=actor({module:{container:'Area/Family Room.env'}});
 const pillow=actor({module:{container:'Toyz/White Pillow.toy'}},room);
 const panel=actor(NATIVE_CASE_TABLES.root),door=actor({},panel);
 assert.equal(isWideRoomFixture(heap.owner(room)),true);
 for(const sprite of [pillow,panel,door,actor(NATIVE_ADOPTION_SPRITE_TABLES.root)])assert.equal(isWideRoomFixture(sprite),false);
 assert.equal(wideRoomActorRoot(pillow),pillow);
 assert.equal(wideRoomActorRoot(heap.owner(door)),panel);
 const hand=actor(NATIVE_CURSOR_TABLES.root),toy=actor({},hand);
 assert.equal(wideRoomActorRoot(toy),toy);
});

test('actor hits and popup share their projection, nested Hosts restore scene travel',()=>{
 const {actor}=scene(),panel=actor(NATIVE_CASE_TABLES.root);
 const fixture=actor({module:{container:'Area/Wild West.env'}});
 const mouse={field2f8:140,field2fc:190,field300:130,field304:174};
 const world={getShlGlobals:()=>mouse,wideRoomForegroundScale:()=>0.5};
 const values=()=>Object.values(mouse);
 const leave=enterWideRoomActorInput(world,panel);
 assert.deepEqual(values(),[131,181,121,165]);
 const childLeave=enterWideRoomActorInput(world,fixture);
 assert.deepEqual(values(),[140,190,130,174]);
 childLeave();
 assert.deepEqual(values(),[131,181,121,165]);
 const bytes=new Uint8Array(8),point=new DataView(bytes.buffer);
 point.setInt32(0,130,true);point.setInt32(4,180,true);
 projectWideRoomPopupPoint(world,panel,bytes);
 assert.deepEqual([point.getInt32(0,true),point.getInt32(4,true)],[140,190]);
 leave();
 assert.deepEqual(values(),[140,190,130,174]);
 assert.equal(enterWideRoomActorInput({wideRoomForegroundScale:()=>1},panel),null);
});
