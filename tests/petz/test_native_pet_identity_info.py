"""Original TextInfo/CommentInfo/AncestryInfo construction and string evidence."""
from hashlib import sha256
import os
from pathlib import Path
import unittest
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile

@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePetIdentityInfoEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw=(Path(os.environ["PETZ_GAME_DIR"])/"Petz 5.exe").read_bytes()
        assert sha256(raw).hexdigest()=="908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        cls.pe=pefile.PE(data=raw)
    @classmethod
    def tearDownClass(cls): cls.pe.close()
    def read(self,address,size): return self.pe.get_data(address-0x400000,size)
    def at(self,first,last):
        return {i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(first,last-first),first)}
    def test_full_bodies(self):
        for first,last,digest in [
            (0x4b9e10,0x4b9e21,"3dfa315c3b658d101927e378afee160afa87bca9f89c530117f6900466fcdf1d"),
            (0x4ba090,0x4ba0b8,"582f0b5afe5d9bf58e66df2ee49f8f82db33d86dd6e5a01f61a329490c4c7f84"),
            (0x4eedc0,0x4eedfe,"767acea5094de7c511d21026b84f861c5dfbfb469527b78f4f66ed8a4e7f6ed8"),
            (0x4b9f70,0x4b9f7d,"8a6dba046a7db4f95a25aebcc8710a27c4c61571fbc682201bcea5a7b2d9c896"),
            (0x4b9f80,0x4ba00e,"dfdf8bdccf7b5fd7478251a22fa278ec68e19511dcc5d562e2e983ef089f3ae5"),
            (0x4ef1d0,0x4ef233,"6436ee36ddfe7b7cbfb5097db87bb95f7a8fc46cf6aff095de150ae348e3fa69"),
            (0x4ef240,0x4ef2a3,"a8db8d957bf41eeada7bb31e7a156e79cd204c5cf28bf33f2033c234c54a4098"),
            (0x4ef2b0,0x4ef313,"6534336f5e13495bb92b66b138042d17335ffa7e3b0b9cd8a6537886bf42f45a"),
        ]: self.assertEqual(sha256(self.read(first,last-first)).hexdigest(),digest)
    def test_constructor_sparse_bytes_and_comment_clock(self):
        at=self.at(0x4eedc0,0x4eedfe)
        self.assertEqual(at[0x4eedee],("mov","dword ptr [eax + 0x2c], 1"))
        self.assertEqual(at[0x4eedf5],("mov","byte ptr [eax + 0x30], cl"))
        self.assertEqual(at[0x4eedf8],("mov","byte ptr [eax + 0x31], dl"))
        self.assertEqual(at[0x4eedfb],("ret","8"))
        comment=self.at(0x4ba090,0x4ba0b8)
        self.assertEqual(comment[0x4ba09c],("mov","dword ptr [esi], 0x5b6430"))
        self.assertEqual(comment[0x4ba0a2],("call","dword ptr [0x5a740c]"))
        self.assertEqual(comment[0x4ba0ae],("mov","dword ptr [esi], 0x5b6440"))
        self.assertEqual(self.read(0x5b6428,1),b'\0')
    def test_name_release_allocate_publish_rescan_and_forward_copy(self):
        at=self.at(0x4ef1d0,0x4ef233)
        for address,instruction in {
            0x4ef1df:("call","0x463fe0"),0x4ef201:("call","0x463ff0"),
            0x4ef212:("mov","dword ptr [esi + 8], edx"),
            0x4ef1fc:("repne scasb","al, byte ptr es:[edi]"),
            0x4ef215:("repne scasb","al, byte ptr es:[edi]"),
            0x4ef224:("rep movsd","dword ptr es:[edi], dword ptr [esi]"),
            0x4ef22b:("rep movsb","byte ptr es:[edi], byte ptr [esi]"),
        }.items(): self.assertEqual(at[address],instruction)
        calls=self.at(0x4d1c00,0x4d1d41)
        for address,target in [(0x4d1c21,0x4b9e10),(0x4d1c6e,0x4ba090),(0x4d1cce,0x4eedc0),
            (0x4d1d09,0x4ef1d0),(0x4d1d17,0x4ef240),(0x4d1d28,0x4b9f70),(0x4d1d30,0x4ef2b0)]:
            self.assertEqual(calls[address],("call",hex(target)))
