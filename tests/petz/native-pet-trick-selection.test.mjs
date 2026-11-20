import test from "node:test";
import assert from "node:assert/strict";
import { createNativePetTrickSelection, NATIVE_STARTUP_TRICK_TABLES } from "../../web/petz/native-pet-trick-selection.js";
function fixture() {
  const traits = Array.from({length:9}, () => ({field0:{address:0x5a95bc},field4:30}));
  const actor = { execution: { field0:{address:0x5b7e28}, flag3e14:0, field3ac8:1,
    field4b64:{field9b0:{field0:traits}} } };
  const shell={field274:0}, events=[];
  const world={getScriptCallbackGlobals:()=>shell, nextRandom:()=>{events.push("rng");return 0;}};
  return {actor,traits,shell,events,world,api:createNativePetTrickSelection(actor,world)};
}
test("all fifteen native gesture tables retain selection stride and singleton RNG suppression",()=>{
  const groups=[[0x652000,0x652050,0x652170,0x6521e8,0x652268],
    [0x652028,0x652090,0x6521c0,0x652228,0x6522a8],
    [0x6522e8,0x652300,0x652368,0x6523a8,0x6523e8]];
  for(let group=0;group<3;group++)for(let gesture=0;gesture<5;gesture++){
    const f=fixture();
    if(group===1){f.shell.field274=1;f.world.getPetStartupYoungAge=()=>1;
      f.world.mapPetStartupTraitToRange=(actor,channel,min,max)=>{assert.deepEqual([channel,min,max],[5,25,75]);return 50;};
      f.world.petStartupChance=()=>true;}
    if(group===2)f.actor.execution.field3ac8=7;
    const rows=NATIVE_STARTUP_TRICK_TABLES.get(groups[group][gesture]);
    for(let index=0;index<rows.length;index++){
      let calls=0;f.world.nextRandom=()=>{calls++;return index*4;};
      const selected=f.api.select(gesture);
      assert.equal(selected,rows[index]); assert.equal(selected.address,groups[group][gesture]+20*index);
      assert.equal(calls,rows.length===1?0:1);
    }
  }
});
test("invalid unsigned gestures still evaluate the advanced guards before returning null",()=>{
  const f=fixture();f.shell.field274=1;f.world.getPetStartupYoungAge=()=>1;
  f.world.mapPetStartupTraitToRange=()=>{f.events.push("trait");return 75;};
  f.world.petStartupChance=()=>{f.events.push("chance");return true;};
  assert.equal(f.api.select(-1),null);assert.deepEqual(f.events,["trait","chance"]);
});
test("young-age eligibility rereads the trait, captures PetzInfo, and preserves inverted transitional chance",()=>{
  const f=fixture();let values=[12,21];
  const old=f.actor.execution.field4b64;
  f.world.getPetLnzAgeTrait=(actor,trait)=>{
    assert.equal(trait,old.field9b0.field0[8]);
    actor.execution.field4b64={field9b0:{field0:[]}};return values.shift();
  };
  f.world.nextRandom=()=>196;assert.equal(f.api.youngAge(),0); //49 <50
  f.actor.execution.field4b64=old;values=[12,21];f.world.nextRandom=()=>200;
  assert.equal(f.api.youngAge(),1);
  f.actor.execution.field4b64=old;values=[12,11];f.world.nextRandom=()=>assert.fail("no draw below12 on second read");
  assert.equal(f.api.youngAge(),1);
});
test("guard short circuit avoids trait mapping and keeps original random draw order",()=>{
  const f=fixture();f.shell.field274=1;f.traits[8].field4=11;
  assert.equal(f.api.select(0).field4,560);assert.deepEqual(f.events,["rng"]);
  f.events.length=0;f.traits[8].field4=30;
  assert.throws(()=>f.api.select(0),/live Personality owner/);assert.deepEqual(f.events,[]);
  f.world.mapPetStartupTraitToRange=()=>50;
  let samples=[196,4];f.world.nextRandom=()=>samples.shift();
  assert.equal(f.api.select(0).field0,105);assert.equal(samples.length,0);
});
test("chance dispatch retains the table captured before the trait-mapping callback",()=>{
  const f=fixture();f.shell.field274=1;
  f.world.mapPetStartupTraitToRange=()=>{f.actor.execution.field0={address:123};return 100;};
  f.world.getPetStartupTrickSpecies=()=>1;
  assert.equal(f.api.select(0).address,0x652028);
});
