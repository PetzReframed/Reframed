"""Original complete help dispatcher and unavailable dialog evidence."""
import os
import unittest
from hashlib import sha256
from pathlib import Path
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class ApplicationHelpEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe=pefile.PE(str(path))

    def test_complete_bodies(self):
        for first,last,digest in [(0x40a080,0x40a212,'e58b090ebce745cfc609a4f684981693e13285edb73bb6f99369240594cb8686'),(0x40cb30,0x40cc4f,'9b7e55bd9bfb4714456a7f13d66c4a152833ab5911ce3a57eb9343a899c663d0')]:
            self.assertEqual(sha256(self.pe.get_data(first-0x400000,last-first)).hexdigest(),digest,hex(first))

    def test_original_path_format_and_help_import(self):
        self.assertEqual(self.pe.get_string_at_rva(0x23b298),b'%s%s')
        imports={s.address:s.name for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        self.assertEqual(imports[0x5a760c],b'WinHelpA')


if __name__=='__main__':
    unittest.main()
