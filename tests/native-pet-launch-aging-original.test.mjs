import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {fixturePetPath} from './native-fixture-pets.js';
import {inspectPetState} from '../../Petz5OnlineEditor/web/pet-save.js';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {nativePetzInfoTraits} from '../web/native-petz-info-storage.js';
test('original Pouncer ages through actual next-day option comparison and registry normalization',context=>{
 const original=new Uint8Array(fs.readFileSync(fixturePetPath('Pouncer')));
 // Pin 2026-11-01: the original's new-day launch that morning aged the saved 27 to 33 (+6 above 12) before the re-save.
 assert.equal(inspectPetState(original).biorhythms[8].value,33);
 const currentMilliseconds=new Date(2026,9,26,12).getTime(),previousMilliseconds=new Date(2026,9,25,12).getTime();
 return runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,launchDay:{currentMilliseconds,previousMilliseconds},afterLiveTicks:async({world,actor})=>{
  assert.equal(world.getShell().flag364,1);assert.equal(nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[8].field4,39);
  context.diagnostic('Original saved age33 -> native next-day age39; actual option read/write and registry normalization, no biological field writes.');
 }});
});
