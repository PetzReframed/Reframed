"""Read-only byte evidence for application palette provenance and ownership."""

from hashlib import sha256
import os
from pathlib import Path
import re
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativePaletteStateTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Palette evidence requires the verified executable")

    def read(self, start, count):
        offset = self.pe.rva_offset(start - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def instructions(self, start, end):
        return {
            i.address: (i.mnemonic, i.op_str)
            for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end - start), start)
        }

    def test_complete_bounded_routine_hashes(self):
        source = (Path(__file__).parents[2] / "web" / "petz" / "native-palette-state.js").read_text()
        ranges = re.findall(r'\[(0x[0-9a-f]+), (0x[0-9a-f]+), "([0-9a-f]{64})"\]', source)
        self.assertEqual(len(ranges), 4)
        for first, last, digest in ranges:
            start, end = int(first, 16), int(last, 16)
            with self.subTest(start=first):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_original_application_source_and_fixed_bmp_palette_offset(self):
        self.assertEqual(self.read(0x63FA60, 17), b"\\Art\\palette.bmp\0")
        self.assertEqual(self.read(0x63FA50, 13), b"\\Art\\pal.out\0")
        self.assertEqual(self.read(0x63FA48, 7), b"%x%x%x\0")
        code = self.instructions(0x450320, 0x45081A)
        self.assertEqual(code[0x4503B3], ("call", "0x441ce0"))
        self.assertEqual(code[0x4503C8], ("mov", "ecx, 0x100"))
        self.assertEqual(code[0x4503CD], ("add", "esi, 0x36"))
        self.assertEqual(code[0x4503D0], ("mov", "edi, 0x662cd8"))
        self.assertEqual(code[0x4503D5][0], "rep movsd")
        self.assertEqual(code[0x45046D], ("lea", "ecx, [esp + 0x483]"))
        self.assertEqual(code[0x450493], ("add", "esp, 0x14"))

    def test_original_application_palette_resources_live_in_executable_not_breed_dll(self):
        for kind, name, size, digest in (
            ("BMP", "PALETTE", 1630, "067d5cf094baec943d741c2cf974be435bb8395f674be19e31b5611a60d8664e"),
            ("OUT", "PAL", 4426, "92e99fe9d264441b0c9995a8845b2d4b4539cba875b0bd76cb978e6ed11d48ae"),
        ):
            resource = next(r for r in self.pe.resources if (r.kind, r.name, r.language) == (kind, name, "1033"))
            data = self.pe.data[resource.offset:resource.offset + resource.size]
            self.assertEqual(len(data), size)
            self.assertEqual(sha256(data).hexdigest(), digest)
            if kind == "BMP":
                self.assertEqual(data[:2], b"BM")
                self.assertEqual(sha256(data[54:1078]).hexdigest(),
                                 "38d7e3f37a1d86791117f7f8db2e41f8afeb2b85370ce3ea9a6ae0e7f0fcf8ce")
            else:
                rows = data.decode("ascii").splitlines()[3:259]
                self.assertEqual(len(rows), 256)
                self.assertTrue(all(re.match(r"[0-9a-fA-F]{2} [0-9a-fA-F]{2} [0-9a-fA-F]{2}", row[3:]) for row in rows))

    def test_platform_imports_and_color_channel_writes(self):
        pe = pefile.PE(data=self.pe.data)
        imports = {i.address: i.name for entry in pe.DIRECTORY_ENTRY_IMPORT for i in entry.imports}
        for address, name in {
            0x5A7024: b"CreateICA", 0x5A7044: b"GetDeviceCaps",
            0x5A7048: b"GetSystemPaletteEntries", 0x5A74A0: b"GetSysColor",
            0x5A70B4: b"DeleteDC", 0x5A75F8: b"GetDC", 0x5A7600: b"ReleaseDC",
            0x5A7028: b"GetSystemPaletteUse", 0x5A7020: b"CreatePalette",
            0x5A70BC: b"DeleteObject",
        }.items():
            self.assertEqual(imports[address], name)
        code = self.instructions(0x450320, 0x45081A)
        self.assertEqual(code[0x450368], ("mov", "dword ptr [eax + 0x298], esi"))
        self.assertEqual(code[0x4504D8], ("mov", "byte ptr [eax + 0x662cfa], cl"))
        self.assertEqual(code[0x4504E5], ("mov", "byte ptr [eax + 0x662cf8], dl"))
        self.assertEqual(code[0x450509], ("mov", "byte ptr [eax + 0x6630b2], dl"))
        self.assertEqual(code[0x45051C], ("mov", "byte ptr [eax + 0x6630b1], dl"))
        self.assertEqual(code[0x45061F], ("mov", "byte ptr [ecx*4 + 0x662cda], dl"))
        self.assertEqual(code[0x45063E], ("mov", "byte ptr [ecx*4 + 0x662cd8], al"))
        self.assertEqual(code[0x450693], ("mov", "word ptr [esp + 0x70], 0x300"))
        self.assertEqual(code[0x4506E6], ("mov", "byte ptr [esp + eax + 0x77], 1"))
        self.assertEqual(code[0x4507DA], ("call", "dword ptr [0x5a7020]"))

    def test_shared_defaults_are_pe_zero_fill_not_a_default_breed_palette(self):
        pe = pefile.PE(data=self.pe.data)
        section = next(s for s in pe.sections if s.Name.rstrip(b"\0") == b".data")
        for address, size in [(0x6626A8, 4), (0x662CD8, 1024), (0x663388, 256),
                              (0x66560C, 4), (0x665618, 4)]:
            rva = address - 0x400000
            self.assertGreaterEqual(rva, section.VirtualAddress + section.SizeOfRawData)
            self.assertLessEqual(rva + size, section.VirtualAddress + section.Misc_VirtualSize)

    def test_update_deletes_handle_without_rebuilding_lookup_and_master_release_unlocks_owner(self):
        update = self.instructions(0x43DF00, 0x43DF25)
        self.assertEqual([op for mnemonic, op in update.values() if mnemonic == "call"],
                         ["dword ptr [0x5a70bc]", "0x450320"])
        lookup = self.instructions(0x464C00, 0x464EA8)
        self.assertEqual(lookup[0x464C0E], ("mov", "eax, dword ptr [0x66560c]"))
        self.assertEqual(lookup[0x464C22], ("jne", "0x464e98"))
        self.assertEqual(lookup[0x464C7F], ("mov", "dword ptr [0x66560c], eax"))
        release = self.instructions(0x4642C2, 0x4642F5)
        self.assertEqual(release[0x4642CC], ("call", "0x442700"))
        self.assertEqual(release[0x4642DF], ("call", "dword ptr [eax]"))
        self.assertEqual(release[0x4642EB], ("mov", "dword ptr [0x66560c], 0"))


if __name__ == "__main__":
    unittest.main()
