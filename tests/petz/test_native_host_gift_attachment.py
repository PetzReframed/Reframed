"""Original host gifts leave five arguments below GetBall's single argument."""
import os
from pathlib import Path
import hashlib
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class HostGiftAttachmentSource(unittest.TestCase):
    def test_both_original_host_call_sites_pass_seven_attachment_arguments(self):
        root=Path(os.environ['PETZ_GAME_DIR'])
        md=Cs(CS_ARCH_X86,CS_MODE_32)
        for filename,rva,size,digest,pushes in [
            ('Wild West.env',0x63b6,45,'a9f80f06858cb3e7688f22f88f8f91c11269642d161dac6c8b0fefb8b7057c17',['0','1','0','-1','0','3','eax','eax']),
            ('Circus.env',0x4158,29,'aaba5a13fd3b1639702a255c73d64a9959954e48fec2f70e5dc738867da2d967',['ebx','1','ebx','-1','ebx','3','eax','esi']),
        ]:
            with self.subTest(module=filename):
                pe=pefile.PE(str(root/'Resource/Area'/filename))
                raw=pe.get_data(rva,size)
                self.assertEqual(hashlib.sha256(raw).hexdigest(),digest)
                instructions=list(md.disasm(raw,0x10000000+rva))
                self.assertEqual([i.op_str for i in instructions if i.mnemonic=='push'],pushes)
                self.assertEqual([i.op_str.split(' + ')[1] for i in instructions if i.mnemonic=='call'],['0xe8]','0x394]'])
        # Circus EBX is the original zero value, retained across the gift path.
        circus=pefile.PE(str(root/'Resource/Area/Circus.env'))
        self.assertIn(b'\x33\xdb',circus.get_data(0x4000,0x158))

    def test_actual_ball_lookup_consumes_one_and_attachment_consumes_seven(self):
        pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        md=Cs(CS_ARCH_X86,CS_MODE_32)
        for root in (0x5b88c0,0x5b7e28,0x5b92d8):
            self.assertEqual(struct.unpack('<I',pe.get_data(root-0x400000+0xe8,4))[0],0x57d6d0)
            self.assertEqual(struct.unpack('<I',pe.get_data(root-0x400000+0x394,4))[0],0x4b6c90)
        ball=list(md.disasm(pe.get_data(0x17d6d0,42),0x57d6d0))
        self.assertEqual([(i.address,i.op_str) for i in ball if i.mnemonic=='ret'],[(0x57d6e9,'4'),(0x57d6f7,'4')])
        attach=pe.get_data(0xb6c90,578)
        self.assertEqual(hashlib.sha256(attach).hexdigest(),'735d87e201f2b3474c363ed74edbf07ac9794527c8cf7f4951f51d0f8a97cc16')
        self.assertEqual([(i.address,i.op_str) for i in md.disasm(attach,0x4b6c90) if i.mnemonic=='ret'],[(0x4b6eba,'0x1c'),(0x4b6ecf,'0x1c')])


if __name__=='__main__':unittest.main()
