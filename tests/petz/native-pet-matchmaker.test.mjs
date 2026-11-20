import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePetMatchmaker } from '../../web/petz/native-pet-matchmaker.js';
function fixture() {
  const traits=Array.from({length:22},()=>({field4:0,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0}));
  const age={field0:{address:0x5a95bc},field4:30};
  const info={field5bbcc:1234567,field9b0:{field0:Array(8).concat(age)},field5bb84:{field4:traits},
    field5bbdc:{field0:[],field4:0},field5bbe8:{field4:0},flag5bbb1:0,field5bb90:null};
  const actor={execution:{field0:{address:0x5b7e28},field4b64:info,field3ac8:0,
    field39b4:1,field39b8:2,field39bc:3,field39c0:4}};
  actor.execution.field3d44={field14:actor};
  const times=[],world={nextUnixTime:()=>{times.push(1);return 86400*5;}};
  return {actor,info,age,traits,world,times,api:createNativePetMatchmaker(actor,world)};
}
test('Matchmaker decimal encoding uses seed remainder, species, mature age and native fertility',()=>{
  const f=fixture();f.traits[18].field4=100;
  assert.equal(f.api.compute(),1010234567);
  f.actor.execution.field3ac8=1;assert.equal(f.api.compute(),1011234567);
  f.age.field4=29;assert.equal(f.api.compute(),1001234567);
  f.info.field5bb90={};assert.equal(f.api.compute(),1234567);
  f.info.field5bbcc=-17;assert.equal(f.api.compute(),999983);
});
test('recent mating deliberately excludes the same GUID and uses the last24byte history row',()=>{
  const f=fixture();f.traits[19].field4=100;
  const storage=new Uint8Array(48),data=new DataView(storage.buffer);
  [1,2,3,4,0,0,1,2,3,4,0,0].forEach((word,index)=>data.setInt32(index*4,word,true));
  f.info.field5bbdc={field0:storage,field4:2};assert.equal(f.api.recentlyMated(f.actor),false);
  data.setInt32(24,99,true);assert.equal(f.api.recentlyMated(f.actor),true);
  assert.equal(f.api.compute(),110234567);assert.equal(f.times.length,0);
});
test('recent-mate day threshold is strict and timestamp is snapshotted before clock callback',()=>{
  const f=fixture();f.traits[19].field4=5;
  const row={field0:99,field4:2,field8:3,fieldc:4,field10:1,field14:0};
  f.info.field5bbdc={field0:[row],field4:1};
  assert.equal(f.api.recentlyMated(f.actor),true);
  row.field10=0;assert.equal(f.api.recentlyMated(f.actor),false);
  f.world.nextUnixTime=()=>{row.field10=86400*5;return 86400*5;};
  assert.equal(f.api.recentlyMated(f.actor),false);
});
test('fertility retains sterile flag, exact100 branch and strict litter count',()=>{
  const f=fixture();f.traits[18].field4=2;f.info.field5bbe8.field4=2;
  assert.equal(f.api.canBreed(),false);f.info.field5bbe8.field4=1;assert.equal(f.api.canBreed(),true);
  f.info.flag5bbb1=1;assert.equal(f.api.canBreed(),false);
  f.info.flag5bbb1=0;f.traits[18].field4=100;f.info.field5bbe8=null;
  assert.equal(f.api.canBreed(),true);
});
test('compute captures seed before callbacks but reads pregnancy after final callback',()=>{
  const f=fixture(),calls=[];
  f.world.getPetStartupMatchmakerSpecies=()=>{calls.push('species');f.info.field5bbcc=42;return 1;};
  f.world.isPetStartupMatchmakerMature=()=>{calls.push('age');return 256;};
  f.world.isPetStartupRecentlyMated=()=>{calls.push('mate');return 257;};
  f.world.canPetStartupBreed=()=>{calls.push('fertility');f.info.field5bb90={};return true;};
  assert.equal(f.api.compute(),101234567);assert.deepEqual(calls,['species','age','mate','fertility']);
});
test('trait value is the signed native sum and missing/concrete dependencies stay explicit',()=>{
  const f=fixture();f.traits[18].field4=-1;f.info.field5bbe8.field4=-2;
  assert.equal(f.api.canBreed(),true);
  f.actor.execution.field0={module:{},rva:100};assert.throws(()=>f.api.compute(),/concrete actor virtual/);
  f.world.getPetStartupMatchmakerSpecies=()=>Promise.resolve(0);
  assert.throws(()=>f.api.compute(),/synchronous/);
});
