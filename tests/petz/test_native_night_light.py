"""Original Cat Night Light.toy and Paw Night Light.toy bytes behind web/petz/native-toy-night-light.js.

Both modules build the EXE Sprite_Cloc (the Cuckoo Clock's class) with the same code; only the
strip name and the light groups differ, and the Paw Night Light's bodies from +2a8 on sit 0x10
later. Pins the module identities, the bodies the port implements, the constructor tables, the
root and Host table slots (own and inherited), the region (13, where the EXE Sprite_Cloc uses 3),
the speed limit, the strings and the EXE Sprite_Cloc InitToyExtraCode 495e90 and RunUpdate 495f10."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_family_room_toy_inventory import INVENTORY

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
COMMON = {  # rva: (byte count, sha256), the same in both modules
    0x11f0: (0x96, '140e71de5f18fe9b7d55356fff72fa2e27b0e07e88ecf84982e71e964e7594db'),  # +40 SetHoldPoint
    0x1290: (0x3, 'e598d0c3ba86d917b177d7adde0556aa99bc355543c57aee0a3e50b684dd7e99'),  # +2ec DrawFace: ret 4
    0x12a0: (0x2b, '044a5ebfe94950746f5fd075d5fd5f29addb07180d2ef87539dceead512282eb'),  # +0 deleting destructor
    0x14b0: (0x31, '29b9fe75604a1f6f9e60ce5b425e71a5f7ae5fb3441188f80b7c33151fc28b49'),  # +198 RunClicksGrabbed
    0x14f0: (0xd2, '3f4fb0b08803b527145e5e41b9e634725466041403fa6c0794c06a2fe60a2d08'),  # +2e4 InitToy
}
OWN = {  # module: {rva: (byte count, sha256)}
    'Toyz/Cat Night Light.toy': {
        0x12e0: (0x1ac, '8db62a4125503ad3aabc961ab6dfd421c26ac02a6bd82510e2fdac11cd622f49'),  # +2e0 InitToyResources
        0x15d0: (0x1b4, 'b6a1df608ebf02420c803320b9643c95d7a62b9a36ae547577a828bf45c6bb5a'),  # Host +8 RunUpdate
        0x1790: (0x308, 'a7ca3673d37c11527bf3e9854697f9c56caa2f1cb5edfa2926df480d8f37a68e'),  # +19c RunClicksDropped
        0x1aa0: (0x7e, 'bd3ff228af226471cd5faa1cbe80eb424bf852d11885fbae35d9126b5ebf7bcb'),  # +2a8 PlayFoleySound
        0x1b20: (0x1d, '63e7b6a794f37d074008da2f4864c954ced5e9fd79d893d8ac6a32a807430f5c'),  # +74 Draw
        0x1b40: (0xff, '314f0d1e3d1fd60bd0add945b8d6e1bf9f1a32cf4497a8815b32bb7544607275'),  # +1ac FixRects
    },
    'Toyz/Paw Night Light.toy': {
        0x12e0: (0x1ac, '6ba374833bebf548d6b2576ee51882d53bfa393e09c8bd24ea89b4d974f529c8'),
        0x15d0: (0x1b4, 'c6397ebd350e30f2b2011e11c54736af51d423e7590059dc1cfa4d5ff0b738f8'),
        0x1790: (0x314, '33fd54eceb3041bbfbd36804f3b10c69f7705da7386b47715986130934b6d386'),
        0x1ab0: (0x7e, 'bd3ff228af226471cd5faa1cbe80eb424bf852d11885fbae35d9126b5ebf7bcb'),
        0x1b30: (0x1d, '63e7b6a794f37d074008da2f4864c954ced5e9fd79d893d8ac6a32a807430f5c'),
        0x1b50: (0xff, '314f0d1e3d1fd60bd0add945b8d6e1bf9f1a32cf4497a8815b32bb7544607275'),
    },
}
NAMES = {'Toyz/Cat Night Light.toy': ('Cloc_C2', 'catlightoff', 'catlighton', 'catlightonBright', 'Sprite_Cloc_C2'),
         'Toyz/Paw Night Light.toy': ('Cloc_P1', 'pawlightoff', 'pawlighton', 'pawlightonBright', 'Sprite_Cloc_P1')}
INHERITED = {0x28: 0x420c10, 0x2c: 0x4a8040, 0x34: 0x48d490, 0x48: 0x4207b0, 0x4c: 0x4a7d00, 0x170: 0x420660, 0x174: 0x420670,
             0x1a0: 0x4a7780, 0x1f8: 0x4a7f70, 0x200: 0x4962d0, 0x214: 0x420940, 0x21c: 0x420960, 0x238: 0x420aa0, 0x23c: 0x420ab0,
             0x2a4: 0x4a8c90}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NightLightEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        cls.exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)
        cls.modules = {}
        for container in OWN:
            raw = cls.assets.pe(cls.assets.resource_root / container).data
            pe = pefile.PE(data=raw)
            imports = {i.address: cls.exports.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
            cls.modules[container] = (raw, pe, imports)

    def word(self, pe, rva):
        return struct.unpack('<I', pe.get_data(rva, 4))[0]

    def resolve(self, container, table, slot):
        raw, pe, imports = self.modules[container]
        target = self.word(pe, table + slot)
        code = pe.get_data(target - BASE, 6)
        return imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target

    def asm(self, container, rva, length):
        pe = self.modules[container][1]
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(rva, length), BASE + rva)]

    def text(self, container, va):
        return self.modules[container][1].get_data(va - BASE, 64).split(b'\0')[0].decode('latin-1')

    def test_module_identities(self):
        rows = {row['container']: row for row in INVENTORY}
        for container, (raw, pe, imports) in self.modules.items():
            self.assertEqual(hashlib.sha256(raw).hexdigest(), rows[container]['sha256'])
            self.assertEqual({r['name'] for r in rows[container]['resources'] if r['type'] == 'SPR'},
                             {NAMES[container][0].upper(), NAMES[container][0].upper() + '_AWAY'})
            # The sound list names WAV files the module does not carry.
            self.assertNotIn('WAV', {r['type'] for r in rows[container]['resources']})

    def test_bodies(self):
        for container, own in OWN.items():
            pe = self.modules[container][1]
            for rva, (length, digest) in {**COMMON, **own}.items():
                self.assertEqual(hashlib.sha256(pe.get_data(rva, length)).hexdigest(), digest, (container, hex(rva)))
        # +2a8 is the Cuckoo Clock's PlayFoleySound 10001580 apart from the import addresses.
        cuckoo = pefile.PE(data=self.assets.pe(self.assets.resource_root / 'Toyz/Cuckoo Clock.toy').data)
        strip = lambda lines: [l.split(' ; ')[0] for l in lines if 'dword ptr [0x1000' not in l]
        self.assertEqual(strip(self.asm('Toyz/Cat Night Light.toy', 0x1aa0, 0x7e)),
                         strip([f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(cuckoo.get_data(0x1580, 0x7e), BASE + 0x1aa0)]))

    def test_constructor_get_sprite_and_tables(self):
        for container in OWN:
            text = self.asm(container, 0x1110, 0xde)
            for line in ['mov dword ptr [esi + 0x130], 0x100037c8', 'mov dword ptr [esi + 0x3434], 0x100037c0', 'lea eax, [esi + 0x3ca0]',
                         'mov dword ptr [esi], 0x100034d0', 'mov dword ptr [esi + 0x3430], 0x1000349c', 'mov dword ptr [esi + 0x364c], 0x1000348c',
                         'mov dword ptr [ecx + esi + 0x130], 0x1000347c', 'mov word ptr [esi + 0x3c78], di', 'mov word ptr [esi + 0x3c7c], di',
                         'mov dword ptr [esi + 0x3c98], edi', 'mov byte ptr [esi + 0x3c94], 1']:
                self.assertIn(line, text, container)
            self.assertEqual(self.modules[container][2][0x10003338], 0x495be0)  # Sprite_Cloc::Sprite_Cloc
            get_sprite = 0x1c70 if 'Cat' in container else 0x1c80
            gs = self.asm(container, get_sprite, 0x9e)
            self.assertIn('push 0x3cac', gs)
            self.assertEqual(gs.count('mov dword ptr [esi], 0x1000380c'), 2)
            self.assertEqual(self.text(container, self.word(self.modules[container][1], 0x5030)), NAMES[container][4])
            pe = self.modules[container][1]
            self.assertEqual(struct.unpack('<2i', pe.get_data(0x37c8, 8)), (-0x130, 0x3ca0 - 0x130))
            self.assertEqual(struct.unpack('<2i', pe.get_data(0x37c0, 8)), (-4, 0x3ca0 - 0x3434))
            self.assertEqual(self.word(pe, 0x37f8), BASE + 0x1490)  # module Petz5Filmstrip deleting destructor

    def test_root_and_host_slots(self):
        for container in OWN:
            late = 0 if 'Cat' in container else 0x10
            own = {0x0: 0x12a0, 0x40: 0x11f0, 0x74: 0x1b20 + late, 0x198: 0x14b0, 0x19c: 0x1790, 0x1ac: 0x1b40 + late,
                   0x2a8: 0x1aa0 + late, 0x2e0: 0x12e0, 0x2e4: 0x14f0, 0x2ec: 0x1290}
            for slot, rva in own.items():
                self.assertEqual(self.resolve(container, 0x34d0, slot), BASE + rva, (container, hex(slot)))
            for slot, target in INHERITED.items():
                self.assertEqual(self.resolve(container, 0x34d0, slot), target, (container, hex(slot)))
            self.assertEqual(self.resolve(container, 0x349c, 0x8), BASE + 0x15d0)
            self.assertEqual(self.resolve(container, 0x349c, 0x0), 0x4a7070)

    def test_light_bodies(self):
        for container, (name, off, on, bright, _) in NAMES.items():
            late = 0 if 'Cat' in container else 0x10
            update = self.asm(container, 0x15d0, 0x1b4)
            for line in ['mov al, byte ptr [edi + 0x864]', 'mov byte ptr [edi + 0x864], 0', 'mov eax, dword ptr [edi + 0x734]', 'call dword ptr [eax + 0x34]',
                         'push 0xd', 'call dword ptr [edx + 0xb0]', 'mov ecx, dword ptr [esi + 0x2c]', 'call dword ptr [eax + 4]',
                         'call dword ptr [edx + 0x174]', 'mov dword ptr [edi + 0x73c], 0xffff3cb0', 'mov byte ptr [edi + 0x748], 1', 'push 5',
                         'call dword ptr [eax + 0x2a8]', 'mov al, byte ptr [edx + 0x220]']:
                self.assertIn(line, update, container)
            self.assertEqual(self.modules[container][2][0x10003394], 0x495f10)  # Sprite_Cloc::RunUpdate
            strings = {self.text(container, int(l.split()[-1], 16)) for l in update if l.startswith('push 0x1000')}
            self.assertTrue({off, on, bright, 'GrabbedA'} <= strings, container)
            drop = self.asm(container, 0x1790, 0x308 + late)
            for line in ['call dword ptr [eax + 0x214]', 'fld qword ptr [esi + 0x3bd0]', 'fcomp qword ptr [0x10003800]', 'push 0xd',
                         'call dword ptr [edx + 0xb0]', 'call dword ptr [eax]', 'mov dword ptr [esi + 0x3b6c], 0xffff3cb0', 'mov dword ptr [esi + 0x3b6c], 0',
                         'push 1', 'call dword ptr [edx + 0x174]']:
                self.assertIn(line, drop, container)
            self.assertIn('mov word ptr [esi + 0x3c7c], 0', drop)
            strings = {self.text(container, int(l.split()[-1], 16)) for l in drop if l.startswith('push 0x1000')}
            self.assertTrue({off, on, bright, 'MountedA', 'HangingA'} <= strings, container)
            self.assertEqual(struct.unpack('<d', self.modules[container][1].get_data(0x3800, 8))[0], 1.0)
            self.assertEqual(self.modules[container][2][0x100033a0], 0x4ebb50)  # ToySprite::RunClicksDropped
            resources = self.asm(container, 0x12e0, 0x1ac)
            self.assertEqual(sum(l.startswith('push 0x10005254') for l in resources), 8)
            self.assertEqual(self.text(container, 0x10005254), name)
            init = self.asm(container, 0x14f0, 0xd2)
            for line in ['push 8', 'push 9', 'push 0xc', 'push 0x64', 'add edx, 0x5a', 'add edx, 0x1c', 'add edx, 0xf', 'push 0x1a',
                         'mov word ptr [esi + 0x3c78], ax']:
                self.assertIn(line, init, container)
            self.assertEqual(self.modules[container][2][0x1000338c], 0x495e90)
            fix = self.asm(container, 0x1b40 + late, 0xff)
            self.assertEqual(fix.count('call dword ptr [0x100033b4]'), 2)  # GetBounds of the same frame twice
            self.assertEqual(self.asm(container, 0x1290, 3), ['ret 4'])

    def test_exe_sprite_cloc_bodies(self):
        init = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x95e90, 0x79), 0x495e90)]
        for line in ['movsx eax, word ptr [esi + 0x3694]', 'lea ecx, [esi + 0x3696]', 'push 0x5ad540', 'lea edi, [esi + 0x3669]', 'mov ecx, 0x6658d0',
                     'call 0x477e40', 'push 0x6458a4', 'call 0x4351a0', 'mov dword ptr [esi + 0x3b6c], 0xffff3cb0', 'mov byte ptr [esi + 0x3b78], 1', 'ret 8']:
            self.assertIn(line, init)
        update = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x95f10, 0x30), 0x495f10)]
        self.assertEqual(update, ['push esi', 'push edi', 'mov edi, ecx', 'call 0x4a7670', 'mov eax, dword ptr [edi - 0x3430]', 'lea esi, [edi - 0x3430]',
                                  'add edi, 0x838', 'push 1', 'push edi', 'mov ecx, esi', 'call dword ptr [eax + 0x48]', 'mov edx, dword ptr [esi]',
                                  'mov ecx, esi', 'call dword ptr [edx + 0x1f8]', 'pop edi', 'pop esi', 'ret '])
        # The EXE Sprite_Cloc::RunClicksDropped 495f40 asks region 3; the night lights ask 13.
        dropped = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x95f40, 0x285), 0x495f40)]
        self.assertIn('push 3', dropped)


if __name__ == '__main__':
    unittest.main()
