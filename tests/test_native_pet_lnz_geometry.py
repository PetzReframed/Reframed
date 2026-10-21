"""Original unconditional age/geometry startup dispatch evidence."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativePetLnzGeometryEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data=(Path(os.environ["PETZ_GAME_DIR"])/"Petz 5.exe").read_bytes()
        if sha256(data).hexdigest()!="908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Pet geometry requires the verified original executable")
        cls.pe=pefile.PE(data=data)
        cls.decoder=Cs(CS_ARCH_X86,CS_MODE_32)

    @classmethod
    def tearDownClass(cls):
        cls.pe.close()

    def read(self,address,size):
        return self.pe.get_data(address-0x400000,size)

    def at(self):
        return {i.address:(i.mnemonic,i.op_str)
                for i in self.decoder.disasm(self.read(0x57DA00,0x106),0x57DA00)}

    def test_full_body_and_known_dispatch_targets(self):
        for first,last,digest in (
            (0x57DA00,0x57DB06,"31664d612e6ca49b238796723d336d5955258cfefd2f054ea7f164d17fbbe8a4"),
            (0x4DB210,0x4DB216,"a4ae91e3264ef3ed675d42b018652c5382b55000de1b6d7266981449c4f2d0d6"),
            (0x45B580,0x45B584,"f7e0208f5e988ae39c7a45dfddbd12921d02f9c3deb5695d4c534c8ab0ccdb0f"),
        ):
            self.assertEqual(sha256(self.read(first,last-first)).hexdigest(),digest)
        self.assertEqual(struct.unpack("<I",self.read(0x5B7E28+0x8F0,4))[0],0x57DA00)
        self.assertEqual(struct.unpack("<I",self.read(0x5A95BC+12,4))[0],0x45B580)
        self.assertEqual(self.read(0x4DB210,6),bytes.fromhex("b80c000000c3"))
        self.assertEqual(self.read(0x45B580,4),bytes.fromhex("8b4104c3"))

    def test_age_trait_offset_float_weight_and_unclamped_threshold(self):
        at=self.at()
        self.assertEqual(at[0x57DA0C],("mov","eax, dword ptr [eax + 0x9b0]"))
        self.assertEqual(at[0x57DA18],("lea","ecx, [eax + 0x160]"))
        self.assertEqual(0x160//0x2C,8)
        self.assertEqual(at[0x57DA1E],("call","dword ptr [edx + 0xc]"))
        self.assertEqual(at[0x57DA2C],("sub","eax, edi"))
        self.assertEqual(at[0x57DA38],("fadd","st(0), st(0)"))
        self.assertEqual(at[0x57DA43],("sub","edi, eax"))
        self.assertEqual(at[0x57DA45],("mov","ecx, 0x64"))
        self.assertEqual(at[0x57DA4E],("sub","ecx, eax"))
        self.assertEqual(at[0x57DA58],("fmul","qword ptr [0x5a9600]"))
        self.assertEqual(at[0x57DA62],("fdivp","st(1)"))
        self.assertEqual(struct.unpack("<d",self.read(0x5A9600,8))[0],100)
        self.assertEqual(at[0x57DA7E],("sub","edx, ebx"))

    def test_average_fudgers_reload_adjustment_and_scale_publication_order(self):
        at=self.at()
        self.assertEqual([(address,args) for address,(op,args) in at.items() if op=="call"],
                         [(0x57DA1E,"dword ptr [edx + 0xc]"),(0x57DA23,"0x4db210"),
                          (0x57DA3A,"0x594300"),(0x57DA64,"0x594300"),(0x57DA8F,"0x473500"),
                          (0x57DA9D,"0x469b20"),(0x57DAA9,"0x469b20"),(0x57DAC0,"0x4544b0"),
                          (0x57DAD8,"0x457870")])
        self.assertEqual(at[0x57DA81],("lea","eax, [ecx + 0x3c4e8]"))
        self.assertEqual(at[0x57DA87],("lea","edx, [ecx + 0x1e274]"))
        self.assertEqual(at[0x57DA97],("lea","ecx, [esi + 0xed0]"))
        self.assertEqual(at[0x57DAA3],("lea","ecx, [esi + 0xe18]"))
        self.assertEqual(at[0x57DACB],("add","ecx, 0x9c0"))
        self.assertEqual(at[0x57DAEA],("mov","dword ptr [esi + 0x31cc], eax"))
        self.assertEqual(at[0x57DAF0],("mov","ecx, dword ptr [esi + 0x4b64]"))
        self.assertEqual(at[0x57DAF6],("mov","edx, dword ptr [ecx + 0x12d14]"))
        self.assertEqual(at[0x57DAFC],("mov","dword ptr [esi + 0x31f4], edx"))
