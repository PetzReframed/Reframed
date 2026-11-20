import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class CasePetAdmissionEvidence(unittest.TestCase):
    def test_complete_admission_body_and_case_dispatch(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, size: exe.get_data(address - 0x400000, size)
        self.assertEqual(hashlib.sha256(read(0x4e37b0, 0x565)).hexdigest(),
                         '2f38ab1bbf44912b859a7d1d7c2aa9580e75b9b353d88ce88c2f017214d7f90d')
        self.assertEqual(struct.unpack('<I', read(0x5ba5c8 + 0x2dc, 4))[0], 0x4e37b0)

    # 4e397d: DialogBoxParamA(Shell +518, 167, Shell +540, ImportConfirmDlgProc 4c5980, &record at ebp-34),
    # whose result 7 (Female) is stored into PetzInfo +5bbb0 right after (4e39b0).
    def test_sex_prompt_dialog_call(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, size: exe.get_data(address - 0x400000, size)
        self.assertEqual(read(0x4e3979, 0x2c).hex(), '8d45cc506880594c00e8694af9ff8b88400500005168a7000000e8584af9ff8b901805000052ff15b4755a00')
        imports = {i.address: i.name for e in exe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
        self.assertEqual(imports[0x5a75b4], b'DialogBoxParamA')
        self.assertEqual(read(0x4e39b0, 3), bytes.fromhex('83f807'))

    def test_scottie_scalar_delete_complete_body_and_import_chain(self):
        from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as Audit
        Audit.setUpClass(); audit=Audit()
        row,pe,data=next(item for item in audit.modules() if item[0]['name']=='Scottie.dog')
        self.assertEqual(hashlib.sha256(data).hexdigest(),row['sha256'])
        self.assertEqual(struct.unpack('<I',pe.get_data(row['vtableRva'],4))[0],0x100013c0)
        raw=pe.get_data(0x13c0,43)
        self.assertEqual(hashlib.sha256(raw).hexdigest(),'77ac1642bb76e30b1013adec17f5777b02f4393338a52b891afbabea08ee455a')
        self.assertEqual(pe.get_data(0x13f0,6),bytes.fromhex('ff25283a0010'))
        imports={s.address:s.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for s in lib.imports}
        for address,target in [(0x10003a28,0x4d0220),(0x10003a24,0x4058d0),(0x10003a1c,0x463fe0)]:
            self.assertEqual(audit.exports[imports[address]][1],target)
        code={i.address:(i.mnemonic,i.op_str) for i in audit.dis.disasm(raw,0x100013c0)}
        self.assertEqual(code[0x100013c3],('call','0x100013f0'))
        self.assertEqual(code[0x100013c8],('lea','ecx, [esi + 0x4bd8]'))
        self.assertEqual(code[0x100013d4],('test','byte ptr [esp + 8], 1'))
        self.assertEqual(code[0x100013e8],('ret','4'))

    def test_failed_admission_deletes_captured_concrete_actor_before_error_classification(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        # Selected slot's actor -> captured root vtable -> slot0(flags1), then codes6/70/rethrow.
        self.assertEqual(exe.get_data(0x4e3b97 - 0x400000, 0x33).hex(),
                         '8b45ec8b4de4c1e0048d8408983d00008b480c85c974068b116a01ff128b75c883fe06740e83fe4674096a006a00e8f6060b00')
