import os
import struct
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original modules')
class SpecialBreedInitializationEvidence(unittest.TestCase):
    def test_tails_descriptor_copies_and_module_name_pointer_cells(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        audit = evidence.NativeBreedStartupValuesTests()
        rows = {
            'Bunny.cat': (0x1784, 0x19b2, '763a0279c7127d3e8341e7e03cff76047afac5364d70a014f90cef19134b335c', [
                (0x5554, 0x15e0, 0x163d, 'bacd8273ebe300a42dc0806208bb2b4cf104cfd6b3df23ec246ffbcb24c3d5c4'),
                (0x5544, 0x1670, 0x16c7, 'f6d30a1b44961d996880a7bb671aff76d362b65f0086a78d8047d1c3f8df0870')]),
            'Pig.dog': (0x1a2e, 0x1e57, 'ea9b47d16efeb9a10b543c94af1c5950951e864f834aa41d2c3d6432aa91d8d0', [
                (0x8e08, 0x17f0, 0x184d, '461687a042de1c192046966cca459e687056886250d48950fc5fe93aec4d4c17'),
                (0x8df4, 0x15b0, 0x1607, 'd9bd65066bca6f88603d3896f9e885a6b16751a01cea2f8ca790d9943178606f'),
                (0x8de0, 0x1640, 0x169d, '9aee5aecb871286b1558e4dba8fc0b4cbea0973adec88ab2bf52d4ebb28548f2'),
                (0x8dcc, 0x1760, 0x17b7, 'f98e7055f6db79eff9b13c9fa2bca0b11d928a9463123977867908f67b305646'),
                (0x8dbc, 0x1880, 0x18d7, '69cfadcba0665fcaf736822f80dfaf9e099580e1ab344266139887a88ed35c65'),
                (0x8dac, 0x16d0, 0x1727, 'cef114496cc8642a438833aab86637fd750e21ed008067950181178b9a4da553'),
                (0x8d9c, 0x1930, 0x1987, '9c0e4b61f1a8e18d7d29356696f8ac11122be573a7a5aecb679c014975d54167')]),
        }
        for breed, pe, _ in audit.modules():
            if breed['name'] not in rows:
                continue
            start, end, digest, clones = rows[breed['name']]
            self.assertEqual(sha256(pe.get_data(start, end - start)).hexdigest(), digest)
            for table, start, end, digest in clones:
                self.assertEqual(struct.unpack('<I', pe.get_data(table + 8, 4))[0], 0x10000000 + start)
                self.assertEqual(sha256(pe.get_data(start, end - start)).hexdigest(), digest)
            if breed['name'] == 'Bunny.cat':
                self.assertEqual(struct.unpack('<I', pe.get_data(0x72f8, 4))[0], 0x1000732c)
                self.assertEqual(pe.get_string_at_rva(0x732c), b'bunnyStuff')
            else:
                self.assertEqual(struct.unpack('<4H', pe.get_data(0xc148, 8)), (0x4e97, 0x4e98, 0x4e99, 0x6200))
                self.assertEqual(struct.unpack('<4I', pe.get_data(0xc150, 16)), (0x1000c1b8, 0x1000c1a8, 0x1000c198, 0x1000c190))
        for start, end, digest in [
            (0x50be90, 0x50bf5d, 'bdef03a95f3e64d0792cbc8f77ede04b37b885bc2391f5d5b3936ebd8afed395'),
            (0x50bf60, 0x50c02b, 'c7bb1cb27169b591a9bff3293008131e5b3f2e2eed6474051c78e8d2fb35b853'),
            (0x50c030, 0x50c0fd, 'dd988da65704a32d112a0786891346dc8841bf3a406689043daae7a4b2f8f8e6'),
            (0x51ae60, 0x51aec0, 'a7920a0277aa8e5979cfc07c4bb93abbb50d5241bb7a39087be860f5bb25aaae'),
            (0x51aec0, 0x51af50, '21073709637274f39e5b3662f1cd62974e613d564c34e2e8c8e7276df5dbf716'),
            (0x51b000, 0x51b030, '53975454fe127cb418b7443cc1293cf1ea59cd0b608814851c36e6fdc36c1799'),
            (0x51b030, 0x51b080, '51b00492e60ef868eadfa3dfc99c6bf3c8f5770ad306f0b29b36073592c8b553'),
            (0x524a40, 0x524a70, '1013d986ec9d196d7cb8af8d9cee63ee8fd5ab8a3808d0db1184654e05e17a34'),
            (0x524a70, 0x524ac0, 'cebc5f8a66f7efeeb150789da65ef69ebc76b86a390660e6d5f2b2d34566560f'),
        ]:
            self.assertEqual(sha256(audit.exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
