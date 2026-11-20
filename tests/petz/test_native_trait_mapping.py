"""Original trait mapping, mutation, ownership lookup and virtual dispatch."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeTraitMappingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        assert sha256(cls.pe.data).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"

    def read(self, address, length):
        offset = self.pe.rva_offset(address - 0x400000, length)
        return self.pe.data[offset:offset + length]

    def test_complete_bodies_and_exact_personality_virtual(self):
        for start, end, digest in (
            (0x4B8B40, 0x4B8C04, "9736476bc8bb8882d9e595ea3a7a97be5353671d0df4058ac577c0c423b7f724"),
            (0x4BE090, 0x4BE0C3, "2a58dfb9f48717549405be5505357fee2db382c8b65a7f55c50b496e94f81486"),
            (0x4BE0F0, 0x4BE129, "220839161606fe59d99baaabc1f4b41fa0ee8234f1a4b66caf1e7603177a4a97"),
            (0x4BE1F0, 0x4BE287, "0196a0154780b1c372918d7bae1d4f1c84ba1d4249fa90766fea89db0161c311"),
            (0x4BE340, 0x4BE392, "e2a567ad691201a736fbbc106a17d8613e227dd1389198ed005d11ce18bcf2a8"),
            (0x530350, 0x5303E0, "44b6e5dc03746d405eac34e0df704de0b6be2be8c8385fdfa825b4f2d7b7ce76"),
            (0x4CFDE0, 0x4CFDE7, "f184b684d3a2454126f8c6b7523fb454fa07c578293e70ab3a449c56840bf96b"),
        ):
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x2EC, 4))[0], 0x4CFDE0)

    def test_source_decay_local_decay_default_and_clock_import(self):
        for site, target in ((0x4B8B60, 0x4BE090), (0x4B8B83, 0x530350),
                             (0x4B8B8C, 0x4BE1F0), (0x4B8BEA, 0x4BE1E0),
                             (0x530398, 0x4BE0F0), (0x5303B3, 0x4BE340),
                             (0x4BE34A, 0x4BE1F0)):
            self.assertEqual(self.read(site, 1), b"\xe8")
            self.assertEqual(site + 5 + struct.unpack("<i", self.read(site + 1, 4))[0], target)
        self.assertEqual(self.read(0x530390, 4), bytes.fromhex("6a006a32"))
        self.assertEqual(self.read(0x530378, 6), bytes.fromhex("8b8184bb0500"))
        self.assertEqual(self.read(0x4BE215, 3), bytes.fromhex("8b4e1c"))
        self.assertEqual(self.read(0x4BE385, 6), bytes.fromhex("8b4f18894e18"))
        import pefile
        pe = pefile.PE(data=self.pe.data)
        imports = {item.address: item.name for library in pe.DIRECTORY_ENTRY_IMPORT for item in library.imports}
        self.assertEqual(imports[0x5A7624], b"timeGetTime")
