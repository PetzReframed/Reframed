"""Original directory watcher startup, worker, ownership and notification ABI."""
import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class DirectoryWatcherEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(str(path))

    def read(self, address, size):
        return self.pe.get_data(address-0x400000,size)

    def test_complete_original_bodies(self):
        for start, end, digest in [
            (0x4d8060,0x4d8143,'64698b33545d25abce7ae357dcc61ae8780ac0857138330c4600f58951b9fc56'),
            (0x490480,0x4904e7,'d43ed30a75fce1e93ff1e1d6f020da34ff7e8ae4b4ecbf7ee73d4d0efa8a56ab'),
            (0x441770,0x4417fb,'79ba8e5a6b6c32ec9b260b2dd301c554003970c5bd6882e056e63cb68da606cf'),
            (0x41d490,0x41d798,'0110f65f02e161dd07229dbc1fd9d34506b71ec6a96d7380712e1afc4a7aaf2b'),
            (0x41d7a0,0x41daa5,'314f3808d8e155ee603e1409b6a30cbc080fd2480c902f9080b745d382301991'),
            (0x4bb1b0,0x4bb28f,'006693d3fcfbee9b7d05e77187395b213cbd901840f83967308e25234b391c4d'),
            (0x41dab0,0x41ddf5,'f05070e215fa505ff9cfdc698f8bba7d055c11b933496d12c845eb25afce1e3f'),
            (0x4bbe40,0x4bbeab,'0c7936d4a8d598cc8f3c07b86ede12e86ac8dabaf9159244db9c985c1a1590fc'),
            (0x41c010,0x41c18b,'a0d3bb42e9421f03e40c860feff97e7ffbd2e2b05f8a6a35cee001acf96c2212'),
            (0x41bbe0,0x41c008,'d6c0da0f96fa71a75c64213c08dadaf6dcc329e38266ca4f5922df1e43fcc0ca'),
            (0x41c190,0x41c1fe,'1a8cef871c6edf7f881556bf305092676232281a0ea0f406c81730807af3dc52'),
            (0x41c200,0x41c241,'a5970bc5b3284ed4dd84aac82b7e6c518b006b0e33fe819870a1f743b819f51d'),
            (0x41c250,0x41c3a8,'fcd4ec0ff1ae2c63a441173b9b93aa4398ce1985a742b500496a8e0aba5f45de'),
            (0x41c3b0,0x41c502,'37fedc234a6378ed7deb781dbcd2911ec89f915257e8dbbfd66836dd47b709ba'),
            (0x490ef0,0x490f38,'4db527a8e5e654ff0f34e4f2ed71c7241c475d421fb72ec864c4d5ab5bdba5e0'),
            (0x594d10,0x594d64,'afb7b52a5dfe6dcf556881762694e85f03d3260daa781945b98ecdff41ab3d99'),
        ]:
            self.assertEqual(sha256(self.read(start,end-start)).hexdigest(),digest,hex(start))

    def test_six_path_strings_unwind_states_and_zero_initialized_globals(self):
        for address,suffix in [(0x63b730,'Adopted Petz'),(0x63bd58,'Resource\\Toyz'),(0x63bd44,'Resource\\Clothes'),(0x63bd30,'Resource\\Dogz'),(0x63bd1c,'Resource\\Catz'),(0x63bd08,'Resource\\Area')]:
            self.assertEqual(self.pe.get_string_at_rva(address-0x400000),('%s\\'+suffix).encode())
        self.assertEqual(struct.unpack('<3I',self.read(0x5d81b0,12)),(0x19930520,6,0x5d81d0))
        self.assertEqual(struct.unpack('<12i',self.read(0x5d81d0,48)),(-1,0x594d10,-1,0x594d1e,-1,0x594d2c,-1,0x594d3a,-1,0x594d48,-1,0x594d56))
        rva=0x6597e0-0x400000
        section=next(s for s in self.pe.sections if s.VirtualAddress<=rva<s.VirtualAddress+s.Misc_VirtualSize)
        self.assertGreaterEqual(rva,section.VirtualAddress+section.SizeOfRawData)
        self.assertLessEqual(rva+28,section.VirtualAddress+section.Misc_VirtualSize)

    def test_rejected_save_destinations_and_real_filesystem_imports(self):
        for address, value in [(0x63be8c,b'\\Invalid Petz II Petz'),(0x63be74,b'\\Petz Missing Breedz')]:
            self.assertEqual(self.pe.get_string_at_rva(address-0x400000),value)
        imports={s.address:s.name for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        for address,name in [(0x5a719c,b'MoveFileA'),(0x5a71c8,b'DeleteFileA'),(0x5a73e4,b'_stat'),(0x5a7358,b'strrchr')]:
            self.assertEqual(imports[address],name)

    def test_refresh_patterns_and_path_format(self):
        for address, value in [(0x63bee8,b'*.toy'),(0x63bef0,b'*.clo'),(0x63bef8,b'*.cat'),(0x63bf00,b'*.dog'),(0x63bf08,b'*.env'),(0x63bea4,b'%s\\%s')]:
            self.assertEqual(self.pe.get_string_at_rva(address-0x400000),value)

    def test_platform_imports_and_filename_only_nonrecursive_notifications(self):
        imports={s.address:s.name for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        for address,name in [(0x5a7168,b'CreateEventA'),(0x5a716c,b'CreateThread'),(0x5a7198,b'CreateDirectoryA'),(0x5a7154,b'ExitThread'),(0x5a7158,b'FindFirstChangeNotificationA'),(0x5a715c,b'WaitForMultipleObjects'),(0x5a7160,b'FindCloseChangeNotification'),(0x5a70dc,b'FindNextChangeNotification'),(0x5a71ec,b'ResetEvent'),(0x5a71f0,b'SetEvent'),(0x5a755c,b'PostMessageA')]:
            self.assertEqual(imports[address],name)
        self.assertEqual(self.read(0x41c256,2),b'\x6a\x01')
        self.assertEqual(self.read(0x41c25b,2),b'\x6a\x00')


if __name__ == '__main__':
    unittest.main()
