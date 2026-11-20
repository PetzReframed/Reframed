import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {fixturePetPath,fixturePetBytes,fixturePetSavedStat} from './native-fixture-pets.js';
import {runNativeSavedPetWorldFixture} from './native-saved-pet-world-fixture.js';
import {BUILT_PETS,buildNativePet,nativeSavedPetWorldSource,nativeSavedPetWorldPython} from './native-built-pet-fixture.js';

// Shared by the saved-pet behaviour tests. Each pet is adopted through port code first and enters this world from
// its own saved bytes, so no saved .pet file is read: primaryPet and companionPet are buildNativePet specs (primaryPet
// may also be a pet buildNativePet has made, such as a home's second pet, whose ID is not the first), and
// without them primaryName and companionName pick the matching BUILT_PETS spec. A built companion is adopted into
// the built primary's home, so the two have different IDs. A companion given as bytes (companionSavedBytes) is
// used as given. savedPets: the named pets are read from the pinned fixture folder instead, for tests of saves
// the original game wrote.
export async function runSavedPetWorldOriginal(writable,context,{tickCount=Number(process.env.PETZ_SAVED_PET_TICKS??55),afterLiveTicks=null,beforeCompanionAdmission=null,familyMode=1,launchDay=null,companionName=null,companionSavedBytes=null,companionSavedStat=null,createWindowHandle=null,displaySize=null,primaryName='Pouncer',primaryBreed=null,primaryDefinitionPath=null,companionBreed='Siamese',companionDefinitionPath='\\Resource\\Catz\\Siamese.cat',mice=false,missingTextures=null,primaryPet=null,companionPet=null,savedPets=false}={}){
 const root=fileURLToPath(new URL('../..',import.meta.url));
 if(!savedPets){primaryPet??=BUILT_PETS[primaryName];if(companionName&&!companionSavedBytes)companionPet??=BUILT_PETS[companionName];assert.ok(primaryPet&&(!companionName||companionSavedBytes||companionPet),'each named pet has a built spec, or the test passes savedPets');}
 if(!existsSync(nativeSavedPetWorldPython)||!existsSync(`${root}/resources/petz/index.json`)||(savedPets&&!existsSync(fixturePetPath(primaryName)))){context.skip(`Imported originals, ${savedPets?primaryName+', ':''}project Python required`);return;}
 const primary=primaryPet?.bytes?primaryPet:primaryPet?await buildNativePet(primaryPet):null,built=companionPet?await buildNativePet(companionPet,primary):null;
 if(primary){primaryName=primary.name;primaryBreed=primary.breed;primaryDefinitionPath=primary.definitionPath;}
 if(built){companionName=built.name;companionBreed=built.breed;companionDefinitionPath=built.definitionPath;companionSavedBytes??=built.bytes;companionSavedStat??=built.stat;}
 assert.ok(companionSavedBytes===null||(companionName!==null&&companionSavedBytes instanceof Uint8Array));
 const source=nativeSavedPetWorldSource({companion:companionName?companionBreed:null,primary:primaryBreed,mice}),original=primary?primary.bytes.slice():fixturePetBytes(primaryName);
 const companion=companionName?{name:companionName,bytes:companionSavedBytes?.slice()??fixturePetBytes(companionName),definitionPath:companionDefinitionPath,stat:companionSavedStat??fixturePetSavedStat(companionName)}:null;
 const companionOriginal=savedPets&&companionName&&!built&&existsSync(fixturePetPath(companionName))?fixturePetBytes(companionName):null;
 const audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 const editorUrl=new URL('../../../Petz5OnlineEditor/web/petz/pet-save.js',import.meta.url);let inspectSavedBytes=null;
 if(writable&&existsSync(editorUrl)){const editor=await import(editorUrl.href);inspectSavedBytes=bytes=>{const old=editor.inspectPetHeader(original),saved=editor.inspectPetHeader(bytes);for(const key of['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(saved[key],old[key]);assert.equal(editor.inspectPetAppearance(bytes).payloadChecksumVerified,true);editor.inspectPetBehavior(bytes);editor.inspectPetAssociations(bytes);};}
 await runNativeSavedPetWorldFixture({source,pigsBunnies:primary?.pigsBunnies===true,petName:primaryName,...(primaryDefinitionPath?{definitionPath:primaryDefinitionPath}:{}),savedBytes:original,savedStat:primary?primary.stat:fixturePetSavedStat(primaryName),audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),writable,inspectSavedBytes,tickCount,afterLiveTicks,beforeCompanionAdmission,familyMode,launchDay,companion,createWindowHandle,displaySize,mice,missingTextures});
 if(companionOriginal)assert.deepEqual(fixturePetBytes(companionName),companionOriginal);
 if(!primary)assert.deepEqual(fixturePetBytes(primaryName),original);
}
