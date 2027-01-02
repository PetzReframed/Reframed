"""Original selected Linez/Paint Ballz bodies, CRT scanner and actual Calico rows."""

import ctypes
from hashlib import sha256
import json
import math
import os
from pathlib import Path
import re
import random
import struct
import subprocess
import unittest

import pefile
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzLinesPaintTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(os.environ["PETZ_GAME_DIR"])
        cls.pe = PeFile(cls.game / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Lines/paint require the verified executable")

    def read(self, address, size):
        start = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[start:start + size]

    def test_complete_selected_bodies_and_reached_helpers(self):
        for start, end, digest in (
            (0x47122C, 0x471395, "680cc132e100cc9e387d878798f9f92a5fdab1a8d6fc1e17b6ca763a029d9f88"),
            (0x471D17, 0x4720E2, "616ed22d56184be1cbba11857606ba8ead4cc0e6869f0eef2e0117792c1a92c3"),
            (0x471C97, 0x4721EC, "916d5c8f988eb7b0ca1e5de36d3219b7dde0a2f0c556cac344dd9d861ef9103d"),
            (0x472A80, 0x472DAD, "e905e6f4400eb0617ec303fbf3a36b1772d932c0134e2ac69cde24bdedf0c185"),
            (0x472DD0, 0x472E60, "03afb52e80cafc568116a7c5cee7d28b167075914bc15f06a4ff9439df0dedf7"),
            (0x474230, 0x4744DE, "e72e49aa7155ac775782f9522793eb43df9bf3b01dfe2b87385372368a33ce8d"),
            (0x4744E0, 0x47452E, "9b55647ea8c1062d0792a1207a6e68ed4185b75b0812c80f3cf9488bf4ccd77d"),
            (0x474DD0, 0x474E17, "5d36ceb334c0264fcb56ddf62c7e6c287a9e310cd5b0bca519a54ef3defccbd8"),
            (0x42C6F0, 0x42C825, "ac5cdb61a2d8b6add5abac907bdb617e2f0d7b4031c2de4805104f6a3250e466"),
            (0x42CA90, 0x42CB0C, "ac0dcd743a178bbf8112665eaa4bd23a5119a01f913a55866ad22f40fa14b1f4"),
            (0x474D40, 0x474D63, "08431a1b9eb5b0a2db3e909f1faca3f586494d85784903d5ef6bd2e66d789b7c"),
            (0x459820, 0x459844, "27073c24f6e0b077b853a42a3852271dad4b16bd57bc00a176a3b23d49cfdc55"),
            (0x439310, 0x439320, "585eb39d0eb0963eb6c38bed4169fd672f7a11cb3c682b0f69e817c5bda8416b"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_actual_imports_record_layout_colors_and_constructor_padding(self):
        pe = pefile.PE(data=self.pe.data)
        imports = {entry.address: (library.dll, entry.name)
                   for library in pe.DIRECTORY_ENTRY_IMPORT for entry in library.imports}
        self.assertEqual(imports[0x5A7270], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@AAN@Z"))
        self.assertEqual(imports[0x5A728C], (b"MSVCIRT.dll", b"??5istream@@QAEAAV0@AAH@Z"))
        for site, target in ((0x471246, 0x474D40), (0x471257, 0x474D40),
                             (0x4712EC, 0x472A80), (0x471316, 0x472DD0),
                             (0x471E20, 0x42C6F0), (0x471E64, 0x474DD0),
                             (0x471E8E, 0x474230), (0x47209D, 0x4744E0),
                             (0x474256, 0x459820), (0x42C71E, 0x42CA90)):
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, 1), b"\xe8")
                self.assertEqual(site + 5 + struct.unpack("<i", self.read(site + 1, 4))[0], target)
        for site, encoded in ((0x472DF8, "88543704"),  # byte adjacency IDs
                              (0x471E2E, "b924000000"),  #36 DWORD zeroed record
                              (0x474282, "b907000000"),  # seven DWORD temp copy
                              (0x45983E, "884818"),  # only byte24 initialized
                              (0x47448E, "c74554ffffffff"),
                              (0x4744B2, "d9fadc3d40955a00")):
            expected = bytes.fromhex(encoded)
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, len(expected)), expected)
        self.assertEqual(struct.unpack("<d", self.read(0x5A9540, 8))[0], 1)

    def test_original_calico_static_rows_feed_recovered_consumers(self):
        resource = PeFile(self.game / "Resource" / "Catz" / "Calico.cat").get("LNZ", "CA")
        self.assertEqual(sha256(resource).hexdigest(), "5599b42a871d0c45ffb1d64d4e1615deed9646681518e915a22726fa007dd1f1")
        text = resource.decode("cp1252")
        def prefix(header, count):
            body = text.split(header, 1)[1].split("[", 1)[0]
            rows = []
            for source in body.splitlines():
                line = source.split(";", 1)[0].strip()
                if not line:
                    continue
                if line.startswith("#"):
                    break
                rows.append(line)
                if len(rows) == count:
                    break
            self.assertEqual(len(rows), count)
            return rows
        lines, paints = prefix("[Linez]", 12), prefix("[Paint Ballz]", 16)
        expected_lines = []
        for line in lines:
            a, b, fuzz, outline, left, right, first, second = map(int, re.split(r"[\s,]+", line))
            expected_lines.append([a, b, fuzz, first, second, outline, left, right,
                                   -1 if left == right == -1 else 0, 1])
        expected_paints = []
        for line in paints:
            values = re.split(r"[\s,]+", line)
            ball, size = map(int, values[:2]); xyz = list(map(float, values[2:5]))
            reciprocal = 1 / math.sqrt(sum(value * value for value in xyz))
            expected_paints.append({"ball": ball, "size": size, "direction": [value * reciprocal for value in xyz],
                                    "color": 77, "outline": -1, "texture": -1, "projection": 1})
        root = Path(__file__).resolve().parents[2]
        node = root / ".venv" / "Lib" / "site-packages" / "playwright" / "driver" / "node.exe"
        program = r"""
import fs from "node:fs";
import {createNativeLnzLinesPaint,createNativeLnzPaintStorage} from "./web/petz/native-lnz-lines-paint.js";
const input=JSON.parse(fs.readFileSync(0,"utf8"));
const lnz={field3220:0,field14:2,field37d4:new Int32Array(5120),field87d4:new Int32Array(5120),field35cc:new Uint8Array(512),
 field8dc:Array.from({length:512},()=>({field0:-1,field8:{field0:null,field4:0,field8:0}}))};
const allocations=new Set(),scratch=new Uint8Array(28).fill(0xa5);
const world={getNativeLnzParserLocale:()=>"C",getNativeLnzPaintColorScratch:()=>scratch,
 allocateNativePetConstruction(bytes){const value=createNativeLnzPaintStorage(new Uint8Array(bytes));allocations.add(value);return value;},
 freeNativePetConstruction(value){if(!allocations.delete(value))throw new Error("foreign/free twice");}};
const api=createNativeLnzLinesPaint(world,{nextLine:section=>section.length?new TextEncoder().encode(section.shift()+"\0"):null});
api.loadLinez(lnz,input.lines,100);api.loadPaintBallz(lnz,input.paints);
const paints=[];for(let ball=0;ball<512;ball++){const v=lnz.field8dc[ball].field8;for(let i=0;i<v.field4;i++){
 const row=v.field0[i],d=new DataView(row.backing.buffer,row.backing.byteOffset,144);
 paints.push({ball,size:row.field18,direction:[0,8,16].map(at=>d.getFloat64(at,true)),color:row.field38,outline:row.field54,
 texture:row.field34,projection:d.getUint8(0x44)});}}
console.log(JSON.stringify({lines:Array.from({length:lnz.field37cc},(_,i)=>[...lnz.field37d4.subarray(i*10,i*10+10)]),paints,
 owned:allocations.size,compact:lnz.field8dc.every(row=>row.field8.field4===row.field8.field8)}));
"""
        result = subprocess.run([str(node), "--input-type=module", "-e", program], cwd=root,
                                input=json.dumps({"lines": lines, "paints": paints}), text=True,
                                capture_output=True, check=True)
        actual = json.loads(result.stdout)
        self.assertEqual(actual["lines"], expected_lines)
        self.assertEqual(actual["paints"], sorted(expected_paints, key=lambda value: value["ball"]))
        self.assertEqual(actual["owned"], 16)
        self.assertTrue(actual["compact"])

    @unittest.skipUnless(os.name == "nt" and ctypes.sizeof(ctypes.c_void_p) == 8, "Windows x64 x87 corroboration")
    def test_extended_exponent_normalization_matches_actual_x87_at_53_bits(self):
        # Execute only the recovered474495..4744d3 floating-point sequence,
        # adapted to Win64 pointer arguments RCX/RDX and a trailing1.0 input.
        # Save/restore CW;53-bit precision still keeps the x87 exponent range.
        code = bytes.fromhex(
            "4883ec18 d93c24 0fb70424 6625fff0 660d0002 6689442402 d96c2402 "
            "dd4110 dd4108 dd01 d9c0 d8c9 d9c2 d8cb dec1 d9c3 d8cc dec1 "
            "d9fa dc7918 dddb ddd8 ddd8 d9c0 dc09 dd1a d9c0 dc4908 dd5a08 dc4910 dd5a10 "
            "d92c24 4883c418 c3")
        kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel.VirtualAlloc.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_uint32, ctypes.c_uint32]
        kernel.VirtualAlloc.restype = ctypes.c_void_p
        kernel.VirtualProtect.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_uint32, ctypes.POINTER(ctypes.c_uint32)]
        kernel.VirtualFree.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_uint32]
        allocation = kernel.VirtualAlloc(None, len(code), 0x3000, 4)
        self.assertTrue(allocation)
        try:
            ctypes.memmove(allocation, code, len(code))
            previous = ctypes.c_uint32()
            self.assertTrue(kernel.VirtualProtect(allocation, len(code), 0x20, ctypes.byref(previous)))
            normalize = ctypes.WINFUNCTYPE(None, ctypes.POINTER(ctypes.c_double), ctypes.POINTER(ctypes.c_double))(allocation)
            cases = [[value, 0., 0.] for value in [1e200, -1e200, 1e-200, -1e-200, 5e-324, -5e-324]]
            cases += [[1e200, -1e-200, -0.], [1e200, 1e-110, 0.], [5e-324, 1e-323, -5e-324],
                      [0., 0., 0.], [math.inf, -1., -math.inf], [3., 4., 0.], [.3, -.7, .1],
                      [float.fromhex("0x1.fffffffffffffp+1023"), float.fromhex("0x1p-1022"), 0.]]
            random_source = random.Random(474495)
            for _ in range(256):
                # Exercise all binary64 exponents, signs and significands.
                values = [struct.unpack("<d", struct.pack("<Q", random_source.getrandbits(64)))[0] for _ in range(3)]
                if all(math.isfinite(value) for value in values):
                    cases.append(values)
            expected = []
            for values in cases:
                source = (ctypes.c_double * 4)(*values, 1.)
                result = (ctypes.c_double * 3)()
                normalize(source, result)
                expected.append(bytes(result).hex())
        finally:
            self.assertTrue(kernel.VirtualFree(allocation, 0, 0x8000))
        root = Path(__file__).resolve().parents[2]
        node = root / ".venv" / "Lib" / "site-packages" / "playwright" / "driver" / "node.exe"
        program = r"""
import fs from "node:fs";
import {createNativeLnzLinesPaint,createNativeLnzPaintStorage} from "./web/petz/native-lnz-lines-paint.js";
import {normalizedDirection} from "./web/petz/paintball-direction.js";
const cases=JSON.parse(fs.readFileSync(0,"utf8"));
const result=cases.map(values=>{
 const lnz={field14:2,field8dc:Array.from({length:512},()=>({field8:{field0:null,field4:0,field8:0}}))};
 const world={getNativeLnzParserLocale:()=>"C",getNativeLnzPaintColorScratch:()=>new Uint8Array(28),
 allocateNativePetConstruction:bytes=>createNativeLnzPaintStorage(new Uint8Array(bytes))};
 const api=createNativeLnzLinesPaint(world,{nextLine:rows=>rows.length?new TextEncoder().encode(rows.shift()+"\0"):null});
 api.loadPaintBallz(lnz,[`0 20 ${values.join(" ")}`]);
 const backing=lnz.field8dc[0].field8.field0[0].backing;
 const view=new DataView(backing.buffer,backing.byteOffset,24);
 if(values.every(v=>Number(v)===0)){
  const raw=normalizedDirection(0,0,0),out=new Uint8Array(24),ov=new DataView(out.buffer);
  for(let i=0;i<3;i++)if(Number.isNaN(raw[i])){ov.setUint32(i*8,0,true);ov.setUint32(i*8+4,0xfff80000,true);}
  if(view.getFloat64(0,true)!==0||view.getFloat64(8,true)!==0||view.getFloat64(16,true)!==0)throw Error("expected PetzA zero repair");
  return Buffer.from(out).toString("hex");
 }
 return Buffer.from(backing.subarray(0,24)).toString("hex");
});
console.log(JSON.stringify(result));
"""
        tokens = [[repr(value) if math.isfinite(value) else ("-1e309" if value < 0 else "1e309") for value in values] for values in cases]
        result = subprocess.run([str(node), "--input-type=module", "-e", program], cwd=root,
                                input=json.dumps(tokens), text=True, capture_output=True, check=True)
        actual = json.loads(result.stdout)
        for values, native, converted in zip(cases, expected, actual, strict=True):
            with self.subTest(values=values):
                self.assertEqual(converted, native)


@unittest.skipUnless(os.name == "nt", "Installed x86 legacy CRT evidence")
class NativeLnzDoubleCrtEvidenceTests(unittest.TestCase):
    def test_complete_pinned_double_scanner_and_strtod_import(self):
        path = Path(os.environ.get("WINDIR", r"C:\Windows")) / "SysWOW64" / "msvcirt.dll"
        pe = pefile.PE(str(path))
        if sha256(pe.__data__).hexdigest() != "12a36542e49ee41867396f66a7eae0b67971e3b133d1fbd1e95747dce7765423":
            self.skipTest("Version-specific x86 CRT evidence")
        for start, end, digest in (
            (0x5CE0, 0x5D43, "5f5fb176c33d85be9dd64139fb8bfbcc18e3fc70b861501d6ca8edc2704fd467"),
            (0x6730, 0x6861, "ee7f16341b7de9f0a04527e98c7646d7dc771e30bfbc8f252649273133e9e57c"),
        ):
            self.assertEqual(sha256(pe.get_data(start, end - start)).hexdigest(), digest)
        imports = {entry.address: entry.name for library in pe.DIRECTORY_ENTRY_IMPORT for entry in library.imports}
        self.assertEqual(imports[0x100110CC], b"strtod")
        self.assertEqual(pe.get_data(0x5D09, 2), bytes.fromhex("6a1c"))
        self.assertEqual(pe.get_data(0x6835, 4), bytes.fromhex("0fb6041f"))  # uninitialized token[count]


@unittest.skipUnless(os.name == "nt" and ctypes.sizeof(ctypes.c_void_p) == 8, "x64 CRT corroboration")
class NativeLnzDoubleRuntimeTests(unittest.TestCase):
    def test_live_legacy_double_scanner_failure_and_cap(self):
        library = ctypes.CDLL(str(Path(os.environ.get("WINDIR", r"C:\Windows")) / "System32" / "msvcirt.dll"))
        pointer = ctypes.c_void_p
        def function(name, args, result=pointer):
            method = getattr(library, name); method.argtypes = args; method.restype = result; return method
        construct = function("??0istrstream@@QEAA@PEAD@Z", [pointer, pointer, ctypes.c_int])
        extract = function("??5istream@@QEAAAEAV0@AEAN@Z", [pointer, pointer])
        rdstate = function("?rdstate@ios@@QEBAHXZ", [pointer], ctypes.c_int)
        destroy = function("??1istrstream@@UEAA@XZ", [pointer], None)
        destroy_ios = function("??1ios@@UEAA@XZ", [pointer], None)
        for line, expected, flags in ((b"bad", 77, 2), (b"", 77, 3), (b".", 0, 3),
                                      (b"+", 0, 3), (b"010", 10, 1), (b"0x20", 0, 0),
                                      (b"1e++2", 1, 1), (b"1e309", math.inf, 1),
                                      (b"123456789012345678901234567890", float("123456789012345678901234567"), 2)):
            with self.subTest(line=line):
                storage = ctypes.create_string_buffer(512); backing = ctypes.create_string_buffer(line)
                address = ctypes.addressof(storage); construct(address, backing, 1)
                table = pointer.from_address(address).value
                ios = address + ctypes.c_int.from_address(table + 4).value
                try:
                    value = ctypes.c_double(77); extract(address, ctypes.byref(value))
                    self.assertEqual((value.value, rdstate(ios)), (expected, flags))
                finally:
                    destroy(ios); destroy_ios(ios)


if __name__ == "__main__":
    unittest.main()
