"""Read-only evidence for Adopt Now 4de7a0, naming 40fef0 and its dialog procedures."""
import hashlib, os, struct, unittest
from pathlib import Path
import pefile, capstone

BODIES = {
    0x4de7a0: (941, '1868c44186b1b52d3cf751e2aea921dcd127b37b2d7c7328baaf6ff79fcbaa12'),  # Adopt Now
    0x40fef0: (1291, '0f43e8ea9c26a40fa4f0f8d72b7c57a1790600f103dbfbee223877a8da013c6c'),  # naming coordinator
    0x40ea70: (1029, 'd357cb386b2d441a35760e03dd3af0ed1044458945ccd4988c2b5ca999c2efba'),  # naming dialog procedure
    0x40ea10: (93, '55f93a2d01fb94b6c54715704f42ae5c6ca79b4cc27d07d20e559d4ceaac0e18'),    # name edit WM_CHAR filter
    0x40e940: (207, '1778b6f4ecd6ae87339047228ce9c4f19ee1a8ad4d0657bbcaf8affc23c5d89d'),   # duplicate-name check
    0x40f4c0: (1842, '8838c111ab4533bfc024539b89deadec08308be002804c3e128c43f1d4aaade8'),  # pledge dialog procedure
    0x4de310: (412, 'e1fc50995025409678d4d3976bb1c1e33ff97cac38eb0c73ad16460b8fbe4b49'),   # Sprite_Adpt +2d8 saved pets
    0x41c510: (180, '77daab4cef57a54d0c65891e74323037e40ec738d074b514033afd088cb5d1b8'),   # UpdateAdoptedPets short path
    0x49cdd0: (73, '135f5bc4d4b87d85b1cfb382ac5e43e616e6058158766d31ebbb99dc394f5d97'),    # Lair Host +14
}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class AdoptNowEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'), fast_load=True)
        cls.exe.parse_data_directories([pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
        cls.imports = {i.address: i.name.decode() for d in cls.exe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.name}

    def read(self, va, n):
        return self.exe.get_data(va - 0x400000, n)

    def code(self, va):
        size = BODIES[va][0]
        return [f'{i.mnemonic} {i.op_str}' for i in capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32).disasm(self.read(va, size), va)]

    def calls(self, va):
        out = []
        for text in self.code(va):
            if not text.startswith('call '):
                continue
            target = text[5:]
            if target.startswith('dword ptr [0x'):
                out.append(self.imports.get(int(target[11:-1], 16), target))
            elif target.startswith('0x'):
                out.append(target)
        return out

    def test_complete_bodies(self):
        for va, (size, digest) in BODIES.items():
            with self.subTest(va=hex(va)):
                self.assertEqual(hashlib.sha256(self.read(va, size)).hexdigest(), digest)

    def test_command_four_reaches_adopt_now_and_family_room(self):
        self.assertEqual(self.read(0x63aebc, 12), b'Family Room\0')
        text = self.code(0x4de7a0)
        for needle in ['call 0x40fef0', 'push 0xf3', 'call dword ptr [edx + 0x474]', 'mov byte ptr [eax + 0x5bbb2], bl',
                       'mov dword ptr [eax + 0x9bc], ecx', 'mov dword ptr [ecx + 0x18], eax', 'call 0x4b9f80',
                       'call 0x4db210', 'mov byte ptr [eax + 0x5bbb1], 1', 'xor eax, 0x200', 'call 0x4d9d20',
                       'mov byte ptr [esi + 0x15], 1', 'call dword ptr [edx + 0x6c]', 'push 0x63aebc', 'call 0x4ceb10',
                       'call 0x47a460']:
            self.assertIn(needle, text)
        self.assertEqual(self.calls(0x4de7a0).count('QueryPerformanceCounter'), 1)
        self.assertIn('time', self.calls(0x4de7a0))
        self.assertEqual(self.read(0x4db210, 6), bytes.fromhex('b80c000000c3'))  # adoption age 12

    def test_naming_coordinator_dialog_order(self):
        text = self.code(0x40fef0)
        dialogs = [t for t in text if t in ('push 0xb1', 'push 0xa3', 'push 0xa4')]
        self.assertEqual(dialogs, ['push 0xb1', 'push 0xa3', 'push 0xa4'])
        for needle in ['cmp eax, 2', 'push 0x40f1f0', 'push 0x40ea70', 'push 0x40f4c0', 'mov dword ptr [0x658f24], ecx',
                       'call 0x4ef1d0', 'call 0x4ef2b0', 'push 0x10', 'call 0x46d940']:
            self.assertIn(needle, text)
        self.assertEqual(self.calls(0x40fef0).count('DialogBoxParamA'), 3)
        self.assertEqual(self.read(0x46d940, 3), bytes.fromhex('8b01c3'))

    def test_naming_procedure_and_filters(self):
        text = self.code(0x40ea70)
        for needle in ['push 0x14', 'push 0x40ea10', 'push -4', 'push -0x15', 'or ecx, 0x37c8', 'push 0x454', 'push 0x450',
                       'push 0x33', 'call 0x40e940', 'call 0x441840', 'push 0x158b', 'push 0xb1', 'call 0x401ef0']:
            self.assertIn(needle, text)
        self.assertEqual(self.read(0x5a8b98, 10), b'\\/:*?<>|"\0')
        edit = self.code(0x40ea10)
        self.assertIn('cmp edi, 0x102', edit)
        self.assertIn('cmp esi, 0x26', edit)
        self.assertEqual([c for c in self.calls(0x40ea10)], ['strchr', 'MessageBeep', 'GetWindowLongA', 'CallWindowProcA'])
        check = self.code(0x40e940)
        for needle in ['mov eax, 0x1c', 'mov eax, 0x1d', 'call 0x490540', 'call 0x401220']:
            self.assertIn(needle, check)
        self.assertIn('_strnicmp', self.calls(0x40e940))
        self.assertEqual(self.read(0x490555, 4), bytes.fromhex('803c1120'))  # trailing spaces only

    def test_pledge_procedure_tables(self):
        text = self.code(0x40f4c0)
        for needle in ['push 0x15', 'cmp edx, 0x23b', 'push 0x45e', 'push 0x63b830', 'push 0x63b828', 'push 0x463', 'push 0x464',
                       'push 0x1ff', 'call 0x43d350', 'mov dword ptr [0x658f94], ecx', 'push 0x4b5', 'push 0x465', 'call 0x41a0a0',
                       'call 0x419f30']:
            self.assertIn(needle, text)
        self.assertIn('GetLocalTime', self.calls(0x40f4c0))
        self.assertEqual(struct.unpack('<8I', self.read(0x5a7754, 32)), (1118, 1119, 1120, 1121, 1122, 1123, 1204, 1124))
        self.assertEqual(list(self.read(0x40fc04, 31)), [0, 1, 2] + [3] * 17 + [0, 1, 2] + [3] * 7 + [0])
        self.assertEqual(self.read(0x63b3ec, 8), b'January\0')
        self.assertEqual(self.read(0x63b464, 12), b'st\0nd\0rd\0th\0')

    def test_area_exit_and_directory_short_paths(self):
        self.assertEqual(struct.unpack('<I', self.read(0x5b9e98 + 0x2d8, 4))[0], 0x4de310)
        self.assertEqual(struct.unpack('<I', self.read(0x5b9e98 + 0x4c, 4))[0], 0x4a7d00)  # dirtied when a pet is deleted
        self.assertIn('mov dword ptr [esp + 0x1c], 0x5a76e0', self.code(0x4de310))
        self.assertIn('call 0x41b990', self.code(0x4de310))
        self.assertEqual(struct.unpack('<I', self.read(0x5b7e28 + 0x68, 4))[0], 0x420c90)
        self.assertEqual(self.read(0x420c90, 7), bytes.fromhex('8a81c8010000c3'))
        short = self.code(0x41c510)
        self.assertIn('mov al, byte ptr [esi + 0x15]', short)
        self.assertIn('mov byte ptr [esi + 0x15], 0', short)
        self.assertEqual(self.read(0x4098f0, 1), b'\xc3')
        self.assertEqual(struct.unpack('<I', self.read(0x5b0a8c + 0x14, 4))[0], 0x49cdd0)
        lair = self.code(0x49cdd0)
        for needle in ['call dword ptr [eax + 0x34]', 'call dword ptr [ebx + 0x38]', 'call 0x4c1c60']:
            self.assertIn(needle, lair)
        for table in (0x5bb078, 0x5bad18):  # Footprint and Door share the Area-exit answers
            self.assertEqual(struct.unpack('<I', self.read(table + 0x1b0, 4))[0], 0x4098f0)
            for slot in (0x10, 0x1c, 0x20):
                self.assertEqual(struct.unpack('<I', self.read(table + slot, 4))[0], 0x4b2670)
        self.assertEqual(struct.unpack('<I', self.read(0x5b0ac0 + 0x34, 4))[0], 0x48d490)


if __name__ == '__main__':
    unittest.main()
