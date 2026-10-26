import test from 'node:test';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {verifyNativeOriginalConception} from './native-pet-conception-fixture.js';

test('two authentic saved parents selected Mate generates and durably saves pregnancy',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,companionName:'Jeep',launchDay:{currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()},afterLiveTicks:owners=>verifyNativeOriginalConception(context,owners)}));
