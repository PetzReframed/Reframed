import os
import struct
import unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class NativePetSocialAwarenessEvidence(unittest.TestCase):
    def test_complete_coordinator_rectangle_and_timestamp_bodies(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe = evidence.NativeBreedStartupValuesTests.exe
        for start, end, digest in [
            (0x576cd0, 0x57771f, '77990e279442d5dd0a6a91724cfe457b5b66ce3ec58dd38e0822fc4b482caeef'),
            (0x4b5490, 0x4b55d7, '2c5acac44c2ae52555c38f2aa586fb23c56a3d18d484ef8b5c6e599d51dc850e'),
            (0x4b58b0, 0x4b590b, 'ed2ecca1cce726583d6737ff2da819de0c4c02dc5aa101e236719224412192c8'),
            (0x5777a0, 0x5777de, '33424dfaecacde9c1d166bbeaac3ecdb3a355850f080469a464fd28fed035929'),
            (0x5777e0, 0x57783b, '4e2d187d09abcab39b7517edf85e92cfc3212d4766565d6c043ba3b98ebcd04d'),
        ]:
            self.assertEqual(sha256(exe.get_data(start - 0x400000, end - start)).hexdigest(), digest)
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            for slot, target in [(0x5fc, 0x576cd0), (0x328, 0x4b5490), (0x608, 0x5777a0), (0x60c, 0x5777e0)]:
                self.assertEqual(struct.unpack('<I', exe.get_data(table + slot - 0x400000, 4))[0], target)
        from capstone import Cs, CS_ARCH_X86, CS_MODE_32
        instructions = [(i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(
            exe.get_data(0x576f91 - 0x400000, 20), 0x576f91)]
        self.assertEqual(instructions, [
            ('mov', 'edx, dword ptr [ecx + ebx*4]'), ('push', 'edx'),
            ('call', '0x4eace0'), ('push', 'eax'), ('push', '0x13'),
            ('mov', 'ecx, esi'), ('call', 'dword ptr [edi + 0x790]')])
