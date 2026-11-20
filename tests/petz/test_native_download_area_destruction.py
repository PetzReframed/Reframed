"""Original DownloadArea destruction, subordinate unwinds and settings key."""
import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class DownloadAreaDestructionEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(str(path))

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def test_complete_bodies(self):
        for start, end, digest in [
            (0x4afee0, 0x4b004a, 'c7a9c840441acc5c04ec189df0fc25285cb658c2375ca8aa56fab5f086b3522d'),
            (0x48ba10, 0x48ba8a, '6742cbbcbedf2fb7e8cb68999f95fb7c5b019d851022f704bef1390e24e0a384'),
            (0x4635b0, 0x4635cf, '4e8136ad3856855f0f2c0370c177a5cf979a93285fc50dfa75262bfbef92fe5c'),
            (0x599080, 0x5990e2, '1d2b75a9a3ded0b008a541a26fa2242983ccf6a693fc5f3ce8117ef1f6556b11'),
        ]:
            self.assertEqual(sha256(self.read(start, end-start)).hexdigest(), digest)

    def test_editor_surface_deleting_destructor_uses_shared_surface_body(self):
        editor = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Resource/Area/Editor.env'))
        self.assertEqual(struct.unpack('<I', editor.get_data(0x2042c, 4))[0], 0x1000c010)
        self.assertEqual(editor.get_data(0xc010, 32), bytes.fromhex('56 8b f1 ff 15 f0 d6 01 10 f6 44 24 08 01 74 0a 56 ff 15 ac d1 01 10 83 c4 04 8b c6 5e c2 04 00'))
        for address, target in [(0x1001d6f0, 0x4eb1f0), (0x1001d1ac, 0x463fe0)]:
            imported = next(i for m in editor.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.address == address)
            exported = next(e for e in self.pe.DIRECTORY_ENTRY_EXPORT.symbols if e.ordinal == imported.ordinal)
            self.assertEqual(exported.address + 0x400000, target)

    def test_unwind_order_and_option_key(self):
        self.assertEqual(struct.unpack('<6i', self.read(0x5dcf88, 24)), (-1, 0x599080, 0, 0x599088, 1, 0x5990b2))
        self.assertEqual(struct.unpack('<2i', self.read(0x5dad88, 8)), (-1, 0x597300))
        self.assertEqual(self.pe.get_string_at_rva(0x5b58e0-0x400000), b"DownloadArea's AreaRect")


if __name__ == '__main__':
    unittest.main()
