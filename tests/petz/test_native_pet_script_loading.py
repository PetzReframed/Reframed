"""Read-only native binary SCP loading evidence, including its ErrorType handler."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePetScriptLoadingEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        assert sha256(cls.pe.data).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]
    def test_full_loader_body_and_native_error_handler(self):
        self.assertEqual(sha256(self.read(0x47d910, 0xcb8)).hexdigest(), "49090394aec9af79f962885568c437f04af4e059a535e5916b4ff98ccdd12b4e")
        self.assertEqual(self.read(0x47e556, 3), bytes.fromhex("c21000"))
    def test_bootstrap_and_reached_allocation_load_resize_calls(self):
        for address, target in [(0x4d1b52, 0x47d910), (0x47d9c8, 0x441980), (0x47d9e6, 0x441ce0),
                                (0x47dca3, 0x481fb0), (0x47dcd5, 0x4ca750), (0x47df57, 0x463ff0),
                                (0x47e44b, 0x463ff0), (0x47e4c7, 0x4820e0)]:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 1), b"\xe8")
                self.assertEqual(address + 5 + struct.unpack("<i", self.read(address + 1, 4))[0], target)
    def test_rand_cursor_sentinel_and_pet_virtuals(self):
        self.assertEqual(self.read(0x47d94b, 6), bytes.fromhex("ff15a8735a00"))
        self.assertEqual(self.read(0x47d951, 3), bytes.fromhex("c1f802"))
        self.assertEqual(self.read(0x643778, 62), b"PFM_[V2.001] (c) 1997 PF. Magic, Inc. Lets not talk about me.\0")
        self.assertEqual(struct.unpack("<II", self.read(0x5b7e28 + 0x84, 8)), (0x57f980, 0x47ed40))

    def test_loader_captures_reset_virtual_and_edibles_inherit_script_body(self):
        self.assertEqual(self.read(0x47e3c0,14),bytes.fromhex('8b036a056a028bcbff9084000000'))
        for table in [0x5aa794,0x5bc1c8,0x5b0e28,0x5ac3e8]:
            self.assertEqual(struct.unpack('<I',self.read(table+0x84,4))[0],0x47e820)
        import pefile
        exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        export=next(e for e in exe.DIRECTORY_ENTRY_EXPORT.symbols if e.ordinal==5881)
        self.assertEqual(export.address+0x400000,0x47e820)
        for name,table,thunk,digest in [('Milk Bottle',0x24dc,0x1bbe,'82d67511974b7fc800da6090d969c97929a4fd4e904e17573ee047875b30c278'),('Bone',0x24cc,0x1b38,'559076922e909179faf98434b84f7654dc2540aff2dbbb007fe006ba614d4c53')]:
            path=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz'/f'{name}.toy'
            self.assertEqual(sha256(path.read_bytes()).hexdigest(),digest)
            module=pefile.PE(str(path));self.assertEqual(struct.unpack('<I',module.get_data(table+0x84,4))[0],0x10000000+thunk)
            instruction=module.get_data(thunk,6);self.assertEqual(instruction[:2],bytes.fromhex('ff25'))
            address=struct.unpack('<I',instruction[2:])[0]
            imported=next(i for d in module.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address==address)
            self.assertEqual(imported.ordinal,5881)

if __name__ == "__main__":
    unittest.main()
