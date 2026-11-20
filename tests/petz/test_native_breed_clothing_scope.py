"""Original evidence that breed clothing rows dress ordinary pets, not only scene hosts.

Every LnZ load builds its Clothing from the loaded text's [Flat Clothing] and
[Add Clothing] rows (470570 -> 429820) without a host gate. Saved clothing
replaces them only for an adopted registry row with a saved version above
0x4d3 (57d920 -> 4c7870). The breed files' own LnZ resources name the plain
sweaters and the pink bow; the host garments are named only by Area .env files."""
from hashlib import sha256
import os
from pathlib import Path
import re
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeBreedClothingScopeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ["PETZ_GAME_DIR"])
        cls.pe = PeFile(cls.root / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Breed clothing evidence requires the verified original")

    def instructions(self, start, end):
        offset = self.pe.rva_offset(start - 0x400000, end - start)
        return {row.address: (row.mnemonic, row.op_str) for row in
                Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.pe.data[offset:offset + end - start], start)}

    def test_exported_names(self):
        exports = {symbol.name: symbol.address + 0x400000 for symbol in
                   pefile.PE(self.root / "Petz 5.exe").DIRECTORY_ENTRY_EXPORT.symbols if symbol.name}
        self.assertEqual(exports[b"??0Clothing@@QAE@AAVLinezCache@@W4ESpecies@@@Z"], 0x429820)
        self.assertEqual(exports[b"?ReallyLoadLinezFile@Linez@@QAEXPBDIPAVXBallz@@AAVLinezCache@@@Z"], 0x470570)
        self.assertEqual(exports[b"?LoadLinezFileStuff@PetSprite@@UAEXPBD@Z"], 0x57D920)
        self.assertEqual(exports[b"?LoadClothes@LnzInfo@@QAE_NXZ"], 0x4C7870)

    def test_every_lnz_load_constructs_clothing_from_its_text(self):
        body = self.instructions(0x4720E2, 0x472130)
        for address, expected in (
            (0x4720E2, ("push", "0x218")), (0x4720E7, ("call", "0x463ff0")),
            # The only branch skips construction when the allocation failed.
            (0x472100, ("je", "0x472117")),
            (0x472102, ("mov", "edx, dword ptr [ebp + 0x18]")),
            (0x472110, ("call", "0x429820")),
        ):
            self.assertEqual(body[address], expected)

    def test_saved_clothing_replaces_rows_only_for_adopted_saves(self):
        body = self.instructions(0x57D920, 0x57D9D8)
        for address, expected in (
            (0x57D951, ("jge", "0x57d966")), (0x57D961, ("or", "edi, 0xffffffff")),
            (0x57D98E, ("call", "0x4c7700")),
            (0x57D995, ("jl", "0x57d9c9")),
            (0x57D9A9, ("cmp", "dword ptr [edx + eax + 0x318], 0x4d3")),
            (0x57D9B4, ("jbe", "0x57d9c9")),
            (0x57D9C2, ("call", "0x4c7870")),
        ):
            self.assertEqual(body[address], expected)

    def test_breed_lnz_names_plain_garments_and_hosts_come_from_areas(self):
        breeds = {"Dogz/Bulldog.dog": ("BD", "[Flat Clothing]", "Red Sweater.clo"),
                  "Dogz/Chihuahua.dog": ("CH", "[Flat Clothing]", "Pink Sweater.clo"),
                  "Dogz/Poodle.dog": ("PD", "[Flat Clothing]", "Pink Sweater.clo"),
                  "Dogz/Scottie.dog": ("SC", "[Flat Clothing]", "Plaid Sweater.clo"),
                  "Catz/Chinchilla Persian.cat": ("RD", "[Add Clothing]", "Pink Bow.clo")}
        for path, (name, section, garment) in breeds.items():
            with self.subTest(path=path):
                module = PeFile(self.root / "Resource" / path)
                text = next(module.data[r.offset:r.offset + r.size] for r in module.resources
                            if r.kind == "LNZ" and r.name == name)
                self.assertIn(section.encode(), text)
                self.assertIn(b"\\Resource\\Clothes\\" + garment.encode(), text)
                self.assertNotRegex(text, rb"(?i)host\.clo")
        named = {}
        for path in sorted((self.root / "Resource").glob("*/*")):
            if path.suffix.lower() in (".dog", ".cat", ".env", ".toy"):
                for tag in set(re.findall(rb"(?i)\b(\w+Host)\.clo", path.read_bytes())):
                    named.setdefault(tag.decode(), set()).add(path.relative_to(self.root / "Resource").as_posix())
        self.assertEqual(named, {"SouthHost": {"Area/South Seas.env"}, "SnowHost": {"Area/Snow Scene.env"},
                                 "CircHost": {"Area/Circus.env"}, "WestHost": {"Area/Wild West.env"},
                                 "ArabHost": {"Area/Arabia.env", "Area/AsianTemple.env"}})


if __name__ == "__main__":
    unittest.main()
