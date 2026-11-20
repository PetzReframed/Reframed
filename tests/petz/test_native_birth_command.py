"""Read-only original DoBirthDialog, caller and exception ownership evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class BirthCommandEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe=PeFile(Path(os.environ["PETZ_GAME_DIR"])/"Petz 5.exe")
        assert sha256(cls.pe.data).hexdigest()=="908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
    def read(self,a,n):
        o=self.pe.rva_offset(a-0x400000,n)
        return self.pe.data[o:o+n]
    def test_complete_body_and_original_dialog_abi(self):
        body=self.read(0x4129f0,999)
        self.assertEqual(sha256(body).hexdigest(),"d62c79d4a2604250bdeccb10cc81aa7cabe6fe1d0c83023200f79b8b421c7d99")
        self.assertEqual(self.read(0x412a05,3),bytes.fromhex("83ec20"))
        self.assertEqual(self.read(0x412a9e,5),bytes.fromhex("68301a4100"))
        self.assertEqual(self.read(0x412aaf,5),bytes.fromhex("68bc000000"))
        self.assertEqual(self.read(0x412ac0,6),bytes.fromhex("ff15b4755a00"))
        self.assertEqual(self.read(0x412ac6,5),bytes.fromhex("e825590600"),"dialog integer is ignored, then live Shell is reacquired")
    def test_original_four_name_buffers_and_identity_calls(self):
        for a,value in [(0x412b0e,0x658e10),(0x412b5c,0x658ae8),(0x412baa,0x658bec),(0x412bf5,0x658cf0)]:
            self.assertEqual(self.read(a,5),b"\x68"+struct.pack("<I",value))
        for a,target in [(0x412b1d,0x4ef1d0),(0x412c73,0x4b9f80),(0x412c9f,0x4ef2b0),(0x412cff,0x4c9720)]:
            self.assertEqual(self.read(a,5),b"\xe8"+struct.pack("<i",target-a-5))
    def test_exception_table_retains_font_guard_then_vector_and_predicate(self):
        self.assertEqual(self.read(0x5d7e98,32),struct.pack("<iIiIiIiI",-1,0x594a30,0,0x594a38,1,0x594a40,1,0x594a48))
        for a,target in [(0x594a33,0x41b2b0),(0x594a3b,0x482160),(0x594a43,0x405830),(0x594a4b,0x4acbf0)]:
            self.assertEqual(self.read(a,5),b"\xe9"+struct.pack("<i",target-a-5))
