import test from 'node:test';
import assert from 'node:assert/strict';

import {nativeRuntimePointerKey,createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeRoomOwnedActors,nativeRoomSwitchDestination} from '../../web/petz/native-room-set-switch.js';

test('equivalent rooms select the other edition’s actual live Area',()=>{
  const current={},other={},family={};
  const rooms=new Map([['Family Room',family],['Circus',other]]);
  for(const mode of ['classic','restored']){
    assert.equal(nativeRoomSwitchDestination('Circus',mode,current,rooms),other);
    assert.equal(nativeRoomSwitchDestination('Family Room',mode,current,rooms),family);
  }
});

test('exclusive rooms fall back to Family Room while shared runtime areas retain identity',()=>{
  const current={},family={},rooms=new Map([['Family Room',family]]);
  for(const name of ['Clothes Closet','Toy Closet','South Seas IslandTrn'])
    assert.equal(nativeRoomSwitchDestination(name,'classic',current,rooms),family);
  for(const name of ['Salon','Fantasy Castle','AsianTemple','Haunted Mansion'])
    assert.equal(nativeRoomSwitchDestination(name,'restored',current,rooms),family);
  for(const name of ['My Playscene','Nursery','Playpen','Desktop'])
    assert.equal(nativeRoomSwitchDestination(name,'restored',current,rooms),current);
});

test('native destructor-owned room toys retain their owners across editions',()=>{
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
  const alloc=()=>heap.hostServices.allocateNativePetConstruction(4);
  const [ownedList,lair,pump,fire,prop,adoption,loose]=Array.from({length:7},alloc);
  heap.writePointer(ownedList,0,lair);
  const areas=new Map([
    ['Family Room',{field0:{module:{container:'Area/Family Room.env'}},field684:1,field680:ownedList,fieldc7c:fire}],
    ['Wild West',{field0:{module:{container:'Area/Wild West.env'}},field21c:prop,fieldca0:pump}]
  ]);
  const owned=nativeRoomOwnedActors(heap,areas,adoption);
  for(const actor of [lair,pump,fire,prop,adoption])assert.ok(owned.has(nativeRuntimePointerKey(actor)));
  assert.equal(owned.has(nativeRuntimePointerKey(loose)),false);
});
