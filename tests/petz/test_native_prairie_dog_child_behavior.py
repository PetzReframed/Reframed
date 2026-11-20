"""Complete original Prairie Dog child behavior bodies and captured virtual tables."""
import os
from pathlib import Path
import hashlib
import struct
import unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PrairieDogChildBehaviorSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
    def data(self,a,n):return self.pe.get_data(a-0x400000,n)
    def word(self,a):return struct.unpack('<I',self.data(a,4))[0]
    def test_complete_bodies_including_returns(self):
        for address,size,digest in [
            (0x58bd00,28,'1c3be6035ea542b94032eacc6a1a009dd041d1869a0d2b0e59e3214d8a2bb74b'),
            (0x589f00,77,'404813293b6fd529a2d7b38e45b82602d55304821bd175a19fcf761441c0697c'),
            (0x589f50,83,'0a6b5455f7cffdc7d296826ff0b41fe8b32465b0efe4b3bcbdbb2bd1d49e2d77'),
            (0x589fb0,83,'3fed9c808ab5edf58865f65cffd72c645ee47d93a7e82213b1a460c19687353a'),
            (0x58a010,83,'84abcfc645cec7e923d0286e8cb25ec6175b34c31ffc7350b13e5dbc5cd81114'),
            (0x58a070,83,'991e68db5a3043299dba1136c71fc9ed1d78ec969e24a83ae7dcab83cccc5155'),
            (0x58a0d0,81,'8b87e0450058d0539a6aba02ba5e5de32e2ef145dccac6bf43ab8c19c26e281b'),
            (0x58a4d0,57,'919184094a4814550aa71b17f91110e57616bff354cbeae21e73e46991bc16d5'),
            (0x58a850,97,'3889ece8228cae8483ebc3de7c4f01c634531c6cd593a084d4d64020d8f6aaaa'),
            (0x58b150,47,'326c32e04a921a386f609ae4d91b161868b40460c810968eb27afce7cc87e02b'),
            (0x58b180,38,'ad14ea2978e82c290ee9dd861b208221b63b3a08d74d42484efced6662ed2267'),
            (0x58cc20,48,'b8f8e1921754474f60ee7aadc535c2de519620a6dcb524e09f966409b4026440'),
        ]:
            body=self.data(address,size)
            self.assertEqual(hashlib.sha256(body).hexdigest(),digest)
            self.assertEqual(list(self.md.disasm(body,address))[-1].mnemonic,'ret')
    def test_exact_child_root_and_host_slots(self):
        for root,host,draw,update in [(0x5c4300,0x5c42cc,0x58a0d0,0x589f00),(0x5c4668,0x5c4634,0x58b180,0x58a4d0),(0x5c4d30,0x5c4cfc,0x58b180,0x58a4d0),(0x5c5090,0x5c505c,0x58b180,0x58b150),(0x5c49c8,0x5c4994,0x58cc20,0x58bd00)]:
            self.assertEqual(self.word(root+0x74),draw)
            self.assertEqual(self.word(host+8),update)
            for slot,body in [(0x28,0x420c10),(0x2c,0x4a8040),(0x48,0x4207b0),(0x1f8,0x4a7f70)]:self.assertEqual(self.word(root+slot),body)
    def test_static_animation_names_and_callback_capture_order(self):
        for address,name in [(0x655f44,b'PDLooseanim'),(0x655f48,b'PDWinDanceanim'),(0x655f38,b'PDLeaveanim'),(0x655f30,b'PDArriveanim'),(0x6563ec,b'DrawGridanim'),(0x6563f0,b'EraseGridanim')]:
            self.assertEqual(self.pe.get_string_at_rva(self.word(address)-0x400000),name)
        a=[(i.address,i.mnemonic,i.op_str)for i in self.md.disasm(self.data(0x58a4d0,57),0x58a4d0)]
        self.assertIn((0x58a4e7,'mov','edi, dword ptr [esi]'),a)
        self.assertIn((0x58a4eb,'call','dword ptr [edi + 0x28]'),a)
        self.assertIn((0x58a4f1,'call','dword ptr [edi + 0x48]'),a)
        self.assertIn((0x58a4f4,'mov','eax, dword ptr [esi]'),a)

if __name__=='__main__':unittest.main()
