import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {fixturePetPath,fixturePetBytes,fixturePetSavedStat} from './native-fixture-pets.js';
import {runNativeSavedPetWorldFixture} from './native-saved-pet-world-fixture.js';
import {buildNativePet,nativeSavedPetWorldSource,nativeSavedPetWorldPython} from './native-built-pet-fixture.js';

// Shared by the saved-pet behaviour tests. primaryPet and companionPet are
// buildNativePet specs: the pet is adopted through port code first and enters
// this world from its own saved bytes, so no saved .pet file is read for it.
// Without them the named pet is read from the pinned fixture folder.
export async function runSavedPetWorldOriginal(writable,context,{tickCount=Number(process.env.PETZ_SAVED_PET_TICKS??55),afterLiveTicks=null,beforeCompanionAdmission=null,familyMode=1,launchDay=null,companionName=null,companionSavedBytes=null,companionSavedStat=null,createWindowHandle=null,displaySize=null,primaryName='Pouncer',primaryBreed=null,primaryDefinitionPath=null,companionBreed='Siamese',companionDefinitionPath='\\Resource\\Catz\\Siamese.cat',mice=false,missingTextures=null,primaryPet=null,companionPet=null}={}){
 const root=fileURLToPath(new URL('..',import.meta.url));
 if(!existsSync(nativeSavedPetWorldPython)||!existsSync(`${root}/build/assets/source/manifest.json`)||(!primaryPet&&!existsSync(fixturePetPath(primaryName)))){context.skip(`Imported originals, ${primaryName} and project Python required`);return;}
 const primary=primaryPet?await buildNativePet(primaryPet):null,built=companionPet?await buildNativePet(companionPet):null;
 if(primary){primaryName=primary.name;primaryBreed=primary.breed;primaryDefinitionPath=primary.definitionPath;}
 if(built){companionName=built.name;companionBreed=built.breed;companionDefinitionPath=built.definitionPath;companionSavedBytes??=built.bytes;companionSavedStat??=built.stat;}
 assert.ok(companionSavedBytes===null||(companionName!==null&&companionSavedBytes instanceof Uint8Array));
 const source=nativeSavedPetWorldSource({companion:companionName?companionBreed:null,primary:primaryBreed,mice}),original=primary?primary.bytes.slice():fixturePetBytes(primaryName);
 const companion=companionName?{name:companionName,bytes:companionSavedBytes?.slice()??fixturePetBytes(companionName),definitionPath:companionDefinitionPath,stat:companionSavedStat??fixturePetSavedStat(companionName)}:null;
 const companionOriginal=companionName&&!built&&existsSync(fixturePetPath(companionName))?fixturePetBytes(companionName):null;
 const audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 const editorUrl=new URL('../../Petz5OnlineEditor/web/pet-save.js',import.meta.url);let inspectSavedBytes=null;
 if(writable&&existsSync(editorUrl)){const editor=await import(editorUrl.href);inspectSavedBytes=bytes=>{const old=editor.inspectPetHeader(original),saved=editor.inspectPetHeader(bytes);for(const key of['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(saved[key],old[key]);assert.equal(editor.inspectPetAppearance(bytes).payloadChecksumVerified,true);editor.inspectPetBehavior(bytes);editor.inspectPetAssociations(bytes);};}
 await runNativeSavedPetWorldFixture({source,petName:primaryName,...(primaryDefinitionPath?{definitionPath:primaryDefinitionPath}:{}),savedBytes:original,savedStat:primary?primary.stat:fixturePetSavedStat(primaryName),audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),writable,inspectSavedBytes,tickCount,afterLiveTicks,beforeCompanionAdmission,familyMode,launchDay,companion,createWindowHandle,displaySize,mice,missingTextures});
 if(companionOriginal)assert.deepEqual(fixturePetBytes(companionName),companionOriginal);
 if(!primary)assert.deepEqual(fixturePetBytes(primaryName),original);
}
