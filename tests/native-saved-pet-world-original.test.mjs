import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {readFileSync,existsSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {statSync} from 'node:fs';
import {runNativeSavedPetWorldFixture} from './native-saved-pet-world-fixture.js';
import {verifyNativeSaveFilesystem} from './native-pet-save-filesystem-fixture.js';


export async function runSavedPetWorldOriginal(writable,context,{tickCount=Number(process.env.PETZ_SAVED_PET_TICKS??55),afterLiveTicks=null,familyMode=1,launchDay=null,companionName=null,companionSavedBytes=null,companionSavedStat=null,createWindowHandle=null}={}){
 const root=fileURLToPath(new URL('..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`,game=process.env.PETZ_GAME_DIR??'D:/Others/Petz 5';
 if(!existsSync(python)||!existsSync(`${root}/assets/source/manifest.json`)||!existsSync(`${game}/Adopted Petz/Pouncer.pet`)){context.skip('Imported originals, Pouncer and project Python required');return;}
 assert.ok(companionName===null||companionName==='Jeep');
 assert.ok(companionSavedBytes===null||(companionName!==null&&companionSavedBytes instanceof Uint8Array));
 const companionArg=companionName?'companion=\"Siamese\"':'';
 const result=spawnSync(python,['-c',"import json;from tests.native_saved_pet_world_inputs import payload;print(json.dumps(payload("+companionArg+")))"],{cwd:root,encoding:'utf8',maxBuffer:128*1024*1024});assert.equal(result.status,0,result.stderr);
 const source=JSON.parse(result.stdout),original=new Uint8Array(readFileSync(`${game}/Adopted Petz/Pouncer.pet`));
 const companion=companionName?{name:companionName,bytes:new Uint8Array(readFileSync(`${game}/Adopted Petz/${companionName}.pet`)),definitionPath:'\\Resource\\Catz\\Siamese.cat',stat:{mtime:Math.floor(statSync(`${game}/Adopted Petz/${companionName}.pet`).mtimeMs/1000),ctime:Math.floor(statSync(`${game}/Adopted Petz/${companionName}.pet`).ctimeMs/1000)}}:null;
 const companionOriginal=companion?.bytes.slice();
 if(companionSavedBytes){companion.bytes=companionSavedBytes.slice();if(companionSavedStat)companion.stat={...companionSavedStat};}
 const stat=statSync(`${game}/Adopted Petz/Pouncer.pet`),audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 const editorUrl=new URL('../../Petz5OnlineEditor/web/pet-save.js',import.meta.url);let inspectSavedBytes=null;
 if(writable&&existsSync(editorUrl)){const editor=await import(editorUrl.href);inspectSavedBytes=bytes=>{const old=editor.inspectPetHeader(original),saved=editor.inspectPetHeader(bytes);for(const key of['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(saved[key],old[key]);assert.equal(editor.inspectPetAppearance(bytes).payloadChecksumVerified,true);editor.inspectPetBehavior(bytes);editor.inspectPetAssociations(bytes);};}
 await runNativeSavedPetWorldFixture({source,savedBytes:original,savedStat:{mtime:Math.floor(stat.mtimeMs/1000),ctime:Math.floor(stat.ctimeMs/1000)},audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),writable,inspectSavedBytes,tickCount,afterLiveTicks,familyMode,launchDay,companion,createWindowHandle});
 if(companion)assert.deepEqual(new Uint8Array(readFileSync(`${game}/Adopted Petz/${companionName}.pet`)),companionOriginal);
 assert.deepEqual(new Uint8Array(readFileSync(`${game}/Adopted Petz/Pouncer.pet`)),original);
}
test('original saved Pouncer preview runs shared Family Room world frames and retires its actor',context=>runSavedPetWorldOriginal(false,context));
test('original saved Pouncer writable Case command runs '+(process.env.PETZ_SAVED_PET_TICKS??55)+' frames then saves and reloads native owners',context=>runSavedPetWorldOriginal(true,context));
test('live Pouncer filesystem save retries an actual failed write and reloads compatible fresh owners',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:verifyNativeSaveFilesystem}));

