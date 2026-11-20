from hashlib import sha256
import os
from pathlib import Path
import unittest
from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for native evidence')
class NativePetDestructionTests(unittest.TestCase):
    def test_complete_queued_event_scalar_wrapper_and_binding(self):
        import struct, capstone
        pe=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
        at=pe.rva_offset(0xcfc70,30);body=pe.data[at:at+30]
        self.assertEqual(sha256(body).hexdigest(),'a47ef5840c85e7428eb4c1bce2aad2a63a1a2012420477ee6a6d8a87a6ba0300')
        at=pe.rva_offset(0x1be0c4,4);self.assertEqual(struct.unpack('<I',pe.data[at:at+4])[0],0x4cfc70)
        code={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(body,0x4cfc70)}
        for address,pair in [(0x4cfc73,('call','0x51aaf0')),(0x4cfc78,('test','byte ptr [esp + 8], 1')),(0x4cfc7d,('je','0x4cfc88')),(0x4cfc80,('call','0x463fe0')),(0x4cfc88,('mov','eax, esi'))]:self.assertEqual(code[address],pair)

    def test_complete_parent_and_scalar_body_and_exception_map(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        for address, size, digest in [
            (0x4d0220, 1496, '4ccdb5b72d81b665b7d19d4d8974bf5d9c828c84ec26c83195ee19c016d149cf'),
            (0x4cfea0, 39, 'eacfe6e5cb8f70efc29b319c22ecdedb9811cf7213d97d85a7776931059cf467'),
            (0x4eadc0, 39, 'e296884b86e760295aa0c8c7b43868b3ab9aed0d592bd9ababb9b7ffed00d617'),
            (0x5deba0, 200, 'fc36c48425ef49e497bcdc7dbbb6f9d00acb4bbfa8537dfb16d61b99d4e4304d'),
            (0x59aae0, 297, '8d8be46f6b94820baa25ef8ad94c2ce58821eb629b17ca5cbfc088280d790c45'),
        ]:
            offset = pe.rva_offset(address - 0x400000, size)
            self.assertEqual(sha256(pe.data[offset:offset + size]).hexdigest(), digest, hex(address))
        offset = pe.rva_offset(0x4e85f0 - 0x400000, 5)
        self.assertEqual(pe.data[offset:offset+5], bytes.fromhex('e9fbe5fbff'))

    def test_partner_word_lookup_captures_then_reloads_match(self):
        import capstone
        pe=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
        prefix=pe.rva_offset(0xd0242,0x38)
        first={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(pe.data[prefix:prefix+0x38],0x4d0242)}
        self.assertEqual(first[0x4d0242],('mov','eax, dword ptr [esi + 0x130]'));self.assertEqual(first[0x4d026c],('mov','ecx, dword ptr [eax + 4]'))
        offset=pe.rva_offset(0xd028c,0x45)
        code={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(pe.data[offset:offset+0x45],0x4d028c)}
        for address,pair in [(0x4d028c,('mov','di, word ptr [esi + 0x4902]')),(0x4d0299,('mov','edx, dword ptr [0x66a860]')),(0x4d02a5,('mov','ebx, dword ptr [0x66a85c]')),(0x4d02af,('cmp','word ptr [ebp + 0x3694], di')),(0x4d02c2,('mov','eax, dword ptr [ebx + eax*4]')),(0x4d02cf,('call','dword ptr [edx]'))]:self.assertEqual(code[address],pair)
