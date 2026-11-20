"""Read-only original PE fingerprints and ABI evidence for the world scheduler."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for scheduler evidence")
class NativeWorldUpdateEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Scheduler evidence requires the verified original executable")
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def instructions(self, address, size):
        return {item.address: (item.mnemonic, item.op_str)
                for item in self.decoder.disasm(self.read(address, size), address)}

    def test_body_fingerprints(self):
        for address, size, digest in [
            (0x4F3550, 194, "7b7090499fdcd48b5b3396d548f2d3529971f5a773f4126986b2bc5bc2163c8d"),
            (0x4F2BE0, 2148, "82e7a1e73e3b2d358d2e14974e4085a63749f81e89c77e58b7ebfc19f72b0175"),
            (0x4CD940, 201, "7151e3989105df47a753be5cebae63cb5493552139022f52bfccbc6aca8c594f"),
            (0x4CDB10, 388, "f0c3dc582238585bc9f4b511d49604cfeb1a3efb52640802bd4bd2dc70fb741c"),
            (0x4C0B50, 105, "78ace59e6bfd6d37a7a6648bd4611c5197807e560e1df490a88789dc6f6d13ad"),
            (0x4C0BC0, 88, "0c02f8435aa373fe86159355a7b8c8d764324d81de3d36ffbe8f12d7125ec297"),
            (0x4C0C20, 97, "52e360f26f16e6942a2265f3984379e74cbbe4e7d8db9c66f6b7763c3e0c3d8c"),
            (0x45F0F0, 82, "d897aacd7bc053b94cf5f4117da4ee31946c4d241df074d9d61b260e7736e280"),
            (0x4ADDF0, 949, "ea78fb304f3fecc5a072521e073636c704b7965af749154e8b8e456812d9e498"),
            (0x4C15D0, 767, "43f4755bd66d6c071fefe636c472211e688d7b4a88625d2de5aa28cb1f32d6f8"),
            (0x4ACBD0, 32, "25e84199b99fba25212d2800470e09056b35396ad5d68b84e10e72f89ab2c1c6"),
        ]:
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_area_and_crib_phase_tables_and_live_area_tail(self):
        for table in (0x5B590C, 0x5B7C54):
            self.assertEqual(struct.unpack('<III', self.read(table, 12)),
                             (0x4C0B50, 0x4C0BC0, 0x4ADDF0))
        code = self.instructions(0x4ADDF0, 949)
        for address, expected in {
            0x4ADDFF: ('call', '0x4c0c20'),
            0x4ADE18: ('call', '0x4acf50'),
            0x4ADE3B: ('call', '0x4f1b80'),
            0x4ADE64: ('call', 'dword ptr [eax + 0x324]'),
            0x4AE056: ('call', '0x4adaa0'),
            0x4AE071: ('call', '0x4ad7c0'),
            0x4AE18E: ('call', 'dword ptr [edx + 0x2dc]'),
            0x4AE194: ('mov', 'eax, dword ptr [ebx + 0x684]'),
        }.items():
            self.assertEqual(code[address], expected)
        self.assertEqual(self.instructions(0x4B3C80, 6)[0x4B3C80],
                         ('mov', 'eax, dword ptr [0x66a240]'))

    def test_area_initializer_and_static_reference_constructors(self):
        code = self.instructions(0x4AD790, 46)
        self.assertEqual(code[0x4AD799], ('call', '0x4cd430'))
        self.assertEqual(code[0x4AD7A2], ('push', '3'))
        self.assertEqual(code[0x4AD7A6], ('call', '0x4c0790'))
        self.assertEqual(code[0x4AD7AF], ('call', 'dword ptr [eax + 0xf4]'))
        self.assertEqual(code[0x4AD7B9], ('call', 'dword ptr [edx + 0xc]'))
        for table, target in ((0x5B590C, 0x4C15D0), (0x5B7C54, 0x4098F0)):
            self.assertEqual(struct.unpack('<I', self.read(table + 12, 4))[0], target)
            self.assertEqual(struct.unpack('<I', self.read(table + 0xF4, 4))[0], 0x4098F0)
        for entry, receiver in ((0x4A6640, '0x66a088'), (0x4A6680, '0x66a098')):
            code = self.instructions(entry, 22)
            self.assertEqual(code[entry], ('mov', f'ecx, {receiver}'))
            self.assertEqual(code[entry + 5], ('call', '0x4acbd0'))
        code = self.instructions(0x4C15D0, 767)
        self.assertEqual(code[0x4C1604], ('call', '0x463ff0'))
        self.assertEqual(code[0x4C1653], ('call', '0x477e40'))
        self.assertEqual(code[0x4C165E], ('jle', '0x4c189a'))
        self.assertEqual(code[0x4C18B2], ('call', '0x463fe0'))
        self.assertEqual(struct.unpack('<II', self.read(0x5DDDC8, 8)), (0xFFFFFFFF, 0x599CC0))
        self.assertEqual(self.instructions(0x599CC0, 11)[0x599CC6], ('jmp', '0x482160'))
        unwind = self.instructions(0x482160, 26)
        self.assertEqual(unwind[0x48216A], ('call', '0x463fe0'))
        self.assertEqual(unwind[0x482172], ('mov', 'dword ptr [esi], 0'))

    def test_pet_update_live_scene_and_embedded_brain_getter(self):
        code = self.instructions(0x4D2D90, 220)
        self.assertEqual(code[0x4D2DC3], ('mov', 'eax, dword ptr [0x66a820]'))
        self.assertEqual(code[0x4D2DCE], ('add', 'eax, 0x32a'))
        self.assertEqual(code[0x4D2DF4], ('mov', 'eax, dword ptr [0x66a820]'))
        self.assertEqual(code[0x4D2E33], ('mov', 'eax, dword ptr [eax + 0x9b0]'))
        self.assertEqual(code[0x4D2E39], ('lea', 'ecx, [eax + 0x134]'))
        self.assertEqual(code[0x4D2E45], ('call', 'dword ptr [eax + 0xc]'))
        self.assertEqual(struct.unpack('<I', self.read(0x5A95BC + 12, 4))[0], 0x45B580)
        self.assertEqual(self.read(0x45B580, 4), bytes.fromhex('8b4104c3'))

    def test_shell_order_pause_tick_and_exact_global_cursor_receiver(self):
        code = self.instructions(0x4F3550, 194)
        for address, expected in {
            0x4F3584: ("mov", "ecx, dword ptr [esi + 0x2fc]"),
            0x4F358D: ("mov", "ecx, dword ptr [esi + 0x2f8]"),
            0x4F359A: ("call", "dword ptr [edx + 0x2d8]"),
            0x4F35A0: ("mov", "ecx, 0x66a810"),
            0x4F35A5: ("call", "0x4cd940"),
            0x4F35AC: ("jne", "0x4f3601"),
            0x4F35B3: ("mov", "ecx, dword ptr [eax + 0x368]"),
            0x4F35B9: ("inc", "ecx"),
            0x4F35BA: ("mov", "dword ptr [eax + 0x368], ecx"),
            0x4F35C2: ("call", "0x4f2be0"),
            0x4F35C7: ("mov", "ecx, dword ptr [0x663238]"),
            0x4F35CD: ("call", "0x45f190"),
            0x4F35D2: ("mov", "ecx, 0x66a810"),
            0x4F35D7: ("call", "0x4cdb10"),
            0x4F35EE: ("mov", "byte ptr [eax + 0x2c4], bl"),
            0x4F35FC: ("call", "0x45f0f0"),
        }.items():
            self.assertEqual(code[address], expected)
        self.assertEqual(struct.unpack("<I", self.read(0x5B64C8 + 0x2D8, 4))[0], 0x4BA950)

    def test_admission_gates_countdown_and_shared_random_reset(self):
        code = self.instructions(0x4F2BE0, 2148)
        for address, expected in {
            0x4F2C14: ("cmp", "word ptr [eax + 0x348], di"),
            0x4F2C22: ("cmp", "dword ptr [eax + 0x274], edi"),
            0x4F2C2F: ("cmp", "dword ptr [eax + 0x368], 1"),
            0x4F2C3D: ("cmp", "dword ptr [eax + 0x368], 0x50"),
            0x4F2C5B: ("add", "esi, 2"),
            0x4F2C78: ("mov", "cl, byte ptr [eax + 0x2b]"),
            0x4F2C8F: ("dec", "edx"),
            0x4F2C96: ("jle", "0x4f2d10"),
            0x4F2CB2: ("cmp", "dword ptr [eax + 0x368], 0x14"),
            0x4F2CDC: ("dec", "edx"),
            0x4F2CE3: ("jg", "0x4f3433"),
            0x4F2E39: ("jne", "0x4f2e58"),
            0x4F33F2: ("call", "dword ptr [0x5a73a8]"),
            0x4F33FC: ("mov", "ecx, 0x1e"),
            0x4F3413: ("and", "eax, 0x80000007"),
            0x4F3425: ("shl", "esi, 2"),
            0x4F342D: ("mov", "dword ptr [eax + 0x370], esi"),
        }.items():
            self.assertEqual(code[address], expected)

    def test_scene_dispatch_abi_reverse_children_and_phase_specific_gates(self):
        self.assertEqual(struct.unpack("<3I", self.read(0x5B6930, 12)),
                         (0x4C0B50, 0x4C0BC0, 0x4C0C20))
        for table in (0x5B7DF4, 0x5B888C, 0x5B92A4):
            self.assertEqual(struct.unpack("<3I", self.read(table, 12)),
                             (0x4D2860, 0x4A7500, 0x4D2D90))
        code = self.instructions(0x4C0B50, 0x131)
        for address, expected in {
            0x4C0B5A: ("cmp", "dword ptr [esi + 0x10c], 1"),
            0x4C0B7B: ("mov", "edi, dword ptr [esi + 0x114]"),
            0x4C0B81: ("dec", "edi"),
            0x4C0B84: ("mov", "eax, dword ptr [esi + 0x110]"),
            0x4C0B97: ("lea", "ecx, [eax + 0x3430]"),
            0x4C0B9D: ("call", "dword ptr [edx]"),
            0x4C0BA6: ("je", "0x4c0bab"),
            0x4C0C04: ("call", "dword ptr [edx + 4]"),
            0x4C0C2A: ("cmp", "dword ptr [edi + 0x10c], 3"),
            0x4C0C6D: ("call", "dword ptr [edx + 8]"),
            0x4C0C79: ("dec", "eax"),
            0x4C0C7A: ("mov", "dword ptr [0x66a678], eax"),
        }.items():
            self.assertEqual(code[address], expected)

    def test_world_global_services_and_reference_cleanup_order(self):
        code = self.instructions(0x4CDB10, 388)
        for address, expected in {
            0x4CDB14: ("call", "0x4cda10"),
            0x4CDB1E: ("call", "dword ptr [eax]"),
            0x4CDB25: ("call", "dword ptr [edx + 4]"),
            0x4CDB2D: ("call", "dword ptr [eax + 8]"),
            0x4CDB35: ("call", "0x4c1ce0"),
            0x4CDB40: ("call", "0x4cf460"),
            0x4CDB4F: ("call", "0x48e350"),
            0x4CDB8E: ("mov", "dword ptr [0x66a0a4], 0"),
            0x4CDB9A: ("call", "0x4ce070"),
            0x4CDBA4: ("mov", "cl, byte ptr [eax + 0x2da]"),
            0x4CDBB9: ("mov", "cl, byte ptr [eax + 0x2d0]"),
            0x4CDC49: ("call", "dword ptr [eax + 0x220]"),
            0x4CDC89: ("mov", "dword ptr [0x66a094], 0"),
        }.items():
            self.assertEqual(code[address], expected)


if __name__ == "__main__":
    unittest.main()
