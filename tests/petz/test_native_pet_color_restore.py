import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original game')
class PetColorRestoreEvidence(unittest.TestCase):
    def setUp(self):
        self.pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_restore_ballz_and_query_bodies(self):
        for address, size, digest in [
            (0x40ce00, 944, '0bce7e1633f53a0a8ef437c7b24c1c938d4a008a4020b6114b8897f6e7cf8ce3'),
            (0x4576b0, 96, '1210f17f6468f9c23044929004a1573cb16bdeb305d12a959e2ba01cc24ddba6'),
            (0x41b6b0, 359, '419edf4bd2a93a98e2834330f32b38b4b7cd54b048c7859b0098c5bcb099733b'),
            (0x41b820, 359, '82153dff7db539ad65eafe647ca2eeea5f77526caf5663170a612bc0eda8c2ef'),
            (0x40d1b0, 24, '6d8b90526ff4967ec290044a6f3045543814a14a76922aa54f997305919f1db5'),
        ]:
            self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest, hex(address))

    def test_automatic_owners_and_all_six_native_unwind_states(self):
        self.assertEqual(self.read(0x40ce15, 3), bytes.fromhex('83ec34'))
        self.assertEqual(sha256(self.read(0x594920, 58)).hexdigest(), 'b6c088b142c8996f2b154ff53e8a3f89a686a15540daa0a679e81a6d72d51470')
        self.assertEqual(struct.unpack('<8I', self.read(0x5d7d30, 32)), (0x19930520, 6, 0x5d7d50, 0, 0, 0, 0, 0))
        self.assertEqual([struct.unpack('<iI', self.read(0x5d7d50 + i * 8, 8)) for i in range(6)],
                         [(-1, 0x594920), (0, 0x594928), (1, 0x594930), (2, 0x594938), (2, 0x594940), (2, 0x594948)])

    def test_live_virtual_reload_and_original_all_candidate_fallback(self):
        for address, encoded in [
            (0x40ce6b, '668b2c02'),             # captured registry descriptor WORD
            (0x40ceb1, '6a02'),                 # recursive prerequisite
            (0x40cfd3, 'c74424349c795a00'),     # fallback SceneKind predicate
            (0x40d056, '8b4c2410'),             # reload direct vector after reset
            (0x40d064, 'ff9274040000'),         # live portrait virtual(243)
            (0x40d06a, '8b442410'),             # reload after portrait
            (0x40d075, 'ff92fc080000'),         # live breed index virtual(1)
            (0x40d07f, '8b3d10aa6600'),         # capture registry after virtual
            (0x40d0f7, '33f6'),                 # start fallback at ZERO, not match
            (0x40d0f9, '8b44241c'),             # live fallback vector each time
            (0x40d10b, '8b442420'),             # live fallback count after reset
            (0x4576fd, '8b8684010000'),         # reload LnZ before default coat
        ]:
            self.assertEqual(self.read(address, len(bytes.fromhex(encoded))), bytes.fromhex(encoded), hex(address))


if __name__ == '__main__':
    unittest.main()
