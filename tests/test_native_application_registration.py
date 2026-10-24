"""Complete startup registration and validation evidence from original Petz 5."""
import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class ApplicationRegistrationEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe=pefile.PE(str(path))

    def read(self,address,size):
        return self.pe.get_data(address-0x400000,size)

    def test_complete_bodies(self):
        for start,end,digest in [
            (0x40c6e0,0x40cb23,'798b7696dc0131f7b1a30e4f0d54dfc7c092d3f551be5e453fda96b75d630c3a'),
            (0x4864e0,0x48668d,'93493ff94b6b96fdc688b4498e06f810c16141d9655be1899a3e90db68b22609'),
            (0x478120,0x478148,'4edfbfb3ad302cdffa8da0a5f09e1231ff3dafc906a70baf79ff3327b07c9aae'),
        ]:
            self.assertEqual(sha256(self.read(start,end-start)).hexdigest(),digest,hex(start))

    def test_original_literals_jump_table_and_imports(self):
        for address,text in [(0x63b6ec,b'214618779589'),(0x63b6c8,b'325420255979'),(0x63b6d8,b'Serial Number Dogz'),(0x63b6b4,b'Serial Number Catz'),(0x63b69c,b'Last User Name Entered')]:
            self.assertEqual(self.pe.get_string_at_rva(address-0x400000),text)
        self.assertEqual(struct.unpack('<10I',self.read(0x486690,40)),(0x4865c4,0x486585,0x48658c,0x486593,0x48659a,0x4865a1,0x4865a8,0x4865af,0x4865b6,0x4865bd))
        imports={s.address:s.name for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        self.assertEqual(imports[0x5a73cc],b'isdigit');self.assertEqual(imports[0x5a75b4],b'DialogBoxParamA')

    def test_zero_initialized_shared_data(self):
        self.assertEqual(self.read(0x658f50,13),b'\0'*13);self.assertEqual(self.read(0x6587ec,2),b'\0'*2)
        for address,size in [(0x668b48,48),(0x668ba8,1)]:
            rva=address-0x400000
            section=next(s for s in self.pe.sections if s.VirtualAddress<=rva<s.VirtualAddress+s.Misc_VirtualSize)
            self.assertGreaterEqual(rva,section.VirtualAddress+section.SizeOfRawData)
            self.assertLessEqual(rva+size,section.VirtualAddress+section.Misc_VirtualSize)


if __name__=='__main__':
    unittest.main()
