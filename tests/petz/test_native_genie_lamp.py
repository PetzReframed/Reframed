"""Byte evidence for Genie Lamp.toy (Sprite_GLmp_X1), one of Arabia's themed toys.

A ToySprite module: constructor 10001110 (GetSprite 10001b20 allocates 0x3c7c),
InitToy +2e4 100012e0, MagicNearbyToyz +2ec 10001490, Host RunClicks +0
10001820, Host RunUpdate +8 10001760 and FloatCarpets 10001360."""
import glob, hashlib, os, pathlib, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = os.environ.get('PETZ_GAME_DIR')
if not GAME:  # the module reads the original program as it is imported
    raise unittest.SkipTest('Set PETZ_GAME_DIR for original evidence')
BASE = 0x10000000
MD = Cs(CS_ARCH_X86, CS_MODE_32)
EXE = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
EXPORTS = {e.ordinal: e.address + 0x400000 for e in EXE.DIRECTORY_ENTRY_EXPORT.symbols}


def module(name):
    return pefile.PE(os.path.join(GAME, 'Resource', 'Toyz', name + '.toy'))


def asm(pe, rva, length):
    return [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(pe.get_data(rva, length), BASE + rva)]


def imports(pe):
    return {i.address: EXPORTS.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}


def slot(pe, table, offset):
    """The EXE body a module table slot reaches through its jmp [import] thunk, or the module body."""
    target = struct.unpack('<I', pe.get_data(table + offset, 4))[0]
    code = pe.get_data(target - BASE, 6)
    return imports(pe)[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target


class GenieLampEvidence(unittest.TestCase):
    pe = module('Genie Lamp')

    def test_identity_and_construction(self):
        self.assertEqual(hashlib.sha256(self.pe.__data__).hexdigest(), 'e67284544135bc3afc0a2ca3f831c1e4ec84a9f4b345661251a1bacfd8c80eb4')
        self.assertIn('push 0x3c7c', asm(self.pe, 0x1b3e, 0x10))
        self.assertEqual(imports(self.pe)[0x1000334c], 0x4eb7d0)  # ToySprite::ToySprite
        ctor = asm(self.pe, 0x1110, 0xfc)
        for line in ['mov dword ptr [esi + 0x130], 0x100037d8', 'mov dword ptr [esi + 0x3434], 0x100037d0', 'mov dword ptr [esi + 0x3c68], 0xffffffff',
                     'mov byte ptr [esi + 0x3c6c], 0', 'mov dword ptr [esi], 0x100034e0', 'mov dword ptr [esi + 0x3430], 0x100034ac',
                     'mov dword ptr [esi + 0x364c], 0x1000349c', 'mov dword ptr [ecx + esi + 0x130], 0x1000348c', 'mov dword ptr [esi + 0x366c], 5']:
            self.assertIn(line, ctor)
        for flag in (0x3669, 0x365d, 0x365c, 0x365e, 0x3660, 0x366a, 0x3667):
            self.assertIn(f'mov byte ptr [esi + {hex(flag)}], bl', ctor)
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x37d8, 8)), (-0x130, 0x3b40))  # head at +3c70
        self.assertEqual(struct.unpack('<2i', self.pe.get_data(0x37d0, 8)), (-4, 0x83c))
        self.assertEqual(self.pe.get_data(struct.unpack('<I', self.pe.get_data(0x5144, 4))[0] - BASE, 16).split(b'\0')[0], b'Sprite_GLmp_X1')

    def test_own_slots(self):
        self.assertEqual(slot(self.pe, 0x34e0, 0x2e4), BASE + 0x12e0)
        self.assertEqual(slot(self.pe, 0x34e0, 0x2ec), BASE + 0x1490)
        self.assertEqual(slot(self.pe, 0x34ac, 0), BASE + 0x1820)
        self.assertEqual(slot(self.pe, 0x34ac, 8), BASE + 0x1760)
        # Everything else in the root table is the ToySprite body (5ab954).
        for offset in range(4, 0x2e4, 4):
            exe = struct.unpack('<I', EXE.get_data(0x5ab954 - 0x400000 + offset, 4))[0]
            self.assertEqual(slot(self.pe, 0x34e0, offset), exe, hex(offset))
        # XTSmartPtr<AlpoSprite*> 37f8: +0 a byte copy of 406470 (unlink), +4 AttachTo, +c a bare RET.
        self.assertEqual(self.pe.get_data(0x1cf0, 0x2f)[:0x1f], EXE.get_data(0x406470 - 0x400000, 0x1f))
        self.assertEqual(slot(self.pe, 0x37f8, 4), 0x403300)
        self.assertEqual(self.pe.get_data(0x1ce0, 1), b'\xc3')

    def test_init_toy(self):
        text = ' '.join(asm(self.pe, 0x12e0, 0x7b))
        for value in ('push 4 push 6', 'push 0xd push 7', 'push 0x64 push 8', 'mov ecx, 0xb', 'add edx, 0x32 push edx push 9', 'mov ecx, 5', 'push 0xa', 'ret 8'):
            self.assertIn(value, text)

    def test_run_update_and_rub_outcome(self):
        text = asm(self.pe, 0x1760, 0xb8)
        imp = imports(self.pe)
        self.assertEqual(imp[0x1000339c], 0x4a7670)  # AlpoSprite::RunUpdate
        for line in ['mov eax, dword ptr [edi + 0x838]', 'jl 0x10001801', 'dec eax', 'mov ecx, 5', 'cmp ebx, 2', 'push 0x64', 'call dword ptr [edx + 0x2a4]',
                     'call dword ptr [edx + 0x2ec]', 'call 0x10001360', 'push 9', 'mov dword ptr [edi + 0x838], 0xffffffff', 'call dword ptr [eax + 0x1f8]']:
            self.assertIn(line, text)
        self.assertEqual(imp[0x10003394], 0x4cefd0)  # PushEventToAllPetz
        self.assertEqual(imp[0x10003398], 0x4eace0)  # Get_EmptySprite

    def test_run_clicks(self):
        text = asm(self.pe, 0x1820, 0x1d7)
        imp = imports(self.pe)
        self.assertEqual(self.pe.get_data(0x55a4, 10), b'HandleLoc\0')
        self.assertEqual([imp[a] for a in (0x100033c0, 0x100033bc, 0x100033b8, 0x100033b4, 0x100033b0, 0x100033ac, 0x100033a8, 0x100033a4, 0x100033a0)],
                         [0x4ac810, 0x435010, 0x435b30, 0x66a098, 0x4a7070, 0x4ba5a0, 0x663238, 0x45f4b0, 0x45f0f0])
        for line in ['push 0x100055a4', 'mov byte ptr [ebp + 0x83c], 1', 'push 0xb', 'call dword ptr [edx + 0x2dc]', 'mov ecx, 0xa', 'add edx, 5',
                     'mov dword ptr [ebp + 0x838], edx', 'sete cl', 'mov byte ptr [ebp + 0x83c], cl', 'mov dword ptr [ebp + 0x838], 0xffffffff',
                     'mov dword ptr [esi + 0xc], 0']:
            self.assertIn(line, text)

    def test_magic_nearby_toyz(self):
        text = asm(self.pe, 0x1490, 0x244)
        imp = imports(self.pe)
        self.assertEqual(imp[0x1000338c], 0x5b696c)  # ToyzMatch
        self.assertEqual(imp[0x10003378], 0x66a810)  # g_Oberon (+10 is the current Area)
        self.assertEqual(struct.unpack('<f', self.pe.get_data(0x37e4, 4))[0], 200.0)
        self.assertEqual(struct.unpack('<f', self.pe.get_data(0x37e0, 4))[0], 0.0)
        for line in ['push 0x10', 'call 0x10001f40', 'call 0x10001d70', 'fcomp dword ptr [0x100037e4]', 'mov eax, dword ptr [eax + 0x3b64]',
                     'push 0x10005590', 'push 0x10005460', 'call dword ptr [eax + 0x214]', 'fpatan ', 'call dword ptr [edx + 0x288]',
                     'push 0x40140000', 'call dword ptr [edx + 0x280]', 'call dword ptr [edx + 0x274]', 'call dword ptr [edx + 0x278]']:
            self.assertIn(line, text)
        # 10001d70: sqrt(dx*dx + dy*dy).
        self.assertIn('fsqrt ', asm(self.pe, 0x1d70, 0x37))
        # 10001f40 strips flag 0x10 (clearing the vector) before Host::GetHostList.
        helper = asm(self.pe, 0x1f40, 0x80)
        self.assertIn('xor ebx, 0x10', helper)
        self.assertEqual(imp[0x100033e0], 0x4c0c90)

    def test_ported_toys_share_the_magic_targets(self):
        # Every ported toy root keeps GetGrabable 420940, SetMagicked 594140 (RET 4),
        # SetSpeed 420b60 and SetAngle 420b80.
        roots = {'Rubber Star Ball': 0x249c, 'Chewy Sneaker': 0x249c, 'Green Flying Disk': 0x24ac, 'Beach Ball': 0x34a0, 'Scarecrow Ragdoll': 0x350c,
                 'Catz Plush': 0x5568, 'Dogz Plush': 0x4548, 'Milk Bottle': 0x24dc, 'Bone': 0x24cc, 'Stick': 0x24e4, 'Tug Toy': 0x24dc,
                 'Auto-Rolling Ball': 0x4530, 'Blue Pillow': 0x24fc, 'Snake Basket': 0x24ac, 'Cuckoo Clock': 0x24a0, 'Genie Lamp': 0x34e0}
        for name, root in roots.items():
            pe = module(name)
            self.assertEqual([slot(pe, root, s) for s in (0x214, 0x278, 0x280, 0x288)], [0x420940, 0x594140, 0x420b60, 0x420b80], name)
        self.assertEqual(EXE.get_data(0x594140 - 0x400000, 3), b'\xc2\x04\x00')

    def test_float_carpets(self):
        text = asm(self.pe, 0x1360, 0x123)
        self.assertIn('push 0x10005570', text)  # CFloatCarpet RTTI
        self.assertEqual(imports(self.pe)[0x1000337c], 0x5a79b8)  # Match
        # Only the two carpet modules carry the CFloatCarpet type besides the lamp itself.
        toyz = glob.glob(os.path.join(GAME, 'Resource', 'Toyz', '*.toy'))
        found = sorted(os.path.basename(p) for p in toyz if b'.?AVCFloatCarpet@@' in pathlib.Path(p).read_bytes())
        self.assertEqual(found, ['Blue Carpet.toy', 'Genie Lamp.toy', 'Green Carpet.toy'])


if __name__ == '__main__':
    unittest.main()
