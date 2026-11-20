"""Read-only original-byte evidence for the Sprite_Hart world update (Host 5bb3a4)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original Hart update evidence")
class NativeHartUpdateEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Hart update evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        cls.imports = {entry.address: entry.name.decode() for dll in cls.pe.DIRECTORY_ENTRY_IMPORT for entry in dll.imports if entry.name}

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def slot(self, table, offset):
        return struct.unpack("<I", self.read(table + offset, 4))[0]

    def body(self, start, end):
        return [(i.address, i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def test_host_and_root_slots(self):
        self.assertEqual([self.slot(0x5BB3A4, offset) for offset in (0, 4, 8)], [0x4E8740, 0x4A7500, 0x4E8A80])
        for offset, body in ((0x28, 0x420C10), (0x2C, 0x4A8040), (0x48, 0x4207B0), (0x1AC, 0x4E8B20), (0x1F8, 0x4A7F70), (0xF8, 0x47F0C0)):
            self.assertEqual(self.slot(0x5BB3D8, offset), body, hex(offset))
        # CursorSprite 5b64c8: PlayFoleySound 4a8ce0 and GetAdjValue 4206c0; 4ba5a0 returns 66a338.
        self.assertEqual([self.slot(0x5B64C8, offset) for offset in (0x2A8, 0x18C)], [0x4A8CE0, 0x4206C0])
        self.assertEqual(self.read(0x4BA5A0, 6), bytes.fromhex("a138a36600c3"))
        self.assertEqual(self.read(0x646F44, 5), b"Crib\x00")

    def test_run_clicks_4e8740(self):
        self.assertEqual(sha256(self.read(0x4E8740, 0x4E8A75 - 0x4E8740)).hexdigest(), "c2b67bdbb236b55c5b2b3ce1f1fd8629c1fffda9a2a91db60f0e7eee6e49c5b1")
        body = self.body(0x4E8740, 0x4E8A75)
        self.assertEqual([op for _, name, op in body if name == "call"], [
            "0x4a7070", "0x4783f0", "dword ptr [edx + 0x28]", "dword ptr [edx + 4]", "0x4783f0", "0x4783f0", "0x4783f0",
            "dword ptr [eax + 0x48]", "dword ptr [edx + 0x48]", "0x4783f0", "0x4783f0", "dword ptr [edx + 0x48]",
            "dword ptr [edx + 0x48]", "0x441800", "0x4ced30", "0x4cdf00", "dword ptr [eax + 0x48]"])
        ops = {(name, op) for _, name, op in body}
        for item in (("mov", "eax, dword ptr [0x66a094]"), ("mov", "eax, dword ptr [0x66a0a4]"), ("mov", "dword ptr [0x66a0a4], edi"),
                     ("mov", "ecx, 0x66a098"), ("mov", "eax, dword ptr [esi + 0x84c]"), ("mov", "dword ptr [eax + 0x514], 0xa"),
                     ("push", "0xd"), ("push", "0x646f44"), ("mov", "ecx, 0x66a810"), ("push", "-1"),
                     ("mov", "dword ptr [esi + 0x840], 2"), ("mov", "byte ptr [esi + 0x848], 1"), ("ret", "")):
            self.assertIn(item, ops, item)
        for operand in ("byte ptr [eax + 0x2da]", "byte ptr [eax + 0x2db]", "dword ptr [eax + 0x2f8]", "dword ptr [eax + 0x2fc]"):
            self.assertTrue(any(op.endswith(operand) for _, _, op in body), operand)

    def test_run_update_4e8a80(self):
        self.assertEqual(sha256(self.read(0x4E8A80, 0x4E8B14 - 0x4E8A80)).hexdigest(), "0e0f6a625fca486c46cc5d2c15d5befd5f34a4d8abe3ee06a21d1c85586692e0")
        body = self.body(0x4E8A80, 0x4E8B14)
        self.assertEqual([op for _, name, op in body if name == "call"], [
            "0x4a7670", "0x4ba5a0", "dword ptr [edx + 0x2a8]", "dword ptr [eax + 0x1f8]", "dword ptr [eax + 0x48]", "dword ptr [eax + 0x1f8]"])
        ops = [(name, op) for _, name, op in body]
        for item in (("cmp", "eax, 0x55"), ("push", "0x11"), ("push", "-1"), ("dec", "eax"), ("jg", "0x4e8aae"),
                     ("mov", "dword ptr [esi + 0x84c], eax"), ("lea", "edx, [esi + 0x830]"), ("push", "1")):
            self.assertIn(item, ops, item)

    def test_non_testing_key_is_pressed_441800(self):
        self.assertEqual(sha256(self.read(0x441800, 0x441839 - 0x441800)).hexdigest(), "75737431d1ebebfb7fd0c92c5a2ecdad509dbef17aed770ce0df846aff5f8e00")
        calls = [op for _, name, op in self.body(0x441800, 0x441839) if name == "call"]
        names = [self.imports[int(op.split("[")[1].rstrip("]"), 16)] for op in calls]
        self.assertEqual(names, ["GetAsyncKeyState", "GetForegroundWindow", "GetWindowThreadProcessId", "GetCurrentThreadId"])


if __name__ == "__main__":
    unittest.main()
