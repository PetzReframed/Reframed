"""Read-only original layout/resource evidence for raw Ballz projections."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeBallzStorageEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(os.environ["PETZ_GAME_DIR"])
        cls.pe = PeFile(cls.root / "Petz 5.exe")
        assert sha256(cls.pe.data).hexdigest() == "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"

    def read(self, address, length):
        offset = self.pe.rva_offset(address - 0x400000, length)
        return self.pe.data[offset:offset + length]

    def test_complete_storage_constructor_and_cache_bodies(self):
        for start, end, digest in (
            (0x453920, 0x453BA1, "b83c6abd604c5595195f594ca952d854046b4c64c22c98a7e4661be876bc6a55"),
            (0x452AF0, 0x452BD0, "a1d41583e49a44d13efb0d1d4f63d6341aca808372bf5319e3a46d3bd87bd1a9"),
            (0x4542E0, 0x4544AE, "0473a79c587ce872f29fbbf20a75a043ce5570f3887f9ea5bba4924fe94b7281"),
        ):
            with self.subTest(address=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_pointer_publications_byte_width_and_512_transform_stride(self):
        for address, expected in (
            (0x452B14, "897608897604"),  # intrusive self pointers
            (0x452B79, "89460c"),  # captured original receiver as owner
            (0x45394D, "8dbe68010000"),  # embedded counted head
            (0x4539BB, "8dae f8100000"),  # first basis row at10e8+10
            (0x4539DC, "83c534"),  # transform record stride
            (0x4539F4, "889ec8090000"),  # BYTE9c8, preserve three padding bytes
            (0x453A06, "898ecc100000"),
            (0x453A11, "898ed0100000"),
            (0x453A17, "898ed4100000"),
            (0x453A1D, "898ed8100000"),
            (0x453AEC, "3d00020000"),  #512 transforms
            (0x453B87, "c686e878000001"),  #BYTE78e8
        ):
            with self.subTest(address=hex(address)):
                data = bytes.fromhex(expected)
                self.assertEqual(self.read(address, len(data)), data)

    def test_original_cat_bhd_identity_size_and_group_endpoint(self):
        pe = PeFile(self.root / "Resource" / "Catz 5 Rez.dll")
        self.assertEqual(sha256(pe.data).hexdigest(), "8a130c7d8ee5c0ec530d7a27d89312dbec31adbc1803f39a4d9f846648871869")
        matches = [r for r in pe.resources if (r.kind, r.name, r.language) == ("BHD", "CAT", "1033")]
        self.assertEqual(len(matches), 1)
        resource = matches[0]
        self.assertEqual((resource.offset, resource.size), (11241920, 67334))
        data = pe.data[resource.offset:resource.offset + resource.size]
        self.assertEqual(sha256(data).hexdigest(), "59425249ccc52aec792bfd83725dff541cc9f5279250b8f9262e45b39bcc4a67")
        self.assertEqual(struct.unpack_from("<4h", data), (0xC66, 14, 15, 67))
        frames, = struct.unpack_from("<i", data, 12)
        groups, = struct.unpack_from("<h", data, 0xAC)
        self.assertEqual(frames, 16040)
        self.assertEqual(struct.unpack_from("<h", data, 0xAE + (groups - 1) * 2)[0], frames)
