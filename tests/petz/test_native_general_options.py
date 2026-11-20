"""Original evidence for Options > General Options and Options > Screen Saver Options.

4046b0 sends command 0x4e2a to DoGeneralDialog 40a890 (dialog 128, procedure
40b0b0, preview 40a910, Startup shortcut 40aa60, scroll helper 409fd0) and
0x4e2c to Area_ScreenSaver::DoIDM_OPTIONS_SCREENSAVER 4b2df0."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeGeneralOptionsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path = Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"
        cls.pe = PeFile(cls.path)
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("General Options evidence requires the verified original")
        cls.imports = {i.address: i.name.decode() for d in pefile.PE(cls.path).DIRECTORY_ENTRY_IMPORT for i in d.imports if i.name}

    def read(self, start, end):
        offset = self.pe.rva_offset(start - 0x400000, end - start)
        return self.pe.data[offset:offset + end - start]

    def code(self, start, end):
        return list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(start, end), start))

    def check(self, start, end, expected):
        body = {row.address: (row.mnemonic, row.op_str) for row in self.code(start, end)}
        for address, instruction in expected:
            with self.subTest(address=hex(address)):
                self.assertEqual(body[address], instruction)

    def text(self, address):
        return self.read(address, address + 64).split(b"\0")[0]

    def test_initialized_label_string_resources(self):
        expected = {0x20ab: 'Weather Effects', 0x20ac: 'Day-Night Effects',
                    0x20ad: 'Always Night', 0x20ae: 'Off',
                    0x20af: 'Compressed Time', 0x20b0: 'Real Time'}
        for resource, text in expected.items():
            block = self.pe.get('6', str((resource >> 4) + 1))
            at = 0
            for index in range(16):
                count = struct.unpack_from('<H', block, at)[0]
                at += 2
                actual = block[at:at + count * 2].decode('utf-16-le')
                at += count * 2
                if index == (resource & 15):
                    with self.subTest(resource=hex(resource)):
                        self.assertEqual(actual, text)

    def test_bodies_tables_and_imports(self):
        for start, end, digest in (
            (0x40A890, 0x40A90C, "3fb9c1a71447b7c4a3cb667111f527832362961f0b7d5340a3fb06e79b72790b"),
            (0x40A910, 0x40AA52, "eadbd2d38352984bbf39dbd64c873bd179ce69dfe3c11e06db41f0387f394a76"),
            (0x40B0B0, 0x40BDDA, "cfdb326c2299614c0ec280bc9f2f471dee6bc2a66f267ce3d8e1cf75ba636d06"),
            (0x40BDDC, 0x40BEF0, "0e6b88feab1a9174280fb57a2fb21531b31b7d5e8706b47022a82d2d9c5d4aa1"),
            (0x409FD0, 0x40A059, "881fee7895712f6a4697b81c8ba626c4d7706feceea62c323eec80a98e855185"),
            (0x40A05C, 0x40A074, "d03b235592f205a323d51825d32119d4a4e0f76eb131637a6426461cfcfeeab4"),
            (0x4B2DF0, 0x4B2FD1, "f58182489f8be1ac84779e634fde6e242fee615d8c401d200ec7321d51dc82e0"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end)).hexdigest(), digest)
        exports = {s.name: s.address + 0x400000 for s in pefile.PE(self.path).DIRECTORY_ENTRY_EXPORT.symbols if s.name}
        self.assertEqual(exports[b"?DoGeneralDialog@@YAXXZ"], 0x40A890)
        self.assertEqual(exports[b"?DoIDM_OPTIONS_SCREENSAVER@Area_ScreenSaver@@SAXXZ"], 0x4B2DF0)
        for address, name in ((0x5A75B4, "DialogBoxParamA"), (0x5A75D0, "CheckDlgButton"), (0x5A75B8, "IsDlgButtonChecked"),
                              (0x5A75D4, "SetDlgItemTextA"), (0x5A75E0, "GetDlgItem"), (0x5A748C, "EnableWindow"),
                              (0x5A75E4, "ShowWindow"), (0x5A71B8, "FindFirstFileA"), (0x5A71CC, "FindNextFileA"),
                              (0x5A71BC, "FindClose"), (0x5A7380, "qsort"), (0x5A7350, "_stricmp"), (0x5A7608, "SetScrollInfo"),
                              (0x5A7644, "CoInitialize"), (0x5A7648, "CoCreateInstance"), (0x5A7640, "CoUninitialize"),
                              (0x5A7518, "FindWindowA"), (0x5A7564, "SetForegroundWindow"), (0x5A7100, "GetSystemDirectoryA"),
                              (0x5A70FC, "WritePrivateProfileStringA"), (0x5A7004, "RegCreateKeyExA"), (0x5A7018, "RegCloseKey"),
                              (0x5A7538, "SystemParametersInfoA"), (0x5A7444, "ShellExecuteA"), (0x5A7368, "_itoa"),
                              (0x5A7524, "LoadStringA")):
            self.assertEqual(self.imports[address], name)
        # 4046b0: ids 0x4e2a.. index 404e84 into 404e40.
        targets, index = struct.unpack("<3I", self.read(0x404E40, 0x404E4C)), self.read(0x404E84, 0x404E89)
        self.assertEqual([targets[index[0]], targets[index[2]], targets[index[4]]], [0x4049F9, 0x404A13, 0x404A2D])
        self.check(0x4049DB, 0x404A18, ((0x4049DB, ("lea", "eax, [esi - 0x4e2a]")), (0x4049F9, ("call", "0x40a890")),
                                         (0x404A13, ("call", "0x4b2df0"))))
        # GetPetzString 441950 is LoadStringA(Shell +518, id, buffer, size).
        self.check(0x441950, 0x441972, ((0x441964, ("mov", "eax, dword ptr [eax + 0x518]")), (0x44196B, ("call", "dword ptr [0x5a7524]"))))

    def test_do_general_dialog(self):
        self.check(0x40A890, 0x40A90C, (
            (0x40A895, ("mov", "ecx, dword ptr [eax + 0x550]")), (0x40A89D, ("jne", "0x40a90b")),
            (0x40A8B2, ("mov", "byte ptr [0x6587ec], 0")), (0x40A8B9, ("mov", "byte ptr [0x6587ed], 0")),
            (0x40A8C0, ("call", "0x478410")), (0x40A8C5, ("mov", "ecx, dword ptr [eax + 0x34]")),
            (0x40A8CC, ("push", "0")), (0x40A8CE, ("push", "0x40b0b0")), (0x40A8E1, ("push", "0x80")),
            (0x40A8F2, ("call", "dword ptr [0x5a75b4]")), (0x40A908, ("dec", "ecx")),
        ))

    def pairs(self, start, end, load_first):
        """Control id and ShlGlobals byte pairs: CheckDlgButton (load, push id) or IsDlgButtonChecked (push id, store)."""
        rows, found, pending, last = self.code(start, end), [], None, None
        for row in rows:
            if load_first and row.mnemonic == "mov" and "byte ptr [eax + 0x" in row.op_str and row.op_str[1] == "l":
                pending = int(row.op_str.split("+ ")[1].rstrip("]"), 16)
            elif load_first and row.mnemonic == "push" and pending is not None and row.op_str.startswith("0x"):
                found.append((int(row.op_str, 16), pending)); pending = None
            elif not load_first and row.mnemonic == "push" and row.op_str.startswith("0x") and int(row.op_str, 16) >= 0x3f8:
                last = int(row.op_str, 16)
            elif not load_first and row.mnemonic == "setne":
                pending = last
            elif not load_first and row.mnemonic == "mov" and row.op_str.startswith("byte ptr [eax + 0x") and row.op_str.endswith("], bl"):
                found.append((pending, int(row.op_str.split("+ ")[1].split("]")[0], 16)))
        return found

    def test_option_bytes_and_controls(self):
        boxes = [(0x3FB, 0x3EF), (0x3F9, 0x3F0), (0x3FD, 0x3F1), (0x3F8, 0x3EC), (0x401, 0x3ED), (0x403, 0x3EE),
                 (0x3FA, 0x3E4), (0x402, 0x3E5), (0x404, 0x3F2), (0x400, 0x3F3)]
        self.assertEqual(self.pairs(0x40B15E, 0x40B247, True), boxes)
        self.assertEqual(self.pairs(0x40B7AA, 0x40B8C1, False), boxes + [(0x40B, 0x4F8)])
        # Labels: string ids then control ids, and the weather check box.
        self.check(0x40B247, 0x40B35F, (
            (0x40B254, ("push", "0x20ab")), (0x40B26F, ("push", "0x527")), (0x40B27E, ("mov", "dl, byte ptr [eax + 0x4f8]")),
            (0x40B285, ("push", "0x40b")), (0x40B29A, ("push", "0x20af")), (0x40B2AF, ("push", "0x4f8")),
            (0x40B2C4, ("push", "0x20b0")), (0x40B2D9, ("push", "0x4f9")), (0x40B2EE, ("push", "0x20ad")),
            (0x40B303, ("push", "0x4fa")), (0x40B318, ("push", "0x20ae")), (0x40B32D, ("push", "0x4fb")),
            (0x40B342, ("push", "0x20ac")), (0x40B357, ("push", "0x528")),
        ))
        # Day-Night radios from +4fc (1, 2, 3, else Off), Startup box from 40aa60(0), demo and species gates.
        self.check(0x40B35F, 0x40B476, (
            (0x40B364, ("mov", "eax, dword ptr [eax + 0x4fc]")), (0x40B3B3, ("push", "1")), (0x40B3B5, ("push", "0x4f8")),
            (0x40B3DB, ("push", "0")), (0x40B3DD, ("call", "0x40aa60")), (0x40B3E6, ("push", "0x3ff")),
            (0x40B408, ("mov", "ecx, dword ptr [eax + 0x30]")), (0x40B411, ("push", "0x3fc")),
            (0x40B421, ("cmp", "dword ptr [eax + 0x278], 1")), (0x40B42C, ("push", "0x406")),
            (0x40B44B, ("mov", "cl, byte ptr [eax + 0x3ec]")), (0x40B452, ("push", "0x403")), (0x40B46B, ("push", "0x401")),
        ))
        # Wallpaper rows: "%s\Resource\Wallpaper\logo.bmp" twice, qsort with _stricmp, the "Logo" string last,
        # strcmp against +3f4, then the scroll bar, label and group are hidden.
        self.assertEqual(self.text(0x63B67C), rb"%s\Resource\Wallpaper\logo.bmp")
        self.assertEqual(self.text(0x63B4A8), rb"%s\Resource\Wallpaper\%s")
        self.check(0x40B476, 0x40B6B5, (
            (0x40B476, ("mov", "dword ptr [0x658f88], 1")), (0x40B490, ("push", "0x63b67c")), (0x40B4F7, ("push", "0x42")),
            (0x40B508, ("mov", "dword ptr [0x659530], eax")), (0x40B53F, ("mov", "dword ptr [0x658fac], edx")),
            (0x40B5BD, ("push", "0x40b090")), (0x40B5C2, ("push", "0x104")), (0x40B5C9, ("call", "dword ptr [0x5a7380]")),
            (0x40B5E5, ("push", "0x1b5a")), (0x40B60D, ("add", "eax, 0x3f4")), (0x40B65F, ("dec", "edi")),
            (0x40B679, ("mov", "dword ptr [0x658f40], eax")), (0x40B673, ("push", "0x3fc")), (0x40B68B, ("push", "0x3fe")),
            (0x40B698, ("push", "0x52f")), (0x40B680, ("mov", "esi, dword ptr [0x5a75e4]")), (0x40B6A6, ("mov", "eax, 1")),
        ))
        self.check(0x40B090, 0x40B0A4, ((0x40B09A, ("call", "dword ptr [0x5a7350]")),))

    def test_commands_ok_reset_radios_and_scroll(self):
        # WM_COMMAND: 1 OK, 2 Cancel, 9 Help, 0x3f8 sound gate, 0x404+ table.
        self.check(0x40B728, 0x40B7AA, (
            (0x40B737, ("cmp", "esi, 0x400")), (0x40B743, ("cmp", "esi, 0x3ff")), (0x40B74F, ("cmp", "esi, 0x3f8")),
            (0x40B772, ("call", "0x40a080")), (0x40B793, ("call", "0x401ef0")),
        ))
        targets = struct.unpack("<7I", self.read(0x40BDDC, 0x40BDF8))
        index = self.read(0x40BDF8, 0x40BDF8 + 0xF8)
        self.assertEqual({hex(0x404 + i): hex(targets[b]) for i, b in enumerate(index) if b != 6},
                         {"0x404": "0x40bcfb", "0x473": "0x40bbb1", "0x4f8": "0x40bc29", "0x4f9": "0x40bc4e",
                          "0x4fa": "0x40bc73", "0x4fb": "0x40bcb7"})
        # OK: SetInstData 477ab0 on CDataFile 6658d0 for the two Area options, mode 1/2/3/0, Startup shortcut, SaveGlobals.
        self.assertEqual(self.text(0x63B66C), b"Weather Enabled")
        self.assertEqual(self.text(0x63B65C), b"Day-Night Mode")
        self.check(0x40B8B9, 0x40BAF4, (
            (0x40B8B9, ("push", "3")), (0x40B8BB, ("mov", "byte ptr [eax + 0x4f8], bl")), (0x40B8C1, ("push", "1")),
            (0x40B8CD, ("mov", "ecx, 0x6658d0")), (0x40B8D3, ("push", "0x63b66c")), (0x40B8D8, ("call", "0x477ab0")),
            (0x40B8EE, ("mov", "dword ptr [eax + 0x4fc], 1")), (0x40B90B, ("mov", "dword ptr [eax + 0x4fc], 2")),
            (0x40B928, ("mov", "dword ptr [eax + 0x4fc], 3")), (0x40B939, ("mov", "dword ptr [eax + 0x4fc], 0")),
            (0x40B945, ("push", "4")), (0x40B957, ("push", "0x63b65c")), (0x40B961, ("push", "0x3ff")),
            (0x40B980, ("push", "2")), (0x40B988, ("push", "1")), (0x40B9B2, ("add", "edx, 0x3f4")),
            (0x40BA21, ("call", "0x43c990")), (0x40BA6C, ("call", "0x401380")), (0x40BAC0, ("call", "0x479ed0")),
            (0x40BADC, ("call", "dword ptr [edx + 0xfc]")), (0x40BAEE, ("call", "dword ptr [eax + 0x9c]")),
        ))
        # Reset: SSv +11 and DlgGlobals +166, +167, +16b..+170.
        reset = [row.op_str for row in self.code(0x40BBB1, 0x40BC29) if row.mnemonic == "mov" and row.op_str.startswith("byte ptr")]
        self.assertEqual(reset, ["byte ptr [eax + 0x11], 1"] + [f"byte ptr [eax + {hex(o)}], 1" for o in (0x166, 0x167, 0x16B, 0x16C, 0x16D, 0x16E, 0x16F, 0x170)])
        # Sound gate and the demo build's retail-only dialog 172 (40cb30, string 0x1ba8).
        self.check(0x40BB0E, 0x40BB4F, ((0x40BB1B, ("push", "0x3f8")), (0x40BB2A, ("push", "0x401")), (0x40BB44, ("push", "0x403"))))
        self.check(0x40BCFB, 0x40BDCB, ((0x40BD0D, ("mov", "ecx, dword ptr [eax + 0x30]")), (0x40BD7B, ("push", "0x1ba8")),
                                         (0x40BD80, ("push", "0x40cb30")), (0x40BD87, ("push", "0xac")), (0x40BDB3, ("cmp", "esi, 0x419"))))
        # WM_HSCROLL: 409fd0(hwnd, wParam, lParam, 0, count-1, 4, &658fac), then GetDC/40a910/ReleaseDC.
        self.check(0x40B6B5, 0x40B719, ((0x40B6E0, ("push", "0x658fac")), (0x40B6E6, ("push", "4")), (0x40B6EE, ("call", "0x409fd0")),
                                         (0x40B709, ("call", "0x40a910"))))
        self.assertEqual(list(struct.unpack("<6I", self.read(0x40A05C, 0x40A074))),
                         [0x40A012, 0x409FF9, 0x40A008, 0x409FEF, 0x40A026, 0x40A021])
        self.check(0x409FD0, 0x40A059, ((0x409FEF, ("mov", "ecx, dword ptr [esp + 0x34]")), (0x409FFF, ("inc", "ecx")),
                                         (0x40A018, ("dec", "ecx")), (0x40A021, ("shr", "edx, 0x10")), (0x40A033, ("push", "2")),
                                         (0x40A036, ("mov", "dword ptr [esp + 0x10], 0x1c")), (0x40A03E, ("mov", "dword ptr [esp + 0x14], 4")),
                                         (0x40A04A, ("call", "dword ptr [0x5a7608]")), (0x40A050, ("mov", "eax, 1"))))

    def test_preview_and_startup_shortcut(self):
        # 40a910(hdc, hwnd): the last row loads bitmap 244 (419d20 with throwing 1), other rows OpenDIB 43c990;
        # PaintDIBToDlgItemHANDLE(dib, hwnd, hdc, 0x405, 1, 2), GlobalFree, then the row name without its
        # extension, lower case with a capital first letter, into 0x3fe.
        self.check(0x40A910, 0x40AA52, (
            (0x40A93D, ("push", "0x63b4a8")), (0x40A957, ("dec", "edx")), (0x40A95A, ("jne", "0x40a979")),
            (0x40A95C, ("push", "1")), (0x40A95E, ("push", "0xf4")), (0x40A96F, ("call", "0x419d20")), (0x40A981, ("call", "0x43c990")),
            (0x40A99B, ("mov", "ebx, dword ptr [esp + 0x194]")), (0x40A9A3, ("push", "2")), (0x40A9A5, ("push", "1")),
            (0x40A9A7, ("push", "0x405")), (0x40A9AF, ("call", "0x41a390")), (0x40A9B8, ("call", "dword ptr [0x5a71d0]")),
            (0x40AA0E, ("push", "0x2e")), (0x40AA1E, ("call", "dword ptr [0x5a736c]")), (0x40AA2A, ("call", "dword ptr [0x5a737c]")),
            (0x40AA3C, ("push", "0x3fe")), (0x40AA42, ("call", "dword ptr [0x5a75d4]")),
        ))
        for address, name in ((0x5A7358, "strrchr"), (0x5A736C, "_strlwr"), (0x5A737C, "toupper")):
            self.assertEqual(self.imports[address], name)
        # 40aa60: CoCreateInstance failure goes to 40b072 (esi 0), then CoUninitialize and return esi.
        self.check(0x40AA60, 0x40AAB0, ((0x40AA85, ("call", "dword ptr [0x5a7644]")), (0x40AA98, ("push", "0x5c8f38")),
                                         (0x40AA9D, ("call", "dword ptr [0x5a7648]")), (0x40AAA5, ("jl", "0x40b072"))))
        self.check(0x40B072, 0x40B087, ((0x40B073, ("push", "0x63b4c4")), (0x40B078, ("call", "0x4098f0")), (0x40B080, ("xor", "esi, esi")),
                                         (0x40B082, ("jmp", "0x40adea"))))
        self.assertEqual(self.read(0x5C8F38, 0x5C8F58).hex(), "0114020000000000c000000000000046ee14020000000000c000000000000046")
        self.check(0x40ADEA, 0x40AE10, ((0x40AE06, ("call", "dword ptr [0x5a7640]")), (0x40AE0C, ("mov", "eax, esi"))))
        self.assertEqual(self.read(0x4098F0, 0x4098F1), b"\xc3")

    def test_mouse_holes_closed_reaches_the_lairs(self):
        # Area::RunUpdate: when +68c differs from ShlGlobals +3ef it copies the byte and calls
        # +2dc(byte) on each actor of the +680 vector (the two Lairs).
        self.check(0x4AE172, 0x4AE19F, ((0x4AE17C, ("mov", "eax, dword ptr [ebx + 0x680]")), (0x4AE185, ("mov", "al, byte ptr [ebx + 0x68c]")),
                                         (0x4AE18E, ("call", "dword ptr [edx + 0x2dc]"))))
        self.assertEqual(sha256(self.read(0x49CF70, 0x49CFEE)).hexdigest(), "81ca147c7ca2de8df3d8e9c8d2a2ec018f9adb2d391f871b01ae6f867cf029b1")
        self.check(0x49CF70, 0x49CFEE, ((0x49CF77, ("mov", "edi, dword ptr [ebp + 0x3c24]")), (0x49CF87, ("mov", "esi, 0x646334")),
                                         (0x49CF90, ("mov", "esi, 0x646324")), (0x49CF98, ("call", "0x435010")), (0x49CFAD, ("call", "0x434fe0")),
                                         (0x49CFCF, ("call", "0x4391e0")), (0x49CFD7, ("call", "dword ptr [esi + 0x2c]")), (0x49CFDD, ("push", "1")),
                                         (0x49CFE1, ("call", "dword ptr [edx + 0x4c]"))))
        self.assertEqual(self.text(0x646334), b"LairB")
        self.assertEqual(self.text(0x646324), b"LairA")
        words = lambda base, slots: [struct.unpack("<I", self.read(base + slot, base + slot + 4))[0] for slot in slots]
        self.assertEqual(words(0x5B0AC0, (0x2C, 0x4C, 0x2D8, 0x2DC)), [0x4A8040, 0x4A7D00, 0x49CC10, 0x49CF70])
        # The Family Room module's own Sprite_Lair table (RVA 0x7544) imports the same bodies by ordinal.
        room = Path(os.environ["PETZ_GAME_DIR"]) / "Resource" / "Area" / "Family Room.env"
        self.assertEqual(sha256(room.read_bytes()).hexdigest(), "aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb")
        module = pefile.PE(room); base = module.OPTIONAL_HEADER.ImageBase
        ordinals = {i.address: i.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        exports = {s.ordinal: s.address + 0x400000 for s in pefile.PE(self.path).DIRECTORY_ENTRY_EXPORT.symbols}
        for slot, body in ((0x2C, 0x4A8040), (0x4C, 0x4A7D00), (0x2D8, 0x49CC10), (0x2DC, 0x49CF70)):
            thunk = module.get_dword_at_rva(0x7544 + slot); data = module.get_data(thunk - base, 6)
            self.assertEqual(data[:2], bytes((0xFF, 0x25)))
            self.assertEqual(exports[ordinals[struct.unpack("<I", data[2:6])[0]]], body)

    def test_screen_saver_options(self):
        for address, text in ((0x63E728, b"#32770"), (0x647B08, b"Display Properties"), (0x63B758, b"%s"),
                              (0x647A84, rb"\Petz 5.scr"), (0x647AE4, b"boot"), (0x647AEC, b"SCRNSAVE.EXE"),
                              (0x647AFC, b"SYSTEM.INI"), (0x647ACC, rb"Control Panel\desktop"), (0x63AF04, b"open"),
                              (0x647A90, b"rundll32.exe"), (0x647AA0, b"shell32.dll,Control_RunDLL desk.cpl,10,1"),
                              (0x63AEEC, b"an unknown number of")):
            self.assertEqual(self.text(address), text)
        self.check(0x4B2DF0, 0x4B2FD1, (
            (0x4B2E09, ("call", "dword ptr [0x5a7518]")), (0x4B2E23, ("push", "0x1a")), (0x4B2E25, ("call", "0x401220")),
            (0x4B2E2E, ("call", "dword ptr [0x5a7564]")), (0x4B2E43, ("push", "0x208")), (0x4B2E49, ("call", "dword ptr [0x5a7100]")),
            (0x4B2EAE, ("call", "dword ptr [0x5a70fc]")), (0x4B2EC8, ("push", "0x80000001")), (0x4B2ECD, ("call", "dword ptr [0x5a7004]")),
            (0x4B2EDD, ("call", "dword ptr [0x5a7018]")), (0x4B2EEC, ("push", "0x11")), (0x4B2EEE, ("call", "dword ptr [0x5a7538]")),
            (0x4B2F12, ("call", "dword ptr [0x5a7444]")), (0x4B2F18, ("cmp", "eax, 0x20")), (0x4B2F24, ("mov", "ebx, 0xb")),
            (0x4B2F51, ("mov", "ebx, 1")), (0x4B2F7E, ("mov", "ebx, 6")), (0x4B2F9B, ("push", "0xa")),
            (0x4B2FAA, ("push", "0x84a50000")), (0x4B2FAF, ("push", "0x158e")), (0x4B2FB8, ("push", "0x158d")),
            (0x4B2FBF, ("call", "0x401380")),
        ))
        targets = struct.unpack("<3I", self.read(0x4B2FD4, 0x4B2FE0))
        kinds = {code + 2: hex(targets[b]) for code, b in enumerate(self.read(0x4B2FE0, 0x4B2FFF))}
        self.assertEqual({k: v for k, v in kinds.items() if v != "0x4b2f97"}, {2: "0x4b2f6a", 3: "0x4b2f6a", 8: "0x4b2f3d", 32: "0x4b2f6a"})


if __name__ == "__main__":
    unittest.main()
