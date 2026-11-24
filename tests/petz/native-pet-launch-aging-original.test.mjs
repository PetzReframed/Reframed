import test from 'node:test';import assert from 'node:assert/strict';
import {inspectPetState} from '../../../Petz5OnlineEditor/web/pet-save.js';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
// The test male cat, adopted through the port's code at age 33 (native-built-pet-fixture.js); no saved pet file is read.
test('a built cat ages through actual next-day option comparison and registry normalization',context=>{
 const currentMilliseconds=new Date(2026,9,26,12).getTime(),previousMilliseconds=new Date(2026,9,25,12).getTime();
 return runSavedPetWorldOriginal(true,context,{primaryPet:BUILT_PETS.maleCat,tickCount:10,familyMode:2,launchDay:{currentMilliseconds,previousMilliseconds},afterLiveTicks:async({world,actor,original})=>{
  assert.equal(inspectPetState(original).biorhythms[8].value,33);
  assert.equal(world.getShell().flag364,1);assert.equal(nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[8].field4,39);
  context.diagnostic('Saved age33 -> native next-day age39; actual option read/write and registry normalization, no biological field writes.');
 }});
});
