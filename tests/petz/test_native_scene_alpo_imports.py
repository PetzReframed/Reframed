"""Original evidence: AlpoSprite slots that every scene, breed and scene-toy class inherits unchanged.

The scene soak (tests/petz/check_browser_native_scene_soak.py) found pet paths that asked a scene prop a
slot only routed for Family Room kinds. Each test walks the RTTI of every built scene module, every
breed module and the Haunted Box toy, takes each vtable whose class derives from AlpoSprite and
requires the slot to import the one EXE body the port uses for all of them."""
import os, struct, unittest
from pathlib import Path

SCENES = ('Adoption Center', 'Family Room', 'Kitchen', 'Back Yard', 'Arabia', 'AsianTemple', 'Fantasy Castle', 'Beach',
          'Haunted Mansion', 'Salon', 'South Seas')


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class SceneAlpoImportEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        cls.root = Path(os.environ['PETZ_GAME_DIR'])
        cls.exe = pefile.PE(str(cls.root / 'Petz 5.exe'))
        cls.exports = {e.ordinal: 0x400000 + e.address for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        files = ['Area/' + n + '.env' for n in SCENES]
        files += sorted('Catz/' + p.name for p in (cls.root / 'Resource' / 'Catz').glob('*.cat'))
        files += sorted('Dogz/' + p.name for p in (cls.root / 'Resource' / 'Dogz').glob('*.dog'))
        files += ['Toyz/Haunted Box.toy']
        cls.classes = []   # (module name, pe, vtable rva, class name)
        for name in files:
            pe = pefile.PE(str(cls.root / 'Resource' / name))
            base = pe.OPTIONAL_HEADER.ImageBase; data = pe.get_memory_mapped_image()
            u = lambda rva: struct.unpack_from('<I', data, rva)[0]
            text = lambda td: data[td + 8:data.index(b'\0', td + 8)]
            pe.slot_imports = {i.address: i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
            for section in pe.sections:
                start, end = section.VirtualAddress, section.VirtualAddress + section.Misc_VirtualSize
                for rva in range(start, end - 4, 4):
                    col = u(rva) - base
                    # A complete object locator at offset 0 (signature 0, vtable offset 0) right before a vtable.
                    if not start <= col < end - 20 or u(col) != 0 or u(col + 4) != 0: continue
                    td, chd = u(col + 12) - base, u(col + 16) - base
                    if not (0 < td < len(data) and 0 < chd < len(data)) or data[td + 8:td + 12] != b'.?AV': continue
                    count, array = u(chd + 8), u(chd + 12) - base
                    if not 0 < count < 40: continue
                    if b'.?AVAlpoSprite@@' in [text(u(u(array + 4 * i) - base) - base) for i in range(count)]:
                        cls.classes.append((name, pe, rva + 4, text(td).decode('latin1')))

    def imported(self, pe, table, slot):
        base = pe.OPTIONAL_HEADER.ImageBase
        code = pe.get_data(struct.unpack('<I', pe.get_data(table + slot, 4))[0] - base, 6)
        self.assertEqual(code[:2], bytes.fromhex('ff25'))
        return self.exports[pe.slot_imports[struct.unpack('<I', code[2:])[0]].ordinal]

    def exe_slot(self, table, slot):
        return struct.unpack('<I', self.exe.get_data(table + slot - 0x400000, 4))[0]

    def require(self, slot, target):
        for name, pe, table, cls in self.classes:
            with self.subTest(module=name, cls=cls):
                self.assertEqual(self.imported(pe, table, slot), target)
        # 45 scene classes, 32 breeds, the Haunted Box and its ghost.
        self.assertGreaterEqual(len(self.classes), 79)
        # The EXE pet roots, Sprite_StaticVaseLid, Sprite_Cabn and Sprite_CClo.
        for table in (0x5b7e28, 0x5b88c0, 0x5b92d8, 0x5c53f0, 0x5ba224, 0x5ba99c):
            self.assertEqual(self.exe_slot(table, slot), target)

    def test_get_love_is_alpo_false(self):
        # Event dispatch 500258..50026d: for event 17 (0x11) the first target's +268 (GetLove) answering
        # true raises the bias to 50. AlpoSprite::GetLove 4b2670 is xor al,al; ret.
        self.assertEqual(self.exe.get_data(0x100258, 0x1a), bytes.fromhex('837c2410117513' '8b078bcfff9068020000' '84c07405bd32000000'))
        self.assertEqual(self.exe.get_data(0xb2670, 3), bytes.fromhex('32c0c3'))
        self.require(0x268, 0x4b2670)

    def test_get_speed_reads_alpo_speed(self):
        # Locomotion (native-pet-state-locomotion.js) reads its target's +27c; AlpoSprite::GetSpeed 420b50
        # is fld qword [ecx+3bd0]; ret.
        self.assertEqual(self.exe.get_data(0x20b50, 7), bytes.fromhex('dd81d03b0000c3'))
        self.require(0x27c, 0x420b50)


if __name__ == '__main__':
    unittest.main()
