"""Read-only Editor cleanup body and complete inherited exit/string helpers."""
from hashlib import sha256
from pathlib import Path
import os
import struct
import unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class EditorAreaExitEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root=Path(os.environ['PETZ_GAME_DIR'])
        cls.module=pefile.PE(str(root/'Resource/Area/Editor.env'))
        cls.exe=pefile.PE(str(root/'Petz 5.exe'))
        cls.md=Cs(CS_ARCH_X86,CS_MODE_32)

    def asm(self,pe,rva,n,base):
        return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(pe.get_data(rva,n),base+rva)}

    def test_complete_bodies_and_exit_tables(self):
        for p,a,n,digest in [
            (self.module,0xc730,352,'221e837fe9af53b9c5962b48fa08613c7c16ab04fd6784691063ed20142c9918'),
            (self.exe,0x91360,169,'f5e849f7220091f5dfe0a4c223f9221cf3bf34a455f6153026d9f697dd283431'),
            (self.exe,0x696f0,18,'8687196f0804d5b2f81a7b37edd1eb5d468ca6b269a4b26cead47a5fdf49c909'),
            (self.exe,0xb0d50,23,'5d4d5cb89ae4df91c2bf73718a9423758eb0a851f74096777c5e80c3a34aca6d'),
            (self.exe,0x78120,40,'4edfbfb3ad302cdffa8da0a5f09e1231ff3dafc906a70baf79ff3327b07c9aae')]:
            self.assertEqual(sha256(p.get_data(a,n)).hexdigest(),digest)
        self.assertEqual(struct.unpack('<I',self.module.get_data(0x202dc+0x90,4))[0],0x1000c730)
        self.assertEqual(struct.unpack('<I',self.module.get_data(0x202dc+0x7c,4))[0],0x1001a864)
        self.assertEqual(self.module.get_data(0x1a864,6),bytes.fromhex('ff2564d60110'))
        self.assertEqual(struct.unpack('<I',self.module.get_data(0x24164,4))[0],0x1002434c)
        self.assertEqual(self.module.get_data(0x2434c,22),b'Playscene Editor Name\0')
        self.assertEqual(self.module.get_data(0x24f50,1),b'\0')

    def test_cleanup_order_live_reloads_and_reentrancy_flag(self):
        body=self.asm(self.module,0xc730,352,0x10000000)
        for address,op in {
            0x1000c747:('call','0x1000c890'),0x1000c777:('mov','edi, dword ptr [0x1001d70c]'),
            0x1000c78b:('mov','eax, dword ptr [esi + 0xf60]'),0x1000c79d:('call','edi'),
            0x1000c7e3:('mov','byte ptr [esi + 0xf28], 1'),0x1000c7f1:('mov','byte ptr [esi + 0xf28], bl'),
            0x1000c808:('call','dword ptr [0x1001d770]'),0x1000c82c:('call','0x1000ca80'),
            0x1000c850:('mov','edi, dword ptr [0x1001d730]'),0x1000c859:('mov','ecx, dword ptr [edx + 8]'),
            0x1000c85e:('mov','eax, dword ptr [0x1001d700]'),0x1000c866:('mov','ecx, dword ptr [ecx + 0xc]'),
            0x1000c86b:('mov','edx, dword ptr [0x1001d700]'),0x1000c874:('mov','ecx, dword ptr [eax + 4]'),
            0x1000c87b:('call','0x1000bc20'),0x1000c887:('mov','byte ptr [eax + 0x2e], bl')}.items():self.assertEqual(body[address],op)

    def test_string_allocation_capture_and_hicolor_store_width(self):
        body=self.asm(self.exe,0x91360,169,0x400000)
        for address,op in {0x491367:('mov','esi, dword ptr [0x5a75e0]'),0x491378:('call','esi'),0x491385:('call','esi'),0x491392:('call','0x463ff0'),0x4913b2:('call','0x463ff0'),0x4913e8:('call','0x463fe0'),0x4913f9:('call','0x463fe0')}.items():self.assertEqual(body[address],op)
        color=self.asm(self.exe,0x696f0,18,0x400000)
        self.assertEqual(color[0x4696f4],('and','eax, 0xff'))
        self.assertEqual(color[0x4696f9],('mov','dword ptr [ecx + 0xa8], eax'))


if __name__=='__main__':unittest.main()
