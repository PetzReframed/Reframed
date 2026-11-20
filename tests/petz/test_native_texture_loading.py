"""Read-only bitmap/source evidence and installed-BMP file-to-codec checks."""

from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import subprocess
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeTextureLoadingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Texture loading evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def test_complete_source_bitmap_and_dib_bodies(self):
        for start, end, digest in (
            (0x4919A0, 0x491C98, "a6859dd1f0a6f0d43abdd8717136631a3e99f26114f7e490c91eec547bd1a348"),
            (0x434980, 0x434A47, "415f2062dc292cb215035125b9b507846334dfd836bd63619859285dc5fa0c65"),
            (0x434A50, 0x434A6E, "56d98c444909913ebe5156a6eb33de8d3eba29599eb748018c240a8c9f8e7b70"),
            (0x434A70, 0x434B92, "4eff223446bd825ab8cf4f7fd1ee18700676d6483d75b6a2c502c83f22a1f231"),
            (0x434BA0, 0x434C3F, "ebe0c7c6f31460c442bd7dc531cddeca7683fe12fb16b960dc159278a63e6f53"),
            (0x4361B0, 0x43637C, "3604ac207e58d3c4625dac8e87aed723b8080f537f8bab36e5c4e4e8de4663ba"),
            (0x4396D0, 0x4396ED, "a99b057c357714e45fc6db83603e4bfabe9c58e3959215cd58a03ac694536c7f"),
            (0x4396F0, 0x439721, "cee298eb621f908849e1cad57d6373e69a05fb4e0c4c6c223b055fd758f1cb01"),
            (0x439490, 0x43957C, "61ea29007ca3669d4a74346001ff0f5907d6a37aada9b896964208f065632dfc"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        self.assertEqual(struct.unpack("<6I", self.read(0x5A8A54, 24)),
                         (0x4396C0, 0x439410, 0x4098F0, 0x439490, 0x439580, 0x439360))

    def test_reached_load_draw_and_cleanup_calls(self):
        for site, target in (
            (0x4919F0, 0x463FF0), (0x491A0C, 0x434980),
            (0x491A23, 0x4361B0), (0x491A83, 0x435540),
            (0x43621A, 0x441CE0), (0x436309, 0x4376E0), (0x436366, 0x439C30),
            (0x4349BE, 0x4396D0), (0x434B5B, 0x4396F0), (0x434B7B, 0x4635B0),
        ):
            self.assertEqual(self.read(site, 1), b"\xe8")
            delta, = struct.unpack("<i", self.read(site + 1, 4))
            self.assertEqual(site + 5 + delta, target)
        for site, encoded in (
            (0x491A6E, "7f56"), (0x491A73, "7f29"),
            (0x491ACD, "c745fcffffffff"),
            (0x491AF1, "f7fb"), (0x491B9B, "f7f9"),
            (0x519180, "c20800"), (0x4362FE, "68fa000000"),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(self.read(site, len(expected)), expected)

    def test_constructor_destructor_and_source_typed_handler_tables(self):
        for info, expected in (
            (0x5D9000, (0xFFFFFFFF, 0x595780, 0, 0x595788, 1, 0x595793)),
            (0x5D9038, (0xFFFFFFFF, 0x5957B0, 0, 0x5957B8, 1, 0x5957DF)),
            (0x5D90B0, (0xFFFFFFFF, 0x595840)),
            (0x5DB140, (0xFFFFFFFF, 0, 0, 0x597590, 0xFFFFFFFF, 0)),
        ):
            table, = struct.unpack("<I", self.read(info + 8, 4))
            self.assertEqual(struct.unpack("<" + "I" * len(expected), self.read(table, 4 * len(expected))),
                             expected)
        self.assertEqual(struct.unpack("<5I", self.read(0x5DB178, 20)), (0, 1, 2, 1, 0x5DB190))
        self.assertEqual(struct.unpack("<4I", self.read(0x5DB190, 16)), (0, 0x63ABC0, 0, 0x491C4C))

    def test_installed_bmp_bytes_reach_codec_unchanged_through_native_file_load(self):
        root = Path(__file__).resolve().parents[2]
        node = root / ".venv" / "Lib" / "site-packages" / "playwright" / "driver" / "node.exe"
        wallpaper = Path(os.environ["PETZ_GAME_DIR"]) / "Resource" / "Wallpaper"
        files = []
        for name in ("Autumn.bmp", "Beach.bmp", "Blue Carpet.bmp"):
            path = wallpaper / name
            data = path.read_bytes()
            self.assertEqual(data[:2], b"BM")
            files.append({"path": str(path), "size": len(data), "sha256": sha256(data).hexdigest()})
        script = """
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createNativeTextureBitmap, createNativeTextureBitmapStorage } from './web/petz/native-texture-bitmap.js';
import { createNativeRawMemory } from './web/petz/native-raw-memory.js';
const files = JSON.parse(fs.readFileSync(0, 'utf8')), opened = new Set(), handles = new Set(), seen = [];
const globals = { flag18: 1, field38: '' };
let expected;
const world = {
  getShlGlobals: () => globals, updateInitGasGuage() {},
  globalAlloc: (_, size) => { const h = { bytes: new Uint8Array(size), locks: 0 }; handles.add(h); return h; },
  globalLock: h => { h.locks++; return h.bytes; },
  globalUnlock: h => { h.locks--; },
  globalFree: h => { assert.equal(h.locks, 0); handles.delete(h); },
  freeNativePetConstruction() {},
  fopen(path, mode) {
    assert.equal(path, expected.path); assert.equal(mode, 'rb');
    const file = { fd: fs.openSync(path, 'r'), position: 0, flagc: 0 }; opened.add(file); return file;
  },
  fseek(file, offset, origin) { file.position = (origin === 2 ? fs.fstatSync(file.fd).size : 0) + offset; return 0; },
  ftell: file => file.position,
  fread(bytes, size, count, file) {
    assert.equal(size, 1);
    const read = fs.readSync(file.fd, bytes, 0, count, file.position); file.position += read; return read;
  },
  fclose(file) { fs.closeSync(file.fd); opened.delete(file); return 0; },
  decodeNativeBitmapMemory(bitmap, input, transparent, forcePalette) {
    assert.deepEqual([transparent, forcePalette], [250, 1]);
    const bytes = memory.lock(input, 0, 0);
    assert.equal(bytes.length, expected.size);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected.sha256);
    seen.push(expected.size);
    memory.unlock(input);
  },
};
const memory = createNativeRawMemory(world), bitmaps = createNativeTextureBitmap(world);
for (const file of files) {
  expected = file;
  const bitmap = bitmaps.construct(createNativeTextureBitmapStorage(new Uint8Array(0x150)), null);
  assert.equal(bitmaps.load(bitmap, file.path, 1, 1, 1), true);
  bitmaps.destroy(bitmap);
  assert.equal(opened.size, 0); assert.equal(handles.size, 0);
}
console.log(JSON.stringify(seen));
"""
        result = subprocess.run(
            [str(node), "--input-type=module", "-e", script], cwd=root,
            input=json.dumps(files), text=True, capture_output=True, check=True, timeout=30,
        )
        self.assertEqual(json.loads(result.stdout), [entry["size"] for entry in files])


if __name__ == "__main__":
    unittest.main()
