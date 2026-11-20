import os
import struct
import unittest
from pathlib import Path
from hashlib import sha256
import pefile
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original installed resources')
class NativeAdoptionSpriteEvidence(unittest.TestCase):
    def test_complete_constructor_static_reference_and_layout(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x4dd0c0,0x4dd0d6,'0fa98af73a844286cbc5eb04244bed6cd9745d2e402e6b3e3c2d9bacc880c60e'),
            (0x4dd0e0,0x4dd0ea,'2c7dee5b951945669eaa9a99f36c1a2f96fa0639a8c1e8ed0aaf83811858cfcd'),
            (0x4dd0f0, 0x4dd27d, 'ff495b34e24103bfdd34ca4a4aeae49424ecf7455f1d78a7bf4db7f422bd4d85'),
            (0x4df120, 0x4df136, 'd251cb9af09bcb03c7dff8dde2712c668ac8b56fb25ca2ccec4db2429317f741'),
            (0x4dd400, 0x4dd763, 'a11a010deb00cc3e14eff6a7a00d97a8821faa866240d326b3eccbf5c9ee0334'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<ii', exe.get_data(0x5ba17c - 0x400000, 8)), (-0x130, 0x3bf0))
        self.assertEqual(struct.unpack('<ii', exe.get_data(0x5ba174 - 0x400000, 8)), (-4, 0x8ec))
        self.assertEqual(struct.unpack('<I', exe.get_data(0x5ba188 + 4 - 0x400000, 4))[0], 0x403300)
        self.assertEqual(exe.get_data(0x4b931f - 0x400000, 6), bytes.fromhex('c70000645b00'))
        self.assertEqual(exe.get_string_at_rva(0x64a420 - 0x400000), b'.?AVSprite_Adpt@@')

    def test_original_env_imports_and_publication_precede_real_initialization(self):
        path = Path(os.environ['PETZ_GAME_DIR']) / 'Resource/Area/Adoption Center.env'
        self.assertEqual(sha256(path.read_bytes()).hexdigest(), '45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6')
        env = pefile.PE(str(path))
        for start, end, digest in [
            (0x3740, 0x378b, 'a704f40939c187063bebeb3e2fcb5bca50b2b0a602c61612241d23aed18b3743'),
            (0x2820, 0x290b, 'd1d3dbc4cb0b51fdaebd43af0dde819c101a9da5da4b377a12ef4ab40c84ee85'),
        ]:
            self.assertEqual(sha256(env.get_data(start, end - start)).hexdigest(), digest)
        imports = {i.address: i.ordinal for library in env.DIRECTORY_ENTRY_IMPORT for i in library.imports}
        self.assertEqual(imports[0x100054d8], 703)  # Sprite_Adpt ctor
        self.assertEqual(imports[0x100054b8], 6800)  # g_Adpt reference, not target
        self.assertEqual(imports[0x100054d4], 5150)  # InitAdpt
        self.assertEqual(imports[0x100053b8], 4708)  # GetNewSessionID
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        exports = {e.ordinal: e.address + 0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for slot, target in [(0x10,0x4b2670),(0x28,0x420c10),(0x2c,0x4a8040),
                             (0x4c,0x4a7d00),(0x160,0x420620),(0x188,0x4dd280),
                             (0x190,0x4206d0),(0x1ac,0x4ddbb0),(0x1f4,0x4a6e00),
                             (0x208,0x4a83a0),(0x228,0x420970),(0x22c,0x4209a0)]:
            thunk = struct.unpack('<I',env.get_data(0x5e34+slot,4))[0]
            code = env.get_data(thunk-0x10000000,6)
            self.assertEqual(code[:2],bytes.fromhex('ff25'))
            iat = struct.unpack('<I',code[2:])[0]
            self.assertEqual(exports[imports[iat]],target)
