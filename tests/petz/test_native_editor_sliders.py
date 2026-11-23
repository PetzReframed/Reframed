"""Read-only evidence for the Editor's WM_MENUSELECT sliders (web/petz/native-editor-sliders.js)."""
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
    (0x100156d0, 0x53, '5f6d99b1a96a2b26224fe324424c8ddc89c379acec88d172e4b43804ce6bec08'),  # trackbar subclass
    (0x10015730, 0x1bf, 'd1d21ac94eae952c2ce6509f20a619d7474483bd583f03544daf94fbdcc04a69'),  # slider procedure
    (0x100158f0, 0x7f, 'ad773105cf49021f8a3bb434ce7bb76850c0c1d350abd1a3626de832975a9c15'),  # menu window search
    (0x100159c0, 0x264, 'f84b38aef8bbce0131724843d6cf22e04297234b3c2ffaeaf14f5a3e4946f017'),  # WM_MENUSELECT row
    (0x10017250, 0x6e, '11caf67b706c178dd0806f9bc22cbd38292e72ef580d8452c8f2971c426bfd88'),  # slider dialog entry
    (0x10016c5f, 0x205, 'eb2c4704a7d3e7b29cdd304ae52a927c6061c632332da788178d3470caefe48d'),  # WM_MENUSELECT arm
    (0x10016f70, 0x9d, 'c5014c4e71f8d66bfa815c1e2ded27f82a1a652a79e72f325540734f92a8087b'),  # arm jump tables
]


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class EditorSliderEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = GAME / 'Resource/Area/Editor.env'
        assert sha256(path.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        cls.pe = pefile.PE(str(path), fast_load=True)
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def test_complete_bodies(self):
        for va, size, digest in EDITOR:
            self.assertEqual(sha256(self.pe.get_data(va - IB, size)).hexdigest(), digest, hex(va))

    def test_rows_and_fields(self):
        # The byte table maps 0x4e6c, 0x4e8b, 0x4eea, 0x4eeb and 0x4ef0 to their arms; every other id closes the slider.
        index = self.pe.get_data(0x16f88, 0x85)
        targets = struct.unpack('<6I', self.pe.get_data(0x16f70, 24))
        rows = {0x4e6c + i: targets[b] for i, b in enumerate(index) if b != 5}
        self.assertEqual(rows, {0x4e6c: 0x10016d0b, 0x4e8b: 0x10016d7a, 0x4eea: 0x10016c89, 0x4eeb: 0x10016cca, 0x4ef0: 0x10016d39})
        self.assertEqual(targets[5], 0x10016dec)
        fields = {va: [(i.mnemonic, i.op_str) for i in self.md.disasm(self.pe.get_data(va - IB, 0x40), va)] for va in rows.values()}
        self.assertIn(('lea', 'ecx, [esi + 0xfec]'), fields[0x10016c89][:12]); self.assertIn(('add', 'eax, 0x3cc0'), fields[0x10016c89][:12])
        self.assertIn(('lea', 'edx, [esi + 0x1014]'), fields[0x10016cca][:12]); self.assertIn(('add', 'eax, 0x3cc4'), fields[0x10016cca][:12])
        self.assertIn(('add', 'eax, 0x3ce8'), fields[0x10016d39][:12]); self.assertIn(('add', 'eax, 0x3ccc'), fields[0x10016d0b][:12])
        self.assertIn(('add', 'eax, 0x3c7c'), fields[0x10016d7a][:14])
        self.assertEqual(self.pe.get_data(0x24e74, 2), b':\x00')

    def test_dialog_224(self):
        for entry in self.exe.DIRECTORY_ENTRY_RESOURCE.entries:
            if entry.id == 5:
                data = next(e for e in entry.directory.entries if e.id == 224).directory.entries[0].data.struct
                self.assertEqual((self.exe.get_offset_from_rva(data.OffsetToData), data.Size), (8328568, 236))
                body = self.exe.get_data(data.OffsetToData, data.Size)
                self.assertIn('msctls_trackbar32'.encode('utf-16-le'), body)


if __name__ == '__main__':
    unittest.main()
