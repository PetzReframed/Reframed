"""Complete original Wild West HummingBird, distinct from feeder birds."""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BASE = 0x10000000
BODIES = {
    0x3c30: (334, 'f2823d1a6f270f396d3e5ef1237cfe42026fe2ebf6880554a06d27a77f1b1391'),
    0x3d80: (15, '52dee84cb25eda40f74c1a8dda2df932e4cb2094dc06a92a55b8cdcb6c2c6910'),
    0x3d90: (61, '57e1161d69d0b09c56e66c44e0b9d722f5e0f75245fa8de0845d1c528f09e099'),
    0x3dd0: (20, 'a2c41dd0fb11bc5af88625046cf0a8f5035dce84cee9d6d6d944e40b9574d6d6'),
    0x3df0: (332, '5e824720865f491c77524636f7e64b7d0cf7140cc4ea447c5470386f69d706d0'),
    0x3f40: (507, '242f459c48da7a48ff6bf22852f0001242fd021b89cb26701bdeecb60cce4938'),
    0x4140: (472, '922b3d4584c2a5d76a2c79f43a59eb8d47e1f4503f7af630920413b22f792799'),
}


class WildWestHummingBirdSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        game = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
        cls.path = game / 'Resource/Area/Wild West.env'
        if not cls.path.is_file():
            raise unittest.SkipTest('Original Wild West.env required')
        cls.pe = pefile.PE(str(cls.path))
        cls.exe = pefile.PE(str(game / 'Petz 5.exe'))
        cls.exports = {s.ordinal: s for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {s.address: s for d in cls.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, rva):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(rva, BODIES[rva][0]), BASE+rva)]

    def test_complete_module_and_all_actor_bodies(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),
                         '8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c')
        for rva, (size, digest) in BODIES.items():
            with self.subTest(rva=hex(rva)):
                raw = self.pe.get_data(rva, size)
                self.assertEqual(hashlib.sha256(raw).hexdigest(), digest)
                self.assertEqual(list(self.md.disasm(raw, BASE+rva))[-1].mnemonic, 'ret')

    def test_tables_constructor_flags_and_complete_reference_head_deletion(self):
        self.assertEqual(struct.unpack('<iiii', self.pe.get_data(0xb108, 16)), (-4, 0x83c, -0x130, 0x3b40))
        for slot, rva in [(0, 0x3d90), (0x74, 0x7974), (0x188, 0x3d80),
                          (0x1ac, 0x77a6), (0x1f4, 0x773a), (0x1f8, 0x7734), (0x2d8, 0x3df0)]:
            self.assertEqual(struct.unpack('<I', self.pe.get_data(0xae2c+slot, 4))[0], BASE+rva)
        self.assertEqual(struct.unpack('<I', self.pe.get_data(0xadf8+8, 4))[0], BASE+0x3f40)
        ctor, delete = self.asm(0x3c30), self.asm(0x3d90)
        self.assertIn('add edx, 0x3c70', ctor)
        self.assertIn('mov byte ptr [edx + 0x366a], 0', ctor)
        self.assertIn('mov byte ptr [eax + 0x3c6c], 0', ctor)
        self.assertLess(delete.index('call 0x10003dd0'), delete.index('add ecx, 0x3c70'))
        self.assertLess(delete.index('add ecx, 0x3c70'), delete.index('call 0x10006ef0'))

    def test_initializer_and_launch_resource_order_and_unused_argument(self):
        for rva, value in [(0xda60, b'HummingBird'), (0xda34, b'\\Art\\Sprites\\Area\\WildWest\\HummingBird.spr'),
                           (0xda6c, b'HumBirdLftAnim'), (0xda7c, b'HumBirdRtAnim')]:
            self.assertEqual(self.pe.get_string_at_rva(rva), value)
        init, launch = self.asm(0x3df0), self.asm(0x4140)
        self.assertLess(init.index('mov dword ptr [eax + 4], ecx'), init.index('call dword ptr [edx + 0x1f4]'))
        self.assertNotIn('call dword ptr [0x1000938c]', init)
        self.assertEqual(launch.count('call dword ptr [0x10009008]'), 2)
        self.assertLess(launch.index('call dword ptr [0x100093b8]'), launch.index('call dword ptr [0x100093a0]'))
        self.assertIn('mov dword ptr [eax + 0x3b6c], 0xffff3cb0', launch)
        self.assertFalse(any('[ebp + 8]' in row for row in launch))
        self.assertEqual(launch[-1], 'ret 4')

    def test_update_replays_before_bounds_and_deactivates_without_deleting(self):
        body = self.asm(0x3f40)
        self.assertIn('sub esp, 0x20', body)
        self.assertLess(body.index('call dword ptr [0x10009368]'), body.index('mov cl, byte ptr [eax + 0x83c]'))
        self.assertLess(body.index('call dword ptr [0x100093a0]'), body.index('cmp dword ptr [ecx + 0x830], 0x41a'))
        self.assertIn('cmp dword ptr [edx + 0x830], -0x19', body)
        self.assertIn('mov byte ptr [eax + 0x83c], 0', body)
        self.assertNotIn('call dword ptr [eax]', body)
        self.assertEqual(body.count('call dword ptr [edx + 0x2b8]'), 2)
        self.assertEqual(body.count('call dword ptr [0x10009008]'), 3)
        self.assertLess(body.index('call dword ptr [eax + 0x38]'), body.index('call dword ptr [eax + 0x1f8]'))

    def test_launch_has_no_direct_text_reference_export_or_absolute_image_pointer(self):
        # Bounded reachability evidence, not a claim about arbitrary computed calls.
        target = BASE + 0x4140
        image = self.pe.get_memory_mapped_image()
        self.assertNotIn(struct.pack('<I', target), image)
        exports = getattr(self.pe, 'DIRECTORY_ENTRY_EXPORT', None)
        self.assertFalse(exports and any(s.address == 0x4140 for s in exports.symbols))
        text = next(s for s in self.pe.sections if s.Name.rstrip(b'\0') == b'.text')
        md = Cs(CS_ARCH_X86, CS_MODE_32)
        md.skipdata = True
        direct = [i.address for i in md.disasm(text.get_data(), BASE + text.VirtualAddress)
                  if i.mnemonic in ('call', 'jmp') and i.op_str == hex(target)]
        self.assertEqual(direct, [])
