"""Original Editor About dispatch, complete bodies, imports and author label."""
import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class EditorAboutEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(os.environ['PETZ_GAME_DIR'])
        editor = root / 'Resource/Area/Editor.env'
        exe = root / 'Petz 5.exe'
        assert sha256(editor.read_bytes()).hexdigest() == '7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'
        assert sha256(exe.read_bytes()).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.editor, cls.exe = pefile.PE(str(editor)), pefile.PE(str(exe))

    def test_complete_editor_body_string_load_and_unwind(self):
        self.assertEqual(struct.unpack('<I', self.editor.get_data(0x202dc+0xa0, 4))[0], 0x10011ec0)
        self.assertEqual(sha256(self.editor.get_data(0x11ec0, 0xd6)).hexdigest(),
                         '4b30b0fa27e21520e19062a5350d61f2c82ad9dcf66bdc9133174f1695bb9b01')
        self.assertEqual(sha256(self.exe.get_data(0x91410, 0xa8)).hexdigest(),
                         '8a92396b6e23ac6f65e2493b1e47e9ca248e0b8f950d3fd90fa95cbb977f188e')
        self.assertEqual(struct.unpack('<8I', self.editor.get_data(0x22900, 32)),
                         (0x19930520, 1, 0x10022920, 0, 0, 0, 0, 0))
        self.assertEqual(struct.unpack('<iI', self.editor.get_data(0x22920, 8)), (-1, 0x1001bdf0))
        self.assertEqual(self.editor.get_data(0x1bdf0, 9), bytes.fromhex('8d4d04ff2508d50110'))

    def test_native_imports_and_exact_author_format(self):
        imports = {s.address: s for d in self.editor.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        exports = {s.ordinal: s.address+0x400000 for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for iat, address in [(0x1001d128, 0x4b09b0), (0x1001d1b0, 0x463f60),
                             (0x1001d6c8, 0x491410), (0x1001d1ac, 0x463fe0),
                             (0x1001d508, 0x482160)]:
            self.assertEqual(exports[imports[iat].ordinal], address)
        self.assertEqual(imports[0x1001d0a4].name, b'sprintf')
        self.assertEqual(imports[0x1001d07c].name, b'strncat')
        strings = next(e for e in self.exe.DIRECTORY_ENTRY_RESOURCE.entries if e.id == 6)
        block = next(e for e in strings.directory.entries if e.id == 0x204f//16+1)
        info = block.directory.entries[0].data.struct
        data = self.exe.get_data(info.OffsetToData, info.Size)
        offset = 0
        for index in range(16):
            size = struct.unpack_from('<H', data, offset)[0]
            offset += 2
            value = data[offset:offset+size*2].decode('utf-16-le')
            offset += size*2
            if index == 0x204f % 16:
                self.assertEqual(value, 'Playscene Created by %s  \r\n\r\n')


if __name__ == '__main__':
    unittest.main()
