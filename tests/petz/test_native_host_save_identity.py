"""Original saved-ID collision changes nested Host and Paint Color read keys."""
import hashlib,os,struct,unittest
from pathlib import Path
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original source evidence')
class HostSaveIdentityEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
        assert hashlib.sha256(cls.pe.data).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
    def read(self,address,size):
        offset=self.pe.rva_offset(address-0x400000,size)
        return self.pe.data[offset:offset+size]
    def test_original_remaps_id_before_initialization_and_nested_load(self):
        self.assertEqual(self.read(0x4c177a,20),bytes.fromhex('668b84030c02000066898694360000e86258feff'))
        self.assertEqual(0x4c178e+struct.unpack('<i',self.read(0x4c178a,4))[0],0x4a6ff0)
        self.assertEqual(self.read(0x4c17c0,28),bytes.fromhex('8b16576a008bceff92d80200008b86303400008d8e30340000ff500c'))
        self.assertEqual(self.read(0x4eb8e0,10),bytes.fromhex('8b068bceff90e8020000'))
    def test_host_name_and_paint_keys_read_current_id_without_saved_alias(self):
        self.assertEqual(self.read(0x4c07e9,29),bytes.fromhex('0fbf8f9436000081c79636000051578d530968388a640052ffd583c410'))
        for start,format_at in [(0x49d660,0x5b1198),(0x49e580,0x5b11ac)]:
            self.assertEqual(self.read(start+14,13),bytes.fromhex('0fbf86943600008d8e96360000'))
            self.assertEqual(struct.unpack('<I',self.read(start+30,4))[0],format_at)
            self.assertEqual(self.read(format_at,20).split(b'\0')[0],b"%s %d's Paint Color")

if __name__=='__main__':unittest.main()
