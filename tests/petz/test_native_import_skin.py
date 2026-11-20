"""Original Select Skinz command/dialog and live Case skin replacement evidence."""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


class NativeImportSkinSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path=Path(os.environ.get('PETZ_GAME_DIR','D:/Others/Petz 5'))/'Petz 5.exe'
        if not path.exists():raise unittest.SkipTest('Original Petz 5 executable required')
        cls.pe=pefile.PE(str(path))
        cls.md=Cs(CS_ARCH_X86,CS_MODE_32)

    def read(self,address,length):
        return self.pe.get_data(address-0x400000,length)

    def asm(self,start,end):
        return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(self.read(start,end-start),start)}

    def test_complete_bodies(self):
        # Half-open ranges: the dialog's final RET is at40a42b, not42a.
        for start,end,digest in [
            (0x40a2a0,0x40a42c,'e0d555e74fd5bc7eec9b879ab3f7cb0f391c1f94b7c81621cbb1b130288660a9'),
            (0x4e1180,0x4e132c,'2e9ecf129b0246d4a400d52f1cf52f9e6b92f8945508a6c6fe48c57c2211a3c6'),
        ]:
            self.assertEqual(hashlib.sha256(self.read(start,end-start)).hexdigest(),digest)
            last=list(self.md.disasm(self.read(start,end-start),start))[-1]
            self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,end)

    def test_command20114_routes_through_index15(self):
        command=20114
        self.assertEqual(command,0x4e92)
        self.assertEqual(self.read(0x404e84+command-0x4e2a,1),b'\x0f')
        self.assertEqual(struct.unpack('<I',self.read(0x404e40+15*4,4))[0],0x404aef)
        self.assertEqual(self.asm(0x404aef,0x404af4)[0x404aef],('call','0x40a2a0'))

    def test_dialog_filter_initial_directory_flags_and_cancel(self):
        self.assertEqual(self.read(0x63b490,24),b'24-bit BMP Files\0*.BMP\0\0')
        self.assertEqual(self.read(0x63b488,8),b'\\Skinz\\\0')
        asm=self.asm(0x40a2a0,0x40a42c)
        for address,instruction in {
            0x40a2dc:('mov','dword ptr [esp + 0x20], 0x4c'),
            0x40a2ec:('mov','dword ptr [esp + 0x40], 0x104'),
            0x40a2f4:('mov','dword ptr [esp + 0x2c], 0x63b490'),
            0x40a2fc:('mov','dword ptr [esp + 0x38], 1'),
            0x40a30c:('call','0x4783f0'),
            0x40a316:('add','edi, 0x38'),
            0x40a34b:('mov','dword ptr [esp + 0x54], 0x1800'),
            0x40a37a:('call','0x594676'),
            0x40a37f:('cmp','eax, 1'),
            0x40a382:('jne','0x40a40e'),
            0x40a40e:('call','0x594670'),
        }.items():self.assertEqual(asm[address],instruction)
        imports={i.address:i.name for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
        self.assertEqual(imports[0x5a7638],b'GetOpenFileNameA')
        self.assertEqual(imports[0x5a7634],b'CommDlgExtendedError')
        self.assertEqual(self.read(0x594676,6),bytes.fromhex('ff2538765a00'))
        self.assertEqual(self.read(0x594670,6),bytes.fromhex('ff2534765a00'))

    def test_actual_case_reference_and_invalid_skin_message(self):
        asm=self.asm(0x40a388,0x40a413)
        for address,instruction in {
            0x40a38d:('call','0x4e0950'),
            0x40a395:('mov','eax, dword ptr [eax + 0xc]'),
            0x40a398:('lea','ecx, [esp + 0x170]'),
            0x40a3a0:('mov','ecx, eax'),
            0x40a3a9:('call','0x4e1180'),
            0x40a3b6:('test','al, al'),
            0x40a3b8:('sete','al'),
            0x40a3e7:('push','0x200'),
            0x40a3ed:('push','0x20a4'),
            0x40a3f2:('call','0x441950'),
            0x40a401:('push','0x30'),
            0x40a406:('call','dword ptr [0x5a7520]'),
        }.items():self.assertEqual(asm[address],instruction)

    def test_automatic_offsets_exclude_four_saved_registers(self):
        asm=self.asm(0x40a2a0,0x40a42c)
        self.assertEqual(asm[0x40a2b5],('sub','esp, 0x464'))
        self.assertEqual([asm[a] for a in [0x40a2bb,0x40a2bc,0x40a2bd,0x40a2be]],
                         [('push','ebx'),('push','ebp'),('push','esi'),('push','edi')])
        self.assertEqual(asm[0x40a388],('lea','edx, [esp + 0x10]'))
        self.assertEqual(asm[0x40a321],('lea','edx, [esp + 0x6c]'))
        self.assertEqual(asm[0x40a398],('lea','ecx, [esp + 0x170]'))
        self.assertEqual(asm[0x40a3e0],('lea','eax, [esp + 0x274]'))
        # Raw local frame begins above the16 bytes of pushed register values.
        self.assertEqual([offset-16 for offset in [0x10,0x20,0x6c,0x170,0x274]],
                         [0,0x10,0x5c,0x160,0x264])
        self.assertEqual(0x264+0x200,0x464)

    def test_case_replaces_only_after_success_then_keeps_size_and_centre(self):
        names=struct.unpack('<3I',self.read(0x64a88c,12))
        self.assertEqual([self.pe.get_string_at_rva(a-0x400000) for a in names],[b'SizeAA',b'SizeBA',b'SizeCA'])
        asm=self.asm(0x4e1180,0x4e132c)
        for address,instruction in {
            0x4e119e:('push','0x150'), 0x4e11bc:('call','0x434980'),
            0x4e11d6:('call','0x438790'), 0x4e11dd:('jne','0x4e11f2'),
            0x4e11e9:('call','dword ptr [eax]'), 0x4e11eb:('xor','al, al'),
            0x4e11f2:('mov','ecx, dword ptr [ebp + 0x3c24]'),
            0x4e120d:('mov','dword ptr [ebp + 0x3c24], esi'),
            0x4e1213:('lea','edx, [ebp + 0x3e48]'),
            0x4e1250:('mov','ecx, dword ptr [ebp + 0x3c60]'),
            0x4e125c:('mov','byte ptr [ebp + 0x3e3a], bl'),
            0x4e1262:('mov','byte ptr [ebp + 0x3e3b], bl'),
            0x4e1268:('mov','byte ptr [ebp + 0x3e3c], bl'),
            0x4e126e:('mov','esi, dword ptr [ecx*4 + 0x64a88c]'),
            0x4e1278:('call','0x435010'), 0x4e1280:('jl','0x4e1292'),
            0x4e1285:('call','0x435010'), 0x4e128d:('call','0x434fe0'),
            0x4e129e:('call','0x4391e0'), 0x4e12ad:('call','dword ptr [eax + 0x34]'),
            0x4e1308:('call','dword ptr [eax + 0x2c]'),
            0x4e1312:('call','dword ptr [edx + 0x4c]'), 0x4e1315:('mov','al, 1'),
        }.items():self.assertEqual(asm[address],instruction)


if __name__=='__main__':unittest.main()
