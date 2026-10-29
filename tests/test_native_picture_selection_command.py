"""Read-only original evidence for the complete picture-selection command."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original picture command evidence')
class NativePictureSelectionEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.ops = {}
        for start, size in [(0x415da0, 871), (0x490480, 103), (0x4904f0, 65), (0x594b10, 18), (0x594676, 6), (0x49fb50, 350)]:
            cls.ops.update({i.address: (i.mnemonic, i.op_str) for i in
                            Cs(CS_ARCH_X86, CS_MODE_32).disasm(cls.pe.get_data(start-0x400000, size), start)})

    def check(self, expected):
        for address, instruction in expected.items():
            self.assertEqual(self.ops[address], instruction, hex(address))

    def test_complete_command_and_path_helpers(self):
        for start, size, digest in [
            (0x415da0, 871, '6e6462382f49d1c9e40efa84683949b7de8e4fb9b81c026b8156be97f3574883'),
            (0x490480, 103, 'd43ed30a75fce1e93ff1e1d6f020da34ff7e8ae4b4ecbf7ee73d4d0efa8a56ab'),
            (0x4904f0, 65, 'dd5fdd9ebfedf06d358661619bdce4eb17d36d39355f6065fa02dd4620edee2d')]:
            self.assertEqual(sha256(self.pe.get_data(start-0x400000, size)).hexdigest(), digest)
        self.check({0x415db5: ('sub', 'esp, 0x4c0'), 0x415ee6: ('ret', ''),
                    0x416106: ('ret', ''), 0x490491: ('call', 'dword ptr [0x5a7358]'),
                    0x4904f6: ('mov', 'edi, dword ptr [0x5a7358]'),
                    0x4904ff: ('call', 'edi'), 0x49050b: ('call', 'edi'),
                    0x490517: ('call', 'edi'), 0x490523: ('call', 'edi')})

    def test_picker_constants_actual_win32_import_and_all_live_target_reads(self):
        for address, value in [(0x63b934, b'Select a Picture\0'),
                               (0x63b914, b'Picture files (*.BMP)\0*.bmp;\0\0\0'),
                               (0x63b90d, b'bmp\0'), (0x63b758, b'%s\0'),
                               (0x63b76c, b'XXX\0'), (0x658824, b'\0')]:
            self.assertEqual(self.pe.get_data(address-0x400000, len(value)), value)
        imports = {i.address: (dll.dll, i.name) for dll in self.pe.DIRECTORY_ENTRY_IMPORT for i in dll.imports}
        self.assertEqual(imports[0x5a7638], (b'comdlg32.dll', b'GetOpenFileNameA'))
        self.check({0x415e99: ('mov', 'ecx, dword ptr [eax + 0x550]'),
                    0x415ef2: ('add', 'eax, 0x550'), 0x415f14: ('call', 'dword ptr [0x5a7384]'),
                    0x415f4b: ('call', 'dword ptr [0x5a7324]'),
                    0x415f61: ('call', 'dword ptr [edx + 0x2f0]'),
                    0x415f75: ('call', 'dword ptr [eax + 0x2f0]'),
                    0x415f95: ('call', 'dword ptr [edx + 0x2f0]'),
                    0x415fdf: ('mov', 'dword ptr [esp + 0x4c], 0x4c'),
                    0x416022: ('mov', 'dword ptr [esp + 0x6c], 0x200'),
                    0x416032: ('mov', 'dword ptr [esp + 0x80], 0x180e'),
                    0x41603d: ('call', '0x478410'), 0x41604e: ('mov', 'dword ptr [eax], edi'),
                    0x416050: ('call', '0x594676'), 0x594676: ('jmp', 'dword ptr [0x5a7638]'),
                    0x41605a: ('call', '0x4783f0'), 0x41606d: ('mov', 'dword ptr [eax], ecx'),
                    0x41609e: ('call', '0x4904f0'), 0x4160bd: ('call', 'dword ptr [edx + 0x2ec]')})

    def test_single_eh_state_owns_reference_only_and_normal_tail_is_inline_unlink(self):
        info = struct.unpack('<7I', self.pe.get_data(0x5d7f78-0x400000, 28))
        self.assertEqual(info, (0x19930520, 1, 0x5d7f98, 0, 0, 0, 0))
        self.assertEqual(struct.unpack('<iI', self.pe.get_data(0x5d7f98-0x400000, 8)), (-1, 0x594b10))
        self.check({0x594b10: ('lea', 'ecx, [ebp + 4]'), 0x594b13: ('jmp', '0x4acbf0'),
                    0x594b18: ('mov', 'eax, 0x5d7f78'),
                    0x415e77: ('mov', 'dword ptr [esp + 0x4d0], 0'),
                    0x415eb3: ('mov', 'dword ptr [esp + 0x4d8], 0x5a76ac'),
                    0x415ecb: ('call', '0x4032e0'),
                    0x4160dc: ('mov', 'dword ptr [eax + 8], edx'),
                    0x4160ed: ('mov', 'dword ptr [eax + 4], ecx')})

    def test_set_picture_casts_host_to_alpo_sprite_not_area_before_parent_geometry(self):
        self.assertEqual(sha256(self.pe.get_data(0x9fb50, 350)).hexdigest(),
                         'dfe587da6a36c85800409c6770e189926e7aeb291aeb45cac9f8a25202a74661')
        for address, name in [(0x63bf30, b'.?AVHost@@\0'), (0x63bfb0, b'.?AVAlpoSprite@@\0')]:
            self.assertEqual(self.pe.get_data(address-0x400000+8, len(name)), name)
        self.check({0x49fc02: ('push', '0x63bfb0'), 0x49fc07: ('push', '0x63bf30'),
                    0x49fc0f: ('call', '0x59430c'), 0x49fc1b: ('je', '0x49fc51'),
                    0x49fc23: ('call', 'dword ptr [eax + 0x1ac]'),
                    0x49fc29: ('mov', 'edx, dword ptr [esi]'),
                    0x49fc2f: ('call', 'dword ptr [edx + 0x4c]')})


if __name__ == '__main__':
    unittest.main()
