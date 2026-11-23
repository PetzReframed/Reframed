"""Original Desert Tortoise state, ownership and candidate-query evidence."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class DesertTortoiseEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw=(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Desert Tortoise.toy').read_bytes()
        assert hashlib.sha256(raw).hexdigest()=='f591b4f364b479cc772f50944e544df02862b57f5088dfd40c266ac27b9688de'
        cls.pe=pefile.PE(data=raw)
        cls.md=Cs(CS_ARCH_X86,CS_MODE_32)

    def asm(self,address,size):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(address,size),0x10000000+address)]

    def test_complete_original_bodies(self):
        for address,size,digest in [
            (0x1150,278,'14a33462890436de866043b6e46c769fde83a97ef8e3e28a654c00e0531a4ec7'),
            (0x1270,3,'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),
            (0x12b0,247,'faf20a5ab62523749fa86616ce038023f9ab6e0ee4dd10db23a7e7acd6731b3c'),
            (0x13b0,138,'1b7023af0edbb5e3793c2f59582e1dcef1732dd5934d5d4155b4ce459b165518'),
            (0x1460,170,'ae145d1f81e0974ddff1d859ceea7a9703373e963be28d3cab019c432ec93581'),
            (0x1510,637,'71e3457a84370b61b5ef3e4e06c0608f86fc6d7f3ebbf36fe4896e5e66873306'),
            (0x1790,65,'8e9e3ad3f7096454dd93a4378701516fc43631b47ada4531d93e740feed79ce8'),
            (0x17e0,804,'d018aff016267df74b9ec2c3a55b3231b8bdddab56f4743d72d7f05c71ba22fc'), # Includes seven-entry state jump table.
            (0x1b10,733,'545eae58f3ef2af96d0cc64296314926a60c14f81999aee3cdc881a38dedf69c'),
            (0x1df0,87,'0b2a7ee77361eec78f030b1d6bf64b7664fa2b7d965f4faf23172f8a99437dc5'),
            (0x1e50,29,'beb68b07c04215efc38d5f9e2b7321a89383b1ef87b4360c4da33c39e9301340'),
            (0x1e70,35,'bc2507a9bebd298a457ef17dcb600e00991c9b6465386702096bc8222a669c7c'),
        ]:
            self.assertEqual(hashlib.sha256(self.pe.get_data(address,size)).hexdigest(),digest,hex(address))

    def test_two_owned_films_and_main_alias_are_not_three_allocations(self):
        code=self.asm(0x1510,637)
        self.assertEqual(code.count('push 0x150'),2)
        self.assertIn('mov dword ptr [esi + 0x3c80], eax',code)
        self.assertIn('mov dword ptr [esi + 0x3c84], ecx',code)
        self.assertLess(code.index('mov dword ptr [esi + 0x3c24], ecx'),code.index('call dword ptr [edx + 0x2b8]'))
        code=self.asm(0x12b0,247)
        self.assertLess(code.index('mov dword ptr [esi + 0x3c24], edi'),code.index('mov ecx, dword ptr [esi + 0x3c80]'))
        self.assertLess(code.index('mov ecx, dword ptr [esi + 0x3c80]'),code.index('mov ecx, dword ptr [esi + 0x3c84]'))
        self.assertIn('mov dword ptr [esp + 8], esi',code)
        self.assertIn('mov dword ptr [esp + 0x14], 1',code)
        self.assertIn('mov dword ptr [esp + 0x14], 0xffffffff',code)

    def test_all_seven_native_state_cases_and_screen_boundary(self):
        self.assertEqual(struct.unpack('<7I',self.pe.get_data(0x1ae8,28)),tuple(0x10000000+n for n in [0x1a68,0x1a45,0x18c1,0x196a,0x1a3e,0x1921,0x1ab6]))
        code=self.asm(0x17e0,774)
        for line in ['sub esp, 0x20','cmp eax, 6','jg 0x10001864','call dword ptr [eax + 0x6c]','cmp dword ptr [esi + 0x3c68], ebx','call dword ptr [eax + 0x21c]','cmp dword ptr [esi + 0x3c10], 1','mov byte ptr [esi + 0x3669], bl']:
            self.assertIn(line,code)
        for address,name in [(0x561c,b'Out'),(0x5620,b'Stand'),(0x5628,b'In'),(0x562c,b'ToWalk'),(0x5634,b'Look'),(0x563c,b'Walk'),(0x5644,b'WalkToStand')]:
            self.assertEqual(self.pe.get_data(address,len(name)+1),name+b'\0')

    def test_host_query_precedes_pet_overlap_mouse_click_and_state_transition(self):
        code=self.asm(0x1b10,733)
        for line in ['sub esp, 0x20','call dword ptr [0x100033c8]','mov eax, dword ptr [ecx + 0x10]','call 0x10002030','call dword ptr [eax + 0x10]','call dword ptr [eax + 0x28]','call dword ptr [0x100033b8]','call 0x100017e0','call dword ptr [eax + 0x1f8]']:
            self.assertIn(line,code)
        self.assertLess(code.index('call dword ptr [0x100033c8]'),code.index('call 0x10002030'))
        self.assertLess(code.index('call 0x10002030'),code.index('call dword ptr [eax + 0x10]'))
        self.assertIn('lea ebp, [ecx + ebx*4]',code) # Captured vector-cell address across own rectangle callback.
        self.assertIn('mov ecx, dword ptr [ebp]',code)
        self.assertIn('cmp dword ptr [esi + 0x83c], 2',code)

    def test_grab_and_drop_state_write_order(self):
        grab=self.asm(0x1e70,35)
        self.assertLess(grab.index('mov byte ptr [esi + 0x3669], 1'),grab.index('call dword ptr [0x100033d0]'))
        self.assertGreater(grab.index('mov dword ptr [esi + 0x3c6c], 7'),grab.index('call dword ptr [0x100033d0]'))
        drop=self.asm(0x1e50,29)
        self.assertLess(drop.index('mov dword ptr [ecx + 0x3c6c], 6'),drop.index('call dword ptr [0x100033cc]'))


    def test_hide_reset_capture_and_exception_cleanup_are_branch_specific(self):
        hide=self.asm(0x1df0,87)
        self.assertLess(hide.index('call dword ptr [edx + 0x280]'),hide.index('call dword ptr [0x100033a4]'))
        state=self.asm(0x17e0,774)
        self.assertIn('mov edi, dword ptr [0x100033a4]',state)
        self.assertEqual(state.count('call edi'),2)
        self.assertEqual(struct.unpack('<4I',self.pe.get_data(0x3bc8,16)),(0xffffffff,0x10002b30,0,0x10002b38))
        self.assertIn('jmp 0x10002010',self.asm(0x2b30,8))
        cleanup=self.asm(0x2010,27)
        self.assertLess(cleanup.index('call dword ptr [0x10003354]'),cleanup.index('mov dword ptr [esi], 0'))
        self.assertNotIn('mov dword ptr [esi], 0',self.asm(0x1cf5,45))
        # Constructor EH frees only the pending strip, never the prior published strip.
        self.assertEqual(struct.unpack('<4I',self.pe.get_data(0x3b98,16)),(0xffffffff,0x10002b00,0xffffffff,0x10002b0e))
        # Film deletion failure unwinds Toy; subsequent Toy cleanup failure unwinds Alpo.
        self.assertEqual(struct.unpack('<4I',self.pe.get_data(0x3b40,16)),(0xffffffff,0x10002ac0,0xffffffff,0x10002ac9))


if __name__=='__main__':
    unittest.main()
