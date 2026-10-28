import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {readFileSync,existsSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {statSync} from 'node:fs';
import {runNativeSavedPetWorldFixture} from './native-saved-pet-world-fixture.js';


export async function runSavedDogWorldOriginal(writable,context,{tickCount=Number(process.env.PETZ_SAVED_PET_TICKS??55),afterLiveTicks=null,familyMode=1}={}){
 const root=fileURLToPath(new URL('..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`,game=process.env.PETZ_GAME_DIR??'D:/Others/Petz 5';
 if(!existsSync(python)||!existsSync(`${root}/assets/source/manifest.json`)||!existsSync(`${game}/Adopted Petz/Chip.pet`)){context.skip('Imported originals, Chip and project Python required');return;}
 const result=spawnSync(python,['-c',"import json;from tests.native_saved_pet_world_inputs import payload;from petz.import_assets import load_project_assets;from petz.native_texture_resources import native_startup_resource_packet;p=payload();p['pouncer']=native_startup_resource_packet(load_project_assets(),'dog-8666fb443a39c1fa');print(json.dumps(p))"],{cwd:root,encoding:'utf8',maxBuffer:512*1024*1024});assert.equal(result.status,0,result.stderr);
 const source=JSON.parse(result.stdout),original=new Uint8Array(readFileSync(`${game}/Adopted Petz/Chip.pet`));
 const stat=statSync(`${game}/Adopted Petz/Chip.pet`),audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 const editorUrl=new URL('../../Petz5OnlineEditor/web/pet-save.js',import.meta.url);let inspectSavedBytes=null;
 if(writable&&existsSync(editorUrl)){const editor=await import(editorUrl.href);assert.equal(editor.inspectPetHeader(original).species,'dog');assert.equal(editor.inspectPetHeader(original).breedName,'Scottie');inspectSavedBytes=bytes=>{const old=editor.inspectPetHeader(original),saved=editor.inspectPetHeader(bytes);for(const key of['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(saved[key],old[key]);assert.equal(editor.inspectPetAppearance(bytes).payloadChecksumVerified,true);editor.inspectPetBehavior(bytes);editor.inspectPetAssociations(bytes);};}
 await runNativeSavedPetWorldFixture({source,savedBytes:original,savedStat:{mtime:Math.floor(stat.mtimeMs/1000),ctime:Math.floor(stat.ctimeMs/1000)},audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),writable,inspectSavedBytes,tickCount,afterLiveTicks,familyMode,petName:'Chip',definitionPath:'\\Resource\\Dogz\\Scottie.dog'});
 assert.deepEqual(new Uint8Array(readFileSync(`${game}/Adopted Petz/Chip.pet`)),original);
}
