import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {existsSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
import {buildNativePet} from './native-built-pet-fixture.js';
import {runNativeSavedPetWorldFixture} from './native-saved-pet-world-fixture.js';

// The world's dog is a male Scottie the fixture adopts through the port's code (native-built-pet-fixture.js),
// of the age the saved test dog had (51); no saved pet file is read.
const BUILT_DOG={name:'Chip',species:'dog',breed:'Scottie',sex:'male',age:51};
export async function runSavedDogWorldOriginal(writable,context,{tickCount=Number(process.env.PETZ_SAVED_PET_TICKS??55),afterLiveTicks=null,familyMode=1,initialOptionValues=[],exportOptionValues=null,expectedCasePaths=null}={}){
 const root=fileURLToPath(new URL('../..',import.meta.url)),python=process.env.PETZ_TEST_PYTHON??`${root}/.venv/${process.platform==='win32'?'Scripts/python.exe':'bin/python'}`;
 if(!existsSync(python)||!existsSync(`${root}/resources/petz/index.json`)){context.skip('Imported originals and project Python required');return;}
 const result=spawnSync(python,['-c',"import json;from tests.petz.native_saved_pet_world_inputs import payload;from server.petz.import_assets import load_project_assets;from server.petz.native_texture_resources import native_startup_resource_packet;p=payload();p['pouncer']=native_startup_resource_packet(load_project_assets(),'dog-8666fb443a39c1fa');print(json.dumps(p))"],{cwd:root,encoding:'utf8',maxBuffer:512*1024*1024});assert.equal(result.status,0,result.stderr);
 const built=await buildNativePet(BUILT_DOG),source=JSON.parse(result.stdout),original=built.bytes.slice();
 const audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),source.sounds);
 const editorUrl=new URL('../../../Petz5OnlineEditor/web/petz/pet-save.js',import.meta.url);let inspectSavedBytes=null;
 if(writable&&existsSync(editorUrl)){const editor=await import(editorUrl.href);assert.equal(editor.inspectPetHeader(original).species,'dog');assert.equal(editor.inspectPetHeader(original).breedName,'Scottie');inspectSavedBytes=bytes=>{const old=editor.inspectPetHeader(original),saved=editor.inspectPetHeader(bytes);for(const key of['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(saved[key],old[key]);assert.equal(editor.inspectPetAppearance(bytes).payloadChecksumVerified,true);editor.inspectPetBehavior(bytes);editor.inspectPetAssociations(bytes);};}
 await runNativeSavedPetWorldFixture({initialOptionValues,exportOptionValues,expectedCasePaths,source,savedBytes:original,savedStat:built.stat,audio,assert,digest:b=>createHash('sha256').update(b).digest('hex'),writable,inspectSavedBytes,tickCount,afterLiveTicks,familyMode,petName:'Chip',definitionPath:'\\Resource\\Dogz\\Scottie.dog'});
 assert.deepEqual(built.bytes,original);
}
