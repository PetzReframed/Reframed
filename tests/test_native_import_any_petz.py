"""File > Import From: ImportAnyPetz 4c4ed0, its Petz II/Petz 3 importers, dialog procedures and menu arms."""
import os
import unittest
from hashlib import sha256
from pathlib import Path

import capstone
import pefile

BODIES = {
    # address: (size, sha256)
    0x4C4ED0: (0x893, '4ab3c1f80a419b1d2bf38c6b9feba0c55175387d44bedcb647951986a28bb5ec'),  # ImportAnyPetz
    0x4C46E0: (0x48C, '27935e6e40388cc198521e052d2f104d5291cb0c00cdc8b3ebcfb2d72da966b8'),  # Petz II importer
    0x4C4B70: (0x355, '69820b3b300ecd6bbe0528f6d4385159a841bfd5e34fc62854b4dfdb722953e3'),  # Petz 3 importer
    0x4C3270: (0x64, 'e98e663f11954be9efdf4f7d4cc4902f2a474ab867e37df245ac8568a5cfebb7'),   # FoundFileProgress
    0x4C32E0: (0x2A0, 'a4e2450f16bc427aff7208dc8f98ee802cc612b10fed5887d60c58dcfec49899'),  # FoundAFile
    0x4C3590: (0x1E0, '85f992c340277a2a23008a14d219f5451aae5878d75091d8e024d378a2d581f2'),  # dialog 168
    0x4C3770: (0x1E, 'b1de87f877d82ba773dac6fff4a751786fc500b2a53c1aa1e0b63c98f8f97bc5'),   # dialog 169
    0x4C5BB0: (0x144, '3f0f3bece8e6e4c80b143c2cb15f5ed8eb4bcfbad90eb0abe4cbae230b37d580'),  # dialog 192
    0x4C5D80: (0xB7, 'ce58a2571feaf85222a412da65a066fe7094ec6191fdf04852da8e612a3f04aa'),   # dialog 178
    0x4C5E40: (0x52, '324e0d881f79caaae614fbd5e3b66458b0caf5fca7990d7abb10528ef42cc403'),   # DoImportPetzIIWaitDialog
    0x411190: (0x156, 'b0ade29f83f09b74c1fdf3a8bc4f0813c1946e0e94f57170e3f4a2f8bf4e53ee'),  # DoGetUserNameIfNeededDialog
    0x410F80: (0x205, '50090a119039fbe476a02789112998c50cf60ffa260cecf787d631dbcd8a4961'),  # dialog 189
    0x4DA600: (0x40C, 'a23c27e732f37d1d9993b12e23c302a28bfe74238f83f6c8c4da83b8f0990279'),  # Petz 3 validation
    0x4D8030: (0x21, '84cf377daac63f564d45803a67fd880a1fcb368d746b478624fbaadb6917e086'),   # PetzInfo::CheckSum
    0x404B4B: (0x1A4, 'b0ff1896471dda36c8ae54054d9055c2ffab9c4a380983504f11d2611b520898'),  # Petz II / Petz 3 arms
    0x5B6FCC: (0x8,'37c3ee8e81128e05256a81f1c4cc2e8e7cd317c7064bfc0e779893ab2550ab23'),    # FindFiles subclass table
}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class NativeImportAnyPetzEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(str(path), fast_load=True)
        cls.image = cls.pe.get_memory_mapped_image()
        cls.md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def code(self, address, size):
        return self.image[address - 0x400000:address - 0x400000 + size]

    def ins(self, address, size):
        return {i.address: (i.mnemonic, i.op_str) for i in self.md.disasm(self.code(address, size), address)}

    def dword(self, address):
        return int.from_bytes(self.code(address, 4), 'little')

    def test_complete_bodies(self):
        for address, (size, digest) in BODIES.items():
            self.assertEqual(sha256(self.code(address, size)).hexdigest(), digest, hex(address))

    def test_menu_arms_hold_the_monitor_and_rescan_after_a_count(self):
        arm = self.ins(0x404B4B, 0x1A4)
        for at, op in [(0x404B56, ('mov', 'byte ptr [eax + 0x14], 1')), (0x404B5B, ('call', 'dword ptr [0x5a71ec]')), (0x404B63, ('push', '2')),
                       (0x404B65, ('call', '0x4c4ed0')), (0x404B6F, ('jle', '0x404bd5')), (0x404B72, ('call', '0x4c5e40')),
                       (0x404B82, ('push', '0x63ae78')), (0x404B87, ('call', '0x41c510')), (0x404B91, ('mov', 'byte ptr [eax + 0x168], 0')),
                       (0x404BA4, ('mov', 'byte ptr [esi + 0x15], 1')), (0x404BA9, ('call', 'dword ptr [0x5a71f0]')), (0x404BB5, ('push', '0x862')),
                       (0x404C1D, ('push', '3')), (0x404C1F, ('call', '0x4c4ed0')), (0x404C8E, ('call', 'dword ptr [0x5a7614]')),
                       (0x404C9E, ('call', '0x45f0f0')), (0x404CA4, ('call', 'dword ptr [0x5a7574]')), (0x404CAB, ('mov', 'al, 1'))]:
            self.assertEqual(arm[at], op, hex(at))
        # The Dogz 1.0 / Catz 1.0 arms call types 0 and 1 without the monitor or rescan.
        self.assertEqual(self.ins(0x404B09, 0x30)[0x404B0D], ('call', '0x4c4ed0'))

    def test_import_any_petz_dialogs_messages_and_open_file_name(self):
        body = self.ins(0x4C4ED0, 0x893)
        for at, op in [(0x4C4EFB, ('mov', 'dword ptr [esp + 0x3d0], 0x5b6fcc')), (0x4C501C, ('push', '2')), (0x4C5027, ('call', '0x4c13d0')),
                       (0x4C5086, ('push', '0x30')), (0x4C5088, ('push', '0x1bcc')), (0x4C50C4, ('call', '0x411190')),
                       (0x4C5137, ('push', '0x4c3590')), (0x4C513E, ('push', '0xa8')), (0x4C5157, ('cmp', 'eax, 3')),
                       (0x4C51BE, ('cmp', 'esi, 0x1a')), (0x4C51A7, ('cmp', 'eax, 5')), (0x4C51AC, ('cmp', 'eax, 4')),
                       (0x4C51CF, ('push', '0x4c3770')), (0x4C51E0, ('push', '0xa9')), (0x4C53F1, ('mov', 'dword ptr [esp + 0xa0], 0x1000')),
                       (0x4C5412, ('call', '0x594676')), (0x4C54EF, ('call', '0x4c46e0')), (0x4C550B, ('mov', 'dword ptr [0x66aa28], 0xacb0002')),
                       (0x4C5515, ('call', '0x4c4b70')), (0x4C55E1, ('push', '0x63')), (0x4C5618, ('call', '0x4784a0')),
                       (0x4C5675, ('push', '0')), (0x4C5677, ('push', '0x1bc6')), (0x4C5695, ('cmp', 'eax, 6')), (0x4C5723, ('call', '0x4c4ed0'))]:
            self.assertEqual(body[at], op, hex(at))
        # Dialog 168 answers 0..3 (jump table 4c5764): Auto Search with network drives, without, Manual, Cancel.
        self.assertEqual([self.dword(0x4C5764 + 4 * i) for i in range(4)], [0x4C516B, 0x4C5246, 0x4C524D, 0x4C551D])
        strings = {0x649060: b'dogz.exe', 0x64905C: b'*:\\', 0x64906C: b'\\Adopted Petz\\', 0x64902C: b'%s\\Adopted Petz\\%s',
                   0x649010: b'%s\\Adopted Petz\\%s%d.pet', 0x63BF00: b'*.dog', 0x63B728: b'%d = ', 0x63AE78: b'\\Adopted Petz'}
        for address, value in strings.items():
            self.assertEqual(self.code(address, len(value) + 1), value + b'\0')

    def test_importers_dialogs_copy_and_the_null_file_faults(self):
        petz2 = self.ins(0x4C46E0, 0x48C)
        for at, op in [(0x4C46FE, ('call', '0x4da2e0')), (0x4C4897, ('push', '0x4c5980')), (0x4C489D, ('push', '0xab')),
                       (0x4C48CC, ('call', '0x441770')), (0x4C4911, ('push', '0xfde8')), (0x4C4974, ('and', 'ecx, 0xfffffc00')),
                       (0x4C4983, ('add', 'ecx, 0x800')), (0x4C496A, ('push', '0x320')), (0x4C4991, ('call', '0x4d8030')),
                       # fopen failures read FILE+0xc of NULL (the original fault this port replaces with error 5).
                       (0x4C48FD, ('mov', 'eax, dword ptr [0xc]')), (0x4C49B2, ('mov', 'eax, dword ptr [0xc]')),
                       (0x4C4AE9, ('mov', 'esi, 0x204')), (0x4C4B42, ('push', '0x12'))]:
            self.assertEqual(petz2[at], op, hex(at))
        petz3 = self.ins(0x4C4B70, 0x355)
        for at, op in [(0x4C4B80, ('mov', 'dword ptr [0x66aa28], 0xacb0002')), (0x4C4B98, ('call', '0x4da600')), (0x4C4BD2, ('push', '0x1c0b')),
                       (0x4C4C0E, ('push', '0x1c06')), (0x4C4C98, ('push', '0x1c00')), (0x4C4D3A, ('push', '0x4c5bb0')),
                       (0x4C4D40, ('push', '0xc0')), (0x4C4D64, ('push', '1')), (0x4C4D68, ('call', 'dword ptr [0x5a71a0]')),
                       (0x4C4D8A, ('cmp', 'eax, 0x50')), (0x4C4E51, ('mov', 'esi, 0x204')), (0x4C4EAE, ('push', '0x12'))]:
            self.assertEqual(petz3[at], op, hex(at))
        found = self.ins(0x4C32E0, 0x2A0)
        self.assertEqual(found[0x4C3352], ('jmp', 'dword ptr [eax*4 + 0x4c3580]'))
        self.assertEqual([self.dword(0x4C3580 + 4 * i) for i in range(4)], [0x4C3359, 0x4C3388, 0x4C33E7, 0x4C34BB])
        self.assertEqual(found[0x4C33F3], ('call', 'dword ptr [0x5a7350]'))
        self.assertEqual(found[0x4C34A4], ('call', '0x4c46e0'))
        self.assertEqual(found[0x4C3568], ('call', '0x4c4b70'))
        self.assertEqual([self.dword(0x5B6FCC), self.dword(0x5B6FD0)], [0x4C3270, 0x4C32E0])

    def test_petz3_validation_frame_checksums_and_breed_lookup(self):
        body = self.ins(0x4DA600, 0x40C)
        for at, op in [(0x4DA60E, ('mov', 'eax, 0x5c670')), (0x4DA633, ('call', '0x4c8f70')), (0x4DA63F, ('call', '0x4d7b10')),
                       (0x4DA65C, ('push', '0xa1')), (0x4DA6E3, ('call', '0x4c91d0')), (0x4DA6F6, ('mov', 'word ptr [esp + 0x8e0], si')),
                       (0x4DA7C9, ('cmp', 'dword ptr [esp + 0x8e0], 0xacb0002')), (0x4DA7F4, ('call', '0x4db7d0')),
                       (0x4DA8C0, ('call', '0x4db450')), (0x4DA9A6, ('mov', 'dword ptr [esp + 0x14], 0x5b67f8')),
                       (0x4DA9AE, ('call', '0x4bb790')), (0x4DA9BB, ('mov', 'esi, 5'))]:
            self.assertEqual(body[at], op, hex(at))

    def test_dialog_procedures(self):
        choice = self.ins(0x4C3590, 0x1E0)
        for at, op in [(0x4C3590, ('sub', 'esp, 0x244')), (0x4C35A3, ('mov', 'dword ptr [esp + 4], 0x46f')), (0x4C35BB, ('mov', 'dword ptr [esp + 0x10], 0x51e')),
                       (0x4C3607, ('mov', 'esi, dword ptr [esp + 0x24c]')), (0x4C360E, ('push', '0x46e')), (0x4C35F0, ('push', '3')),
                       (0x4C3638, ('call', '0x40a080')), (0x4C364C, ('cmp', 'eax, 0x471')), (0x4C365A, ('push', '2')), (0x4C3750, ('push', '0x46e'))]:
            self.assertEqual(choice[at], op, hex(at))
        self.assertEqual(self.ins(0x4C3770, 0x1E)[0x4C3782], ('mov', 'byte ptr [0x66a680], 1'))
        wait = self.ins(0x4C5D80, 0xB7)
        self.assertEqual(wait[0x4C5DB5], ('add', 'ecx, 0x1c03'))
        self.assertEqual(wait[0x4C5E1C], ('push', '0x490'))
        name = self.ins(0x410F80, 0x205)
        for at, op in [(0x41103C, ('push', '0x40ea10')), (0x4110C5, ('call', '0x441840')), (0x4110EC, ('push', '0x1c')), (0x411120, ('push', '0xb1'))]:
            self.assertEqual(name[at], op, hex(at))
        user = self.ins(0x411190, 0x156)
        self.assertIn(('push', '0xbd'), user.values())
        self.assertIn(('push', '0x1c02'), user.values())
        dialog = self.ins(0x4C5E40, 0x52)
        self.assertEqual((dialog[0x4C5E54], dialog[0x4C5E65]), (('push', '0x4c5d80'), ('push', '0xb2')))


if __name__ == '__main__':
    unittest.main()
