"""Original executable evidence for the complete four-name birth dialog."""
import hashlib
import os
from pathlib import Path
import unittest
import capstone
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeBirthDialogEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe').read_bytes()
        assert hashlib.sha256(raw).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(data=raw)
        cls.dis = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        cls.code = cls.pe.get_data(0x11a30, 4032)
        cls.rows = {i.address: (i.mnemonic, i.op_str) for i in cls.dis.disasm(cls.code, 0x411a30)}

    def test_entire_body_automatic_frame_and_message_dispatch(self):
        self.assertEqual(hashlib.sha256(self.code).hexdigest(), '107b9237d6d39c9014cf3b50bfdc9fe7610b3fee0786ec4745516a3cbe3e0627')
        for address, expected in {
            0x411a34: ('sub', 'esp, 0x984'), 0x411a51: ('sub', 'eax, 0xf'),
            0x412470: ('mov', 'ecx, dword ptr [esp + 0x9a0]'),
            0x41247a: ('mov', 'dword ptr [0x658dfc], ecx'),
            0x41248c: ('sub', 'eax, 0x110'), 0x4124a1: ('and', 'eax, 0xffff'),
            0x4129e7: ('add', 'esp, 0x984'), 0x4129ed: ('ret', '0x10'),
        }.items():
            self.assertEqual(self.rows[address], expected)

    def test_four_name_reads_validation_owner_order_and_native_close(self):
        for address, expected in {
            0x4124fb: ('mov', 'edi, dword ptr [0x5a7490]'),
            0x412506: ('push', '0x658e10'), 0x412518: ('push', '0x658ae8'),
            0x41252a: ('push', '0x658bec'), 0x41253c: ('push', '0x658cf0'),
            0x412549: ('push', '0x32'), 0x41254b: ('call', '0x4783f0'),
            0x412550: ('add', 'eax, 0x240'), 0x41255c: ('call', 'edi'),
            0x412570: ('call', '0x40e940'), 0x4125ea: ('call', '0x40e940'),
            0x412664: ('call', '0x40e940'), 0x4126de: ('call', '0x40e940'),
            0x412744: ('call', '0x441840'), 0x412775: ('call', '0x401220'),
            0x4127e2: ('mov', 'ebx, dword ptr [0x5a75fc]'),
            0x4127f6: ('mov', 'ebp, dword ptr [0x5a7484]'),
            0x412824: ('call', 'dword ptr [0x5a70bc]'),
            0x412837: ('call', '0x401ef0'),
        }.items():
            self.assertEqual(self.rows[address], expected)
        # Cancel and WM_CLOSE delete the picture, then close without restoring edits.
        for start, end in [(0x411a5d, 0x411a96), (0x4124bb, 0x4124f4)]:
            calls = [op for address, (mnemonic, op) in self.rows.items() if start <= address < end and mnemonic == 'call']
            self.assertEqual(calls, ['dword ptr [0x5a70bc]', '0x401ef0'])

    def test_original_resources_font_flags_pictures_and_shared_singleton(self):
        for address, expected in {
            0x411a96: ('mov', 'esi, 0x17c'), 0x411aa9: ('cmp', 'esi, 0x18c'),
            0x411ae7: ('mov', 'eax, dword ptr [eax + edi*4 + 0x178]'),
            0x411b01: ('mov', 'ecx, dword ptr [eax + 4]'),
            0x411b2d: ('mov', 'edx, dword ptr [ecx]'),
            0x411b7f: ('mov', 'dword ptr [0x658f28], eax'),
            0x411b9e: ('lea', 'eax, [edx*2 + 0x658fd0]'),
            0x411e3f: ('push', '0x11'), 0x411ef6: ('push', '9'),
            0x411fbf: ('push', '0xa'), 0x4120da: ('push', '1'),
            0x41202c: ('push', '1'), 0x41202f: ('push', '0x4af'),
            0x41214e: ('push', 'edx'), 0x412263: ('push', '0x56f'),
            0x41237d: ('push', '0x570'),
            0x412876: ('mov', 'dword ptr [0x658f10], ecx'),
            0x4128f6: ('mov', 'dword ptr [0x65941c], ecx'),
            0x412931: ('push', '0x1bf4'), 0x41297b: ('call', 'dword ptr [0x5a739c]'),
            0x41298b: ('push', '0x1fe'), 0x41299c: ('call', '0x43d350'),
            0x4129a4: ('mov', 'dword ptr [0x658f84], eax'),
        }.items():
            self.assertEqual(self.rows[address], expected)
        self.assertEqual(self.pe.get_data(0x63b834-0x400000, 12), b'%s %s %s %s\0')
        self.assertEqual(self.pe.get_data(0x63b758-0x400000, 3), b'%s\0')
        self.assertEqual(self.pe.get_data(0x478410-0x400000, 6), bytes.fromhex('a1888a6600c3'))


if __name__ == '__main__':
    unittest.main()
