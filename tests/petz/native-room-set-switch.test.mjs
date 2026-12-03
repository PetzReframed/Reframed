import test from 'node:test';
import assert from 'node:assert/strict';

import {nativeRoomSwitchDestination} from '../../web/petz/native-room-set-switch.js';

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
