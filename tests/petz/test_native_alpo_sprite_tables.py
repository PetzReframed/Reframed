"""Original facts behind web/petz/native-alpo-sprite-tables.js (tests/petz/native-frame-point-alpo-tables.test.mjs).

PopScript 4826c0 asks its look-at target (+3384) and hold target (+3374) for +34, the pet
itself for +34, +54/+58 (which ask the target's +28), +c0, +c4, +c8 and +d0. In every
AlpoSprite class of Petz 5.exe and the Resource modules those slots are one body each, so
the port answers them for every table in the inventory. The case covered: a pet on
a Family Room ledge whose script looked at the Window (Family Room.env Sprite_WinF, its
AlpoSprite table rva 6d80) asked that table's +34 (XSprite::GetDrawPoint 48d490)."""
from collections import Counter
from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest
import pefile
from test_native_startup_area_host_rtti import host_classes

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
ROOT = Path(__file__).resolve().parents[2]
SHARED = {0x28: 0x420c10, 0x34: 0x48d490, 0x54: 0x420c30, 0x58: 0x420c60,
          0xc0: 0x480a70, 0xc4: 0x480cb0, 0xc8: 0x480ba0, 0xd0: 0x47f6f0,
          0x18c: 0x4206c0}
BODIES = {  # [start, end) SHA256
    (0x48d490, 0x48d4c8): '5657505f02eaeab2d8653466acc035281552b18f6ac965928ee66a7ddcd52db4',
    (0x420c30, 0x420c5a): '5a9501967aa193f850b78840034ee391758e066c8dec06d6a63bb14c49ffdcce',
    (0x420c60, 0x420c8a): '26c44be16f97318a2a65b91f650b449e8a26d86eb74d9b12b6b5209e1c7a17e1',
    (0x480a70, 0x480b96): 'ebff6cd37680fa5f3032631ffac3424a3df9517fe95011c9e442eceb01905c33',
    (0x480ba0, 0x480cb0): 'bb7186e7fa6dfec8eb53fa933cf84fa4a92e7e5fb12c4bc59e69ecdad166f0cb',
    (0x480cb0, 0x480fb0): '3fc706e4363b5a7785002282be0eab7f44d7636ae1a0e1774d94a78a44b2715b',
    (0x47f6f0, 0x47f761): '6258d31def9f9675d0c522d2566ab6c84c8d2b9f331186e22290f29c3faad671',
}


def alpo_tables(path, label, exe_ordinals, slots=None):
    """{class: (AlpoSprite table: EXE address or module rva, {slot: EXE target or 'rva0x..'})}.

    Without slots, the slots of SHARED as it is at the call: the callers that put their own slots in SHARED
    (test_native_toy_update_pet_and_set_used_routes, test_native_pet_bump_nearby_toys,
    test_native_pet_event_get_love) read those."""
    pe = pefile.PE(str(path), fast_load=True)
    base, image = pe.OPTIONAL_HEADER.ImageBase, pe.get_memory_mapped_image()
    thunks = {}
    if label != 'EXE':
        pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
        for entry in getattr(pe, 'DIRECTORY_ENTRY_IMPORT', []):
            for imported in entry.imports:
                if imported.name is None and imported.ordinal in exe_ordinals:
                    thunks[imported.address] = exe_ordinals[imported.ordinal]
    out = {}
    for name, (bases, _mdisp, _pdisp, tables, displacements) in host_classes(path).items():
        if 'AlpoSprite' not in bases:
            continue
        table = [va for va, offset in tables if offset == displacements['AlpoSprite']]
        assert len(table) == 1, (label, name)
        targets = {}
        for slot in (SHARED if slots is None else slots):
            target = struct.unpack_from('<I', image, table[0] - base + slot)[0]
            if label == 'EXE':
                targets[slot] = target
            elif image[target - base:target - base + 2] == b'\xff\x25':
                targets[slot] = thunks[struct.unpack_from('<I', image, target - base + 2)[0]]
            else:
                targets[slot] = f'rva0x{target - base:x}'
        out[name] = (table[0] if label == 'EXE' else table[0] - base, targets)
    return out


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original game unavailable')
class NativeAlpoSpriteTablesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        assert sha256(exe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.exe = exe
        ordinals = {s.ordinal: exe.OPTIONAL_HEADER.ImageBase + s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.classes = {('EXE', n): row for n, row in alpo_tables(GAME / 'Petz 5.exe', 'EXE', ordinals).items()}
        cls.digests = {}
        for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):
            for path in sorted((GAME / 'Resource' / folder).glob(pattern)):
                label = f'{folder}/{path.name}'
                cls.digests[label] = sha256(path.read_bytes()).hexdigest()
                cls.classes.update({(label, n): row for n, row in alpo_tables(path, label, ordinals).items()})

    def test_every_alpo_sprite_class_keeps_the_shared_frame_point_bodies(self):
        self.assertEqual(len(self.classes), 612)
        for slot, body in SHARED.items():
            self.assertEqual(Counter(row[1][slot] for row in self.classes.values()), Counter({body: 612}), hex(slot))
        for (start, end), digest in BODIES.items():
            self.assertEqual(sha256(self.exe.get_data(start - 0x400000, end - start)).hexdigest(), digest, hex(start))
        self.assertEqual(self.exe.get_data(0x20c10, 7).hex(), '8d8140010000c3')  # +28: LEA EAX,[ECX+140]; RET
        # Beach KillTemp100035c0 asks every direct Match(0) candidate for
        # adjective 2. All 612 AlpoSprite tables use this stored-array getter;
        # no pet, clothing, scene prop or toy in that inventory overrides it.
        self.assertEqual(self.exe.get_data(0x206c0, 14).hex(), '8b4424048b8481c43a0000c20400')

    def test_the_inventory_is_exactly_the_audited_tables(self):
        text = (ROOT / 'web' / 'petz' / 'native-alpo-sprite-tables.js').read_text(encoding='utf-8')
        exe = {int(x, 16) for x in re.search(r'const EXE=new Set\(\[([^\]]*)\]\)', text).group(1).split(',')}
        modules = {m[0]: (m[1], sorted(int(x, 16) for x in m[2].split(',')))
                   for m in re.findall(r'^"([^"]+)":\[\'([0-9a-f]{64})\',([^\]]*)\],$', text, re.M)}
        self.assertEqual(exe, {row[0] for (label, _), row in self.classes.items() if label == 'EXE'})
        audited = {}
        for (label, _), row in self.classes.items():
            if label != 'EXE':
                audited.setdefault(label, (self.digests[label], []))[1].append(row[0])
        self.assertEqual(modules, {label: (digest, sorted(rvas)) for label, (digest, rvas) in audited.items()})
        self.assertEqual((len(exe), len(modules), sum(len(r) for _, r in modules.values())), (116, 392, 496))

    def test_only_pets_answer_is_cat_or_is_dog(self):
        """GoalCatFight::Filter 5386b0 asks the request's second target for +14.

        It was an Auto-Rolling Ball (AlpoSprite table rva 4530). Outside PetSprite, CatSprite,
        DogSprite and the Catz/Dogz breed classes, +14 and +18 are XSprite::GetIsCatz/GetIsDogz
        4b2670 (xor al,al; ret)."""
        ordinals = {s.ordinal: self.exe.OPTIONAL_HEADER.ImageBase + s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        rows = {('EXE', n): row for n, row in alpo_tables(GAME / 'Petz 5.exe', 'EXE', ordinals, (0x14, 0x18)).items()}
        for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):
            for path in sorted((GAME / 'Resource' / folder).glob(pattern)):
                label = f'{folder}/{path.name}'
                rows.update({(label, n): row for n, row in alpo_tables(path, label, ordinals, (0x14, 0x18)).items()})
        pets = {key: row for key, row in rows.items()
                if key[0].startswith(('Catz/', 'Dogz/')) or row[0] in (0x5b7e28, 0x5b88c0, 0x5b92d8)}
        others = {key: row for key, row in rows.items() if key not in pets}
        self.assertEqual((len(rows), len(pets), len(others)), (612, 35, 577))
        self.assertEqual({(row[1][0x14], row[1][0x18]) for row in others.values()}, {(0x4b2670, 0x4b2670)})
        self.assertEqual(self.exe.get_data(0xb2670, 3).hex(), '32c0c3')
        self.assertTrue(all(row[1] != {0x14: 0x4b2670, 0x18: 0x4b2670} for row in pets.values()))
        ball = {name: row[0] for (label, name), row in rows.items() if label == 'Toyz/Auto-Rolling Ball.toy'}
        self.assertEqual(ball, {'Sprite_Ball_A1': 0x4530})
        self.assertEqual(self.digests['Toyz/Auto-Rolling Ball.toy'], '6a20731506cbcf6009b419d76918a159bf1fc8fe7f5ca40e1f4eb0cf1f116516')
        text = (ROOT / 'web' / 'petz' / 'native-goal-candidate-filters.js').read_text(encoding='utf-8')
        self.assertEqual(text.count("isNativeAlpoSpriteTable(table)&&!/^(Catz|Dogz)\\//.test(table.module?.container??''))return 0;"), 1)

    def test_the_reported_family_room_table_is_the_window(self):
        rows = {name: row[0] for (label, name), row in self.classes.items() if label == 'Area/Family Room.env'}
        self.assertEqual(rows, {'Sprite_FR_Weather': 0x66a0, 'Sprite_Fire': 0x6a14, 'Sprite_WinF': 0x6d80,
                                'Sprite_DayToCloudy_FR': 0x70c4, 'Sprite_Lair': 0x7544})
        self.assertEqual(self.digests['Area/Family Room.env'], 'aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb')
        family = pefile.PE(str(GAME / 'Resource/Area/Family Room.env'), fast_load=True)
        thunk = struct.unpack('<I', family.get_data(0x6d80 + 0x34, 4))[0]
        self.assertEqual(family.get_data(thunk - family.OPTIONAL_HEADER.ImageBase, 2), b'\xff\x25')  # an EXE import


if __name__ == '__main__':
    unittest.main()
