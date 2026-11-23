"""Original evidence for the Help menu.

4046b0 sends Help > Help... (0x4e34) to DoHelpThing(0) 40a080 (WinHelpA on
<root>\\petz5.hlp), How To Order (0x4e35) and Startup Screens (0x4e36) to
DoIntroExitDialogs(3 or 2, true, false) 419980, About... (0x4e38) to
DoAboutDialog 40bef0 (dialog 129, procedure 40bf70) and About Area...
(0x4e39) to 40c350 (dialog 190, procedure 40c140), which reads the Area's text
through Area +a0: DownloadArea::LoadAreaAboutText 4b09b0 or Area 4aee40."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile
from server.petz.assets import PeFile
from server.petz.native_application_ui_resources import _SOURCES

# Area modules: the RTTI-located Host vftable of each scene's Area class.
MODULE_AREAS = {"Adoption Center": 0x5CC0, "Arabia": 0x45B8, "AsianTemple": 0x4FCC, "Back Yard": 0x6A20, "Beach": 0x6D3C,
                "Circus": 0x736C, "Editor": 0x202DC, "Family Room": 0x73E0, "Fantasy Castle": 0x5328, "Haunted Mansion": 0x7030,
                "Kitchen": 0x5D48, "Nursery": 0x5024, "Salon": 0x90B4, "Snow Scene": 0x8760, "South Seas": 0x4994, "Wild West": 0xB494}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeHelpMenuTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.game = Path(os.environ["PETZ_GAME_DIR"])
        cls.path = cls.game / "Petz 5.exe"
        cls.pe = PeFile(cls.path)
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Help menu evidence requires the verified original")
        original = pefile.PE(str(cls.path))
        cls.imports = {i.address: i.name.decode() for d in original.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.name}
        cls.exports = {s.ordinal: (s.address + 0x400000, s.name) for s in original.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.strings = {}
        for kind in original.DIRECTORY_ENTRY_RESOURCE.entries:
            if kind.id == 6:
                for block in kind.directory.entries:
                    entry = block.directory.entries[0].data.struct
                    raw, at = original.get_data(entry.OffsetToData, entry.Size), 0
                    for i in range(16):
                        n = int.from_bytes(raw[at:at + 2], "little"); at += 2
                        if n: cls.strings[(block.id - 1) * 16 + i] = raw[at:at + 2 * n].decode("utf-16le")
                        at += 2 * n

    def read(self, start, end):
        offset = self.pe.rva_offset(start - 0x400000, end - start)
        return self.pe.data[offset:offset + end - start]

    def check(self, start, end, expected):
        body = {row.address: (row.mnemonic, row.op_str) for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end), start)}
        for address, instruction in expected:
            with self.subTest(address=hex(address)):
                self.assertEqual(body[address], instruction)

    def text(self, address):
        return self.read(address, address + 64).split(b"\0")[0]

    def test_bodies_imports_and_command_arms(self):
        for start, end, digest in (
            (0x40BEF0, 0x40BF6C, "1ce285fe8f47d104f55997d237a619f8b0ce897631883d7ac39dff51e08dea8e"),
            (0x40BF70, 0x40C13B, "e81e2627e8ab4f548512c6af3b47f3f14ec2d68b5cfce164a65152ec7b36fcc3"),
            (0x40C140, 0x40C350, "53866eea35bf57e47992b510261f48d30026a9ae24a0c6ad4ec31ff04517f49f"),
            (0x40C350, 0x40C3CC, "a0a867e81e2cd236f992280c81e73c86d54d720f2e3d3a3d142c368810f78c79"),
            (0x4B09B0, 0x4B0B5B, "3c1dd5849d1e23f289cd4c5d1cd005dc20275d4ce539b61b26dc8f5badde75dc"),
            (0x479250, 0x479314, "5a27c19fb7bad5cf79fc7133d01e6d8bf3c4923f368905a031e535d23bf78ecc"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end)).hexdigest(), digest)
        self.assertEqual(self.read(0x4AEE40, 0x4AEE45), bytes.fromhex("33c0c20c00"))  # Area +a0: xor eax,eax; ret 0xc
        self.assertEqual(self.read(0x40C34D, 0x40C350), bytes.fromhex("c21000"))
        named = {name: address for address, name in self.exports.values() if name}
        self.assertEqual(named[b"?DoAboutDialog@@YAXXZ"], 0x40BEF0)
        self.assertEqual(named[b"?DoHelpThing@@YAX_N@Z"], 0x40A080)
        self.assertEqual(named[b"?DoIntroExitDialogs@@YAHW4EIntroExitDialogMode@@_N1@Z"], 0x419980)
        self.assertEqual(named[b"?LoadAreaAboutText@DownloadArea@@UBEPADPBDPADH@Z"], 0x4B09B0)
        self.assertEqual(named[b"?MakeVersionString@CShlGlobals@@SAXPADH@Z"], 0x479250)
        for address, name in ((0x5A752C, "BeginPaint"), (0x5A7530, "EndPaint"), (0x5A70C8, "SelectPalette"), (0x5A70CC, "RealizePalette"),
                              (0x5A7524, "LoadStringA"), (0x5A7494, "SendDlgItemMessageA"), (0x5A7490, "GetDlgItemTextA"),
                              (0x5A7584, "GetAsyncKeyState"), (0x5A7324, "sprintf"), (0x5A75D4, "SetDlgItemTextA"),
                              (0x5A75B4, "DialogBoxParamA"), (0x5A760C, "WinHelpA"), (0x5A73C8, "atoi")):
            self.assertEqual(self.imports[address], name)
        # 4046b0: ids 0x4e2a.. index 404e84 into the targets at 404e40.
        targets, index = struct.unpack("<16I", self.read(0x404E40, 0x404E80)), self.read(0x404E84, 0x404E84 + 16)
        self.assertEqual([targets[index[id - 0x4E2A]] for id in (0x4E34, 0x4E35, 0x4E36, 0x4E38, 0x4E39)],
                         [0x404D23, 0x404D42, 0x404D65, 0x404D88, 0x404DA2])
        self.assertEqual(index[0x4E37 - 0x4E2A], 16)  # no arm: 0x4e37 is the menu separator
        self.check(0x404D23, 0x404DBC, ((0x404D23, ("push", "0")), (0x404D25, ("call", "0x40a080")),
                                         (0x404D42, ("push", "0")), (0x404D44, ("push", "1")), (0x404D46, ("push", "3")), (0x404D48, ("call", "0x419980")),
                                         (0x404D65, ("push", "0")), (0x404D67, ("push", "1")), (0x404D69, ("push", "2")), (0x404D6B, ("call", "0x419980")),
                                         (0x404D88, ("call", "0x40bef0")), (0x404DA2, ("call", "0x40c350"))))

    def test_openers(self):
        # Both refuse inside another modal (Shell +550) and open their template with parameter 0.
        self.check(0x40BEF0, 0x40BF6C, ((0x40BEF5, ("mov", "ecx, dword ptr [eax + 0x550]")), (0x40BF2C, ("push", "0")),
                                         (0x40BF2E, ("push", "0x40bf70")), (0x40BF41, ("push", "0x81")), (0x40BF52, ("call", "dword ptr [0x5a75b4]"))))
        self.check(0x40C350, 0x40C3CC, ((0x40C38E, ("push", "0x40c140")), (0x40C3A1, ("push", "0xbe")), (0x40C3B2, ("call", "dword ptr [0x5a75b4]"))))

    def test_about_procedure(self):
        self.check(0x40BF70, 0x40C13B, (
            (0x40C01A, ("lea", "esi, [eax + 0x578]")), (0x40C045, ("push", "0x180")), (0x40C04A, ("push", "0x437")),
            (0x40C050, ("call", "dword ptr [0x5a7494]")), (0x40C05B, ("mov", "ecx, 0xa")), (0x40C061, ("idiv", "ecx")),
            (0x40C06E, ("push", "0x80")), (0x40C074, ("push", "0xa5")), (0x40C07A, ("call", "dword ptr [0x5a7490]")),
            (0x40C086, ("push", "0x11")), (0x40C08A, ("test", "ah, 0x80")), (0x40C090, ("push", "0x10")),
            (0x40C09E, ("add", "eax, 0x555")), (0x40C0B7, ("push", "0x5000000")), (0x40C0BD, ("call", "0x479250")),
            (0x40C0D7, ("call", "dword ptr [0x5a7324]")), (0x40C0EE, ("call", "dword ptr [0x5a75d4]")),
            (0x40C10C, ("mov", "eax, dword ptr [esp + 0x1d8]")), (0x40C125, ("call", "0x401ef0")),
            (0x40BFB2, ("call", "dword ptr [0x5a752c]")), (0x40BFB8, ("mov", "eax, dword ptr [0x6626a8]"))))
        self.assertEqual(self.text(0x6414B8), b"%d.%02d.%02d")
        self.assertEqual(self.strings[1400], "We thank all real pets everywhere and the team members of previous Petz")
        # The loop skips a missing id and stops at the first missing multiple of ten: 143 rows.
        rows, id = [], 0x578
        while id in self.strings or id % 10:
            if id in self.strings: rows.append(self.strings[id])
            id += 1
        self.assertEqual((len(rows), rows[-1]), (143, "This is dedicated, once again, to all you Petz fans!"))

    def test_about_area_procedure(self):
        self.check(0x40C140, 0x40C350, (
            (0x40C17D, ("call", "dword ptr [0x5a752c]")), (0x40C190, ("push", "0x4be")), (0x40C196, ("add", "eax, 0x32a")),
            (0x40C19D, ("mov", "ecx, 0x66a810")), (0x40C1A2, ("call", "0x4ce6c0")), (0x40C1A8, ("call", "0x41a0a0")),
            (0x40C1E6, ("push", "0x7fff")), (0x40C20E, ("call", "dword ptr [eax + 0xa0]")),
            (0x40C229, ("push", "0x4bc")), (0x40C236, ("mov", "ecx, dword ptr [eax + 0x53c]")), (0x40C23C, ("shr", "ecx, 5")),
            (0x40C23F, ("test", "cl, 1")), (0x40C244, ("mov", "edi, 0x63b2b8")), (0x40C26A, ("mov", "byte ptr [edx + ecx], al")),
            (0x40C275, ("push", "0x1eb5")), (0x40C27A, ("call", "0x441950")), (0x40C2BF, ("push", "0x4bd")),
            (0x40C2C5, ("call", "dword ptr [0x5a7490]")), (0x40C2D7, ("call", "0x47b0a0")), (0x40C2F1, ("call", "dword ptr [0x5a7324]")),
            (0x40C302, ("push", "0x4bd")), (0x40C33C, ("call", "0x401ef0"))))
        self.assertEqual(self.text(0x63B2B8), b"Trn")
        self.assertEqual(self.strings[0x1EB5], " Transition")
        # WM_PAINT: the icon bitmap from 4ce6c0 goes straight to 41a0a0 and is never deleted. The browser deliberately
        # repairs this omission once 41a0a0 returns (original-game/bug-fixes.md, "About Area leaks its icon bitmap on every paint").
        calls = [(row.address, row.op_str) for row in Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x40C170, 0x40C1C8), 0x40C170)
                 if row.mnemonic == "call"]
        self.assertEqual(calls, [(0x40C17D, "dword ptr [0x5a752c]"), (0x40C1A2, "0x4ce6c0"), (0x40C1A8, "0x41a0a0"),
                                 (0x40C1B6, "dword ptr [0x5a7530]")])
        # Neither the procedure nor its drawing helper 41a0a0 (which returns at 41a38b) refers to the DeleteObject import.
        delete_object = next(address for address, name in self.imports.items() if name == "DeleteObject")
        for start, end, last in ((0x40C140, 0x40C350, (0x40C34D, "ret")), (0x41A0A0, 0x41A38C, (0x41A38B, "ret"))):
            rows = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end), start))
            self.assertEqual((rows[-1].address, rows[-1].mnemonic), last)
            self.assertEqual([hex(row.address) for row in rows if hex(delete_object) in row.op_str], [])

    def test_area_about_text(self):
        self.check(0x4B09B0, 0x4B0B5B, (
            (0x4B0A16, ("push", "0x32")), (0x4B0A19, ("push", "0x3ea")), (0x4B0A1F, ("call", "dword ptr [0x5a7524]")),
            (0x4B0A3F, ("push", "0x647778")), (0x4B0A5D, ("push", "0x63b9d0")), (0x4B0A63, ("call", "0x441ce0")),
            (0x4B0A70, ("call", "0x4426b0")), (0x4B0A7F, ("call", "0x491590")), (0x4B0A88, ("mov", "ebx, dword ptr [0x5a73c8]")),
            (0x4B0A98, ("push", "0x800")), (0x4B0AAB, ("call", "dword ptr [0x5a7524]")),
            (0x4B0AE4, ("mov", "byte ptr [esi], 0xd")), (0x4B0AE8, ("mov", "byte ptr [esi], 0xa")),
            (0x4B0AFC, ("mov", "byte ptr [esi], 0")), (0x4B0AFF, ("call", "0x491630")), (0x4B0B08, ("call", "0x442700"))))
        self.assertEqual(self.text(0x647778), b"\\Art\\Sprites\\Area\\%s\\About_%s.txt")
        self.assertEqual(self.text(0x63B9D0), b"rt")
        self.assertEqual(self.strings[703][:28], "This is the Adoption Center.")
        # Area +a0 in the exe: Area and its exe subclasses return null, DownloadArea reads the text.
        word = lambda address: struct.unpack("<I", self.read(address, address + 4))[0]
        for table, body in ((0x5B590C, 0x4AEE40), (0x5B5A7C, 0x4B09B0), (0x5B5D84, 0x4AEE40), (0x5B5EC0, 0x4AEE40),
                            (0x5B7B10, 0x4AEE40), (0x5B7C54, 0x4AEE40)):
            self.assertEqual(word(table + 0xA0), body)
        # Every scene module but the Editor imports DownloadArea::LoadAreaAboutText (ordinal 6958) there.
        for name, rva in MODULE_AREAS.items():
            module = pefile.PE(str(self.game / "Resource" / "Area" / f"{name}.env")); base = module.OPTIONAL_HEADER.ImageBase
            ordinals = {i.address: i.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for i in d.imports}
            slot = module.get_dword_at_rva(rva + 0xA0); thunk = module.get_data(slot - base, 6)
            with self.subTest(module=name):
                if name == "Editor":
                    self.assertEqual(slot, 0x10011EC0)
                else:
                    self.assertEqual(thunk[:2], bytes((0xFF, 0x25)))
                    self.assertEqual(ordinals[struct.unpack("<I", thunk[2:6])[0]], 6958)
        self.assertEqual(self.exports[6958][0], 0x4B09B0)

    def test_help_thing(self):
        self.check(0x40A080, 0x40A212, (
            (0x40A099, ("mov", "ecx, dword ptr [eax + 0x30]")), (0x40A0EA, ("push", "0x1ba7")), (0x40A0EF, ("push", "0x40cb30")),
            (0x40A0F6, ("push", "0xac")), (0x40A14B, ("mov", "eax, dword ptr [eax + 0x278]")), (0x40A17B, ("call", "0x441950")),
            (0x40A198, ("push", "0x63b298")), (0x40A1B8, ("push", "2")), (0x40A1C7, ("call", "dword ptr [0x5a760c]")),
            (0x40A1D9, ("push", "9")), (0x40A1F9, ("push", "3"))))
        self.assertEqual(self.text(0x63B298), b"%s%s")
        self.assertEqual({self.strings[id] for id in (0x1EB0, 0x1EB1, 0x1EB2)}, {"\\petz5.hlp"})
        # No F1: accelerator table 125 holds only Ctrl+letter rows, none for Help... (0x4e34).
        offset, size = next((o, n) for kind, name, o, n, _, _ in _SOURCES if (kind, name) == ("9", "125"))
        rows = [struct.unpack_from("<HHHH", self.pe.data, offset + at)[:3] for at in range(0, size, 8)]
        self.assertTrue(all(flags & 1 == 0 and 1 <= key <= 26 for flags, key, _ in rows))
        self.assertNotIn(0x4E34, [command for _, _, command in rows])

    def test_dialog_templates(self):
        rows = {name: (offset, size, digest) for kind, name, offset, size, digest, _ in _SOURCES if kind == "5"}
        for name in ("129", "190"):
            offset, size, digest = rows[name]
            self.assertEqual(sha256(self.pe.data[offset:offset + size]).hexdigest(), digest)
        about = self.pe.data[rows["129"][0]:rows["129"][0] + rows["129"][1]]
        self.assertIn("About Petz 5".encode("utf-16le"), about)
        self.assertIn("Version:  %s".encode("utf-16le"), about)
        area = self.pe.data[rows["190"][0]:rows["190"][0] + rows["190"][1]]
        self.assertIn("Information about the %s Area.".encode("utf-16le"), area)


if __name__ == "__main__":
    unittest.main()
