"""Original Editor object-state/selection bodies and their exact native children."""
from hashlib import sha256
from pathlib import Path
import os
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class EditorObjectStateEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root=Path(os.environ['PETZ_GAME_DIR'])
        cls.module=pefile.PE(str(root/'Resource/Area/Editor.env'))
        cls.exe=pefile.PE(str(root/'Petz 5.exe'))
        cls.md=Cs(CS_ARCH_X86,CS_MODE_32)

    def asm(self,rva,n):
        return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.module.get_data(rva,n),0x10000000+rva)}

    def test_complete_native_bodies(self):
        for pe,rva,size,digest in [
            (self.module,0xc890,240,'3955fe964425380b18e1c91ddcb33eaf8c70665ea747b58d75c4723f2001c292'),
            (self.module,0xc980,242,'16d59a7538916c61cccb4fe379468606944a74f3b5485a6ce654114c1f13c32e'),
            (self.module,0x11680,197,'53907b7499246e9e359d63793a9f59b81a85ad543e91b295201496b108e1e893'),
            (self.module,0x14b0,46,'99570ec9e4dcaa8ec0bb2c9be41597a1a0fd17f9a2d96ce0098fdbea2c17db7d'),
            (self.module,0x14e0,14,'9486fdce64d3d2a0a69ffbdc2a97f6dc36e1d3f40a55418832dc3a8e035ca41a'),
            (self.exe,0x910a0,134,'2376d7683815ab53050418ad8b6c4c73a781fc4d0177ea1ec78494d9159b5071'),
            (self.exe,0x78060,39,'fef356b83259cb269fd0f8999fd5099ab0643a78203522021cc243f2d8e397c0'),
            (self.exe,0x78090,22,'76724ff83a6c51a1d62f1a4140d0fe53b2ad28d3d46656bcaae3d467f6315d55'),
            (self.exe,0xa6de0,17,'4c2941708495491f9738111769cfe47767dcd63726bf3e428d5f6c7a20ee147c')]:
            self.assertEqual(sha256(pe.get_data(rva,size)).hexdigest(),digest,hex(rva))

    def test_exact_option_keys_and_asymmetric_pointer_capture(self):
        ptr=struct.unpack('<I',self.module.get_data(0x2416c,4))[0]
        self.assertEqual(ptr,0x1002431c)
        self.assertEqual(self.module.get_data(ptr-0x10000000,16),b'Playscene State\0')
        self.assertEqual(self.module.get_data(0x24c58,12).split(b'\0')[0],b'%s_%s_%d_%d')
        save=self.asm(0xc890,240);restore=self.asm(0xc980,242)
        for address,op in {0x1000c8df:('mov','ebp, dword ptr [0x1001d744]'),0x1000c917:('call','ebp'),0x1000c919:('mov','edx, dword ptr [esi + 0xd30]'),0x1000c935:('test','eax, eax'),0x1000c948:('mov','eax, dword ptr [esi + 0xd34]')}.items():self.assertEqual(save[address],op)
        for address,op in {0x1000c9d7:('add','esi, 0x3cc8'),0x1000ca01:('call','ebp'),0x1000ca1f:('mov','eax, dword ptr [esi]'),0x1000ca21:('mov','ecx, dword ptr [eax + 0x3c8c]'),0x1000ca27:('dec','ecx'),0x1000ca28:('mov','dword ptr [eax + 0x3c94], ecx'),0x1000ca2e:('mov','esi, dword ptr [esi]'),0x1000ca34:('call','dword ptr [edx + 0x2e0]')}.items():self.assertEqual(restore[address],op)

    def test_selection_live_mode_and_outline_show_hide_imports(self):
        selection=self.asm(0x11680,197)
        for address,op in {0x10011691:('cmp','eax, 2'),0x10011699:('call','dword ptr [eax + 0x2ec]'),0x100116a3:('call','dword ptr [edx + 0x2f0]'),0x1001170a:('cmp','ebp, dword ptr [ebx + 0xdd4]'),0x1001172e:('mov','eax, dword ptr [esi + 4]'),0x10011737:('cmp','ebp, 0x15')}.items():self.assertEqual(selection[address],op)
        for table in [0x1d950,0x1dce0]:
            self.assertEqual(struct.unpack('<II',self.module.get_data(table+0x2ec,8)),(0x100014b0,0x100014e0))
        self.assertEqual(self.asm(0x14b0,46)[0x100014bc],('call','dword ptr [0x1001d4cc]'))
        self.assertEqual(self.asm(0x14e0,14)[0x100014e7],('call','dword ptr [0x1001d4d4]'))


if __name__=='__main__':unittest.main()
