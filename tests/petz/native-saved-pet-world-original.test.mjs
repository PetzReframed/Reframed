import test from 'node:test';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {verifyNativeSaveFilesystem} from './native-pet-save-filesystem-fixture.js';

// A save the original game wrote (the pinned test male cat) is admitted, run, saved and reloaded (savedPets).
test('original saved Pouncer preview runs shared Family Room world frames and retires its actor',context=>runSavedPetWorldOriginal(false,context,{savedPets:true}));
test('original saved Pouncer writable Case command runs '+(process.env.PETZ_SAVED_PET_TICKS??55)+' frames then saves and reloads native owners',context=>runSavedPetWorldOriginal(true,context,{savedPets:true}));
test('live Pouncer filesystem save retries an actual failed write and reloads compatible fresh owners',context=>runSavedPetWorldOriginal(true,context,{savedPets:true,tickCount:10,afterLiveTicks:verifyNativeSaveFilesystem}));
