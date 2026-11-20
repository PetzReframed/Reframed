import {runNativeStartupFixture} from './native-startup-fixture.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { nativeLnzResourceVector, nativeLnzSectionVector, nativeLnzIntegerVector } from '../../web/petz/native-lnz-storage.js';
import { sortNativeLnzSections } from '../../web/petz/native-lnz-section-ordering.js';

test('typed LnZ resource and section views preserve uninitialized bytes and sort whole native rows', () => {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const allocate = heap.hostServices.allocateNativePetConstruction;
  const raw = allocate(40), rows = nativeLnzSectionVector(raw), marker = {};
  assert.ok(raw.every(value => value === 0xa5));
  rows[0].field0 = marker; rows[0].field8 = 2; rows[0].field10 = 1;
  rows[1].field0 = null; rows[1].field8 = 1; rows[1].field10 = 0;
  raw.set([1, 2, 3], 17); raw.set([4, 5, 6], 37);
  assert.equal(heap.readPointer(raw, 0), marker);
  sortNativeLnzSections(rows, 2, 20, (a, b) => a.field8 - b.field8);
  assert.equal(heap.readPointer(raw, 20), marker);
  assert.deepEqual([...raw.subarray(17, 20)], [4, 5, 6]);
  assert.deepEqual([...raw.subarray(37, 40)], [1, 2, 3]);
  const resourcesRaw = allocate(64), resources = nativeLnzResourceVector(resourcesRaw);
  assert.ok(resourcesRaw.every(value => value === 0xa5));
  resources[1].field18 = marker; resources[1].field10 = 1;
  assert.equal(heap.readPointer(resourcesRaw, 56), marker);
  assert.deepEqual([...resourcesRaw.subarray(49, 52)], [0xa5, 0xa5, 0xa5]);
  const numericRaw = allocate(4), numeric = nativeLnzIntegerVector(numericRaw);
  numeric[0] = heap.token(marker) | 0;
  assert.equal(typeof numeric[0], 'number'); assert.equal(numeric[0], heap.token(marker) | 0);
  for (const allocation of [rows, resources, numeric]) heap.hostServices.freeNativePetConstruction(allocation);
  assert.throws(() => rows[0].field8, /freed/);
  assert.equal(heap.diagnostics().allocatedBytes, 0);
});

export async function runAlley(context, fullBootstrap = false, withAdoption = false, afterStartup = null, shellMode = 0, beforeStartup = null, installAudioPlatform = null) {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  if (!existsSync(`${root}/.venv/Scripts/python.exe`) || !existsSync(`${root}/resources/petz/index.json`)) {
    context.skip('Imported original resources or project Python unavailable'); return;
  }
  const packet = spawnSync(`${root}/.venv/Scripts/python.exe`, ['-c',
    "import json; from dataclasses import asdict; from server.petz.scp import ScriptLibrary; from server.petz.import_assets import load_project_assets; from server.petz.native_texture_resources import native_startup_resource_packet; from server.petz.native_state_name_resources import native_state_name_sources; from server.petz.native_adoption_resources import native_adoption_resource_packet; s=load_project_assets(); print(json.dumps({'startup':native_startup_resource_packet(s,'cat-767cdc04a0d124a6'),'names':native_state_name_sources(s),'commands':[asdict(v) for v in ScriptLibrary(s).specs()], 'adoption':native_adoption_resource_packet(s) if " + (withAdoption ? "True" : "False") + " else None}))"],
  { cwd: root, encoding: 'utf8', maxBuffer: 48 * 1024 * 1024 });
  assert.equal(packet.status, 0, packet.stderr);
  const source = JSON.parse(packet.stdout);
  return runNativeStartupFixture({source,assert,installAudioPlatform,digest:value=>createHash('sha256').update(value).digest('hex')},fullBootstrap,withAdoption,afterStartup,shellMode,beforeStartup);
}

test('original Alley Cat composes state, BHD, geometry, sound, concrete genome and identity startup on one heap', context => runAlley(context));
test('original Alley Cat normal breed initializer runs complete active startup and original Banner loading', context => runAlley(context, true));

test("original Alley Cat completes native InitPetSprite with an inactive shell", context => runAlley(context, "inactive"));

test("original Alley startup composes the actual ENV Adoption initialization segment and six source Filmstrips", context => runAlley(context,true,true));
