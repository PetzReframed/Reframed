"""Read-only original independence command/dialog, caller and exception ownership evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class IndependenceEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe=PeFile(Path(os.environ["PETZ_GAME_DIR"])/"Petz 5.exe")
        assert sha256(cls.pe.data).hexdigest()=="908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
    def read(self,a,n):
        o=self.pe.rva_offset(a-0x400000,n)
        return self.pe.data[o:o+n]
    def test_complete_command_and_dialog_bodies(self):
        for a,n,digest in [(0x411770,692,"b13d9b6e05da4236bfc404f9c2f82a869a9b8af8785a27a67af2565248ece6f6"),(0x4112f0,0x472,"0a248282e953faf1917fcaacdd3af1970fe27f639303b5de3e9cf116611027d6")]:
            self.assertEqual(sha256(self.read(a,n)).hexdigest(),digest)
        self.assertEqual(self.read(0x41178a,3),bytes.fromhex("83ec1c"))
        self.assertEqual(self.read(0x4112f0,6),bytes.fromhex("81ec40020000"))
    def test_original_dialog_selection_save_and_watcher_ack_order(self):
        for a,expected in [(0x41184b,"68f0124100"),(0x411864,"81c1ba000000"),(0x411878,"ff15b4755a00"),(0x411904,"ff15ec715a00"),(0x41194a,"ff15f0715a00")]:
            self.assertEqual(self.read(a,len(bytes.fromhex(expected))),bytes.fromhex(expected))
        self.assertEqual(self.read(0x411932,5),b"\xe8"+struct.pack("<i",0x4d9d20-0x411932-5))
        self.assertEqual(self.read(0x411950,4),bytes.fromhex("c6461400"))
    def test_dialog_unconditional_static_subclass_restore_and_original_return(self):
        self.assertEqual(self.read(0x411727,2),bytes.fromhex("6aeb"))
        self.assertEqual(self.read(0x411732,6),bytes.fromhex("ff15fc755a00"))
        self.assertEqual(self.read(0x411739,2),bytes.fromhex("6afc"))
        self.assertEqual(self.read(0x411744,6),bytes.fromhex("ff1584745a00"))
        self.assertEqual(self.read(0x41174c,5),b"\xe8"+struct.pack("<i",0x401ef0-0x41174c-5))
        self.assertEqual(self.read(0x411756,2),bytes.fromhex("33c0"))
    def test_query_exception_map_preserves_vector_and_predicate_ownership(self):
        self.assertEqual(self.read(0x5d7e60,24),struct.pack("<iIiIiI",-1,0x594a00,0,0x594a08,0,0x594a10))
        for a,target in [(0x594a03,0x482160),(0x594a0b,0x405830),(0x594a13,0x4acbf0)]:
            self.assertEqual(self.read(a,5),b"\xe9"+struct.pack("<i",target-a-5))
