import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createFixedNativeResourceProvider } from '../../web/petz/native-fixed-resources.js';
import { createNativeResourceModuleRegistry, nativeDeferredResourceRows } from '../../web/petz/native-texture-resources.js';

const retail = process.env.PETZ_VERIFY_RETAIL === '1';
const readFixture = name => JSON.parse(readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8'));
function retailPacket() {
  const python = process.env.PETZ_TEST_PYTHON || (process.platform === 'win32' ? '.venv/Scripts/python.exe' : 'python3');
  const prepared = spawnSync(python, ['-c',
    "import json;from pathlib import Path;from server.petz.import_assets import load_project_assets;from server.petz.native_fixed_resources import native_fixed_resource_packet;rows=json.loads(Path('tests/petz/fixtures/legacy-menorah-candidate/inventory.json').read_text());print(json.dumps(native_fixed_resource_packet(load_project_assets(),rows,'legacy-toy-candidate','Legacy toys')))"],
  { encoding: 'utf8', maxBuffer: 2 * 1024 * 1024 });
  assert.equal(prepared.status, 0, prepared.stderr);
  return JSON.parse(prepared.stdout);
}
const payload = retail ? retailPacket() : readFixture('authored-legacy-drop-packet.json');
const inventory = retail ? readFixture('legacy-menorah-candidate/inventory.json') : payload.modules.map(module => ({
  ...module, resources: module.resources.map(({encoded, ...metadata}) => metadata)
}));
const resourceCount = retail ? 11 : 3;
const byteCount = retail ? 302920 : inventory[0].resources.reduce((sum, row) => sum + row.size, 0);
const provider = (rows = inventory, limits = {}) => createFixedNativeResourceProvider({ inventory: rows,
  scope: payload.scope, label: 'Legacy toys', endpoint: '/unused', ...limits });

test('converted SPR and original FLH/FLM coexist under the unchanged source module identity', async () => {
  const moduleRegistry = createNativeResourceModuleRegistry();
  const first = await provider().fromPayload({ payload, moduleRegistry });
  const module = first.modules[0], host = first.hostServices;
  assert.equal(module.sha256, inventory[0].sha256);
  assert.equal(first.diagnostics().resources, resourceCount);
  for (const row of payload.modules[0].resources) {
    const resource = host.findResource(module, row.name, row.type);
    assert.ok(resource, row.type + '/' + row.name);
    assert.equal(resource.conversion, row.conversion);
    const lease = host.loadResource(module, resource);
    assert.deepEqual(host.lockResource(lease), new Uint8Array(Buffer.from(row.encoded, 'base64')));
    host.freeResource(lease);
  }
  const second = await provider().fromPayload({ payload, moduleRegistry });
  assert.equal(second.modules[0], module);
  assert.equal(second.diagnostics().outstandingLoads, 0);
});

test('converted tags, bytes and source inventories must verify before module publication', async () => {
  for (const change of ['bytes', 'tag', 'missing-tag', 'missing-source']) {
    const packet = structuredClone(payload), rows = structuredClone(inventory);
    const converted = packet.modules[0].resources.find(row => row.conversion);
    if (change === 'bytes') {
      const bytes = Buffer.from(converted.encoded, 'base64'); bytes[bytes.length - 1] ^= 1;
      converted.encoded = bytes.toString('base64');
    } else if (change === 'tag') converted.conversion = 'unknown';
    else if (change === 'missing-tag') delete converted.conversion;
    else {
      for (const module of [packet.modules[0], rows[0]]) {
        module.resources = module.resources.filter(row => !(row.type === 'FLM' && row.name === converted.name));
      }
    }
    const moduleRegistry = createNativeResourceModuleRegistry();
    await assert.rejects(provider(rows).fromPayload({ payload: packet, moduleRegistry }), /Legacy toys/);
    assert.equal(nativeDeferredResourceRows(moduleRegistry, inventory[0].container), null, change);
    assert.equal(moduleRegistry.diagnostics().outstandingLoads, 0);
  }
});

test('explicit packet byte and resource-count budgets remain enforced', async () => {
  for (const limits of [{ maxResources: resourceCount - 1 }, { maxTotalBytes: byteCount - 1 }]) {
    await assert.rejects(provider(inventory, limits).fromPayload({ payload }), /resource budget exceeded/);
  }
  const loaded = await provider(inventory, { maxResources: resourceCount, maxTotalBytes: byteCount }).fromPayload({ payload });
  assert.equal(loaded.diagnostics().resources, resourceCount);
});
