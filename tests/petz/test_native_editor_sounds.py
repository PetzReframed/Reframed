"""Read-only evidence for the Editor's sounds (web/petz/native-editor-sounds.js): Add / Remove Sounds (dialog 208), its
list, XSoundPlay 1000ec30 and the saved playscene's sound files."""
from hashlib import sha256
from pathlib import Path
import os
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
IB = 0x10000000
EDITOR = [
    (0x10012300, 0x114, '2d9c1ee21c2c965f3d7fc9771b8fb68aa6413c7df4ad5f08860e9bfe35a5f224'),  # AddRemoveDlgProc
    (0x10017300, 0x6e, '7b20018bb0bd7db51456e6b1bcf2c8fa3800c3d755166ad66fea922640f5b511'),  # its g_PlaysceneEditor thunk
    (0x100112f0, 0x184, '324815924e3e5e96c3f39897e1d215ae66f5258f57282da603eef7b166ee6e12'),  # list setup
    (0x10011480, 0x1eb, 'dd49af9ca2699b13302a3cb958feb44b7557f52618476e651efd738e225a6492'),  # FindFiles subclass +4
    (0x10017170, 0xbb, 'a347b59cd9b97c5cf3c2db2c7cc56ac406500b74230c47f6cbdbe8dfe3800347'),  # the list's procedure
    (0x10015300, 0x81, '84220b53367d4f26705c1ba0af9f2cd28ed5c6536d28f37e6c99ead39d750170'),  # left press
    (0x10015390, 0x258, '43d1b5674731b1b80027b4b871b2b5a1fc7674cfdc176310fb607a5314640cd6'),  # right press popup
    (0x1000f910, 0x2b0, 'e62a31034bb51686da4eefe4443e62abfafead625a1a072d1f2a0f4b5b4519bb'),  # selection to sounds
    (0x1000ec30, 0x1b0, '99044d2bf04a92b884b69541cb4908e8870ad62fdbfc3bde3203669e06080ff0'),  # XSoundPlay
    (0x10006300, 0x20, '53648522261f551ddaa5021a331589470bc58cba2d9d5269439afd079a6d8385'),  # XMemory subclass +0
    (0x10001110, 0x16, 'a1533fd3a7be5a80cd1e90bcd5ff5ea2ac031b10a1ca071d59f5fad99f83132d'),  # rejected-list CRT init
    (0x100011a0, 0x1d, 'c601ce8d87fb1159a3c7eb2ff85bad86469b62d89ee3b9b48d0af9230778f019'),  # pfvector() PetzNew(0)
    (0x1000d452, 0xd9, '773716852bf7e8c63fed1701e270dd4d339258408d293c0faa8fa47b0de50df4'),  # saved sound files
    (0x1000e16d, 0x26c, 'ab11aab4e426eb60855e4aa93760896855fbe98f2b18b5169e0ee6b038301a2c'),  # their reader
]
EXE = [
    (0x48c3a0, 0x2bb, '882b56e6b800514cb1c13d54ff3e01961bc28f5206cdc0f303e3cdbbd7ce6315'),  # XSound::XSoundPlay(name, XMemory&)
    (0x43c180, 0xc0, '2318f0f0435059eb3184ac284384fe64e2ab64bfb734a9e50ff8a25172525128'),  # CWave::QuickCheckValid
    (0x48c930, 0xd, '84d5a2f76af8e6c29a61d4062272a276ebd0459bf0c8194744c3cae6a778006a'),  # XSound::XSoundStopMine
    (0x478480, 0x5, 'f4c6d7ae520f88aecb3ea65952e885437fa4a6ce4b5c3439a161d1c5d8e42863'),  # FindFiles::FoundFileProgress
]


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class EditorSoundsEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = GAME / 'Resource/Area/Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        cls.pe = pefile.PE(str(path), fast_load=True)
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'), fast_load=True)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def u32(self, va):
        return struct.unpack('<I', self.pe.get_data(va - IB, 4))[0]

    def ins(self, va, size):
        return [(i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(va - IB, size), va)]

    def test_complete_bodies(self):
        for va, size, digest in EDITOR:
            self.assertEqual(sha256(self.pe.get_data(va - IB, size)).hexdigest(), digest, hex(va))
        for va, size, digest in EXE:
            self.assertEqual(sha256(self.exe.get_data(va - 0x400000, size)).hexdigest(), digest, hex(va))

    def test_literals(self):
        self.assertEqual(self.pe.get_data(0x24dd8, 6), b'*.wav\x00')
        self.assertEqual(self.pe.get_data(0x24cb4, 5), b'more\x00')
        self.assertEqual(self.pe.get_data(0x24cac, 5), b'done\x00')
        self.assertEqual(self.pe.get_data(0x24ab8, 3), b'rb\x00')
        # The FindFiles subclass table 20778: +0 the FoundFileProgress thunk, +4 10011480.
        self.assertEqual(self.u32(0x10020778 + 4), 0x10011480)
        self.assertEqual(self.pe.get_data(0x1aa8c, 2), b'\xff\x25')
        # The Editor XMemory subclass 1f804: +0 10006300, +4/+8 the XAllocate/FreeMyMemory thunks.
        self.assertEqual([self.u32(0x1001f804 + k) for k in (0, 4, 8)], [0x10006300, 0x1001a720, 0x1001a71a])

    def test_rows(self):
        # 100112f0 subclasses with 10017170 and asks FindFiles for "*.wav" in +fb8; 1000d452 loads "rb" with flags 0, 0.
        setup = self.ins(0x100112f0, 0x184)
        for row in [('push', '0x10017170'), ('push', '0x10024dd8'), ('mov', 'eax, dword ptr [eax + 0xfb8]'), ('push', '0x180'), ('push', '0x1a2'), ('push', '0x185')]:
            self.assertIn(row, setup)
        # 10015390's rows: 1000.. and the separator type 0x800, strings 0x2044/0x2045, TrackPopupMenu flag 2.
        popup = self.ins(0x10015390, 0x258)
        for row in [('push', '0x2044'), ('push', '0x2045')]:
            self.assertIn(row, popup)
        # XSoundPlay's XSoundFX volume 100 and its error box 0x1f42/0x1f43/0x2030.
        play = self.ins(0x1000ec30, 0x1b0)
        for row in [('mov', 'dword ptr [esp + 0x18], 0x64'), ('push', '0x1f42'), ('push', '0x1f43'), ('push', '0x2030')]:
            self.assertIn(row, play)
        files = self.ins(0x1000d452, 0xd9)
        self.assertIn(('push', '0x10024ab8'), files)
        # 1000f910 allocates the LB_GETSELITEMS buffer and never frees it (the port's bug fix).
        sel = self.ins(0x1000f910, 0x2b0)
        self.assertIn(('push', '0x190'), sel)
        self.assertIn(('push', '0x191'), sel)


if __name__ == '__main__':
    unittest.main()
