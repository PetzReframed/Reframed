import hashlib
import os
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class FollowDependencyEvidence(unittest.TestCase):
    def test_complete_attitude_read_and_history_query(self):
        image = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        for start, size, digest in (
            (0x5303e0, 40, '248e908e0ff248ed20b492ee28feed7ad7217710d76e51afb337ad6d4e2cf2f5'),
            (0x51c1f0, 104, '8d8aec1dec67ce0ce860e58d4c5e98a1ae4c18817b30d0c0e3c7672c12ede6bf'),
        ):
            self.assertEqual(hashlib.sha256(image.get_data(start - 0x400000, size)).hexdigest(), digest)

    @unittest.skipUnless(os.environ.get('PETZ_CRT_PATH'), 'Set PETZ_CRT_PATH')
    def test_history_uses_crt_qword_conversion_and_signed_low_dword(self):
        image = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        imported = next(item for library in image.DIRECTORY_ENTRY_IMPORT
                        for item in library.imports if item.address == 0x5a73b0)
        self.assertEqual(imported.name, b'_ftol')
        self.assertEqual(image.get_data(0x594300 - 0x400000, 6), bytes.fromhex('ff25b0735a00'))
        runtime = pefile.PE(os.environ['PETZ_CRT_PATH'])
        function = next(item for item in runtime.DIRECTORY_ENTRY_EXPORT.symbols if item.name == b'_ftol')
        self.assertEqual(hashlib.sha256(runtime.get_data(function.address, 39)).hexdigest(),
                         'd0a2aca68648a0ae9d5cbfae1b276d4a64d4f797fc0c60f28b64096cdfa3148c')
