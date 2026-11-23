"""Original Wicker Basket overrides and its differences from Nest Bed."""
import hashlib
import json
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file

ROOT = Path(__file__).resolve().parents[2]
SOURCE = game_file('Resource/Toyz/Wicker Basket.toy')
SHA = '75107ff500c637bf03c7632e656cdd8af6ec2d633fed4e17f90b676028e74b9b'
BODIES = [(0x1110,125,'22fe3983d30006a8cc1f6668ffed67d1c5c9b4f856adebe35475a978167a4594'),
          (0x1190,163,'8fd235e81492cb0b771e36ad5acfeaa4dd86676c4495e2ad14452bfc6cef1416'),
          (0x1240,44,'d094397ad0ffa68e3ccb4e1a0915d48b7bcc4a8592702ce89c6763bf8d99a95b'),
          (0x1270,261,'e77e63f119a09cc6364ff35ada7b734be088e8fa1d8fc0a319fb89cfb03a162a'),
          (0x1390,32,'d889c5fd845a5a20e31ada9786a0001c43c98120f46c97a1d0d4f0f167fe0910'),
          (0x13b0,43,'e237d39b09970bb55ed28bc17b717c0a3931d661ad2dfd8ee509992001a17fbd'),
          (0x13e0,148,'d4b5a7ae9fafddebdd092701f2b10c408f28eec9b9655ddd9921724fad2330be'),
          (0x1480,33,'a9a5f45fe35555f79de10722f568af48b54a8eb9b3dadec84fd1dde9c87b6ecb')]

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class WickerBasketSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(data=SOURCE.read_bytes())
        cls.exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        exports = {e.ordinal:e.address+0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {i.address:exports.get(i.ordinal) for d in cls.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.ordinal}

    def slot(self, table, offset):
        target = struct.unpack('<I',self.pe.get_data(table+offset,4))[0]
        code = self.pe.get_data(target-0x10000000,6)
        return self.imports[struct.unpack('<I',code[2:])[0]] if code[:2]==b'\xff\x25' else target

    def test_complete_owned_bodies_and_original_factory(self):
        self.assertEqual(hashlib.sha256(SOURCE.read_bytes()).hexdigest(),SHA)
        self.assertEqual(hashlib.sha256(self.exe.__data__).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        for rva,size,digest in BODIES:
            self.assertEqual(hashlib.sha256(self.pe.get_data(rva,size)).hexdigest(),digest,hex(rva))
        self.assertEqual(self.pe.get_data(0x1297,5),bytes.fromhex('68843c0000'))
        self.assertEqual(struct.unpack('<2i',self.pe.get_data(0x27a8,8)),(-0x130,0x3c78-0x130))
        self.assertEqual(struct.unpack('<2i',self.pe.get_data(0x27a0,8)),(-4,0x3c78-0x3434))
        self.assertEqual(self.imports[0x10002364],0x4931e0)

    def test_every_root_and_host_slot_has_only_three_module_overrides(self):
        own={0:0x100013b0,0x2a8:0x10001190,0x2e4:0x10001110}
        for offset in range(0,0x2f4,4):
            expected=own.get(offset,struct.unpack('<I',self.exe.get_data(0x5abcd0-0x400000+offset,4))[0])
            self.assertEqual(self.slot(0x24ac,offset),expected,hex(offset))
        for offset in range(4,0x30,4):
            self.assertEqual(self.slot(0x2478,offset),struct.unpack('<I',self.exe.get_data(0x5abc9c-0x400000+offset,4))[0])
        self.assertEqual(self.slot(0x24ac,0x40),0x4a82b0)
        self.assertEqual(self.slot(0x24ac,0x2e0),0x4eb900)

    def test_brush_added_predicate_uses_inherited_deleted_byte_and_adjective(self):
        # Both canonical Basket roots retain the EXE getters; no color shortcut.
        nest=pefile.PE(data=(SOURCE.parent / 'Nest Bed.toy').read_bytes())
        exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        imports={i.address:exports.get(i.ordinal) for d in nest.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.ordinal}
        for offset,target in [(0x68,0x420c90),(0x18c,0x4206c0)]:
            self.assertEqual(self.slot(0x24ac,offset),target)
            self.assertEqual(self.exe.get_dword_at_rva(0x1abcd0+offset),target)
            pointer=nest.get_dword_at_rva(0x24fc+offset);thunk=nest.get_data(pointer-0x10000000,6)
            self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',thunk[2:])[0]],target)
        self.assertEqual(self.exe.get_data(0x20c90,7),bytes.fromhex('8a81c8010000c3'))
        self.assertEqual(self.exe.get_data(0x206c0,14),bytes.fromhex('8b4424048b8481c43a0000c20400'))
        md=Cs(CS_ARCH_X86,CS_MODE_32)
        asm=lambda pe,address,size,base:{i.address:(i.mnemonic,i.op_str) for i in md.disasm(pe.get_data(address-base,size),address)}
        properties=asm(self.pe,0x10001110,125,0x10000000)
        for address in [0x1000111d,0x1000111f]:self.assertEqual(properties[address],('push','2'))
        self.assertEqual(properties[0x10001121],('call','dword ptr [eax + 0x190]'))
        added=asm(self.exe,0x49dc10,0x1b6,0x400000)
        for address,expected in [(0x49dc97,('push','0x14')),(0x49dc99,('push','esi')),(0x49dc9a,('push','2')),(0x49dcb1,('call','0x49dea0')),(0x49dd85,('je','0x49ddb1')),(0x49dda2,('call','dword ptr [edx + 0x2ec]'))]:self.assertEqual(added[address],expected)
        predicate=asm(self.exe,0x4ca170,0x8f,0x400000)
        self.assertEqual(predicate[0x4ca189],('call','dword ptr [edx + 0x68]'))
        self.assertEqual(predicate[0x4ca18e],('jne','0x4ca1d7'))
        compare=asm(self.exe,0x4ca4b0,0x50,0x400000)
        self.assertEqual(compare[0x4ca4e7],('call','dword ptr [edi + 0x18c]'))
        self.assertEqual(self.slot(0x24ac,0x2ec),0x4932b0)
        self.assertEqual(self.exe.get_data(0x932b0,6),bytes.fromhex('b802000000c3'))

    def test_foley_preserves_captured_root_and_separate_result_buffers(self):
        md=Cs(CS_ARCH_X86,CS_MODE_32)
        code=[f'{i.mnemonic} {i.op_str}' for i in md.disasm(self.pe.get_data(0x1190,163),0x10001190)]
        self.assertEqual(code[0],'sub esp, 0x28')
        self.assertEqual(code.count('mov edi, dword ptr [esi]'),2)
        self.assertEqual(code.count('call dword ptr [edi + 0x2a4]'),2)
        self.assertIn('lea edx, [esp + 0x1c]',code)
        self.assertIn('lea eax, [esp + 0x30]',code)

    def test_original_host_rtti_has_no_area_base(self):
        word=lambda rva:struct.unpack('<I',self.pe.get_data(rva,4))[0]
        locator=word(0x24ac-4)-0x10000000
        hierarchy=word(locator+16)-0x10000000
        array=word(hierarchy+12)-0x10000000
        names=[]
        for index in range(word(hierarchy+8)):
            base=word(array+4*index)-0x10000000
            descriptor=word(base)-0x10000000
            names.append(self.pe.get_string_at_rva(descriptor+8).decode())
        self.assertEqual(names,['.?AVSprite_Bask_X1@@','.?AVSprite_Bask@@','.?AVToySprite@@',
            '.?AVAlpoSprite@@','.?AVScriptSprite@@','.?AVXSprite@@','.?AVXSound@@',
            '.?AVXDownload@@','.?AVXSmartObject@@','.?AVXDLink@@','.?AVHost@@',
            '.?AVXSmartObject@@','.?AVXDLink@@','.?AVBannerAble@@'])

    def test_candidate_preserves_all_original_resources(self):
        row=json.loads((ROOT/'tests/petz/fixtures/wicker-basket-candidate/inventory.json').read_bytes())[0]
        self.assertEqual(row['sha256'],SHA)
        pe=PeFile(SOURCE)
        self.assertEqual(len(row['resources']),len(pe.resources))
        self.assertEqual(len(row['resources']),12)
        self.assertEqual(sum(r['size'] for r in row['resources']),866736)
        for item in row['resources']:
            self.assertEqual(hashlib.sha256(pe.get(item['type'],item['name'])).hexdigest(),item['sha256'])

if __name__=='__main__':
    unittest.main()
