import test from 'node:test';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {verifyNativeOriginalConception} from './native-pet-conception-fixture.js';

test('the built test cat pair: selected Mate generates and durably saves pregnancy',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,companionPet:BUILT_PETS.femaleCat,launchDay:{currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()},afterLiveTicks:owners=>verifyNativeOriginalConception(context,owners)}));
