import os,unittest,struct
from hashlib import sha256
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class WaveFileLoadingSourceTests(unittest.TestCase):
    def test_complete_path_load_allocator_and_catch_all(self):
        pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        for address,size,digest in [(4439568, 707, '0f5df854a9e7235959aa7f1cb63e56a5f59ce5ecd0e127dac5cd8cc917f29a7b'), (4603888, 132, '7531abfbe328f58773fc49c1b808ca8ba3fac829c8f28e4a0b5f728bf50563d8'), (5855984, 10, '371329e831cf1e8bcd49432a403615642331aa3d5bb2b89823cef60022fa321d')]:self.assertEqual(sha256(pe.get_data(address-0x400000,size)).hexdigest(),digest)
        self.assertEqual(struct.unpack('<4I',pe.get_data(0x1d93c0,16)),(0,0,0,0x43c0b1))
        imports={i.address:i.name for module in pe.DIRECTORY_ENTRY_IMPORT for i in module.imports}
        for address,name in [(0x5a712c,b'CreateFileA'),(0x5a7130,b'GetFileSize'),(0x5a7134,b'ReadFile'),(0x5a71dc,b'CloseHandle')]:self.assertEqual(imports[address],name)
if __name__=='__main__':unittest.main()
