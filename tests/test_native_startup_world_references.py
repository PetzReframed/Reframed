"""Original cursor construction and startup relationship virtual evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original executable unavailable')
class NativeStartupWorldReferencesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        assert sha256(cls.pe.__data__).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
    def read(self, address, length):
        return self.pe.get_data(address - 0x400000, length)
    def test_complete_constructor_and_reference_bodies(self):
        for address, length, digest in [
            (0x4ba5c0, 201, '0f185f002ee1b2900248ce64889a7286a212ad4d6f6524f5274e1848cd69c0c8'),
            (0x4e0950, 107, '3b6ad8920bde6dc5616cb5434507ff883f09082819930b281101980b83347835'),
            (0x4b5910, 201, 'd2f69edd666cedf0144906daf2c92dcdcdb760e3382a17e4ca63df92deafac8a')]:
            self.assertEqual(sha256(self.read(address, length)).hexdigest(), digest)
        self.assertEqual(self.read(0x4ba5a0, 6).hex(), 'a138a36600c3')
        self.assertEqual(self.read(0x4ba690, 5).hex(), '66b86400c3')
        self.assertEqual(self.read(0x4e0f00, 5).hex(), '66b8c900c3')
        self.assertEqual(struct.unpack('<4i', self.read(0x5b67b0, 16)), (-4, 0x89c, -0x130, 0x3ba0))
    def test_held_and_selected_globals_are_reference_member_aliases(self):
        self.assertEqual(sha256(self.read(0x4a6640,128)).hexdigest(), '5745f50f5348dfcbe68e356d6b4ccb9e291148010448cc1bad6cb15d626b6e6e')
        for address,reference in [(0x4a6640,0x66a088),(0x4a6680,0x66a098)]:
            instructions=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(address,10),address))
            self.assertEqual([(i.mnemonic,i.op_str) for i in instructions],[('mov',f'ecx, {reference:#x}'),('call','0x4acbd0')])
        instructions=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x4acbd0,22),0x4acbd0))
        self.assertIn(('mov','dword ptr [eax + 0xc], 0'),[(i.mnemonic,i.op_str) for i in instructions])
    def test_shelf_and_case_constructor_exception_ownership(self):
        #Both functions have exactly one state. The shelf owns only its outer
        #temporary; the second temporary is owned only by its constructor.
        for info,unwind,funclet in [(0x5dd328,0x5dd348,0x5993c0),(0x5dfa28,0x5dfa48,0x59ba00)]:
            self.assertEqual(struct.unpack('<7I',self.read(info,28)),(0x19930520,1,unwind,0,0,0,0))
            self.assertEqual(struct.unpack('<iI',self.read(unwind,8)),(-1,funclet))
        self.assertEqual(self.read(0x5993c0,8).hex(),'8d4de4e92838f1ff')
        self.assertEqual(self.read(0x59ba00,8).hex(),'8b4d04e9e811f1ff')
        self.assertEqual(self.read(0x4b5938,8).hex(),'c744242800000000')
        self.assertEqual(self.read(0x4e0985,4).hex(),'894c2410')
        self.assertEqual(self.read(0x4acbf0,35).hex(),'8b4104c701ac765a003bc174158b51088950088b41088b5104895004894908894904c3')
        #Normal inlined retirement writes only two neighbors, preserving dead
        #reference storage; no base table store or self-link assignments.
        for address in [0x4b5990,0x4b59b8]:
            instructions=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(address,18),address))
            self.assertEqual([i.op_str for i in instructions if i.mnemonic=='mov' and i.op_str.startswith('dword ptr')],
                ['dword ptr [ecx + 8], edx','dword ptr [ecx + 4], edx'])

    def test_relationship_slots_and_case_reference_link(self):
        for table, identifier in [(0x5b64c8, 0x4ba690), (0x5ba5c8, 0x4e0f00)]:
            for offset, target in [(0x10, 0x4b2670), (0x188, identifier), (0x26c, 0x420b10)]:
                self.assertEqual(struct.unpack('<I', self.read(table + offset, 4))[0], target)
        self.assertEqual(self.read(0x4b2670, 3).hex(), '32c0c3')
        self.assertEqual(struct.unpack('<4I', self.read(0x5b1524, 16)), (0x406470, 0x403300, 0x4929b0, 0x4098f0))
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x4b5910, 201), 0x4b5910))
        self.assertEqual([i.op_str for i in instructions if i.mnemonic == 'call'], ['0x4e0950', '0x4e0950', '0x59430c'])
        for address, name in [(0x643c98, b'.?AVArea@@'), (0x63bf30, b'.?AVHost@@')]:
            self.assertEqual(self.read(address + 8, len(name)), name)
    def test_mouse_host_rtti_excludes_area(self):
        # A toy a Mouse carries has its +3b64 at the Mouse Host 5b70f0, so Clip4a83a0's Host->Area cast is null.
        u = lambda a: struct.unpack('<I', self.read(a, 4))[0]
        locator = u(0x5b70f0 - 4)
        self.assertEqual((u(locator + 4), u(u(0x5b7124 - 4) + 16)), (0x3430, u(locator + 16)))
        hierarchy = u(locator + 16); array = u(hierarchy + 12)
        bases = [struct.unpack('<6I', self.read(u(array + 4 * i), 24)) for i in range(u(hierarchy + 8))]
        names = [self.read(b[0] + 8, 64).split(bytes([0]))[0] for b in bases]
        self.assertEqual(names[:3], [b'.?AVMouseSprite@@', b'.?AVCharacterSprite@@', b'.?AVAlpoSprite@@'])
        self.assertEqual(bases[names.index(b'.?AVHost@@')][:3], (0x63bf30, 2, 0x3430))
        self.assertNotIn(b'.?AVArea@@', names)
        # The carried toy's film refresh 4a7f70 then calls that AlpoSprite parent's +1ac(1): MouseSprite FixRects is 4ad580 RET 4.
        self.assertEqual((u(0x5b7124 + 0x1ac), self.read(0x4ad580, 3).hex()), (0x4ad580, 'c20400'))

if __name__ == '__main__':
    unittest.main()
    def test_door_and_case_host_rtti_excludes_area(self):
        u=lambda a:struct.unpack('<I',self.read(a,4))[0]
        for table,name in [(0x5bace4,b'.?AVSprite_Door@@'),(0x5ba594,b'.?AVSprite_Case@@')]:
            hierarchy=u(u(table-4)+16);count=u(hierarchy+8);array=u(hierarchy+12)
            names=[self.read(u(u(array+4*i))+8,64).split(bytes([0]))[0] for i in range(count)]
            self.assertEqual(names[0],name);self.assertIn(b'.?AVHost@@',names);self.assertIn(b'.?AVAlpoSprite@@',names);self.assertNotIn(b'.?AVArea@@',names)
