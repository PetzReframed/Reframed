"""Read-only original-PE evidence for HandlePetting's newborn call, Pet +988 ILoveYouMom."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile

ROOT = Path(__file__).parents[2]


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native ILoveYouMom evidence")
class NativePetILoveYouMomEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ["PETZ_GAME_DIR"])
        cls.pe = PeFile(cls.root / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("ILoveYouMom evidence requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def uint(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_handle_petting_newborn_calls_pet_988_not_a_sound_slot(self):
        # 51eee4: +47c GetIsNewborn; nonzero -> push 0x22; call [edx+988].
        self.assertEqual(self.read(0x51EEE4, 28), bytes.fromhex("8b45008bcdff907c04000084c0740d8b55006a228bcdff9288090000"))
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.uint(table + 0x988), 0x581840)
            self.assertEqual(self.uint(table + 0x820), 0x56E230)  # MapAndPlayPetSound, the petting states' sound slot
            self.assertEqual(self.uint(table + 0x6C0), 0x4F4A30)
            self.assertEqual(self.uint(table + 0x3A0), 0x4B6EE0)
        named = {name: address for address, name in self.exports().values()}
        self.assertEqual(named[b"?ILoveYouMom@PetSprite@@UAEXW4PetGoalName@@@Z"], 0x581840)
        self.assertEqual(named[b"?LookAtSprite1@PetSprite@@UAEXPAVAlpoSprite@@@Z"], 0x4F4A30)

    def exports(self):
        import pefile
        exe = pefile.PE(data=self.pe.data)
        return {e.ordinal: (0x400000 + e.address, e.name) for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}

    def test_i_love_you_mom_body_mother_lookup_and_default_goal(self):
        self.assertEqual(sha256(self.read(0x581840, 1413)).hexdigest(),
                         "dc923002d6f710c78dcc4fad59b2dd288dc5594d63dcb3b30734d1b4f9c5955e")
        # Registry 66a860/66a85c scan: WORD [pet+3694] == WORD [this+4902]; none -> esi 0.
        self.assertEqual(self.read(0x58184E, 6), bytes.fromhex("8b1560a86600"))
        self.assertEqual(self.read(0x58186B, 7), bytes.fromhex("668bb502490000"))
        self.assertEqual(self.read(0x581874, 6), bytes.fromhex("8b3d5ca86600"))
        self.assertEqual(self.read(0x58187E, 7), bytes.fromhex("6639b394360000"))
        # Not found: xor esi,esi, then mov ecx,[esi+3d50] (a null read); +34(-1, 0); +3a0(-1, 666).
        self.assertEqual(self.read(0x581893, 0x23), bytes.fromhex(
            "33f68b8e503d000083cfff6a00578b01ff50348b16689a020000578bceff92a0030000"))
        self.assertEqual(self.read(0x5819B8, 3), bytes.fromhex("8b3487"))
        # Jump table: goal-10 index bytes 581ddc (0x3b entries), targets 581dc8.
        index = self.read(0x581DDC, 0x3B)
        self.assertEqual({goal + 10: value for goal, value in enumerate(index) if value != 4},
                         {0x0A: 0, 0x19: 1, 0x1C: 2, 0x44: 3})
        self.assertEqual([self.uint(0x581DC8 + 4 * i) for i in range(5)],
                         [0x581A9C, 0x581B73, 0x5818DD, 0x5819C0, 0x581C7A])
        # 581c7a (goal 0x22): -1,-1,-1; this pet reference (second), Empty (first); 99, goal.
        self.assertEqual(self.read(0x581C7A, 0x4B), bytes.fromhex(
            "57575783ec108bcc8964242c55e8f422f5ffc784247c06000012000000e84490f6ff83ec108bcc"
            "8964244050e8d522f5ff6a636a228d4c244c89bc2494060000e8a187f9ff8b8e503d0000"))
        self.assertEqual(self.read(0x581CC5, 14), bytes.fromhex("50c7842464060000130000008b11"))
        self.assertEqual(self.read(0x581CD3, 3), bytes.fromhex("ff5210"))
        # Common tail: mother +6c0(this pet), RET 4.
        self.assertEqual(self.read(0x581D9F, 11), bytes.fromhex("8b16558bceff92c0060000"))
        self.assertEqual(self.read(0x581DC2, 3), bytes.fromhex("c20400"))
        # LookAtSprite1 4f4a30: +dc(1, target, 0, 2500, 0).
        self.assertEqual(self.read(0x4F4A30, 27), bytes.fromhex("8b5424048b016a0068c40900006a00526a01ff90dc000000c20400"))

    def test_shipped_breed_tables_inherit_i_love_you_mom(self):
        import pefile
        exports = self.exports()
        source = (ROOT / "web/petz/native-breed-startup-values.js").read_text(encoding="utf-8")
        import json, re
        rows = json.loads(re.search(r"NATIVE_BREED_STARTUP_EVIDENCE = Object\.freeze\((\[.*?\])\.map", source, re.S).group(1))
        for row in rows:
            folder = "Catz" if row["name"].endswith(".cat") else "Dogz"
            raw = (self.root / "Resource" / folder / row["name"]).read_bytes()
            self.assertEqual(sha256(raw).hexdigest(), row["sha256"], row["name"])
            pe = pefile.PE(data=raw)
            image = pe.OPTIONAL_HEADER.ImageBase
            word = lambda rva: struct.unpack("<I", pe.get_data(rva, 4))[0]
            imports = {i.address: i.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
            code = pe.get_data(word(row["vtableRva"] + 0x988) - image, 6)
            self.assertEqual(code[:2], b"\xff\x25", row["name"])
            self.assertEqual(exports[imports[struct.unpack("<I", code[2:])[0]]][0], 0x581840, row["name"])


if __name__ == "__main__":
    unittest.main()
