"""Original Genome creation, phenotype combination and temporary LnZ evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeGenomeStartupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        assert sha256(cls.pe.data).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_recovered_creation_combination_and_descriptor_bodies(self):
        for first, end, digest in (
            (0x4bc580, 0x4bc7af, '6857fe67440663dd633a83e3de808eda7b75857950e0c3855c148f464cea1248'),
            (0x4bce90, 0x4bcfd0, '5d4d6ed214bb079d7ff8308bfd5be1d803eb0a9c4ff467464458656262ac24b2'),
            (0x4bdd60, 0x4bdf82, '85031cdf1575d3a547a7bf1471e92f58012419822ac3558a66c6288d8627ff27'),
            (0x4bed10, 0x4c0063, '5f6e5ca23f5c0b69d4a5509fe4d12763ca92fc533ef66677fb59fd24f9c4bc8b'),
            (0x4becc0, 0x4bed0e, 'a718b191a2b4af09a1765f1f1a666de49bc840a64f7bc1564d6b475a101f1fdd'),
            (0x5813e0, 0x581508, 'a45841628ea05833f96e0e51d465c82bb1012ba87cb79e1ca31e02b489f77e70'),
            (0x581510, 0x581638, '3b2131589dea9e57be0b19692bed082d41ee801caf4a3bf288164ca41edea664'),
            (0x532640, 0x532755, '4706c2e49d820ee27a79dd739bec01becebd72c17e98160d5ab5432a9ff68e78'),
            (0x532bc0, 0x532d15, '14e297f2d2d6b870095e091f28764d580d939eb943d3180db4fe146f2a70d802'),
            (0x46dc30, 0x46ddf1, '186bacf471e521134765b47be8abccff66e75de5f265f899008d596758ecfd32'),
            (0x4703c0, 0x47052c, 'bddb45cc432b935b077c4ee7a2708af2abc968f78e2898689d2c8744329244b4'),
            (0x4c7640, 0x4c7672, 'f0188b775123c23e5c108d7d46d4e14aaad9184a0c357cb1267391c74bdf07ed'),
        ):
            with self.subTest(first=hex(first)):
                self.assertEqual(sha256(self.read(first, end - first)).hexdigest(), digest)

    def test_shared_virtuals_and_scalar_gene_selector_tables(self):
        for table in (0x5b7e28, 0x5b88c0, 0x5b92d8):
            for slot, target in ((0x450, 0x4bed10), (0x970, 0x5813e0), (0x974, 0x581510), (0x18c, 0x4206c0)):
                self.assertEqual(struct.unpack('<I', self.read(table + slot, 4))[0], target)
        self.assertEqual(struct.unpack('<7I', self.read(0x5814ec, 28)),
                         (0x58140d, 0x581411, 0x581415, 0x58141b, 0x581421, 0x581428, 0x58142f))
        self.assertEqual(self.read(0x4206c0, 14), bytes.fromhex('8b4424048b8481c43a0000c20400'))
        self.assertEqual(self.read(0x640f48, 5), b'raw_\0')
        self.assertEqual(self.read(0x4bc8e0, 4), bytes.fromhex('8b4104c3'))

    def test_constructor_unwind_is_pointer_vector_only(self):
        # Seven EH states: completed vectors, in-flight objects and nested
        # allele vectors. Published chromosome objects are not rolled back.
        self.assertEqual(struct.unpack('<14I', self.read(0x5dda20, 56)), (
            0xffffffff, 0x599990, 0, 0x599998, 1, 0x5999a3,
            1, 0x5999ae, 3, 0x5999b9, 1, 0x5999c4, 5, 0x5999cf))
        self.assertEqual(self.read(0x482160, 26), bytes.fromhex(
            '568bf18b0685c0740f50e8711efeff83c404c706000000005ec3'))
