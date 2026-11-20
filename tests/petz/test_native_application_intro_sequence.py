"""Original complete Intro sequence, resource selection and static flag evidence."""
import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class ApplicationIntroSequenceEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe=pefile.PE(str(path))

    def test_entire_sequence_body_and_mode_jump_table(self):
        self.assertEqual(sha256(self.pe.get_data(0x19980,0x387)).hexdigest(),'8e4ebcb12c4facd4e37292aa700edbb6316ed25265c67e5753bca8235d2cdc00')
        self.assertEqual(struct.unpack('<5I',self.pe.get_data(0x19d08,20)),(0x419a3b,0x419a3e,0x419a38,0x419a9f,0x419a97))

    def test_original_strings_flags_and_platform_imports(self):
        for rva,text in [(0x23bb40,b'(c) 2002 Ubi Soft Entertainment, Inc.'),(0x23bb68,b'%d %d %d %d %d %d %d %d %d %d'),(0x23a7a0,b'%d')]:
            self.assertEqual(self.pe.get_string_at_rva(rva),text)
        for rva in [0x258988,0x258df8]:self.assertEqual(self.pe.get_data(rva,1),b'\0')
        imports={s.address:s.name for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        for address,name in [(0x5a739c,b'sscanf'),(0x5a7180,b'FindResourceA'),(0x5a7524,b'LoadStringA'),(0x5a75b4,b'DialogBoxParamA'),(0x5a7500,b'LoadCursorA'),(0x5a74b8,b'SetCursor')]:
            self.assertEqual(imports[address],name)


if __name__=='__main__':
    unittest.main()
