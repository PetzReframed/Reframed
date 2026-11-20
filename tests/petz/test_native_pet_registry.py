import os
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class NativePetRegistryEvidence(unittest.TestCase):
    def test_complete_constructors_and_zero_capacity_crt_callers(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x4dc510, 0x4dc545, 'cbeb604b6290f2a068748e0b63ecaa9f6396245fbe85d2dda01e08f8cf61fc34'),
            (0x48d270, 0x48d29b, '5bccead4b5616385932eed417dbc23018146ff1b01d547088fd0cca79c2c13c0'),
            (0x4d74e0, 0x4d74f8, '508a74eaa518b49ccd12eee1e30160053e913514c1dfa7c01c3f4e9d84cc54da'),
            (0x4d7520, 0x4d7538, 'dd509872e8b80bedfa00f6af25df16c035d1068e8d30febe3f9c2c414296a828'),
            (0x482160, 0x48217a, 'de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36'),
            (0x4e99e0, 0x4e9a1c, 'cbf86965313101018cf82500475f87ca4bca2329fde0c4889ab06b6bad59ff6a'),
            (0x4d7500, 0x4d751f, '074af42fc9b6a2614c67855159ed2f24a31024d855d99b7f2c43b6927b47bc3c'),
            (0x4d7540, 0x4d755f, '24d54bf19cc15e3460f81d45a87e61427d114f19d7b083db7ac7d34c7610a83a'),
            (0x5a79ec, 0x5a79fc, '41c8557d792c01a4d555bc66ca2170b32b503834fd7b782f40a3e5ec88c19542'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
        # The population routine scans adopted saves; this registry is not the
        # installed cat/dog catalog whose descriptor vector starts at66a598.
        self.assertEqual(exe.get_data(0x63beac - 0x400000, 6), b'*.pet\0')
        self.assertEqual(exe.get_data(0x64906c - 0x400000, 15), b'\\Adopted Petz\\\0')

    def test_complete_registry_growth_append_and_reference_assignment(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, size, digest in [
            (0x41de00,0x7d,'11e49c5c8145baf3050116bf199f2ba58046158f051f8182b7d67b8f9d997ed4'),
            (0x41de80,0xe0,'b2efb51bcf14cfb89dfd914e667ebae2e5e7475c046c5bf4d431a19177ba7510'),
            (0x41df60,0x11d,'786680caeeb0ea2ec7279932ce4c25a47d16ecc45b29f45e9151fd87a24f9636'),
            (0x41e2d0,0xc7,'64589ae847ba9320958b2a9e7c867023f559c660fd37d9987ff8f3de618a11e2'),
            (0x41b350,0x41,'a56a1078a3274901d01ec5038a5aa84dfe2322e93a0280630623a66d0d1fc19a'),
            (0x41b3a0,0x4d,'e26ff6913671de4a075ba3effbeb52902cafdccb1caccf3414cd81f1cc59e39f'),
        ]:
            self.assertEqual(sha256(exe.get_data(start-0x400000,size)).hexdigest(),digest)

    def test_duplicate_guid_repair_and_actual_counter_import(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe=evidence.NativeBreedStartupValuesTests.exe
        self.assertEqual(sha256(exe.get_data(0xd9190,0x237)).hexdigest(),'c4ca0863cffaa1e72e133532692ee105a62abad5fbec8807c21c2663ac735886')
        names={symbol.address:symbol.name for dll in exe.DIRECTORY_ENTRY_IMPORT for symbol in dll.imports}
        self.assertEqual(names[0x5a7150],b'QueryPerformanceCounter')
        self.assertEqual(names[0x5a743c],b'UuidEqual')

    def test_full_guid_creation_nil_fallback(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe=evidence.NativeBreedStartupValuesTests.exe
        self.assertEqual(sha256(exe.get_data(0x6cfa0,0x7a)).hexdigest(),'78274c51bac6c511efbccc412540e082896a5394e1f9f3e82568723659ef3625')
        names={symbol.address:symbol.name for dll in exe.DIRECTORY_ENTRY_IMPORT for symbol in dll.imports}
        self.assertEqual(names[0x5a7438],b'UuidCreate')
        self.assertEqual(names[0x5a73a8],b'rand')

    def test_complete_adopted_registry_scan_and_filename_extension_removal(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe=evidence.NativeBreedStartupValuesTests.exe
        self.assertEqual(sha256(exe.get_data(0xd93d0,0x946)).hexdigest(),'ada2ce15ac5aa3c63574a529a53e583706d9c3d7bef39a197676f32a9679227b')
        self.assertEqual(sha256(exe.get_data(0x902a0,0x28)).hexdigest(),'fea260d01b8f61253014977ce2aa1f3f601ff41ab8afd035bd7309d12ca0dd54')


if __name__ == '__main__':
    unittest.main()
