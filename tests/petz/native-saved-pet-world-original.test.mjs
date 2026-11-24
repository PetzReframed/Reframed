import test from 'node:test';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {verifyNativeSaveFilesystem} from './native-pet-save-filesystem-fixture.js';

// The save of the built male cat is admitted, run, saved and reloaded.
test('saved male cat preview runs shared Family Room world frames and retires its actor',context=>runSavedPetWorldOriginal(false,context));
test('saved male cat writable Case command runs '+(process.env.PETZ_SAVED_PET_TICKS??55)+' frames then saves and reloads native owners',context=>runSavedPetWorldOriginal(true,context));
test('live male cat filesystem save retries an actual failed write and reloads compatible fresh owners',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:verifyNativeSaveFilesystem}));
