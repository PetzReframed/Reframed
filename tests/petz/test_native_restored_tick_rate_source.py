"""How the earlier game and Petz 5 schedule the world's update and count its time (restored rooms, stage 0).

Read from the bytes of both original executables and of both Family Rooms and Back Yards; nothing is run. Both games
ask Windows for the same 50 ms timer and run one update per timer message, but the earlier game's code counts 14
updates to a second where Petz 5's counts 20, and Petz 5's counts of seconds are the earlier ones times 10/7. The
findings are in docs/petz/world/restored-rooms.md (Tick counts).
"""
import struct
import unittest

from tests.petz.restored_room_source import Executable, Module, installation, missing_installation

SKIP = missing_installation()

# Every SetTimer call of each executable, by the address of the call, with the bytes before it that push the arguments
# (the last argument first; ebx holds 0). The world timer is the shell window's 1003 (0x3eb) every 50 ms (0x32) without
# a timer procedure, asked for at start-up once PetzApp::Init succeeds and again by PetzApp::Run (0x1c bytes into its
# body). The third is the expandable menu's own timer 0x107e every 300 ms (0x12c).
SET_TIMER = {
    4: {0x404125: '536a3268eb0300008b82cc04000050', 0x404dcc: '6a008b88cc0400006a3268eb03000051',
        0x409ece: '53682c010000687e10000050'},
    5: {0x4022b1: '536a3268eb03000052', 0x402e8c: '6a006a328bf168eb030000e86b5507008b804405000050',
        0x407e3d: '53682c010000687e10000050894638'},
}
# Imports neither executable has: no multimedia or waitable timer and no change of the timer resolution.
NOT_IMPORTED = ('timeSetEvent', 'timeBeginPeriod', 'timeKillEvent', 'CreateWaitableTimerA', 'SetWaitableTimer',
                'MsgWaitForMultipleObjects')
# The window procedure hands a WM_TIMER of the shell window with id 1003, while the main window is visible, to the timer
# handler: the compare of the id, its branch and the call.
DISPATCH = {4: (0x405815, '81ffeb0300000f8534feffff8bcee838090000'),
            5: (0x403a30, '81fbeb0300000f8526fcffff8bcee8cd080000')}
# The timer handler (start, length). Unless a transition runs or a dialog holds frames back it calls PetzApp::DoDrawFrame
# once; then, in fast mode (Shell +9, Petz 5 +b), it posts one more WM_TIMER 1003 only when PeekMessage finds the queue
# empty: the flag, PeekMessage, its test and the pushes of 0, 0x3eb and 0x113 (WM_TIMER).
HANDLER = {4: (0x406160, 0x11a, '8a480984c974356a006a006a008d4424106a0050ff152cb5580085c0751e8b0d98716300'
                                '5068eb0300006813010000'),
           5: (0x404310, 0x133, '8a480b84c974346a006a006a008d4c24106a0051ff1514765a0085c0751d'
                                '5068eb0300006813010000')}
# PetModule::DoDrawFrame adds one to the shell tick (+360, Petz 5 +368) on each update: the distance into its body and
# the bytes.
TICK = {4: (0x6e, '8b886003000041898860030000'), 5: (0x63, '8b886803000041898868030000')}
# CharacterSprite::GetSecondsSinceFrame: (tick - frame) / 14 in the earlier game (the multiplier 0x92492493, an add and
# a shift by 3) and / 20 in Petz 5 (0x66666667 and a shift by 3).
SECONDS = {4: (5, '8b88600300008b4424042bc8b893244992f7e98bc203c1c1f803'),
           5: (5, '8b88680300008b5424042bcab867666666f7e98bc2c1f803')}
# Engine counts of seconds in 14ths (earlier) and 20ths (Petz 5), by export and the distance into its body: the mouse's
# once-a-second step (tick % 14 or % 20); the first pets out at tick 1 or 56 (80) and at tick 14 (20), and the countdown
# to the next pet reloaded with (r % 30 + 30) or (r % 8 + 2) seconds, times 7 and 2 or times 5 and 4.
RESCALED = [
    ('?DoMouseLocomote@MouseSprite@@UAEX_N0@Z',
     [(0x80, '8b8160030000b90e00000099f7f985d2')],
     [(0x81, '8b8068030000b91400000099f7f985d2')]),
    ('?CheckForPetToComeOut@PetModule@@QAEXXZ',
     [(0x44, '8b826003000083f801740583f838'), (0x91, '83b8600300000e'),
      (0x4f6, 'b91e000000f7f903d18b0d987163008d04d5000000002bc2d1e0898168030000'),
      (0x5fd, '83c0028d14c5000000002bd0a198716300d1e2899068030000')],
     [(0x4f, '83b86803000001'), (0x5d, '83b86803000050'), (0xd2, '83b86803000014'),
      (0x81c, 'b91e000000f7f903d18d3492'), (0x83f, '83c0028d3480c1e602e8c34ff8ff89b070030000')]),
]
# A count Petz 5 did not rescale: the shell's first countdown to a pet coming out is (r % 10 + 15) times 7 and 2 ticks
# in both constructors (Shell +368, Petz 5 +370).
NOT_RESCALED = ('??0CShlGlobals@@QAE@PAUHINSTANCE__@@@Z',
                [(0x3bb, 'c1f80299b90a000000'), (0x3d9, '83c20f8d04d5000000002bc2d1e0898568030000')],
                [(0x476, 'c1f80299b90a000000'), (0x494, '83c20f8d04d5000000002bc2d1e0898570030000')])
# Room timers computed with address arithmetic, which a skeleton does not count (module, earlier rva, bytes, Petz 5
# rva, bytes). The Family Room fire's next crackle is rand2(15, 30) seconds: times 7 and 2 (lea [eax*8], sub, then
# lea [edx + ecx*2]) or times 5 and 4, set when the fire is lit (RunClicks) and again on each crackle (RunUpdate); the
# sound after lighting comes 8 ticks on in both. The Back Yard's next flower check is rand2(30, 200) seconds the same
# way (the earlier RunUpdate keeps rand2 in ebx). The Beach's first wave is r % 10 + 5 seconds after the room is
# entered (RealGoToArea), the next one 10 or 20 + r % 20 seconds after each wave (RunUpdate). Entering the Adoption
# Center sets the shell's countdown to the next pet coming out (Shell +368, Petz 5 +370) to r % 5 + 15 seconds.
ROOM_TIMERS = [
    ('Family Room', 0x1732, '6a1e6a0fff15a45300108b15bc5300108d0cc5000000002bc86a008b028b90600300008d044a89874c080000',
     0x1b89, '6a1e6a0fff15c463001083c4088d1c80ffd58b88680300008d1499899744080000'),
    ('Family Room', 0x1764, '8b118b826003000083c008898750080000', 0x1baa, 'ffd58b80680300006a0083c008898748080000'),
    ('Family Room', 0x17e8, '6a1e6a0fff15a45300108b15bc5300108d0cc5000000002bc8', 0x1c35,
     '6a1e6a0fff15c463001083c4088d3480'),
    ('Family Room', 0x1810, '8b90600300006a646a008d044a89834c080000', 0x1c47, '8b90680300006a006a006a648d04b2'),
    ('Back Yard', 0x1cca, '68c80000006a1effd38d14c50000000083c4082bd0a1705000108b088b81600300008d0c50898e48090000',
     0x2446, '8b355464001068c80000006a1effd68d148083c4088954241cffd78b90680300008b44241c8d0c82898da80c0000'),
    ('Beach', 0x2cc0, 'b90a000000f7f98b0d8450001083c2058d04d5000000002bc28b118b8a600300008d1441899614090000',
     0x2ced, 'bb0a000000f7fb8b816803000083c2058d14928d0c90898e840c0000'),
    ('Beach', 0x29c3, '83e3f683c3148b088b816003000003da8d14dd000000002bd38d0c50898e14090000',
     0x2a04, '83e3f683c3148b2d7c60001003da8d149b8d0c90898e840c0000'),
    ('Adoption Center', 0x1c51, 'b905000000f7f98b0d4c34001083c20f8d04d5000000002bc28b11d1e0898268030000',
     0x3178, 'b905000000f7f983c20f8d1c92c1e302ffd6899870030000'),
]
# The import slots of rand2 the room timers call: (module, version) -> slot.
RAND2 = {('Family Room', 4): 0x100053a4, ('Family Room', 5): 0x100063c4, ('Back Yard', 4): 0x100050a0,
         ('Back Yard', 5): 0x10006454}


@unittest.skipIf(SKIP, SKIP)
class RestoredTickRateSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        cls.exe = {v: Executable(installation(v) / f'Petz {v}.exe') for v in (4, 5)}
        cls.imports, cls.text = {}, {}
        for version, exe in cls.exe.items():
            exe.pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
            cls.imports[version] = {item.name.decode(): item.address for entry in exe.pe.DIRECTORY_ENTRY_IMPORT
                                    for item in entry.imports if item.name}
            section = next(s for s in exe.pe.sections if s.Name.rstrip(b'\0') == b'.text')
            cls.text[version] = (exe.base + section.VirtualAddress, section.get_data())
        cls.room = {(name, v): Module(installation(v) / f'Resource/Area/{name}.env', cls.exe[v])
                    for name in ('Family Room', 'Back Yard', 'Beach', 'Adoption Center') for v in (4, 5)}

    def calls_through(self, version, name):
        """Every call through the import slot of a function, by address."""
        start, code = self.text[version]
        pattern = b'\xff\x15' + struct.pack('<I', self.imports[version][name])
        sites, at = set(), code.find(pattern)
        while at >= 0:
            sites.add(start + at)
            at = code.find(pattern, at + 1)
        return sites

    def assertPieces(self, exe, name, pieces):
        body = exe.data(exe.address[name], max(at for at, _ in pieces) + 0x40)
        for at, part in pieces:
            self.assertEqual(body[at:at + len(bytes.fromhex(part))], bytes.fromhex(part), (name, hex(at)))

    def test_world_timer(self):
        for version, calls in SET_TIMER.items():
            exe = self.exe[version]
            with self.subTest(version=version):
                self.assertEqual(self.calls_through(version, 'SetTimer'), set(calls))
                for site, pushes in calls.items():
                    expected = bytes.fromhex(pushes)
                    self.assertEqual(exe.data(site - len(expected), len(expected)), expected, hex(site))
                self.assertIn(exe.address['?Run@PetzApp@@QAEHXZ'] + 0x1c, calls)
                for name in NOT_IMPORTED:
                    self.assertNotIn(name, self.imports[version])
                self.assertIn('timeGetTime', self.imports[version])

    def test_timer_message(self):
        for version in (4, 5):
            exe = self.exe[version]
            site, dispatch = DISPATCH[version]
            start, length, fast = HANDLER[version]
            with self.subTest(version=version):
                expected = bytes.fromhex(dispatch)
                self.assertEqual(exe.data(site, len(expected)), expected)
                call = site + len(expected) - 5
                self.assertEqual(call + 5 + struct.unpack('<i', exe.data(call + 1, 4))[0], start)
                body = exe.data(start, length)
                frame = exe.address['?DoDrawFrame@PetzApp@@QAEXXZ']
                draws = [at for at in range(length - 4)
                         if body[at] == 0xe8 and start + at + 5 + struct.unpack_from('<i', body, at + 1)[0] == frame]
                self.assertEqual(len(draws), 1)
                self.assertEqual(body.count(bytes.fromhex(fast)), 1)
                # The fast-mode bytes call PeekMessageA through the slot 22 bytes in; PostMessageA follows.
                self.assertEqual(struct.unpack_from('<I', bytes.fromhex(fast), 22)[0], self.imports[version]['PeekMessageA'])
                self.assertIn(b'\xff\x15' + struct.pack('<I', self.imports[version]['PostMessageA']), body)

    def test_tick_and_seconds(self):
        for version in (4, 5):
            exe = self.exe[version]
            with self.subTest(version=version):
                at, part = TICK[version]
                expected = bytes.fromhex(part)
                self.assertEqual(exe.data(exe.address['?DoDrawFrame@PetModule@@QAEXXZ'] + at, len(expected)), expected)
                at, part = SECONDS[version]
                expected = bytes.fromhex(part)
                self.assertEqual(exe.data(exe.address['?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z'] + at,
                                          len(expected)), expected)

    def test_engine_counts(self):
        for name, earlier, later in RESCALED + [NOT_RESCALED]:
            with self.subTest(export=name):
                self.assertPieces(self.exe[4], name, earlier)
                self.assertPieces(self.exe[5], name, later)

    def test_room_timers(self):
        for name, old, old_bytes, new, new_bytes in ROOM_TIMERS:
            for version, rva, part in [(4, old, old_bytes), (5, new, new_bytes)]:
                with self.subTest(room=name, version=version, rva=hex(rva)):
                    expected = bytes.fromhex(part)
                    self.assertEqual(self.room[(name, version)].image[rva:rva + len(expected)], expected)
        for (name, version), slot in RAND2.items():
            self.assertEqual(self.room[(name, version)].imports[slot], '?rand2@@YAHHH@Z', (name, version))
        self.assertEqual(self.room[('Back Yard', 4)].image[0x1637:0x163d], bytes.fromhex('8b1da0500010'))


if __name__ == '__main__':
    unittest.main()
