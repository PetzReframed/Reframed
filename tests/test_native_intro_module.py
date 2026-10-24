import os,struct,unittest
from hashlib import sha256
from pathlib import Path
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original Intro DLL required')
class OriginalIntroModuleTests(unittest.TestCase):
    def test_only_export_reads_original_version_constant(self):
        path=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Intro Retail.dll'
        self.assertEqual(sha256(path.read_bytes()).hexdigest(),'03d4be0eaf118a011dae1e6145a0691f3fa6ea4fd81f2d4db62ad278571c9804')
        p=pefile.PE(str(path));exports=p.DIRECTORY_ENTRY_EXPORT.symbols
        self.assertEqual([(e.name,e.ordinal,e.address) for e in exports],[(b'GetDLLVersion',1,0x1010)])
        self.assertEqual(p.get_data(0x1010,6),bytes.fromhex('a110300010c3'))
        self.assertEqual(struct.unpack('<I',p.get_data(0x3010,4))[0],0x44000004)

    def test_original_first_run_and_optional_page_lists(self):
        path=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Intro Retail.dll'
        self.assertEqual(sha256(path.read_bytes()).hexdigest(),'03d4be0eaf118a011dae1e6145a0691f3fa6ea4fd81f2d4db62ad278571c9804')
        p=pefile.PE(str(path));strings={}
        root=next(e for e in p.DIRECTORY_ENTRY_RESOURCE.entries if e.id==6)
        for block in root.directory.entries:
            entry=block.directory.entries[0].data.struct;raw=p.get_data(entry.OffsetToData,entry.Size);offset=0
            for index in range(16):
                size=struct.unpack_from('<H',raw,offset)[0];offset+=2
                strings[(block.id-1)*16+index]=raw[offset:offset+size*2].decode('utf-16le');offset+=size*2
        for id,value in [(1004,'2000'),(1005,'2001 2003'),(1006,'2004 2005'),(1007,'2006 2007'),(1008,''),(1009,''),(1010,''),(1011,'2001 2003 2000'),(1012,'2004 2005 2000'),(1013,'2006 2007 2000')]:
            self.assertEqual(strings.get(id,''),value)
