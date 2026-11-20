"""State-name loader evidence and complete original STBL-to-XMemory integration."""

import base64
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import subprocess
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePetStateNamesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State names require the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_body_virtual_slots_and_constructor_unwinds(self):
        for start, end, digest in (
            (0x48FD10, 0x48FE7B, "3402e133bc4a013c619f998fc50e9b1dee6846102f51293a13775abaf8f01ea0"),
            (0x597520, 0x597540, "140587b9d4d9bf6f7eaacff3a126857a52b8d6e2404a6b72a941ba7ad27c9b0d"),
            (0x5DB078, 0x5DB0E0, "a911d5bc3a18132267263796575813318cb7cd941ad999aaffe2b1fe85004b73"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        for table in (0x5AB4B4, 0x5B7DC0, 0x5B87D4):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x18, 4))[0], 0x48FD10)
        # Catch covers first allocation/constructor only; second ctor has raw unwind.
        self.assertEqual(struct.unpack("<8I", self.read(0x5DB098, 32)),
                         (0xFFFFFFFF, 0, 0, 0x597520, 0xFFFFFFFF, 0, 0xFFFFFFFF, 0x59752B))
        self.assertEqual(struct.unpack("<5I", self.read(0x5DB0B8, 20)), (0, 1, 2, 1, 0x5DB0D0))

    def test_calls_index_scan_and_startup_resource_arguments(self):
        for site, target in ((0x48FD3F, 0x463FF0), (0x48FD56, 0x441980),
                             (0x48FD75, 0x442460), (0x48FD81, 0x4426B0),
                             (0x48FD94, 0x463FF0), (0x48FDAE, 0x441980),
                             (0x48FDD8, 0x4426B0), (0x48FE21, 0x442700),
                             (0x48FE29, 0x442700), (0x597524, 0x463FE0),
                             (0x59752F, 0x463FE0)):
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, 1), b"\xe8")
                self.assertEqual(site + 5 + struct.unpack("<i", self.read(site + 1, 4))[0], target)
        for site, encoded in ((0x48FD64, "6a016a005068a0446400"),
                              (0x48FDBA, "89473c"), (0x48FDE6, "c70600000000"),
                              (0x48FDFD, "f2aef7d183f901"),
                              (0x48FE10, "891c9642"), (0x48FE72, "897e38"),
                              (0x4D0C8F, "6a5668e8030000"),
                              (0x4CF72D, "6a0268b80b0000")):
            expected = bytes.fromhex(encoded)
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, len(expected)), expected)
        self.assertEqual(self.read(0x6444A0, 5), b"STBL\0")

    def test_original_state_tables_build_exact_live_owned_indices(self):
        root = Path(__file__).resolve().parents[2]
        node = root / ".venv" / "Lib" / "site-packages" / "playwright" / "driver" / "node.exe"
        inputs, expected = [], []
        for resource_id, count, digest in (
            (1000, 86, "e223d20f75f8a62943ae24d4e8bbb40e3e2ad394dedf3f263fbe131eb0ed6511"),
            (3000, 2, "482f76d4ad375bfe7759eb227f867af4523aed17c50d62e326ae0a28fda3ad91"),
        ):
            data = self.pe.get("STBL", str(resource_id))
            self.assertEqual(sha256(data).hexdigest(), digest)
            offsets = [0] * count
            for index in range(1, count):
                end = data.index(0, offsets[index - 1])
                if end == offsets[index - 1]:
                    break
                offsets[index] = end + 1
            inputs.append({"id": resource_id, "count": count, "encoded": base64.b64encode(data).decode("ascii")})
            expected.append({"offsets": offsets, "bytes": list(data), "unlocked": True,
                             "owned": 2, "released": 1, "lookup": [resource_id, "STBL"]})
        program = r"""
import fs from "node:fs";
import { createNativePetStateNames } from "./web/petz/native-pet-state-names.js";
const rows = JSON.parse(fs.readFileSync(0, "utf8"));
console.log(JSON.stringify(rows.map(row => {
  const source = new Uint8Array(Buffer.from(row.encoded, "base64"));
  const machine = {field38:0,field3c:0}, module = {}, registry = new Map();
  const leases = new Set(); let released = 0, lookup;
  const world = {
    allocateNativePetConstruction(size) {
      if(size!==32) throw new Error("wrong allocation");
      const object={pointerToken:32*(registry.size+1)};registry.set(object.pointerToken,object);return object;
    },
    resolveRawMemoryPointer(token) {if(!registry.has(token))throw new Error("foreign token");return registry.get(token);},
    getShlGlobals() {return {field518:module};}, updateInitGasGuage() {},
    findResource(owner,id,type) {if(owner!==module||id!==row.id||type!=="STBL")throw new Error("wrong lookup");lookup=[id,type];return {source};},
    sizeofResource(owner,resource) {return resource.source.length;},
    loadResource(owner,resource) {const lease={bytes:resource.source.slice()};leases.add(lease);return lease;},
    lockResource(lease) {if(!leases.has(lease))throw new Error("invalid lease");return lease.bytes;},
    freeResource(lease) {if(!leases.delete(lease))throw new Error("double release");released++;},
    globalAlloc(flags,size) {return {bytes:new Uint8Array(size).fill(flags&0x40?0:0xa5),locks:0};},
    globalLock(handle) {handle.locks++;return handle.bytes;},
    globalUnlock(handle) {if(--handle.locks<0)throw new Error("unbalanced lock");},
  };
  createNativePetStateNames({stateMachine:machine},world).load(machine,row.id,row.count);
  const names=registry.get(machine.field38),indices=registry.get(machine.field3c);
  return {offsets:[...new Uint32Array(indices.field18.bytes.buffer)],bytes:[...names.field18.bytes],
    unlocked:[names,indices].every(m=>m.fieldc===0&&m.field4===null&&m.field18.locks===0),
    owned:registry.size,released,lookup};
})));
"""
        result = subprocess.run([str(node), "--input-type=module", "-e", program],
                                input=json.dumps(inputs), text=True, capture_output=True, cwd=root, check=True)
        self.assertEqual(json.loads(result.stdout), expected)


if __name__ == "__main__":
    unittest.main()
