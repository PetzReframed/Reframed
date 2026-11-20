"""Read-only original PetzInfo startup selection and dispatch evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile

@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePetStartupInfoEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        assert sha256(raw).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        cls.pe = pefile.PE(data=raw)
    @classmethod
    def tearDownClass(cls):
        cls.pe.close()
    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)
    def test_body_and_dispatch(self):
        raw = self.read(0x57EA30, 0x9c)
        self.assertEqual(sha256(raw).hexdigest(), "c25f7b35c80c097ad7f37530b45eed60bef0ac072562bf313eeee34a959a075b")
        for offset, target in [(0x90c, 0x57ea30), (0x8fc, 0x57e3b0), (0x44c, 0x57e7d0)]:
            self.assertEqual(struct.unpack("<I", self.read(0x5b7e28 + offset, 4))[0], target)
        self.assertEqual(self.read(0x4d1b63, 6), bytes.fromhex("ff900c090000"))
        at = {i.address: (i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(raw, 0x57ea30)}
        self.assertEqual([args for op,args in at.values() if op == "call"], [
            "dword ptr [eax + 0x8fc]", "dword ptr [edx + 0x44c]", "0x46dea0",
            "dword ptr [edx + 4]", "0x457870"])
        for address, instruction in {
            0x57ea34: ("push", "0"),
            0x57ea52: ("mov", "edi, dword ptr [esi + 0x4b64]"),
            0x57ea63: ("mov", "dword ptr [edi + 0x4c], eax"),
            0x57ea68: ("mov", "edx, dword ptr [0x66aa10]"),
            0x57ea74: ("shl", "eax, 4"),
            0x57eaa0: ("mov", "dword ptr [ecx + 0xc], eax"),
            0x57eaa7: ("add", "eax, 0x1408"),
            0x57eab0: ("mov", "eax, dword ptr [esi + 0x4b64]"),
            0x57eab6: ("mov", "ecx, dword ptr [esi + 0x3080]"),
            0x57eabc: ("add", "eax, 0x9c0"),
        }.items():
            self.assertEqual(at[address], instruction)

    def test_new_info_bodies_and_abstract_species_purecall(self):
        for first, last, digest in [
            (0x57e7d0, 0x57ea2b, "67cde9d2eb0802117764ce91ed36cc13e5929463df270ba6b1cc48c6dff71084"),
            (0x4ee250, 0x4ee2ac, "00040064796a370595c6b1494b6486885e983bcdc214f2fc0a0db7d7a65f868f"),
            (0x530c80, 0x530d3a, "f509db69d4fd360e91669bd731719af0fb87f047d1c997ec401d071284832912"),
            (0x57a120, 0x57a194, "938d4e1c06aa35239040e50f4249ab082369a67bcf57c60b49718f83e7c6195c"),
        ]:
            self.assertEqual(sha256(self.read(first, last-first)).hexdigest(), digest)
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            self.assertEqual(struct.unpack("<I", self.read(table+0x46c, 4))[0], 0x594306)
        self.assertEqual(self.read(0x594306, 6), bytes.fromhex("ff2544735a00"))
        imported = {i.address: i.name for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        self.assertEqual(imported[0x5a7344], b"_purecall")

    def test_concrete_alley_cat_breed_override_is_in_its_module(self):
        path = Path(os.environ["PETZ_GAME_DIR"]) / "Resource" / "Catz" / "Alley Cat.cat"
        with pefile.PE(data=path.read_bytes()) as breed:
            self.assertEqual(struct.unpack("<I", breed.get_data(0x3d20+0x46c, 4))[0], 0x10001410)
            code = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(breed.get_data(0x1410, 0x2a), 0x10001410))
            at = {i.address: (i.mnemonic, i.op_str) for i in code}
            self.assertEqual(at[0x10001414], ("push", "0x46"))
            self.assertEqual(at[0x10001416], ("push", "0x3c"))
            self.assertEqual(at[0x10001427], ("mov", "dword ptr [edi + 0x1c], eax"))
            self.assertEqual(at[0x10001432], ("mov", "dword ptr [eax + 0x28], 0x65"))
            imported = {i.address: i.ordinal for d in breed.DIRECTORY_ENTRY_IMPORT for i in d.imports}
            exported = {i.ordinal: i.address+0x400000 for i in self.pe.DIRECTORY_ENTRY_EXPORT.symbols}
            self.assertEqual(exported[imported[0x100032a8]], 0x490bc0)
            self.assertEqual(exported[imported[0x100035d0]], 0x57e7d0)
    def test_trick_selector_and_all_native_decision_rows(self):
        import ast
        import re
        for first, last, digest in [(0x4db2c0, 0x4db33c, "37ce395910bf369be30ceebe1c0d19886310b6211a732ca1cd47282f14769893"), (0x57a2f0, 0x57a480, "adacc1f2fd36d019e1350af88f4da1d664aab3ba82e1e88a395c06bbb4b6b39b")]:
            self.assertEqual(sha256(self.read(first,last-first)).hexdigest(),digest)
        source=(Path(__file__).resolve().parents[2]/"web"/"petz" / "native-pet-trick-selection.js").read_text()
        rows=re.findall(r'^  \[(0x[0-9a-f]+), (\[\[.*\]\])\],$',source,re.M)
        self.assertEqual(len(rows),15)
        for address,values in rows:
            for index,row in enumerate(ast.literal_eval(values)):
                self.assertEqual(list(struct.unpack('<5i',self.read(int(address,16)+index*20,20))),row)
        self.assertEqual(struct.unpack('<d',self.read(0x5b9df8,8))[0],5.555555555555555)
