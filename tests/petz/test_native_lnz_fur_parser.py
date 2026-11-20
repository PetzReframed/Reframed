"""Complete original fur parser, ownership/scanner evidence and untouched AC rows."""
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import subprocess
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeLnzFurParserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(os.environ["PETZ_GAME_DIR"])
        cls.pe = PeFile(cls.game / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Fur parser evidence requires the verified executable")

    def read(self, address, count):
        start = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[start:start + count]

    def test_complete_parser_and_parser_owned_helpers(self):
        for start, end, digest in (
            (0x46AC70, 0x46B5D9, "7cf0bcf5eda420eebba136e240f08536f897d0e25752ec9b693cd817e87e2cd7"),
            (0x46C1C0, 0x46C27B, "a37dea30d89800a696a881edf7ee485cf69913fb5ed2114a4da9cf9e7dd3ab9c"),
            (0x46C6A0, 0x46C772, "85316688f0daec6ddb0717524825b58f444df55649b62447429754bffad19d10"),
            (0x46C780, 0x46C830, "5066473f845f16c8c7f4ce3461441fb263c59c526008ff7244e4004963674405"),
            (0x46C830, 0x46C876, "63a7784c45644e4f233736eb0ad14a518642f547e732f2801eb5698e5ad78272"),
            (0x46C880, 0x46C8DD, "3b68a6bab30327accf8adeb6f0558ce0063bacc5ecbeb8a269907a21fcc5a2db"),
            (0x46C8E0, 0x46CA4B, "839a4279a2f0ede44565b10ced16788faf16aa1a7412b5292d6c4b1c10a8e3c4"),
            (0x46CD00, 0x46CE90, "6af21aa0fc6bd35736d8d3d688f0fb2714a69821df793c6816d3655691f9af72"),
            (0x48FAE0, 0x48FB7F, "c44acf12fc1d299945d3a7cd7bfe13d1d2001a3fa4ae1524e30590575474a130"),
            (0x476A10, 0x476AED, "35b3e571ed7884066c9109ec3e20847f732f329138ffcc43bdd205b614027c2c"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_section_names_factor_dispatch_success_flag_padding_and_unwind(self):
        for address, text in ((0x5AA3C8, "[Fur Color Areas]"), (0x5AA3DC, "[Fur Pattern Balls]"),
                              (0x5AA3F0, "[Fur Markings]"), (0x5AA400, "[Marking Factor]"),
                              (0x5AA414, "[Spot Factor]"), (0x5AA424, "rampbase:"), (0x5AA430, "addballs:")):
            self.assertEqual(self.read(address, len(text) + 1), text.encode() + b"\0")
        for index in (19, 20):
            branch = self.read(0x476B10 + index - 2, 1)[0]
            self.assertEqual(branch, 4)
            self.assertEqual(struct.unpack("<I", self.read(0x476AF0 + branch * 4, 4))[0], 0x476AB1)
        self.assertEqual(self.read(0x476A26, 6), bytes.fromhex("c70000000000"))  # minimum0
        self.assertEqual(self.read(0x476AB1, 12), bytes.fromhex("c70164000000c70664000000"))  # maximum/default100
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x46AC70, 0x969), 0x46AC70))
        stores = [item.address for item in instructions if item.mnemonic == "mov" and item.op_str == "byte ptr [esp + 0x13], 1"]
        self.assertEqual(stores, [0x46AF60, 0x46B111])  # only areas/patterns set return flag
        self.assertEqual(self.read(0x46B2D2, 5), bytes.fromhex("c644243400"))  # only low flag byte
        self.assertEqual(self.read(0x46B2E0, 4), bytes.fromhex("8b4c2434"))  # copy full flag+padding
        info = struct.unpack("<7I", self.read(0x5D9EB0, 28))
        self.assertEqual(info, (0x19930520, 16, 0x5D9ED0, 0, 0, 0, 0))  # no catches
        entries = [struct.unpack("<iI", self.read(info[2] + i * 8, 8)) for i in range(16)]
        self.assertEqual(entries[7], (-1, 0x596383))  # full temporary marking destructor
        self.assertEqual(entries[12], (7, 0x5963AC))  # stream -> marking unwind
        self.assertEqual(self.read(0x596383, 6), bytes.fromhex("8d8d34feffff"))
        self.assertEqual(0x596389 + 5 + struct.unpack("<i", self.read(0x59638A, 4))[0], 0x46B5E0)
        pe = pefile.PE(data=self.pe.data)
        imports = {entry.address: entry.name for library in pe.DIRECTORY_ENTRY_IMPORT for entry in library.imports}
        self.assertEqual(imports[0x5A72F4], b"?peek@istream@@QAEHXZ")
        self.assertEqual(imports[0x5A725C], b"?get@istream@@QAEHXZ")
        self.assertEqual(imports[0x5A729C], b"??5istream@@QAEAAV0@PAD@Z")

    def test_original_alley_cat_fur_rows_parse_with_real_owned_nested_storage(self):
        source = PeFile(self.game / "Resource" / "Catz" / "Alley Cat.cat").get("LNZ", "AC")
        self.assertEqual(sha256(source).hexdigest(), "119bb136506406652cd79715f8ac4d70ffbb11133dd6952d374421e476567f6b")
        text = source.decode("cp1252")
        sections = {}
        for name in ("[Fur Color Areas]", "[Fur Markings]"):
            body = text.split(name, 1)[1].split("[", 1)[0]
            rows = [line.split(";", 1)[0].strip() for line in body.splitlines()]
            sections[name] = [row for row in rows if row]
            self.assertFalse(any(row.startswith("#") for row in sections[name]))
        self.assertEqual(len(sections["[Fur Color Areas]"]), 1)
        self.assertEqual(len(sections["[Fur Markings]"]), 6)
        expected = []
        for line in sections["[Fur Markings]"]:
            kind, *tokens = line.split()
            expected.append({"type": int(kind), "balls": [int(token) for token in tokens if ":" not in token],
                             "paints": [int(value) for token in tokens if ":" in token for value in token.split(":")]})
        program = r"""
import fs from "node:fs";
import {createNativeLnzFurParser} from "./web/petz/native-lnz-fur-parser.js";
import {createNativeLnzFurLifecycle} from "./web/petz/native-lnz-fur-lifecycle.js";
const headers=JSON.parse(fs.readFileSync(0,"utf8")),v=()=>({field0:null,field4:0,field8:0}),owned=new Set();
const fur={field0:{field8:67},field4:new Int32Array(10),field2c:new Int32Array(15)};
for(const key of ["field68","field74","field80","field94","fielda0"])fur[key]=v();
const world={getNativeLnzParserLocale:()=>"C",getNativeLnzFurMarkingScratch:()=>new Uint8Array(4).fill(0xa5),
 allocateNativePetConstruction(bytes){const a=new Uint8Array(bytes).fill(0xcd);owned.add(a);return a;},
 freeNativePetConstruction(a){if(!owned.delete(a))throw new Error("foreign/double free");}};
const section={name:null,index:0};
const api=createNativeLnzFurParser(world,{select(s,name){s.name=name;s.index=0;return Object.hasOwn(headers,name);},
 nextLine(s){const rows=headers[s.name];return s.index<rows.length?new TextEncoder().encode(rows[s.index++]+"\0"):null;}});
const success=api.parse(fur,section),marks=fur.field80.field0.slice(0,fur.field80.field4).map(m=>({type:m.field0,
 balls:[...m.field4.field0.subarray(0,m.field4.field4)],paints:Array.from({length:m.field1c.field4},(_,i)=>{
 if(m.field1c.field0[i*3+2]!== (0xa5a5a500|0))throw new Error("lost native padding");
 return [...m.field1c.field0.subarray(i*3,i*3+2)];}).flat()}));
const output={success,areas:[...fur.field4],groups:[...fur.field2c],marks,capacity:fur.field80.field8};
createNativeLnzFurLifecycle(world).destroy(fur);output.outstanding=owned.size;
console.log(JSON.stringify(output));
"""
        root = Path(__file__).resolve().parents[2]
        node = root / ".venv" / "Lib" / "site-packages" / "playwright" / "driver" / "node.exe"
        completed = subprocess.run([str(node), "--input-type=module", "-e", program], cwd=root,
                                   input=json.dumps(sections), capture_output=True, text=True, check=True)
        actual = json.loads(completed.stdout)
        self.assertEqual(actual, {"success": True, "areas": [2] + [-1] * 9,
                                  "groups": [0] * 6 + [-1] * 9, "marks": expected, "capacity": 6, "outstanding": 0})


@unittest.skipUnless(os.name == "nt", "Installed x86 legacy CRT evidence")
class NativeLnzFurStreamEvidenceTests(unittest.TestCase):
    def test_pinned_unformatted_peek_get_and_char_pointer_extraction(self):
        path = Path(os.environ.get("WINDIR", r"C:\Windows")) / "SysWOW64" / "msvcirt.dll"
        pe = pefile.PE(str(path))
        if sha256(pe.__data__).hexdigest() != "12a36542e49ee41867396f66a7eae0b67971e3b133d1fbd1e95747dce7765423":
            self.skipTest("Version-specific x86 CRT evidence")
        for start, end, digest in ((0x6300, 0x6332, "b33f48a6979a8ecd7e3301cf4228d6f47175b8ccac5b498abce42feb996ac273"),
                                   (0x68C0, 0x6906, "fe94e819a4992bbb8a8e35f700c5b9ab723d34c5cb7708db6cbe0970ad9a0a17"),
                                   (0x6020, 0x60DC, "500fd4c062565ff7df450e748bf3dc610d2b541b54dfe841869a84f96b48dd8c")):
            self.assertEqual(sha256(pe.get_data(start, end - start)).hexdigest(), digest)
        self.assertEqual(pe.get_data(0x6304, 2), b"\x6a\x01")  # peek ipfx(1), no skipws
        self.assertEqual(pe.get_data(0x68C3, 2), b"\x6a\x01")  # get ipfx(1)
        self.assertEqual(pe.get_data(0x6027, 2), b"\x6a\x00")  # char* ipfx(0)


if __name__ == "__main__":
    unittest.main()
