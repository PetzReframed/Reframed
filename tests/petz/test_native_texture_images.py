"""Read-only texture image evidence and exhaustive original-table comparisons."""

from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import subprocess
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeTextureImageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Texture image evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def test_native_complete_image_bodies_and_tables(self):
        for start, end, digest in (
            (0x491820, 0x4918B2, "a24d813ad4da92dd18986a7b96186b309b0d6e6db83b494fbdf4e43fda1a942e"),
            (0x4918C0, 0x4918DE, "3a28927236dba5d1437ed2238958ff84b846c5bb88e10af3c8d7153d3ee5254d"),
            (0x4918E0, 0x491994, "941450c8eae546f1e953524981812e5ebe185d1b02aceb63af239729396507a2"),
            (0x492410, 0x492559, "ad7d1b6fed6f71df8a90d0f6c00a1fb42809c1094a266a573e6dc38318c47257"),
            (0x492560, 0x4925A1, "e58a6aa1eee188ecb36fd2b3af0ecd384f963a476211a302c9b1f5f5b7a325e8"),
            (0x4925B0, 0x4925C1, "6b0dbfcaaa0c0a6f99e303dd9bd9f35a26c4d6de890d3c750678391bbe144576"),
            (0x492600, 0x4927C3, "55fc4326c190042ef39fcb8606bf9e7a41ebddcb7e2fdc6be7b887ac2468b3b9"),
            (0x644D28, 0x644DF0, "37ab0de17a3dd5da84ece9e380d987fdf93e804c310f91db2919851cc610619d"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        self.assertEqual(struct.unpack("<3I", self.read(0x5AB52C, 12)),
                         (0x4032E0, 0x403300, 0x4918C0))
        self.assertEqual(self.read(0x491D7A, 5), bytes.fromhex("6884010000"))

    def test_native_cleanup_and_typed_catch_metadata(self):
        for info, expected in (
            (0x5DB0E0, (0xFFFFFFFF, 0x597540)),
            (0x5DB108, (0xFFFFFFFF, 0x597560, 0, 0x597568, 0xFFFFFFFF, 0x597576)),
            (0x5DB2D8, (0xFFFFFFFF, 0, 0xFFFFFFFF, 0)),
            (0x5DB330, (0xFFFFFFFF, 0x597680)),
        ):
            table, = struct.unpack("<I", self.read(info + 8, 4))
            self.assertEqual(struct.unpack("<" + "I" * len(expected), self.read(table, 4 * len(expected))),
                             expected)
        for site, opcode, target in (
            (0x597563, 0xE9, 0x453530), (0x597571, 0xE9, 0x441A60),
            (0x597579, 0xE9, 0x4ACBF0), (0x597684, 0xE8, 0x463FE0),
        ):
            self.assertEqual(self.read(site, 1), bytes([opcode]))
            delta, = struct.unpack("<i", self.read(site + 1, 4))
            self.assertEqual(site + 5 + delta, target)
        self.assertEqual(struct.unpack("<5I", self.read(0x5DB308, 20)), (0, 0, 1, 1, 0x5DB320))
        self.assertEqual(struct.unpack("<4I", self.read(0x5DB320, 16)), (0, 0x63ABC0, 0, 0x4924B8))

    def test_native_all_pixel_values_and_palette_rows(self):
        root = Path(__file__).resolve().parents[2]
        node = root / ".venv" / "Lib" / "site-packages" / "playwright" / "driver" / "node.exe"
        script = """
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createNativeTextureImages, createNativeTextureDataStorage,
  NATIVE_TEXTURE_REMAP, NATIVE_TEXTURE_BAND_REMAP } from './web/petz/native-texture-images.js';
import { createNativeTextureStorage } from './web/petz/native-texture-ownership.js';
const tables = JSON.parse(fs.readFileSync(0, 'utf8'));
assert.deepEqual(NATIVE_TEXTURE_REMAP.flat(), tables.slice(0, 100));
assert.deepEqual(NATIVE_TEXTURE_BAND_REMAP.flat(), tables.slice(100));
const pixels = Uint8Array.from({ length: 256 }, (_, i) => i), results = [];
const world = {
  getShlGlobals: () => null,
  globalAlloc: (_, size) => ({ bytes: new Uint8Array(size) }),
  globalLock: handle => handle.bytes,
  globalUnlock() {},
  allocateNativePetConstruction: () => ({}),
};
const api = createNativeTextureImages(world);
for (let row = 0; row < 10; row++) {
  for (let mode = -2; mode < 14; mode++) {
    const texture = createNativeTextureStorage(new Uint8Array(0x144));
    const data = createNativeTextureDataStorage(new Uint8Array(0x184));
    api.constructData(data, null, texture.field4);
    data.field134.field18 = { bytes: pixels };
    texture.field134 = data;
    texture.field8 = 0; texture.field10 = 1; texture.field14 = 256;
    texture.field11c = mode === -2 ? 1 : 0; texture.field120 = mode;
    texture.field13c = row; texture.field140 = 99;
    results.push([...api.lockPixels(texture)]);
    api.unlockPixels(texture);
    assert.equal(data.field134.fieldc, 0);
    assert.equal(data.field154[row].fieldc, 0);
  }
}
console.log(JSON.stringify(results));
"""
        tables = self.read(0x644D28, 200)
        completed = subprocess.run(
            [str(node), "--input-type=module", "-e", script], cwd=root,
            input=json.dumps(list(tables)), text=True, capture_output=True, check=True, timeout=30,
        )
        results = json.loads(completed.stdout)
        self.assertEqual(len(results), 160)
        for row in range(10):
            for mode in range(-2, 14):
                expected = []
                for value in range(256):
                    if 10 <= value < 150:
                        band, shade = divmod(value - 10, 10)
                        mapped = tables[(0 if mode == -2 else 100) + row * 10 + shade]
                        value = mapped + (10 if mode == -2 else 0 if band == mode else (band + 1) * 10)
                    expected.append(value)
                with self.subTest(row=row, preserved_band=mode):
                    self.assertEqual(results[row * 16 + mode + 2], expected)


if __name__ == "__main__":
    unittest.main()
