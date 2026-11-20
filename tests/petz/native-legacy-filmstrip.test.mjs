import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeFilmstripLoading } from '../../web/petz/native-filmstrip-loading.js';
import { initializeNativeFilmstripCacheLifetime } from '../../web/petz/native-filmstrip-cache-destruction.js';
import { createNativeFilmstripFrames } from '../../web/petz/native-filmstrip-frames.js';
import { createNativeFilmstripPlayback } from '../../web/petz/native-filmstrip-playback.js';
import { createNativeTextureBitmap } from '../../web/petz/native-texture-bitmap.js';

test('converted legacy toy art loads, plays every original frame and releases native owners', {
  skip: !existsSync('resources/petz/index.json') && 'the built asset directory (python -m tools.petz.assets build) is missing',
}, () => {
  const prepared = spawnSync('.venv/Scripts/python.exe', ['-c', String.raw`
import base64,json
from pathlib import Path
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
from server.petz.legacy_filmstrip import decode_legacy_filmstrip,legacy_filmstrip_sprite
from tests.petz.legacy_downloads import legacy_downloads
out=[]
for row in legacy_downloads():
 if not row['destination'].endswith('.toy'):continue
 pe=PeFile(game_file(row['destination']))
 for resource in pe.resources:
  if resource.kind!='FLH':continue
  header,pixels=pe.get('FLH',resource.name),pe.get('FLM',resource.name)
  frames=decode_legacy_filmstrip(header,pixels)['frames']
  out.append({'toy':row['destination'],'name':resource.name,
   'sprite':base64.b64encode(legacy_filmstrip_sprite(header,pixels)).decode(),
   'frames':[{'name':f['name'],'flags':f['flags'],'rect':[f[k] for k in ('left','top','right','bottom')]} for f in frames]})
print(json.dumps(out))
`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  assert.equal(prepared.status, 0, prepared.stderr);
  let total = 0;
  const toys = new Set();
  for (const resource of JSON.parse(prepared.stdout)) {
    toys.add(resource.toy);
    const bytes = new Uint8Array(Buffer.from(resource.sprite, 'base64'));
    const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
    const module = {}, exits = [];
    const world = { ...heap.hostServices,
      registerNativeExitHandler: fn => exits.push(fn),
      getNativeFilmstripCacheDestructionStackBytes: size => new Uint8Array(size).fill(0xcc),
      getShlGlobals: () => ({ flag18: 0, field38: '', field518: module,
        field528: [], field52c: 0, field51c: [], field520: 0 }),
      getRawMemoryErrorState: () => ({ code: 0, parameter: '', previousCode: 0 }),
      updateInitGasGuage() {},
      getNativeFilmstripStackBytes: size => new Uint8Array(size).fill(0xcc),
      findResource(owner, name, type) {
        assert.equal(owner, module); assert.equal(type.toUpperCase(), 'SPR');
        assert.equal(name.toUpperCase(), resource.name); return { bytes };
      },
      sizeofResource: (_, item) => item.bytes.length,
      loadResource: (_, item) => item, lockResource: item => item.bytes, freeResource() {},
    };
    initializeNativeFilmstripCacheLifetime(world, heap);
    const loading = createNativeFilmstripLoading(world), frames = createNativeFilmstripFrames(world);
    const playback = createNativeFilmstripPlayback(world), bitmaps = createNativeTextureBitmap(world);
    const film = loading.construct(world.allocateNativePetConstruction(0x150), null);
    assert.equal(loading.load(film, resource.name + '.spr'), true);
    let index = 0;
    while (index < resource.frames.length) {
      const first = resource.frames[index], name = first.name;
      assert.ok(name, `${resource.toy}/${resource.name}/${index}`);
      const end = resource.frames.findIndex((frame, at) => at >= index && (frame.flags & 4));
      assert.equal(frames.find(film, name), index);
      assert.equal(frames.count(film, index), end - index + 1);
      playback.reset(film, 0);
      playback.selectNamed(film, name);
      const output = { field0: 0, field4: 0, field8: 256, fieldc: 256 };
      for (let at = index; at <= end; at++) {
        assert.equal(playback.step(film, output), true);
        assert.equal(film.field112, at);
        const rect = frames.rectangle(film, {}, at);
        assert.deepEqual([rect.field0, rect.field4, rect.field8, rect.fieldc], resource.frames[at].rect);
      }
      assert.equal(playback.step(film, output), false);
      index = end + 1;
    }
    total += index;
    bitmaps.destroy(film);
    assert.equal(exits.length, 1);
    exits[0]();
    assert.equal(heap.diagnostics().heapAllocations, 0);
    assert.equal(heap.stackDiagnostics().frames, 0);
  }
  assert.ok(toys.size >= 12);
  assert.ok(total >= 1658);
});
