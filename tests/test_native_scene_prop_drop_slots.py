import os, struct, unittest
from pathlib import Path
import pefile

# The South Seas ship (Sprite_Ship root 4640) and the Beach clouds (Sprite_Plns 668c), plane
# (Sprite_Clds 6a18) and wave (Sprite_Wave 6ee8) keep AlpoSprite's drop slots: their +1a4 and +1bc
# are import thunks to GetDropTest (4a7890) and GetIsInside (4a7bb0), which a dropped toy asks of
# every scene sprite (native-alpo-drop-targets.js).
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original game')
class SceneDropSlotEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        game = Path(os.environ['PETZ_GAME_DIR'])
        exe = pefile.PE(str(game / 'Petz 5.exe'), fast_load=True)
        exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']])
        cls.exports = {e.ordinal: (e.name.decode(), e.address + 0x400000) for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.area = game / 'Resource' / 'Area'
        cls.exe = exe

    def slots(self, name, root, folder=None):
        pe = pefile.PE(str((folder or self.area) / name))
        imports = {s.address: s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        out = {}
        for slot in (0x1a4, 0x1bc):
            target = struct.unpack('<I', pe.get_data(root + slot, 4))[0]
            code = pe.get_data(target - pe.OPTIONAL_HEADER.ImageBase, 6)
            self.assertEqual(code[:2], b'\xff\x25')
            out[slot] = self.exports[imports[struct.unpack('<I', code[2:])[0]]]
        return out

    def test_roots(self):
        want = {0x1a4: ('?GetDropTest@AlpoSprite@@UBE?AW4EDrop@@ABV1@@Z', 0x4a7890), 0x1bc: ('?GetIsInside@AlpoSprite@@UBE_NABV1@@Z', 0x4a7bb0)}
        for name, root in [('South Seas.env', 0x4640), ('Beach.env', 0x668c), ('Beach.env', 0x6a18), ('Beach.env', 0x6ee8)]:
            self.assertEqual(self.slots(name, root), want, (name, hex(root)))

    # The static audit (local/prop-drop-audit): AsianTemple's monkey, weather and day-to-cloudy, the
    # Fantasy Castle's knight, arm, armor and spell book, the Haunted Mansion's eight props, the
    # Nursery window and mobile, the Haunted Box ghost and the Enchanted and Haunted Boxes import both AlpoSprite bodies too.
    def test_audited_module_roots(self):
        want = {0x1a4: ('?GetDropTest@AlpoSprite@@UBE?AW4EDrop@@ABV1@@Z', 0x4a7890), 0x1bc: ('?GetIsInside@AlpoSprite@@UBE_NABV1@@Z', 0x4a7bb0)}
        rows = [('AsianTemple.env', r) for r in (0x45f0, 0x496c, 0x4cb0)] + [('Fantasy Castle.env', r) for r in (0x4600, 0x4978, 0x4cc0, 0x500c)]
        rows += [('Haunted Mansion.env', r) for r in (0x5600, 0x5974, 0x5cb8, 0x6004, 0x6348, 0x668c, 0x69d0, 0x6d14)] + [('Nursery.env', r) for r in (0x4650, 0x49c4)]
        for name, root in rows:
            self.assertEqual(self.slots(name, root), want, (name, hex(root)))
        for name, root in [('Haunted Box.toy', 0x65f8), ('Haunted Box.toy', 0x696c), ('Enchanted Box.toy', 0x65a8)]:
            self.assertEqual(self.slots(name, root, self.area.parent / 'Toyz'), want, (name, hex(root)))

    # Every mini-game host and child table in the EXE keeps both AlpoSprite bodies.
    def test_mini_game_roots(self):
        roots = [0x5bb738, 0x5bf8d8, 0x5c0cf8, 0x5c1060, 0x5c13a8, 0x5c1718, 0x5c1a88, 0x5c1df0, 0x5c2134, 0x5c2498, 0x5c2800, 0x5c2b68, 0x5c2eb0,
                 0x5c31f8, 0x5c3568, 0x5c38d0, 0x5c3c38, 0x5c3fa0, 0x5c4300, 0x5c4668, 0x5c49c8, 0x5c4d30, 0x5c5090, 0x5c5758, 0x5c5ac0, 0x5c5e28,
                 0x5c6190, 0x5c64f8, 0x5c6840, 0x5c6b88, 0x5c6ef0, 0x5c7258, 0x5c75c0, 0x5c7970, 0x5c7d20, 0x5c80d0, 0x5c8480, 0x5c8be8]
        self.assertEqual(len(roots), 38)
        base = self.exe.OPTIONAL_HEADER.ImageBase
        for root in roots:
            got = [struct.unpack('<I', self.exe.get_data(root - base + slot, 4))[0] for slot in (0x1a4, 0x1bc)]
            self.assertEqual(got, [0x4a7890, 0x4a7bb0], hex(root))

    # The Adoption Center: a toy released there asks every Area candidate, among them the
    # module's Sprite_Adpt (5e34), BigBoardManager (5638) and LostFoundBoardManager (59a8);
    # the EXE Sprite_Adpt 5b9e98 keeps both AlpoSprite bodies as well.
    def test_adoption_center_roots(self):
        want = {0x1a4: ('?GetDropTest@AlpoSprite@@UBE?AW4EDrop@@ABV1@@Z', 0x4a7890), 0x1bc: ('?GetIsInside@AlpoSprite@@UBE_NABV1@@Z', 0x4a7bb0)}
        for root in (0x5e34, 0x5638, 0x59a8):
            self.assertEqual(self.slots('Adoption Center.env', root), want, hex(root))
        base = self.exe.OPTIONAL_HEADER.ImageBase
        self.assertEqual([struct.unpack('<I', self.exe.get_data(0x5b9e98 - base + slot, 4))[0] for slot in (0x1a4, 0x1bc)], [0x4a7890, 0x4a7bb0])


if __name__ == '__main__':
    unittest.main()
