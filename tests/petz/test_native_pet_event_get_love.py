"""Original evidence for the event sprite's +268 in PetSprite::HandleEvents (4ffea0..5008f3).

Crash report RF-C0C74AF8 (worker runtime, Family Room): opening the window stopped the
game at invokeUnknownNativePetEventDispatchVirtual. The window's input pushes event 17
(Family Room.env 10002f56, PushEventToAllPetz(0x11, window, Empty)). For event 17 with a
nonzero adjective 17, HandleEvents asks the event's first sprite for +268, and the port
answered it only for the Music Box, the pets and the Kitchen props. In 611 of the 612
AlpoSprite classes +268 is AlpoSprite::GetLove 4b2670 (xor al,al; ret); only the Music Box
(Sprite_MBox_H1, rva 6598) has its own (rva 12c0). web/petz/native-pet-event-dispatch.js now
answers 0 for every table in the AlpoSprite inventory after the Music Box arm."""
from collections import Counter
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class PetEventGetLoveEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'))

    def test_get_love_body_and_the_single_handle_events_call(self):
        base = self.exe.OPTIONAL_HEADER.ImageBase
        self.assertEqual(self.exe.get_data(0x4b2670 - base, 3), b'\x32\xc0\xc3')
        code = self.exe.get_data(0x4ffea0 - base, 0x5008f3 - 0x4ffea0)
        calls = [i for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(code, 0x4ffea0)
                 if i.mnemonic == 'call' and i.op_str.endswith('+ 0x268]')]
        self.assertEqual(len(calls), 1)

    def test_family_room_window_pushes_event_17(self):
        module = pefile.PE(str(GAME / 'Resource' / 'Area' / 'Family Room.env'))
        base = module.OPTIONAL_HEADER.ImageBase
        self.assertEqual(struct.unpack('<I', module.get_data(0x6d80 + 0x268, 4))[0], 0x10004f2e)
        ins = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(module.get_data(0x2f40, 0x20), base + 0x2f40))
        call = next(i for i in ins if i.address == 0x10002f56)
        self.assertEqual(call.mnemonic, 'call')
        pushes = [i.op_str for i in ins if i.address < call.address and i.mnemonic == 'push']
        self.assertEqual(pushes[-1], '0x11')

    def test_get_love_inventory_matches_the_table_driven_route(self):
        import test_native_alpo_sprite_tables as tables
        ordinals = {s.ordinal: self.exe.OPTIONAL_HEADER.ImageBase + s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        saved, tables.SHARED = tables.SHARED, {0x268: 0}
        try:
            classes = {('EXE', n): row for n, row in tables.alpo_tables(GAME / 'Petz 5.exe', 'EXE', ordinals).items()}
            for folder, pattern in (('Area', '*.env'), ('Toyz', '*.toy'), ('Clothes', '*.clo'), ('Catz', '*.cat'), ('Dogz', '*.dog')):
                for path in sorted((GAME / 'Resource' / folder).glob(pattern)):
                    label = f'{folder}/{path.name}'
                    classes.update({(label, n): row for n, row in tables.alpo_tables(path, label, ordinals).items()})
        finally:
            tables.SHARED = saved
        self.assertEqual(len(classes), 612)
        self.assertEqual(Counter(str(t[0x268]) for _, t in classes.values()), Counter({str(0x4b2670): 611, 'rva0x12c0': 1}))
        own = [(label, name, table) for (label, name), (table, t) in classes.items() if t[0x268] != 0x4b2670]
        self.assertEqual(own, [('Toyz/Music Box.toy', 'Sprite_MBox_H1', 0x6598)])
        family = {(name, table) for (label, name), (table, _) in classes.items() if label == 'Area/Family Room.env'}
        self.assertIn(('Sprite_WinF', 0x6d80), family)


if __name__ == '__main__':
    unittest.main()
