"""Complete original Balloon actor/color bodies and real interface RTTI."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
BODIES = {
'Petz 5.exe': {
    0x493d90: (253, 'a782e287f92bfb23656bf86f8c243eed6bd561da3702b44956436bad80158337'),
    0x493e90: (41, '51e3fb891cd5ca8bcad2ee5e9bc26296c14c9ad27a06440c56755170338ef683'),
    0x493ec0: (231, '14962793e41fdf3dc7adf5920a1ce1e8c81ee9cbf11515eafbfa04eae9a4a195'),
    0x493fb0: (22, '24f8cec97913f1e3ead39a91a99bbd3912ed6fa7dd2f03896a08224b9a17cc98'),
    0x493fd0: (338, 'c347f762654c1994d2814204c374fd5aa212ee67fe456f1b3c048e852362f45f'),
    0x494130: (238, '53337edebad5763623881bb370d4e61dcaefba5acfdc23a510dc5dd89d98fc72'),
    0x494220: (124, '7fe6093ea03e9fe3133cb6c9a5efb2999d123b53147b181a9f5958ab67444039'),
    0x4942a0: (23, '8aebb5688afc1348520e94ce4f83b08f77ee672041935208bf08774a29a63f2d'),
    0x4942c0: (152, '0f37bae88097900b5dc55b447beec2c94be5be4c57642e192479817d60a90352'),
    0x494360: (93, 'd83c25540e40fbf2b043a1fb95b687f567484bfd2a3e0ed5d0a74fe5a0907980'),
    0x4943c0: (88, '3439919493e92f4af9fbaebd585c3ced89be268e18461fdab5527cd5e9820058'),
    0x494420: (15, '69108eb8e0988f6daea98761fa578d266574c2541bf0832c3ffb87abf4a26a75'),
},
'Resource/Toyz/Red Balloon.toy': {
    0x10001110: (189, '9d1c4b7bc1ab53236c4e86bdf0e47eee3ba77b4768fdb63b303ee13088172992'),
    0x100011d0: (43, 'b62b9d72e4e80d90ba0e423122d01997253032c61892154f9d31c3893fe4dd43'),
    0x10001210: (169, '13eb50f82862057001fbca0900abbb4016a5bfa4e54dd927b2bdb6ab76a3e8a5'),
    0x100012c0: (180, '998006c7d6a6f460ebebefe6f2cff9acaf8ee80f611dbbaf6be0a5c7fc074fc5'),
    0x10001380: (69, '39b4c0187ce9afac5312ce46344f063123d2977d07d8c4c637877824abf6485c'),
},
'Resource/Toyz/Blue Balloon.toy': {
    0x10001210: (22, '859c16be5d498d24b16e0eaa331c72b6d219f4518b12f3dd03fb00a4f3258aaf'),
    0x10001230: (70, 'ff800969b404a4eca2eedda35cf292970d0ddb519cc1e073d9d860733b59f2d4'),
    0x10001280: (180, '4b545b04430317154747b7bbcec3a06700d70da9ac5f082489d68ea170a68c63'),
    0x10001340: (69, 'b302cdc6ee9395502d4539dc9302e75ee5001f697dfa4f3d3157c2a6a34ae37e'),
    0x10001390: (169, 'b2a9b6cdbde950b42046cdf81ceedb85eaef856fbc9c7393b9dbbb7f200574c2'),
},
'Resource/Toyz/Green Balloon.toy': {
    0x10001110: (189, '9d1c4b7bc1ab53236c4e86bdf0e47eee3ba77b4768fdb63b303ee13088172992'),
    0x100011d0: (43, 'b62b9d72e4e80d90ba0e423122d01997253032c61892154f9d31c3893fe4dd43'),
    0x10001210: (169, '008f458ac51b9891bf362e2ea6c47943f613c438a6d9e1c37570b9dcf0f42833'),
    0x100012c0: (180, '998006c7d6a6f460ebebefe6f2cff9acaf8ee80f611dbbaf6be0a5c7fc074fc5'),
    0x10001380: (69, '39b4c0187ce9afac5312ce46344f063123d2977d07d8c4c637877824abf6485c'),
},

}

class BalloonSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not (GAME / 'Petz 5.exe').is_file():
            raise unittest.SkipTest('Original installation required')
        cls.images = {name: pefile.PE(str(GAME / name)) for name in BODIES}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, name, address, size):
        p = self.images[name]
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(p.get_data(address-p.OPTIONAL_HEADER.ImageBase, size), address)]

    def test_complete_original_actor_and_all_three_color_bodies(self):
        for name, rows in BODIES.items():
            p = self.images[name]
            for address, (size, digest) in rows.items():
                with self.subTest(name=name, address=hex(address)):
                    raw = p.get_data(address-p.OPTIONAL_HEADER.ImageBase, size)
                    self.assertEqual(hashlib.sha256(raw).hexdigest(), digest)
                    instructions = list(self.md.disasm(raw, address))
                    self.assertEqual(instructions[-1].mnemonic, 'ret')
                    self.assertEqual(instructions[-1].address+instructions[-1].size, address+size)

    def test_real_interface_casts_and_all_inherited_virtuals(self):
        exe = self.images['Petz 5.exe']
        exports = {e.ordinal: e.address+0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for color in ['Red', 'Green', 'Blue']:
            p = self.images[f'Resource/Toyz/{color} Balloon.toy']
            base = p.OPTIONAL_HEADER.ImageBase
            u = lambda r: struct.unpack('<I', p.get_data(r,4))[0]
            imports = {s.address: exports[s.ordinal] for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports if s.ordinal is not None}
            def target(value):
                if value in imports:
                    return imports[value]
                raw=p.get_data(value-base,6)
                if raw[:2]==b'\xff\x25':
                    return imports[struct.unpack('<I',raw[2:])[0]]
                return value
            root, iface = (0x2490,0x243c) if color=='Blue' else (0x24a0,0x244c)
            self.assertEqual([target(u(iface+i)) for i in [0,4,8]], [0x4942c0,0x4943c0,0x494420])
            for slot, expected in [(0x198,0x494360),(0x19c,0x494220),(0x2d8,0x4eb890),(0x2e0,0x493fd0)]:
                self.assertEqual(target(u(root+slot)), expected)
            locator=u(root-4)-base
            hierarchy=u(locator+16)-base
            count=u(hierarchy+8)
            rows=u(hierarchy+12)-base
            classes={}
            for i in range(count):
                desc=u(rows+4*i)-base
                typeptr, _, offset, pdisp, vdisp, flags=struct.unpack('<6I',p.get_data(desc,24))
                classes[p.get_string_at_rva(typeptr-base+8)] = (offset,pdisp,vdisp)
            self.assertEqual(count,15)
            self.assertEqual(classes[b'.?AVBalloonInterface@@'],(0x3c68,0xffffffff,0))
            self.assertEqual(classes[b'.?AVToySprite@@'],(0,0xffffffff,0))
            self.assertEqual(classes[b'.?AVXDownload@@'],(0,0xffffffff,0))
            self.assertNotIn(b'.?AVArea@@', classes)
            self.assertEqual(u(u(iface-4)-base+4),0x3c68)

    def test_native_state_gates_borrowed_callbacks_and_unwind_ownership(self):
        e='Petz 5.exe'
        inflate=self.asm(e,0x4942c0,152)
        self.assertIn('cmp eax, 2',inflate)
        self.assertIn('cmp eax, 1',inflate)
        self.assertIn('cmp eax, 3',inflate)
        self.assertIn('call dword ptr [edx]',inflate)
        attach=self.asm(e,0x4943c0,88)
        self.assertIn('call dword ptr [edx + 0x40]',attach)
        self.assertEqual(self.asm(e,0x494420,15),['mov dword ptr [ecx + 8], 0','mov byte ptr [ecx - 0x5ff], 1','ret '])
        p=self.images[e]
        self.assertEqual(struct.unpack('<4I',p.get_data(0x5db528-0x400000,16)),(0xffffffff,0x597820,0xffffffff,0x597828))
        self.assertEqual(self.asm(e,0x597820,8),['mov ecx, dword ptr [ebp - 0x10]','jmp 0x492df0'])
        self.assertEqual(self.asm(e,0x597828,8),['mov ecx, dword ptr [ebp - 0x10]','jmp 0x4a6bf0'])
        self.assertEqual(struct.unpack('<2I',p.get_data(0x5db558-0x400000,8)),(0xffffffff,0x597840))

    def test_single_strip_resource_body_matches_existing_complete_crab_loader(self):
        import re
        def normalize(address, handler):
            rows=self.asm('Petz 5.exe',address,338)
            def replace(match):
                value=int(match.group(),16)
                if address<=value<address+338:
                    return f'BODY+{value-address:x}'
                return 'EH_HANDLER' if value==handler else match.group()
            return [re.sub(r'0x[0-9a-f]+',replace,row) for row in rows]
        self.assertEqual(normalize(0x493fd0,0x59784e),normalize(0x497730,0x597bfe))

if __name__=='__main__':
    unittest.main()
