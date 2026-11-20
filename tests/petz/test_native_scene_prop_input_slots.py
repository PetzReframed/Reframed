"""Original facts behind the scene props' input-phase slots (RF-858CDE71).

AlpoSprite::RunClicks 4a7070 (the Host +0 of every scene prop that does not override it) asks an
actor that keeps +3667 its +21c, +28, +194, +228, +220, +180, +18c, +298, +1d0, +1d4, +198 and +19c.
Every AlpoSprite class of the Area modules imports the AlpoSprite (or XSprite) bodies for these slots,
except the Wild West's Wanted Poster (Sprite_Pict/ToySprite bodies) and the Nursery bowl (its own
+198/+19c). In the Haunted Mansion the clock's Init 10002e00 builds the minute (69d0) and hour (668c)
hands without clearing +3667, so a press on the clock grabs a hand: +180 is GetGrabCurs 4206a0 (+366c)."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from test_native_startup_area_host_rtti import host_classes

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
DEFAULTS = {0x21c: 0x420960, 0x28: 0x420c10, 0x194: 0x405ce0, 0x228: 0x420970, 0x220: 0x4a86e0, 0x180: 0x4206a0,
            0x18c: 0x4206c0, 0x298: 0x4a89e0, 0x1d0: 0x420710, 0x1d4: 0x420740, 0x198: 0x4a76f0, 0x19c: 0x4a7720}
OWN = {('Wild West.env', 'Sprite_WantedPoster'): {0x194: 0x49f7c0, 0x198: 0x4ebad0, 0x19c: 0x49f7f0},
       ('Nursery.env', 'Sprite_NurseryBowl'): {0x198: 'rva0x2270', 0x19c: 'rva0x22e0'}}
# The EXE bodies the port routes for a grabbed scene prop.
BODIES = {0x4206a0: '8b816c360000c3', 0x405ce0: 'c3',
          0x4a76f0: '568bf16aff6a008b06ff90a80200008b8e383c00006a0051566a02e8c078020083c4105ec20400',
          0x4a7720: '568bf1dd86d03b0000dc1d90545b00dfe0f6c40174248b066aff6a01ff90a80200008b8e483c00006a0051566a03e87d78020083c4105ec20800'
                    '8b96483c00006a0052566a05e86578020083c4105ec20800'}


def input_slots(path, ordinals):
    """{class: {slot: EXE address or 'rva0x..'}} for every AlpoSprite class of a module."""
    pe = pefile.PE(str(path), fast_load=True)
    pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
    base, image = pe.OPTIONAL_HEADER.ImageBase, pe.get_memory_mapped_image()
    thunks = {i.address: ordinals[i.ordinal] for e in getattr(pe, 'DIRECTORY_ENTRY_IMPORT', []) for i in e.imports if i.name is None and i.ordinal in ordinals}
    out = {}
    for name, (bases, _m, _p, tables, displacements) in host_classes(path).items():
        if 'AlpoSprite' not in bases:
            continue
        [root] = [va for va, offset in tables if offset == displacements['AlpoSprite']]
        row = {}
        for slot in DEFAULTS:
            target = struct.unpack_from('<I', image, root - base + slot)[0]
            row[slot] = thunks[struct.unpack_from('<I', image, target - base + 2)[0]] if image[target - base:target - base + 2] == b'\xff\x25' else f'rva0x{target - base:x}'
        out[name] = row
    return out


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original game unavailable')
class NativeScenePropInputSlotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        assert sha256(exe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.exe = exe
        cls.ordinals = {s.ordinal: exe.OPTIONAL_HEADER.ImageBase + s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}

    def test_every_area_prop_keeps_the_alpo_input_bodies(self):
        seen = 0
        for path in sorted((GAME / 'Resource' / 'Area').glob('*.env')):
            if path.name == 'Editor.env':
                continue
            for name, row in input_slots(path, self.ordinals).items():
                want = {**DEFAULTS, **OWN.get((path.name, name), {})}
                self.assertEqual(row, want, (path.name, name))
                seen += 1
        self.assertEqual(seen, 69)

    def test_exe_bodies(self):
        base = self.exe.OPTIONAL_HEADER.ImageBase
        for va, code in BODIES.items():
            self.assertEqual(self.exe.get_data(va - base, len(code) // 2).hex(), code, hex(va))
        self.assertEqual(struct.unpack('<d', self.exe.get_data(0x5b5490 - base, 8))[0], 30.0)  # RunClicksDropped's speed limit

    def test_haunted_clock_hands_keep_their_grab_flag(self):
        pe = pefile.PE(str(GAME / 'Resource' / 'Area' / 'Haunted Mansion.env'), fast_load=True)
        self.assertEqual(sha256(pe.__data__).hexdigest(), '68806b18bd2afa3a3ad2d128b23e7d1f912eda746a3bba529ff351082b7c0c5b')
        code = pe.get_data(0x2e00, 918)
        self.assertEqual(sha256(code).hexdigest(), 'b58fe3dd03df75e4e5ee7005da51122bb84914f30a6915ad1b39da65c0649c65')
        roots, grabs = [], []
        for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, 0x10002e00):
            if i.mnemonic == 'mov' and i.op_str.startswith('dword ptr [esi], 0x1000'):
                roots.append((i.address, int(i.op_str.split(', ')[1], 16)))
            if '0x3667' in i.op_str:
                grabs.append(i.address)
        # Minute hand, hour hand, pendulum, drawer; only the last two clear +3667.
        self.assertEqual(roots, [(0x10002e8e, 0x100069d0), (0x10002f33, 0x1000668c), (0x10002fdc, 0x10006348), (0x1000309e, 0x10006004)])
        self.assertEqual(grabs, [0x1000300a, 0x100030d2])


if __name__ == '__main__':
    unittest.main()
