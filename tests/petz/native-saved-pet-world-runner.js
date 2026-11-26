import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {runNativeSavedPetWorldFixture} from './native-saved-pet-world-fixture.js';
import {BUILT_PETS,buildNativePet,nativeSavedPetWorldSource,nativeSavedPetWorldPython} from './native-built-pet-fixture.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';

// The game's window (Shell +540) as production makes it, for the createWindowHandle option: a window of the message
// platform (web/petz/browser-message-platform.js), whose host services the world takes. These worlds update outside
// PetzApp::DoDrawFrame (402f30), so a pet that earns the Happy Pet Certificate there posts 0x865 to this window
// (PetSprite::RunUpdate 4d2eaa..4d2f12) instead of queuing request 12; the original's PetzApp::DoWndProc (403590)
// answers it with dialog 235 (40a750). No message loop runs here, so the message stays queued and no dialog opens.
export function createNativeShellMessageWindow({world,heap}){
 const messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:()=>({}),cancel:()=>{}});
 Object.assign(world,messages.hostServices);
 return messages.createWindow(()=>{throw Error('No message is dispatched in the saved-pet world.');});
}

// Shared by the saved-pet behaviour tests. Each pet is adopted through port code first and enters this world from
// its own saved bytes, so no saved .pet file is read: primaryPet and companionPet are buildNativePet specs, the test
// pets by role (BUILT_PETS.maleDog) or a role's spec with other choices; primaryPet may also be a pet buildNativePet
// has made, such as a home's second pet, whose ID is not the first. Without primaryPet the pet is the male cat
// (BUILT_PETS.maleCat). A built companion is adopted into the built primary's home, so the two have different IDs.
// A companion given as bytes (companionSavedBytes) is used as given, under the name companionName (its file's).
export async function runSavedPetWorldOriginal(writable,context,{tickCount=Number(process.env.PETZ_SAVED_PET_TICKS??55),afterLiveTicks=null,beforeCompanionAdmission=null,familyMode=1,launchDay=null,companionName=null,companionSavedBytes=null,companionSavedStat=null,createWindowHandle=null,displaySize=null,companionBreed='Siamese',companionDefinitionPath='\\Resource\\Catz\\Siamese.cat',mice=false,missingTextures=null,primaryPet=null,companionPet=null}={}){
 const root=fileURLToPath(new URL('../..',import.meta.url));
 primaryPet??=BUILT_PETS.maleCat;assert.ok(companionName===null||(companionSavedBytes&&companionSavedStat),'a built pet is primaryPet or companionPet; a companion given by name comes with its bytes and saved time');
 if(!existsSync(nativeSavedPetWorldPython)||!existsSync(`${root}/resources/petz/index.json`)){context.skip('Imported originals, project Python required');return;}
 const primary=primaryPet.bytes?primaryPet:await buildNativePet(primaryPet),built=companionPet?await buildNativePet(companionPet,primary):null;
 if(built){companionName=built.name;companionBreed=built.breed;companionDefinitionPath=built.definitionPath;companionSavedBytes??=built.bytes;companionSavedStat??=built.stat;}
 assert.ok(companionSavedBytes===null||(companionName!==null&&companionSavedBytes instanceof Uint8Array));
 const source=nativeSavedPetWorldSource({companion:companionName?companionBreed:null,primary:primary.breed,mice}),original=primary.bytes.slice();
 const companion=companionName?{name:companionName,bytes:companionSavedBytes.slice(),definitionPath:companionDefinitionPath,stat:companionSavedStat}:null;
 const audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 const editorUrl=new URL('../../web/petz/pet-save.js',import.meta.url);let inspectSavedBytes=null;
 if(writable&&existsSync(editorUrl)){const editor=await import(editorUrl.href);inspectSavedBytes=bytes=>{const old=editor.inspectPetHeader(original),saved=editor.inspectPetHeader(bytes);for(const key of['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(saved[key],old[key]);assert.equal(editor.inspectPetAppearance(bytes).payloadChecksumVerified,true);editor.inspectPetBehavior(bytes);editor.inspectPetAssociations(bytes);};}
 await runNativeSavedPetWorldFixture({source,pigsBunnies:primary.pigsBunnies===true,petName:primary.name,...(primary.definitionPath?{definitionPath:primary.definitionPath}:{}),savedBytes:original,savedStat:primary.stat,audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),writable,inspectSavedBytes,tickCount,afterLiveTicks,beforeCompanionAdmission,familyMode,launchDay,companion,createWindowHandle,displaySize,mice,missingTextures});
}
