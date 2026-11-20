"""Original facts behind the scene-membership parent FixRects route.

AlpoSprite::AddAlpoExtraCode / RemAlpoExtraCode 4a7e00 (the Host +28/+2c notification of every
AlpoSprite container that does not override them, and the tail of every override) casts the
container's own +3b64 from Host 63bf30 to AlpoSprite 63bfb0 and, for a sprite parent, calls that
parent's +1ac FixRects(1); then it calls the container's own +4c(1). The +1ac slot of every
AlpoSprite class in Petz 5.exe and the Resource modules is either AlpoSprite::FixRects 4ad580
(RET 4) or one of the bodies listed here, each of which the port routes through
ToySceneMembership.invokeGeometry (tests/petz/native-nested-container-fixrects.test.mjs)."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from test_native_startup_area_host_rtti import host_classes

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))

# Non-default +1ac per class: EXE address, or (module rva) for a module's own body.
OWN_FIXRECTS = {
    ('EXE', 'Sprite_Bask'): 0x493730, ('EXE', 'Sprite_Cloc'): 0x4961d0, ('EXE', 'Sprite_Hole'): 0x49be40,
    ('EXE', 'Sprite_Lair'): 0x49ce20, ('EXE', 'Sprite_PCan'): 0x49f010, ('EXE', 'Sprite_Pict'): 0x49fa70,
    ('EXE', 'Sprite_Pres'): 0x4a14b0, ('EXE', 'Sprite_SBox'): 0x4a2a40, ('EXE', 'Sprite_TBox'): 0x4a4d50,
    ('EXE', 'Sprite_Adpt'): 0x4ddbb0, ('EXE', 'Sprite_Cabn'): 0x4e0140, ('EXE', 'Sprite_Case'): 0x4e26c0,
    ('EXE', 'Sprite_CClo'): 0x4e61e0, ('EXE', 'Sprite_Door'): 0x4e7a10, ('EXE', 'Sprite_Hart'): 0x4e8b20,
    ('Area/Circus.env', 'Sprite_WagonShelves'): 'rva0x1e30', ('Area/Family Room.env', 'Sprite_Fire'): 'rva0x1d60',
    ('Area/Kitchen.env', 'Sprite_Sink'): 'rva0x2270', ('Area/Wild West.env', 'Sprite_WantedPoster'): 'rva0x38f0',
    ('Toyz/Bird Feeder.toy', 'Sprite_Cloc_B1'): 'rva0x20c0', ('Toyz/Blue Balloon.toy', 'Sprite_Blln_B1'): 'rva0x1230',
    ('Toyz/Cat Night Light.toy', 'Sprite_Cloc_C2'): 'rva0x1b40', ('Toyz/Paw Night Light.toy', 'Sprite_Cloc_P1'): 'rva0x1b50',
    ('Toyz/Coal Bag.toy', 'Sprite_BagC_X1'): 'rva0x1ed0', ('Toyz/Cotton Candy Treat Box.toy', 'Sprite_TBox_C2'): 'rva0x14b0',
    ('Toyz/Popcorn Treat Box.toy', 'Sprite_TBox_P1'): 'rva0x14b0', ('Toyz/Olive Treat Dish.toy', 'Sprite_TBox_O2'): 'rva0x14a0',
    ('Toyz/Enchanted Box.toy', 'Sprite_EBox_A1'): 'rva0x2130', ('Toyz/Haunted Box.toy', 'Sprite_HBox_A1'): 'rva0x2690',
    ('Toyz/Goldfish Bowl.toy', 'Sprite_Fish_G1'): 'rva0x2ba0', ('Toyz/Marble Vase.toy', 'Sprite_Vase_M1'): 'rva0x1810',
    ('Toyz/Music Box.toy', 'Sprite_MBox_H1'): 'rva0x2130', ('Toyz/Treasure Chest.toy', 'Sprite_Tcst_X1'): 'rva0x1c90',
    ('Toyz/Xmas Light Box.toy', 'Sprite_XBox'): 'rva0x25b0', ('Toyz/Xmas Light Box.toy', 'Sprite_Xmas_O2'): 'rva0x25b0',
    ('Toyz/Xmas Ornament Box.toy', 'Sprite_XBox2'): 'rva0x2080', ('Toyz/Xmas Ornament Box.toy', 'Sprite_Xmas_O1'): 'rva0x2080',
    ('Toyz/Xmas Tree.toy', 'Sprite_Xmas_T1'): 'rva0x28f0',
}


def fixrects_slots(path, label, exe_ordinals):
    """{class: +1ac target} for every AlpoSprite class: an EXE address (module import thunks resolved) or 'rva0x..'."""
    pe = pefile.PE(str(path), fast_load=True)
    base, image = pe.OPTIONAL_HEADER.ImageBase, pe.get_memory_mapped_image()
    thunks = {}
    if label != 'EXE':
        pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
        for entry in getattr(pe, 'DIRECTORY_ENTRY_IMPORT', []):
            for imported in entry.imports:
                if imported.name is None and imported.ordinal in exe_ordinals:  # the exe's import name reads as *invalid*
                    thunks[imported.address] = exe_ordinals[imported.ordinal]
    out = {}
    for name, (bases, _mdisp, _pdisp, tables, displacements) in host_classes(path).items():
        if 'AlpoSprite' not in bases:
            continue
        table = [va for va, offset in tables if offset == displacements['AlpoSprite']]
        assert len(table) == 1, (label, name)
        target = struct.unpack_from('<I', image, table[0] - base + 0x1ac)[0]
        if label == 'EXE':
            out[name] = target
        elif image[target - base:target - base + 2] == b'\xff\x25':
            out[name] = thunks[struct.unpack_from('<I', image, target - base + 2)[0]]
        else:
            out[name] = f'rva0x{target - base:x}'
    return out


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original game unavailable')
class NativeNestedContainerFixRectsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        assert sha256(exe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.exe = exe
        ordinals = {s.ordinal: exe.OPTIONAL_HEADER.ImageBase + s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.slots = {('EXE', n): t for n, t in fixrects_slots(GAME / 'Petz 5.exe', 'EXE', ordinals).items()}
        for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):
            for path in sorted((GAME / 'Resource' / folder).glob(pattern)):
                label = f'{folder}/{path.name}'
                cls.slots.update({(label, n): t for n, t in fixrects_slots(path, label, ordinals).items()})

    def test_host_notification_calls_the_sprite_parent_fixrects_then_its_own_dirty(self):
        read = lambda address, n: self.exe.get_data(address - 0x400000, n)
        code = [(i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(read(0x4a7e00, 0x6a), 0x4a7e00)]
        self.assertEqual(code[:4], [('mov', 'eax, dword ptr [ecx + 0x734]'), ('push', 'esi'), ('lea', 'esi, [ecx - 0x3430]'), ('test', 'eax, eax')])
        self.assertEqual(code[5:11], [('push', '0'), ('push', '0x63bfb0'), ('push', '0x63bf30'), ('push', '0'), ('push', 'eax'), ('call', '0x59430c')])
        self.assertEqual(code[-10:], [('mov', 'edx, dword ptr [eax]'), ('push', '1'), ('mov', 'ecx, eax'), ('call', 'dword ptr [edx + 0x1ac]'),
            ('mov', 'eax, dword ptr [esi]'), ('push', '1'), ('mov', 'ecx, esi'), ('call', 'dword ptr [eax + 0x4c]'), ('pop', 'esi'), ('ret', '4')])
        self.assertEqual(read(0x4ad580, 3), b'\xc2\x04\x00')  # AlpoSprite::FixRects: RET 4

    def test_every_alpo_sprite_class_has_the_default_or_a_listed_fixrects(self):
        self.assertEqual(len(self.slots), 612)
        own = {key: target for key, target in self.slots.items() if target != 0x4ad580}
        # Module classes that import an EXE body (Sprite_TBox, Sprite_Pict, ...) keep that class's body.
        inherited = {key: target for key, target in own.items() if key not in OWN_FIXRECTS}
        exe_bodies = {target for (module, _), target in OWN_FIXRECTS.items() if module == 'EXE'}
        self.assertTrue(all(target in exe_bodies for target in inherited.values()), inherited)
        self.assertEqual({key: own[key] for key in OWN_FIXRECTS}, OWN_FIXRECTS)
        self.assertEqual(len(own), 72)
        self.assertEqual(len(self.slots) - len(own), 540)
        for name in ('AlpoSprite', 'ToySprite', 'ToySprite3D', 'PetSprite', 'CatSprite', 'DogSprite', 'MouseSprite', 'CursorSprite', 'Sprite_Ball'):
            self.assertEqual(self.slots[('EXE', name)], 0x4ad580, name)
        for module in ('Toyz/Circus Cannon.toy', 'Toyz/Confetti Ball.toy'):
            self.assertTrue(all(t == 0x4ad580 for (m, _), t in self.slots.items() if m == module), module)


if __name__ == '__main__':
    unittest.main()
