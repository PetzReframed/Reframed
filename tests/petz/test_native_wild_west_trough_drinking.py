"""Original trough RTTI and the Pet State37 drink-interface call chain."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

class WildWestTroughDrinkingSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        game=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
        if not (game/'Resource/Area/Wild West.env').is_file():
            raise unittest.SkipTest('Original game files required')
        cls.pe=pefile.PE(str(game/'Resource/Area/Wild West.env'))
        cls.exe=pefile.PE(str(game/'Petz 5.exe'))
        cls.md=Cs(CS_ARCH_X86,CS_MODE_32)

    def test_actual_trough_has_drinkable_at_3c60_and_no_bowl_base(self):
        p=self.pe;base=p.OPTIONAL_HEADER.ImageBase
        u=lambda r:struct.unpack('<I',p.get_data(r,4))[0]
        locator=u(0x9a64-4)-base;hierarchy=u(locator+16)-base
        count=u(hierarchy+8);rows=u(hierarchy+12)-base
        self.assertEqual(count,14)
        classes={}
        for i in range(count):
            desc=u(rows+4*i)-base
            typeptr,_,offset,pdisp,vdisp,_flags=struct.unpack('<6I',p.get_data(desc,24))
            classes[p.get_string_at_rva(typeptr-base+8)]=(offset,pdisp,vdisp)
        self.assertEqual(classes[b'.?AVSpriteDrinkable@@'],(0x3c60,0xffffffff,0))
        self.assertEqual(classes[b'.?AVAlpoSprite@@'],(0,0xffffffff,0))
        self.assertNotIn(b'.?AVSprite_Bowl@@',classes)
        self.assertEqual(u(u(0x9a14-4)-base+4),0x3c60)
        self.assertEqual([u(0x9a14+i) for i in [0,4]],[base+0x1be0,base+0x1bc0])

    def test_original_drink_methods_and_inherited_adjectives(self):
        p=self.pe;u=lambda r:struct.unpack('<I',p.get_data(r,4))[0]
        exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        imports={e.address:exports[e.ordinal] for d in p.DIRECTORY_ENTRY_IMPORT for e in d.imports if e.ordinal is not None}
        thunk=u(0x9a64+0x18c);raw=p.get_data(thunk-0x10000000,6)
        self.assertEqual(raw[:2],b'\xff\x25')
        target=imports[struct.unpack('<I',raw[2:])[0]]
        self.assertEqual(self.exe.get_data(target-0x400000,11),bytes.fromhex('8b4424048b8481c43a0000c2')[:11])
        for r,n,digest in [(0x1bc0,25,'84cf34daffc63bec3710fcda74f0839077bd6ac86ea0cac2fdf90272c19b8696'),(0x1be0,136,'501f6c06865a7c60f705b9bf573b106ff69ca2569dc61f82c1bb5356708ae5e6')]:
            self.assertEqual(hashlib.sha256(p.get_data(r,n)).hexdigest(),digest)

    def test_original_state37_cast_and_member_virtual_order(self):
        raw=self.exe.get_data(0xfe020,0x516)
        self.assertEqual(hashlib.sha256(raw).hexdigest(),'75a3ac904e260c77ee9a1312b62767d4868b53f8a7aa6b871ef7975918e5860d')
        body=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(raw,0x4fe020)]
        self.assertEqual(body.count('push 0x6462e8'),2)
        sip=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0xfe2e7,0x46),0x4fe2e7)]
        calls=[x for x in sip if x.startswith('call ')]
        self.assertEqual(calls[:3],['call 0x59430c','call dword ptr [eax]','call dword ptr [edx + 4]'])
        self.assertIn('mov byte ptr [esi + 0x3e35], bl',sip)
