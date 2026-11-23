"""Original Back Yard.env Area_BackYard bytes behind web/native-back-yard-*.js.

Pins the module identity and resource closure, the Area bodies the port
implements, the root table's own and inherited slots, the vbtable and tables
the constructor stores, the ledge, lair and region rectangles, the props
InitTempAlpo builds (the EXE Sprite_Prop blinds and three Sprite_BackyardProp
leaves), the DistantDog Sprite_Util and the GoalDistantDogBarking registration,
the patch gate, the FillOnce toys and the castle-host branch: the Fantasy
Castle's pig and bunny arguments, their breed ids, their +464 bodies that
ignore the scene LnZ, the missing castle resources, and the Fantasy Castle's
own unreferenced MakeHostCharacter."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_back_yard_inventory import INVENTORY
from server.petz.native_back_yard_resources import native_back_yard_resource_packet

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
BODIES = {  # rva: (byte count, sha256)
    0x1960: (0xe7, '9106826ddc442e2b4a72dc1fc5c4bae683b6b2efcf2ce0828f3e0f2c7fe83b8b'),  # constructor
    0x1b00: (0xc0f, 'c17a05262544b06c0e39f06adc07b2633b051ed22d92628b5e7e039209bc4964'),  # RunUpdate
    0x29e0: (0x52c, 'acce009765787c9fc23a04176a27c4a9663c847fd2f2bf574385c079bbfcbca3'),  # RealInitArea
    0x2730: (0x289, 'bbc60803ca7f23f7dceea97a7fc105bff3365a5175c871ed7b494ec0d0d3c705'),  # SetAdjRegion
    0x29c0: (0x19, 'b4b9a8d71b8f46c3c3e502d8ca3346f7fab3754c044516e57c06e40d41f10edc'),  # GetWorldBoundary
    0x2f90: (0x15f, '7afcca84b5a4cf74a6c2cdff6f94662d74f061669421702aa9b0518bb37c1cf7'),  # RealFillOnce
    0x30f0: (0x373, 'd154bf7302856a6d8f313a9e8d36bc1a76b4832133c24b1c44da1f9a99642a93'),  # InitTempAlpo
    0x34a0: (0x61, '11a957aae9b847869e8b3dff2ae544d0c4cea1ce75ac10fc59a463e9542fe5c8'),  # KillTempAlpo
    0x2710: (0x15, 'f4e60cd89fca9eba6ac824152a0b48e817928682d66654d3ee4939c5729ab93f'),  # RealExitArea
    0x37a0: (0x1cd, '72630a6b79a88490efe1064d212c7ed52e2aefbd928869d4158769d29f92a558'),  # PatchDownloadedScripts
    0x3970: (0xe5, '188884d2f66b796f0183ec1a36f5dc4c3ad5ed282860cf8a839e7bd8ee920c2c'),  # MakeHostCharacter
    0x3a60: (0x8c, '76a7a595aec004d4f208c7c5a98f9fa2dfe348444c949aea1cb110fe30b8f8af'),  # KillHostCharacter
    0x3af0: (0x8d, 'f0f07254b97488295df5f56f7eedd60522d7c6381f2e5d4d1511329499bb4730'),  # SetHostCharacterInfo
    0x3bb0: (0xa7, 'ba9a692d75e9a67b87b51983cda3a92492bf0c53236aa70ee944c1aa608307f8'),  # GetSprite
    0x1140: (0x57, 'b4b8dcfcf6e06e931a808ae8d126bab150c85a4c4eef94fbc8c7e0851e83769e'),  # goal Clone
    0x11f0: (0x321, '1601689b3defd6d58a16004e38a31135e78c2afa60310620f88c052c70952dd4'),  # goal Filter
    0x1520: (0xcd, '0a1a5cfeef22a1c6a4be7948422ea683f6ad2cb93d090d64d4eaa00aa3bb5784'),  # goal Execute
    0x1830: (0x110, 'b3c7a28968110adec94ea728e4ff94712c42131b76f8e4119a88459db33b9264'),  # leaf InitArt
    0x1760: (0xc7, '800e74bbacadb25c4aeabfa87498da09395b96bfbbb38bf48dd94c87dbde2f2a'),  # leaf group player
    0x16d0: (5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),  # leaf GetClassID: mov ax,0xd1
    0x1720: (0x1d, 'd407cd60bbf6f660e5f834715a54657b86e2f2bf071a7bdda15301808c55bf84'),  # leaf Host RunUpdate
    0x1740: (0x1d, '3ed89e48e724be4a426e166f4ed29a61766923930dbcadb7c468c1e53108f729'),  # leaf Draw
    0x1a50: (3, '01cb47d078b4841b8408ec4fe278efa83115c6f6e101972987507d2b2b57dcf0'),  # +cc: xor al,al; ret
    0x1a60: (3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # +e8: mov al,1; ret
}
EXE_BODIES = {  # Sprite_Prop
    0x4e97b0: (0x1f4, 'a95638aa77ab92ffa38ef701fb13e943d84bdb79a96c10e78ab97376beba2ef4'),  # constructor
    0x4e9a20: (0x100, '56ed179be96b6558d985ea5d9f20631003f83ae8a382297c11e68ea68884a449'),  # destructor
    0x4e9b20: (0x125, 'c6f757b5ace8bfad02035b7764336f84206430a530e69a8db11f94e45a58b7a6'),  # InitProp
    0x4e9c50: (0x13b, '3ea26c5b12fb5f16616b4e235da002c8756f1b128b172e2beaba49ed9c1ee742'),  # RunUpdate
    0x4e9d90: (0x588, 'eae17cfa79b60a7fbd9a795287adad70e0034a15d927d1d3d1da1af1db7004cf'),  # Start
    0x4ea320: (0x22, 'b0e1048fb9f1e2f8a83900a5b45adf7901d51dd30e1e554295a5dc4fb328150e'),  # Reset
}
LOCAL = {0x8: 0x1b00, 0x1c: 0x2f90, 0x30: 0x29e0, 0x7c: 0x2710, 0x8c: 0x30f0, 0x90: 0x34a0, 0xcc: 0x1a50, 0xe8: 0x1a60,
         0xf0: 0x29c0, 0xf4: 0x2730, 0xf8: 0x3af0, 0x11c: 0x37a0, 0x138: 0x3970, 0x13c: 0x3a60}
INHERITED = {0x0: 0x4c0b50, 0x14: 0x4c1c60, 0x20: 0x4c0a80, 0x3c: 0x4cfdb0, 0x40: 0x4cfdb0, 0x54: 0x4932b0, 0x70: 0x4ad4b0,
             0x74: 0x4ad4c0, 0x78: 0x4aefd0, 0x84: 0x4af810, 0xbc: 0x4afd20, 0xe4: 0x4b2670, 0x120: 0x4adb70, 0x130: 0x4b0dc0,
             0x134: 0x4b0e20}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class BackYardAreaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.raw = cls.assets.pe(cls.assets.resource_root / 'Area/Back Yard.env').data
        cls.env = pefile.PE(data=cls.raw)
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {i.address: exports.get(i.ordinal) for m in cls.env.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def word(self, rva, pe=None):
        return struct.unpack('<I', (pe or self.env).get_data(rva, 4))[0]

    def resolve(self, table, slot):
        target = self.word(table + slot)
        code = self.env.get_data(target - BASE, 6)
        return self.imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target

    def asm(self, rva, length, pe=None):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm((pe or self.env).get_data(rva, length), BASE + rva)]

    def text(self, va, pe=None):
        return (pe or self.env).get_data(va - BASE, 64).split(b'\0')[0].decode()

    def test_module_identity_and_resource_closure(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), INVENTORY[0]['sha256'])
        packet = native_back_yard_resource_packet(self.assets)
        names = {(r['type'], r['name']) for r in packet['modules'][0]['resources']}
        self.assertEqual(len(names), len(self.assets.pe(self.assets.resource_root / 'Area/Back Yard.env').resources))
        for row in [('SPR', 'BACKYARD_BLINDS'), ('SPR', 'BACKYARD_LEAF_A'), ('SPR', 'BACKYARD_LEAF_B'), ('SPR', 'BACKYARD_LEAF_C')]:
            self.assertIn(row, names)
        # No LNZ and no host banner files: the castle-host paths cannot resolve from the Back Yard's library.
        self.assertFalse(any(kind == 'LNZ' for kind, _ in names))
        self.assertFalse(any('FANTCASTHOST' in name for _, name in names))

    def test_bodies(self):
        for rva, (length, digest) in BODIES.items():
            self.assertEqual(hashlib.sha256(self.env.get_data(rva, length)).hexdigest(), digest, hex(rva))
        for va, (length, digest) in EXE_BODIES.items():
            self.assertEqual(hashlib.sha256(self.exe.get_data(va - 0x400000, length)).hexdigest(), digest, hex(va))

    def test_root_table_overrides_and_inherited_slots(self):
        for slot, rva in LOCAL.items():
            self.assertEqual(self.resolve(0x6a20, slot), BASE + rva, hex(slot))
        for slot, target in INHERITED.items():
            self.assertEqual(self.resolve(0x6a20, slot), target, hex(slot))
        # The table ends at +13c: the vbtable (-4, 0xcf0) follows.
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x6a20 + 0x140, 8)), (-4, 0xcf0))
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x6b60, 8)), (-4, 0xcf0))
        # 10003510 (RunLeaves) is referenced by nothing.
        self.assertEqual(self.env.get_memory_mapped_image().find(struct.pack('<I', 0x10003510)), -1)

    def test_constructor_and_get_sprite(self):
        text = self.asm(0x1960, 0xe7)
        for line in ['mov dword ptr [esi + 4], 0x10006b60', 'lea eax, [esi + 0xcf4]', 'lea eax, [esi + 0xcb8]', 'mov dword ptr [eax], 0x10006670',
                     'mov dword ptr [esi], 0x10006a20', 'mov dword ptr [esi + 0xae8], 0x10006a14', 'mov dword ptr [esi + 0xc18], 0x10006a04',
                     'mov dword ptr [ecx + esi + 4], 0x100069f4', 'mov byte ptr [esi + 0x694], bl', 'mov byte ptr [esi + 0x6a9], bl',
                     'mov byte ptr [esi + 0x9bc], bl', 'mov byte ptr [esi + 0x9bd], bl', 'mov dword ptr [esi + 0xc6c], edi']:
            self.assertIn(line, text)
        self.assertIn('push 0xd00', self.asm(0x3bb0, 0xa7))
        self.assertIn('mov dword ptr [esi], 0x1000748c', self.asm(0x3bb0, 0xa7))

    def test_init_area_ledges_lairs_sounds_util_and_goal(self):
        text = ' '.join(self.asm(0x29e0, 0x52c))
        for value in (0x28, 0x93, 0x1e0, 0x98, 0x371, 0x4f, 0x390, 0x5f, 0x2bc, 0x2bd, 0x44c, 0x113, 0x44d, 0x114, 0x960, 0x3c6c, 0xfa0, 0x4e91, 0x44454620):
            self.assertIn(hex(value), text)
        self.assertIn('mov dword ptr [esi], 0x1000716c', text)  # Ledge subclass
        self.assertIn('mov dword ptr [esi], 0x10006e88', text)  # Sprite_Lair subclass
        self.assertIn('mov dword ptr [esi], 0x10006b8c', text)  # Sprite_Util subclass
        self.assertIn('mov byte ptr [esp + 0x3c], 1', text)    # goal +18
        self.assertEqual(self.text(0x10009504), 'DistantDog')
        self.assertEqual(self.text(self.word(0x9144)), 'backyard_distantDogBarking')
        self.assertEqual(self.imports[0x10006544], 0x4b0060)  # DownloadArea::RealInitArea
        self.assertEqual(self.imports[0x1000652c], 0x50be90)  # RegisterGoal
        self.assertEqual(self.imports[0x10006530], 0x4eadf0)  # Sprite_Util::InitUtil
        # +190 on the DistantDog Sprite_Util is the inherited AlpoSprite::SetAdjValue 4206d0.
        code = self.env.get_data(self.word(0x6b8c + 0x190) - BASE, 6)
        self.assertEqual(self.imports[struct.unpack('<I', code[2:])[0]], 0x4206d0)

    def test_regions(self):
        text = ' '.join(self.asm(0x2730, 0x289))
        for value in (0x154, 0x13b, 0x37a, 0x118, 0x2e4, 0x1a9, 0x15e, 0x11f, 0x2d5, 0x14b, 0x396, 0x105, 0x2f5, 0x138, 0x305, 0x141, 0x362, 0x36b, 0x11b, 0x320, 0x1e, 0x398, 0xfa):
            self.assertIn(hex(value), text)
        for offset in ('0xd0', '0x68', '0x1a0', '0x9c'):
            self.assertIn('add ecx, ' + offset, text)

    def test_init_temp_props_and_fill_once(self):
        text = ' '.join(self.asm(0x30f0, 0x373))
        self.assertIn('push 0x3cb4', text)
        self.assertEqual(self.imports[0x1000656c], 0x4e97b0)  # Sprite_Prop::Sprite_Prop
        for value in ('0x1000719c', '0x1000718c', '0x1000717c', '0x100066d8', '0x100066a4', '0x10006694', '0x10006684', '0x100069b8', '0x100069b0', '0xffff3cb0', '0x258', '0xc8'):
            self.assertIn(value, text)
        self.assertEqual(self.text(0x1000987c), '\\Art\\Sprites\\Area\\BackYard\\BackYard_Blinds.spr')
        self.assertEqual(self.text(0x10009684), 'PropAd')
        self.assertEqual(self.text(0x1000968c), 'PropAn')
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x69b8, 8)), (-0x130, 0x3b30))
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x69b0, 8)), (-4, 0x82c))
        fill = ' '.join(self.asm(0x2f90, 0x15f))
        self.assertEqual(self.text(0x100097bc), 'Watering Can')
        self.assertEqual(self.text(0x100097b4), 'Stick')
        self.assertIn('mov al, byte ptr [esp + 0x3c]', fill)  # the second argument gates the Watering Can
        # Sprite_Prop vbtables: the head at +3ca8.
        self.assertEqual(struct.unpack('<2i', self.exe.get_data(0x5bbd8c - 0x400000, 8)), (-0x130, 0x3b78))
        self.assertEqual(struct.unpack('<2i', self.exe.get_data(0x5bbd84 - 0x400000, 8)), (-4, 0x874))

    def test_run_update_sounds_event_and_flowers(self):
        text = ' '.join(self.asm(0x1b00, 0xc0f))
        for value in ('0xf0', '0xfd', '0x113', '0x111', '0x10d', '0x10e', '0x102', '0x10b', '0x109', '0x108', '0x112', '0xa0', '0xdc', '0x5f', '0x5a'):
            self.assertIn(value, text)
        self.assertIn('push 0xd', text)  # PushEventToAllPetz(13, the DistantDog util, ...)
        self.assertIn('call dword ptr [edx + 0x2dc]', text)  # the blinds' Start(1)
        self.assertIn('call dword ptr [edx + 0x138]', text)  # MakeHostCharacter
        self.assertEqual(self.text(0x1000972c), '\\Resource\\Toyz\\Flowers.toy')
        self.assertEqual(self.imports[0x100064f0], 0x49dea0)  # AdjMatch::Append
        self.assertEqual(self.imports[0x100064ec], 0x4c13d0)  # Host::GetHostSize

    def test_patch_and_goal(self):
        self.assertEqual(self.imports[0x10006578], 0x47d2f0)  # ScriptSprite::LoadDownloadedScripts
        patch = ' '.join(self.asm(0x37a0, 0x1cd))
        for line in ('0xcd4', '0xb4', '0xcac', '0xcb4', '0x338c', '0x134', '0x3e0c'):
            self.assertIn(line, patch)
        self.assertEqual([self.word(0x665c + 4 * i) for i in range(4)], [0x100011a0, 0x10001520, 0x10001140, 0x100011f0])
        self.assertEqual(self.text(0x10009550), '\\ptzfiles\\dog\\_dog_backyard\\_dog_backyard.scp')
        execute = ' '.join(self.asm(0x1520, 0xcd))
        for line in ('call dword ptr [edx + 0x11c]', 'mov dword ptr [edi + 0x44], 0x35', 'mov dword ptr [edi + 0x68], 0x186a0'):
            self.assertIn(line, execute)

    def test_castle_host_branch(self):
        make = self.asm(0x3970, 0xe5)
        strings = [self.text(int(line.split()[-1], 16)) for line in make if line.startswith('push 0x100')]
        self.assertEqual(strings, ['FantasyCastle CatHostInfo Key', 'BEvent_Cat_bn_fantcasthost.txt', 'bn-FantCasthost.lnz',
                                   'FantasyCastle DogHostInfo Key', 'BEvent_Dog_pg_fantcasthost.txt', 'pg-FantCasthost.lnz', '\\Art\\Sprites\\Area\\BackYard\\'])
        self.assertIn('push 0x3fd', make); self.assertIn('push 0x3fc', make)
        self.assertIn('cmp edx, 0x32', make)  # 50%: clear the host's goals
        # CreateHostCharacter skips MoveAlpoToHere when the dog argument is 0x3fc or the cat argument 0x3fd.
        create = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x4b11d7 - 0x400000, 0x1d), 0x4b11d7)]
        self.assertEqual(create[:4], ['cmp word ptr [ebp + 0xc], 0x3fc', 'je 0x4b11f4', 'cmp word ptr [ebp + 0x20], 0x3fd', 'je 0x4b11f4'])
        # Pig.dog and Bunny.cat are those breed ids (LoadInfo resource 10/1003 +0x44).
        for name, ident, rva, lnz in (('Dogz/Pig.dog', 0x3fc, 0x1110, 'pg.lnz'), ('Catz/Bunny.cat', 0x3fd, 0x1320, 'bn.lnz')):
            pe = pefile.PE(os.path.join(GAME, 'Resource', *name.split('/')))
            entry = next(n for t in pe.DIRECTORY_ENTRY_RESOURCE.entries if t.id == 10 for n in t.directory.entries if n.id == 1003)
            data = entry.directory.entries[0].data.struct
            self.assertEqual(struct.unpack('<h', pe.get_data(data.OffsetToData + 0x44, 2))[0], ident)
            # +464 calls InitPetSprite with its own fixed LnZ (after the SEH handler, the .scp pair): the scene LnZ argument is never read.
            self.assertTrue(self.text(int([l for l in self.asm(rva, 0x40, pe) if 'push 0x1000' in l][3].split()[-1], 16), pe).lower().endswith(lnz), name)
        # The Fantasy Castle ships the castle LnZs, but its root table ends at +134 and its own
        # MakeHostCharacter (100027e0) and KillHostCharacter (100028e0) are referenced by nothing.
        castle = pefile.PE(os.path.join(GAME, 'Resource', 'Area', 'Fantasy Castle.env'))
        image = castle.get_memory_mapped_image()
        self.assertEqual(struct.unpack('<I', castle.get_data(0x5328 + 0x134, 4))[0] != 0, True)
        for va in (0x100027e0, 0x100028e0):
            self.assertEqual(image.find(struct.pack('<I', va)), -1, hex(va))
        self.assertIn(b'pg-FantCasthost.lnz', image)


if __name__ == '__main__':
    unittest.main()
