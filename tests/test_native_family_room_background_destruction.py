from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeFamilyBackgroundDestructionTests(unittest.TestCase):
    def test_original_bodies_tables_and_imports(self):
        import pefile
        path=Path(os.environ["PETZ_GAME_DIR"])/"Resource/Area/Family Room.env"
        self.assertEqual(sha256(path.read_bytes()).hexdigest(),"aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb")
        pe=pefile.PE(str(path))
        for rva,size,digest in [
            (0x1720, 41, "2fa58401f1f279a8387d5260357fb5e125405897ad607aabb0bf798215a353f8"),
            (0x1750, 194, "7ca7cff54af7d2c90484ccda7e4ab18afc98a1eb5b985581a16a516825f66e7c"),
            (0x2a50, 41, "b14fabc6dc6aed06eaf8bf8fe17f359b5518ce014d8c41a55f5a894f32bdaf8e"),
            (0x2a80, 194, "47604c5c7644e58d9b2576b2eabb0736e69775bac9f99e5a70188beba2d975a2"),
            (0x1200, 41, "99df424d2b8a371c7657fc90ada60ed0b499a7658591b42df87215f302e139d6"),
            (0x1230, 52, "d56badf3de51605c673e5aac4d25537689e8e12b25a96830ffe3b3440835ed06"),
            (0x31f0, 41, "42ef689b312b7277d7aab7cf1755cb0b48ae0143ae876585e0f2a0f5b8ee58e5"),
            (0x3220, 52, "1e2984a6ae9316a5ca400587fbab46d504c7a20cdf2e2afc5576dd86a0cdb35f"),
            (0x40e0, 119, "40dc7e041baeafc52c29249ca6280b3b77c3f06fcffadb141892c64bc7f7c609"),
        ]:
            self.assertEqual(sha256(pe.get_data(rva,size)).hexdigest(),digest)
        for root,entry in [(0x6a14,0x1720),(0x6d80,0x2a50),(0x66a0,0x1200),(0x70c4,0x31f0),(0x73e0+0x90,0x40e0)]:
            self.assertEqual(pe.get_data(root,4),struct.pack("<I",0x10000000+entry))
        for rva,text in [(0x6608,b"%s %d's Burn"),(0x6618,b"%s %d's Open")]:
            self.assertEqual(pe.get_data(rva,len(text)+1),text+b"\0")
        exe=pefile.PE(str(Path(os.environ["PETZ_GAME_DIR"])/"Petz 5.exe"))
        exports={symbol.ordinal:symbol.address+0x400000 for symbol in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for pointer,target in [(0x10006334,0x4058d0),(0x10006344,0x463fe0),(0x10006348,0x4a6bf0),(0x1000639c,0x434a70),(0x100063a8,0x477ab0)]:
            imported=next(i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address==pointer)
            self.assertEqual(exports[imported.ordinal],target)

        self.assertEqual(pe.get_data(0x69b4,4),struct.pack("<I",0x10001470))
        self.assertEqual(pe.get_data(0x1470,32),bytes.fromhex("568bf1ff159c630010f644240801740a56ff154463001083c4048bc65ec20400"))
