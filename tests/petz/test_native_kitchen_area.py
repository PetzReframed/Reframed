"""Original Kitchen.env Area_Kitchen bytes behind web/native-kitchen-*.js.

Pins the module identity, the Area bodies the port implements, the root table's
overridden and inherited slots, the vbtable, and the immediates the port uses
(ledge and lair rectangles, region rectangles, FillOnce bowl names, the hum
timers and sound indexes)."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_kitchen_inventory import INVENTORY
from server.petz.native_kitchen_resources import native_kitchen_resource_packet

BASE = 0x10000000
BODIES = {  # rva: (length to the final ret inclusive, sha256)
    0x2310: (0x2428 - 0x2310, '4fff327820949f2a990b8297b317c432f2538d3ea235f65cc808c2a84591d842'),  # constructor
    0x2430: (3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # +e4: mov al,1; ret
    0x2490: (0x265b - 0x2490, '7d58a3aa64e1aa7e6a187df24753ab14aa252d521a7b07a0b3dc2aa7a1071a6b'),  # RunUpdate
    0x2660: (0x2aab - 0x2660, '806cb8afaeaadc58c16ba484b9bc98ff6ee3afba9311b9f0594f3a85559303b3'),  # RealInitArea
    0x2b00: (0x2d1c - 0x2b00, '1abae6df668592fbf5f73c001a8a43749afe131d3b062f0c88e7d0f1e26a1c19'),  # RealFillOnce
    0x2d20: (0x2dcc - 0x2d20, '7e017b3f052f305da3cc1b8b145239adbceaf37fb8de6dc86eac0faf30b6e5a3'),  # SetAdjRegion
    0x2dd0: (901, '5d974f08fbdbb8783ce49903c3d74aa2d73ae4a583469a65f30891d8badf0800'),  # InitTempAlpo
    0x3190: (154, '76d1f6553e0567905d9876c60472006034d71c7d7200c24a734670ed6460a2ab'),  # KillTempAlpo
    0x3260: (0x3307 - 0x3260, 'd98c93256759f4a9f2057dab55e54b714e7477135cbb0db8356394cf249cf7f7'),  # GetSprite
    0x33d0: (161, 'c2909e7c8fc76830e547872a5b0c3e3a55e41e651bedcdc50f57b99df0f79594'),  # pfvector append
    0x3480: (142, '9ef2d6b27de0dfc3c8a02a1ddbbd727b3015a347061895a72ec403d2dc38dac0'),  # pfvector reserve
}
INHERITED = {0x0: 0x4c0b50, 0x14: 0x4c1c60, 0x20: 0x4c0a80, 0x3c: 0x4cfdb0, 0x40: 0x4cfdb0, 0x54: 0x4932b0,
             0x70: 0x4ad4b0, 0x74: 0x4ad4c0, 0x78: 0x4aefd0, 0x7c: 0x4b0d50, 0x80: 0x4af5f0, 0x84: 0x4af810,
             0xbc: 0x4afd20, 0xcc: 0x4cfdb0, 0xe8: 0x4b2670, 0xf0: 0x4aeab0, 0xf8: 0x4ad580, 0x12c: 0x4b0d70,
             0x130: 0x4b0dc0, 0x134: 0x4b0e20}
LOCAL = {0x8: 0x2490, 0x1c: 0x2b00, 0x30: 0x2660, 0x8c: 0x2dd0, 0x90: 0x3190, 0xe4: 0x2430, 0xf4: 0x2d20}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class KitchenAreaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        raw = cls.assets.pe(cls.assets.resource_root / 'Area/Kitchen.env').data
        cls.raw = raw
        cls.env = pefile.PE(data=raw)
        cls.exe = pefile.PE(os.path.join(os.environ['PETZ_GAME_DIR'], 'Petz 5.exe'))
        exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {i.address: exports.get(i.ordinal) for m in cls.env.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def word(self, rva):
        return struct.unpack('<I', self.env.get_data(rva, 4))[0]

    def resolve(self, table, slot):
        target = self.word(table + slot)
        code = self.env.get_data(target - BASE, 6)
        return self.imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target

    def asm(self, rva, length):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.env.get_data(rva, length), BASE + rva)]

    def test_module_identity_and_resource_closure(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), INVENTORY[0]['sha256'])
        packet = native_kitchen_resource_packet(self.assets)
        self.assertEqual(len(packet['modules'][0]['resources']), len(self.assets.pe(self.assets.resource_root / 'Area/Kitchen.env').resources))

    def test_area_bodies(self):
        for rva, (length, digest) in BODIES.items():
            self.assertEqual(hashlib.sha256(self.env.get_data(rva, length)).hexdigest(), digest, hex(rva))

    def test_root_table_overrides_and_inherited_slots(self):
        for slot, rva in LOCAL.items():
            self.assertEqual(self.resolve(0x5d48, slot), BASE + rva, hex(slot))
        for slot, target in INHERITED.items():
            self.assertEqual(self.resolve(0x5d48, slot), target, hex(slot))
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x5e80, 8)), (-4, 0xcb0))

    def test_constructor_tables_and_inline_members(self):
        text = self.asm(0x2310, 0x118)
        for line in ['mov dword ptr [esi + 4], 0x10005e80', 'lea eax, [esi + 0xcb4]', 'mov dword ptr [esi], 0x10005d48',
                     'mov dword ptr [esi + 0xae8], 0x10005d3c', 'mov dword ptr [esi + 0xc18], 0x10005d2c',
                     'mov dword ptr [ecx + esi + 4], 0x10005d1c', 'mov byte ptr [esi + 0x694], 1',
                     'mov byte ptr [esi + 0xca8], bl', 'mov byte ptr [esi + 0xc94], bl']:
            self.assertIn(line, text)
        self.assertIn('push 0xcc0', self.asm(0x3260, 0xa7))
        self.assertIn('mov dword ptr [esi], 0x100064a4', self.asm(0x3260, 0xa7))  # secondary XDownload table

    def test_real_init_area_rectangles_lairs_and_hum_roll(self):
        text = self.asm(0x2660, 0x44b)
        rects = [(0x2f3, 0x55, 0x35a, 0x59), (0x281, 0xaf, 0x39b, 0xb2), (0x112, 0xaf, 0x1aa, 0xb2), (0x3a9, 0x47, 0x400, 0x4c),
                 (0xed, 0x160, 0xee, 0x161), (0x3ef, 0x160, 0x3f0, 0x161), (0x44c, 0x1c2, 0x44d, 0x1c3)]
        immediates = ' '.join(text)
        for rect in rects:
            for value in rect:
                self.assertIn(hex(value), immediates)
        self.assertEqual(text.count('call dword ptr [0x10005500]'), 4)  # Ledge::Ledge
        self.assertEqual(text.count('call dword ptr [0x100054fc]'), 3)  # Sprite_Lair::Sprite_Lair
        self.assertEqual(self.imports[0x10005500], 0x4c6b50)
        self.assertEqual(self.imports[0x100054fc], 0x49cb30)
        self.assertEqual(self.imports[0x100054f8], 0x4ac930)  # GetNewSessionID(1000)
        self.assertIn('cmp dword ptr [eax + 0x278], 1', text)
        self.assertIn('mov dword ptr [esi + 0xc9c], 0xffffdcd8', text)  # -9000
        self.assertIn('cmp edx, 5', text)

    def test_set_adj_region_rectangles(self):
        text = ' '.join(self.asm(0x2d20, 0xac))
        for value in (0xe0, 0xad, 0x3d8, 0xbc, 0x164, 0x400, 0x300, 0x301, 0x61, 0x32e, 0x9b, 0x9c, 0xd0, 0x2a4):
            self.assertIn(hex(value), text)

    def test_fill_once_bowls_and_modes(self):
        text = self.asm(0x2b00, 0x21c)
        names = [self.env.get_data(int(l.split()[-1], 16) - BASE, 24).split(b'\0')[0] for l in text if l.startswith('push 0x10008')]
        self.assertEqual(names, [b'Green Cat Food Bowl', b'Brown Water Bowl', b'Gray Dog Food Bowl', b'White Water Bowl'])
        for line in ['lea ecx, [edx - 0xfa]', 'push -0x32', 'call dword ptr [eax + 0xbc]', 'cmp eax, 2', 'cmp eax, 1', 'ret 8']:
            self.assertIn(line, text)

    def test_run_update_hum(self):
        text = self.asm(0x2490, 0x1cb)
        for line in ['mov byte ptr [eax + 1], 1', 'mov ecx, 0x14', 'cmp edx, 0x5f', 'add edx, 0xc8', 'push 0xf1', 'push 0xf2', 'push 0xf0',
                     'push -0x28', 'cmp dword ptr [ecx + 0x353c], 2', 'and eax, 0x17', 'and ebx, 0xfffff3e4', 'add ebx, 0xe10', 'add ecx, 0x32']:
            self.assertIn(line, text)
        self.assertEqual(self.imports[0x100053c4], 0x42eb80)  # DxSHandle::IsValid
        self.assertEqual(self.imports[0x100053c0], 0x48c810)  # XSound::XSoundStop

    def test_temp_alpo_order(self):
        text = self.asm(0x2dd0, 0x385)
        calls = [l for l in text if l.startswith('call')]
        self.assertEqual(self.imports[0x10005534], 0x4df240)  # Sprite_Cabn::Sprite_Cabn
        self.assertEqual(self.imports[0x10005530], 0x4cdec0)  # Oberon::MoveAlpoToHere
        self.assertEqual([c for c in calls if c in ('call 0x10001110', 'call 0x10001a10')], ['call 0x10001110'] * 4 + ['call 0x10001a10'])
        self.assertIn('lea eax, [edi + 0x1388]', text)  # 5000 + i


if __name__ == '__main__':
    unittest.main()
