import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {readFileSync,existsSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {statSync} from 'node:fs';
import {runNativeSavedPetWorldFixture} from './native-saved-pet-world-fixture.js';
import {verifyNativeSaveFilesystem} from './native-pet-save-filesystem-fixture.js';


export async function runSavedPetWorldOriginal(writable,context,{tickCount=Number(process.env.PETZ_SAVED_PET_TICKS??55),afterLiveTicks=null,beforeCompanionAdmission=null,familyMode=1,launchDay=null,companionName=null,companionSavedBytes=null,companionSavedStat=null,createWindowHandle=null,primaryName='Pouncer',primaryBreed=null,primaryDefinitionPath=null,companionBreed='Siamese',companionDefinitionPath='\\Resource\\Catz\\Siamese.cat',mice=false}={}){
 const root=fileURLToPath(new URL('..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`,game=process.env.PETZ_GAME_DIR??'D:/Others/Petz 5';
 if(!existsSync(python)||!existsSync(`${root}/assets/source/manifest.json`)||!existsSync(`${game}/Adopted Petz/${primaryName}.pet`)){context.skip(`Imported originals, ${primaryName} and project Python required`);return;}
 assert.ok(companionSavedBytes===null||(companionName!==null&&companionSavedBytes instanceof Uint8Array));
 const payloadArgs=[companionName?`companion=${JSON.stringify(companionBreed)}`:'',primaryBreed?`primary=${JSON.stringify(primaryBreed)}`:'',mice?'mouse=True':''].filter(Boolean).join(',');
 const result=spawnSync(python,['-c',"import json;from tests.native_saved_pet_world_inputs import payload;print(json.dumps(payload("+payloadArgs+")))"],{cwd:root,encoding:'utf8',maxBuffer:512*1024*1024});assert.equal(result.status,0,result.stderr);
 const source=JSON.parse(result.stdout),original=new Uint8Array(readFileSync(`${game}/Adopted Petz/${primaryName}.pet`));
 const companion=companionName?{name:companionName,bytes:companionSavedBytes?.slice()??new Uint8Array(readFileSync(`${game}/Adopted Petz/${companionName}.pet`)),definitionPath:companionDefinitionPath,stat:companionSavedStat??{mtime:Math.floor(statSync(`${game}/Adopted Petz/${companionName}.pet`).mtimeMs/1000),ctime:Math.floor(statSync(`${game}/Adopted Petz/${companionName}.pet`).ctimeMs/1000)}}:null;
 const companionOriginal=companionName&&existsSync(`${game}/Adopted Petz/${companionName}.pet`)?new Uint8Array(readFileSync(`${game}/Adopted Petz/${companionName}.pet`)):null;
 const stat=statSync(`${game}/Adopted Petz/${primaryName}.pet`),audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 const editorUrl=new URL('../../Petz5OnlineEditor/web/pet-save.js',import.meta.url);let inspectSavedBytes=null;
 if(writable&&existsSync(editorUrl)){const editor=await import(editorUrl.href);inspectSavedBytes=bytes=>{const old=editor.inspectPetHeader(original),saved=editor.inspectPetHeader(bytes);for(const key of['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(saved[key],old[key]);assert.equal(editor.inspectPetAppearance(bytes).payloadChecksumVerified,true);editor.inspectPetBehavior(bytes);editor.inspectPetAssociations(bytes);};}
 await runNativeSavedPetWorldFixture({source,petName:primaryName,...(primaryDefinitionPath?{definitionPath:primaryDefinitionPath}:{}),savedBytes:original,savedStat:{mtime:Math.floor(stat.mtimeMs/1000),ctime:Math.floor(stat.ctimeMs/1000)},audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),writable,inspectSavedBytes,tickCount,afterLiveTicks,beforeCompanionAdmission,familyMode,launchDay,companion,createWindowHandle,mice});
 if(companionOriginal)assert.deepEqual(new Uint8Array(readFileSync(`${game}/Adopted Petz/${companionName}.pet`)),companionOriginal);
 assert.deepEqual(new Uint8Array(readFileSync(`${game}/Adopted Petz/${primaryName}.pet`)),original);
}
test('original saved Pouncer preview runs shared Family Room world frames and retires its actor',context=>runSavedPetWorldOriginal(false,context));
test('original saved Pouncer writable Case command runs '+(process.env.PETZ_SAVED_PET_TICKS??55)+' frames then saves and reloads native owners',context=>runSavedPetWorldOriginal(true,context));
test('live Pouncer filesystem save retries an actual failed write and reloads compatible fresh owners',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:verifyNativeSaveFilesystem}));

