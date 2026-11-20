"""Read-only executable evidence and original CAT/DOG header integration."""

import base64
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import subprocess
import unittest

from server.petz.assets import PeFile, animation_directory


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeBallzHeaderTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(os.environ["PETZ_GAME_DIR"])
        cls.pe = PeFile(cls.game / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("BHD evidence requires the verified original executable")

    def read(self, address, length):
        offset = self.pe.rva_offset(address - 0x400000, length)
        return self.pe.data[offset:offset + length]

    def test_native_full_loader_includes_catch_after_normal_return(self):
        for start, end, digest in (
            (0x4519B0, 0x451EED, "9a89d08eb5b665a9b7ecf546617c3345d380947db5db77dae7cf3c8785ebbc2a"),
            (0x42E0B0, 0x42E0E7, "c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0"),
            (0x4EFA00, 0x4EFA56, "9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c"),
            (0x442700, 0x442721, "2f27c274fb40be1d827c84c325d49f3f73790878ba7966174f488479dbf06c01"),
            (0x5D9708, 0x5D9768, "c411a630cc8420fca9a9f61e7fdb0090ed9629dd66045de35ebd55b141297367"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        self.assertEqual(self.read(0x451E9B, 1), b"\xc3")
        self.assertEqual(self.read(0x63ABC8, 17), b".?AW4ErrorType@@\0")
        self.assertEqual(struct.unpack("<6I", self.read(0x5D9728, 24)),
                         (0xFFFFFFFF, 0, 0, 0x595CA0, 0xFFFFFFFF, 0))
        self.assertEqual(self.read(0x595CA0, 4), bytes.fromhex("8b45ec50"))

    def test_native_calls_fixed_offsets_signed_validation_and_diagnostic_mismatches(self):
        for site, target in (
            (0x451A05, 0x4426B0), (0x451A46, 0x442700),
            (0x451A68, 0x463FF0), (0x451A81, 0x441980),
            (0x451ACA, 0x441CE0), (0x451ADE, 0x4426B0),
            (0x451D0C, 0x42E0B0), (0x451D18, 0x4EFA00),
            (0x451DD9, 0x4EFA00), (0x451E86, 0x442700),
            (0x595CA4, 0x463FE0),
        ):
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, 1), b"\xe8")
                delta, = struct.unpack("<i", self.read(site + 1, 4))
                self.assertEqual(site + 5 + delta, target)
        for site, encoded in (
            (0x451B59, "668b83ac000000663df401"),
            (0x451BCA, "663d660c"), (0x451BD3, "686a0c0000"),
            (0x451C39, "663d0e00"), (0x451C42, "6a18"),
            (0x451CA2, "0fbf4306"), (0x451CAC, "8b4b0c"),
            (0x451CB5, "8b5308"), (0x451CBE, "0fbf83ac000000"),
            (0x451CCB, "8b4b10"), (0x451D6F, "0fbf944bae000000"),
            (0x451E6E, "c74481fc0e270000"),
        ):
            expected = bytes.fromhex(encoded)
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, len(expected)), expected)

    def test_native_original_cat_and_dog_resources_build_exact_live_maps(self):
        root = Path(__file__).resolve().parents[2]
        node = root / ".venv" / "Lib" / "site-packages" / "playwright" / "driver" / "node.exe"
        program = r"""
import fs from "node:fs";
import { createNativeBallzHeader } from "./web/petz/native-ballz-header.js";
const inputs = JSON.parse(fs.readFileSync(0, "utf8"));
const results = inputs.map(input => {
  const bytes = new Uint8Array(Buffer.from(input.bytes, "base64"));
  const node = {field164:null,field10:null,field14:"Resource\\",field118:input.species,
    field138:[],field13c:0,field140:0,field144:[],field148:0,field14c:0};
  // Explicit platform providers only: production XLoad owns lookup/copy/cleanup.
  const globals={flag18:0,field518:{},field520:0};
  const world = {
    allocateNativePetConstruction(size) {return size===32 ? {} : new Array(size/4);},
    freeNativePetConstruction() {},
    getShlGlobals() {return globals;}, updateInitGasGuage() {},
    findResource(module,name,type) {
      if (module!==globals.field518 || name!==input.species || type!=="bhd") {
        throw new Error("wrong native resource lookup");
      } return {bytes};
    },
    getLastError() {return 0;},
    sizeofResource(module,resource) {return resource.bytes.length;},
    loadResource(module,resource) {return resource;},
    lockResource(handle) {return handle.bytes;}, freeResource() {},
    globalAlloc(flags,size) {return {bytes:new Uint8Array(size)};},
    globalLock(handle) {return handle.bytes;}, globalUnlock() {},
  };
  createNativeBallzHeader({},world).load(node);
  const view=new DataView(bytes.buffer);
  return {balls:node.field150,frames:node.field154,groups:node.field15c,
    map:node.field138, sentinel:node.field144.every(value=>value===9998),
    unlocked:node.field164.fieldc===0 && node.field164.field4===null,
    cleared:Array.from({length:node.field15c},(_,i)=>view.getUint32(0x496+i*4,true)).every(v=>v===0)};
});
console.log(JSON.stringify(results));
"""
        inputs, expected = [], []
        for name, species in (("Catz 5 Rez.dll", "CAT"), ("Dogz 5 Rez.dll", "DOG")):
            data = PeFile(self.game / "Resource" / name).get("BHD", species)
            sizes, groups = animation_directory(data)
            inputs.append({"species": species, "bytes": base64.b64encode(data).decode("ascii")})
            mapping = [i for i, group in enumerate(groups) for _ in group]
            expected.append({"balls": len(sizes), "frames": len(mapping), "groups": len(groups),
                             "map": mapping, "sentinel": True, "unlocked": True, "cleared": True})
        result = subprocess.run(
            [str(node), "--input-type=module", "-e", program],
            input=json.dumps(inputs), text=True, capture_output=True, cwd=root, check=True,
        )
        self.assertEqual(json.loads(result.stdout), expected)


if __name__ == "__main__":
    unittest.main()
