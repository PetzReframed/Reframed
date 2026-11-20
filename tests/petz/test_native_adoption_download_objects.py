import os
import struct
import unittest
from pathlib import Path
from hashlib import sha256
import pefile
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable and ENV')
class AdoptionDownloadObjectsEvidence(unittest.TestCase):
    def test_auxiliary_branches_constructor_virtual_init_and_library_deletion(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe=evidence.NativeBreedStartupValuesTests.exe
        env=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Adoption Center.env'))
        for pe,rva,length,digest in [
            (exe,0x63560,16,'18dc1a7719cb10d998950cd164a744962eaa2ca1a5cb40766ae0aab4058dfe58'),
            (exe,0x635b0,31,'4e8136ad3856855f0f2c0370c177a5cf979a93285fc50dfa75262bfbef92fe5c'),
            (env,0x3305,92,'e01a217f4b75828574817f382287435d0297f15e3dc4a3a0d1dcb284819c7f68'),
            (env,0x3380,32,'1a7aa05641e799e05b317fb23925e19eab0cac6d8c68b1fe0d12f963c443ee9f')]:
            self.assertEqual(sha256(pe.get_data(rva,length)).hexdigest(),digest)
        self.assertEqual(struct.unpack('<5I',env.get_data(0x3364,20)),(0x10003257,0x10003305,0x10003305,0x10003305,0x10003326))
        self.assertEqual(struct.unpack('<II',env.get_data(0x6114,8)),(0x10003380,0x1000427a))
        imports={i.address:i.ordinal for dll in env.DIRECTORY_ENTRY_IMPORT for i in dll.imports}
        exports={i.ordinal:i.address+0x400000 for i in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for address,target in [(0x1000552c,0x463560),(0x10005528,0x4635d0),(0x10005388,0x4635f0),(0x10005530,0x4635b0)]:
            self.assertEqual(exports[imports[address]],target)
