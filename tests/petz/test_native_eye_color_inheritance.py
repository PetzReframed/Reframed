"""Original one-eye phenotype extraction and two-eye publication contract."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class EyeInheritanceSource(unittest.TestCase):
    def test_original_extracts_one_iris_and_publishes_same_argument_to_both(self):
        raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        pe=pefile.PE(data=raw)
        try:
            read=lambda a,n:pe.get_data(a-0x400000,n)
            self.assertEqual(struct.unpack('<I',read(0x5aa99c+0x84,4))[0],0x488d20)
            instructions=lambda a,n:[(i.address,i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(read(a,n),a)]
            self.assertEqual(instructions(0x488d20,33),[(0x488d20,'mov','edx, dword ptr [ecx + 0x8a8]'),(0x488d26,'mov','eax, dword ptr [esp + 4]'),(0x488d2a,'mov','dword ptr [ecx + edx*4 + 0xe7d4], eax'),(0x488d31,'mov','edx, dword ptr [ecx + 0x8ac]'),(0x488d37,'mov','dword ptr [ecx + edx*4 + 0xe7d4], eax'),(0x488d3e,'ret','4')])
            self.assertEqual(instructions(0x476627,13),[(0x476627,'mov','edx, dword ptr [eax + 0x8a8]'),(0x47662d,'mov','ebp, dword ptr [eax + edx*4 + 0xe7d4]')])
        finally:pe.close()
if __name__=='__main__':unittest.main()
