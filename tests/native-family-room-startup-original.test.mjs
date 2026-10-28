import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {runNativeFamilyRoomFixture} from './native-family-room-startup-fixture.js';
import {runNativeFamilyRoomFrameFixture} from './native-family-room-frame-fixture.js';
import {createAdoptionAudioFixture,createAdoptionTestAudioContext} from './native-adoption-audio-fixture.js';
const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json,ctypes
from petz.import_assets import load_project_assets
from petz.native_family_room_resources import native_family_room_resource_packet
from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from petz.native_case_resources import native_case_resource_packet
from petz.native_case_toy_resources import native_case_toy_resource_packet
from petz.native_palette_resources import native_palette_sources
from petz.native_font_transport import load_native_font_packet
from petz.native_sound_resources import native_sound_resource_packet
from pathlib import Path
from dataclasses import asdict
from petz.scp import ScriptLibrary
from petz.native_texture_resources import native_startup_resource_packet
from petz.native_state_name_resources import native_state_name_sources
from petz.native_adoption_resources import native_adoption_resource_packet
a=load_project_assets();print(json.dumps(dict(sounds=[native_sound_resource_packet(a,k) for k in ["common","dog","cat"]],fonts=load_native_font_packet(Path("assets/native-fonts.json")),startup=native_startup_resource_packet(a,'cat-767cdc04a0d124a6'),names=native_state_name_sources(a),commands=[asdict(v) for v in ScriptLibrary(a).specs()],adoption=native_adoption_resource_packet(a),family=native_family_room_resource_packet(a),toys=native_family_room_toy_resource_packet(a),case=native_case_resource_packet(a),caseToys=native_case_toy_resource_packet(a),palette=native_palette_sources(a),colors=[ctypes.windll.user32.GetSysColor(i) for i in range(20)],metrics={i:ctypes.windll.user32.GetSystemMetrics(i) for i in range(100)})))`],{encoding:'utf8',maxBuffer:512*1024*1024});assert.equal(result.status,0,result.error?.message??result.stderr);const packet=JSON.parse(result.stdout);

for(const mode of [0,1,2])test('original Family Room constructs and enters with its suitcase and restored pet in mode '+mode,()=>runNativeFamilyRoomFixture({source:packet,inputs:packet,assert,digest:value=>createHash('sha256').update(value).digest('hex'),mode}));

const tickCount=Number(process.env.PETZ_FAMILY_TICKS??20);assert.ok(Number.isSafeInteger(tickCount)&&tickCount>0,'PETZ_FAMILY_TICKS must be a positive integer');
for(const mode of [0,1,2])test('original Family Room updates its restored pet and publishes room pixels in mode '+mode,async()=>{const audio=createAdoptionAudioFixture(createAdoptionTestAudioContext(),packet.sounds);await runNativeFamilyRoomFrameFixture({source:packet,inputs:packet,assert,digest:value=>createHash('sha256').update(value).digest('hex'),mode,tickCount,installAudioPlatform:audio.install});assert.equal(audio.outstandingLoads,0);assert.ok(audio.details.uploads.every(x=>x.nonzero));});
