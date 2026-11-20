"""Read-only EXE evidence for StateDropped's pillow lookup, CharacterSprite+408.

The native name is GetPillowWeWereDroppedOn, but the predicate accepts any live
sprite whose adjectives 8 and 23 are both at least 75; no pillow class cast runs.
"""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original dropped-pillow evidence')
class DroppedPillowEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe').read_bytes()
        assert sha256(raw).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(data=raw)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def read(self, va, size):
        return self.pe.get_data(va-0x400000, size)

    def word(self, va):
        return struct.unpack('<I', self.read(va,4))[0]

    def asm(self, start, end):
        return [(i.address, i.mnemonic, i.op_str) for i in self.md.disasm(self.read(start,end-start),start)]

    def test_complete_body_slots_and_reached_state10_calls(self):
        self.assertEqual(sha256(self.read(0x4b87e0,743)).hexdigest(),
                         'd25222b28f13174cad31f96c6c8ecf6b7d8e1a49e8319527f806d3a941e68290')
        for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
            for slot,target in [(0x408,0x4b87e0),(0x328,0x4b5490),(0x34,0x48d490),(0x28,0x420c10)]:
                self.assertEqual(self.word(table+slot),target)
        calls=[(a,op) for a,m,op in self.asm(0x508f30,0x50a638) if m=='call' and '+ 0x408]' in op]
        self.assertEqual(calls,[(0x50a3b0,'dword ptr [edx + 0x408]'),(0x50a49a,'dword ptr [eax + 0x408]')])
        body=self.asm(0x4b87e0,0x4b8ac7)
        self.assertEqual(body[-1],(0x4b8ac6,'ret',''))
        self.assertEqual([(m,op) for _,m,op in body if m=='call' and 'dword ptr' in op],
                         [('call','dword ptr [eax + 0x34]'),('call','dword ptr [edx + 0x28]'),
                          ('call','dword ptr [edx + 0x328]'),('call','dword ptr [eax]')])

    def test_all_original_breed_modules_inherit_the_lookup(self):
        from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
        NativeBreedStartupValuesTests.setUpClass()
        audit=NativeBreedStartupValuesTests()
        count=0
        for row,module,_ in audit.modules():
            imports={i.address:i.ordinal for library in module.DIRECTORY_ENTRY_IMPORT for i in library.imports}
            address=struct.unpack('<I',module.get_data(row['vtableRva']+0x408,4))[0]
            thunk=module.get_data(address-0x10000000,6)
            self.assertEqual(thunk[:2],b'\xff\x25')
            self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x4b87e0,row['name'])
            count+=1
        self.assertEqual(count,32)

    def test_predicate_operators_and_current_area_query(self):
        body=[(m,op) for _,m,op in self.asm(0x4b8844,0x4b891a)]
        for instruction in [('mov','dword ptr [esp + 0x3c], 0x5b1574'),('mov','dword ptr [esp + 0x3c], 0x5b1554'),
                            ('mov','dword ptr [esp + 0x48], ebx'),('mov','edi, 0x4b'),('mov','ebp, 1'),
                            ('mov','dword ptr [eax], 8'),('mov','dword ptr [eax], 0x17'),
                            ('mov','eax, dword ptr [0x66a820]')]:
            self.assertIn(instruction,body)
        # The first/second append to each comparison vector is (operator1,threshold75).
        # They are operators/thresholds, NOT minimum/maximum ranges.
        append=self.asm(0x4b889c,0x4b88fe)
        self.assertEqual([(a,op) for a,m,op in append if m=='call'],
                         [(0x4b88a4,'0x48fae0'),(0x4b88b8,'0x4b9240'),(0x4b88c6,'0x4b9240'),
                          (0x4b88d7,'0x48fae0'),(0x4b88eb,'0x4b9240'),(0x4b88f9,'0x4b9240')])
        self.assertEqual(self.word(0x5b1554+0xc),0x4ca170)
        self.assertEqual(self.word(0x5b1554+0x14),0x4ca4b0)
        self.assertEqual(self.word(0x4ca5dc+4),0x4ca4fd)  # operator1 jump-table entry
        self.assertIn((0x4ca51c,'setge','cl'),self.asm(0x4ca4fd,0x4ca525))
        self.assertIn((0x4ca1f1,'je','0x4ca1d7'),self.asm(0x4ca1e0,0x4ca1ff))  # mode0 rejects first false
        self.assertEqual([op for _,m,op in self.asm(0x4b88fe,0x4b8915) if m=='push'],['ebx','ebx','edx','ecx','eax'])

    def test_geometry_ignores_returned_out_pointer_and_selects_first_half_open_hit(self):
        point=[(m,op) for _,m,op in self.asm(0x4b87fd,0x4b882a)]
        self.assertIn(('lea','ecx, [esp + 0x14]'),point)  # before push edi: final automatic+18
        self.assertIn(('call','dword ptr [eax + 0x34]'),point)
        self.assertIn(('mov','eax, dword ptr [eax + 0xc]'),point)
        self.assertIn(('add','eax, 0xf'),point)
        body=self.asm(0x4b8924,0x4b897c)
        for instruction in [(0x4b8924,'mov','eax, dword ptr [esp + 0x20]'),
                            (0x4b892a,'mov','ecx, dword ptr [eax + edi*4]'),
                            (0x4b892d,'lea','eax, [esp + 0x2c]'),
                            (0x4b8935,'call','dword ptr [edx + 0x328]'),
                            (0x4b8947,'add','edx, 0x28'),
                            (0x4b8950,'jl','0x4b896a'),(0x4b8956,'jge','0x4b896a'),
                            (0x4b8962,'jl','0x4b896a'),(0x4b8968,'jl','0x4b8975'),
                            (0x4b896a,'inc','edi'),(0x4b8975,'mov','ecx, dword ptr [esp + 0x20]'),
                            (0x4b8979,'mov','edi, dword ptr [ecx + edi*4]')]:
            self.assertIn(instruction,body)

    def test_both_returns_release_owned_vectors_and_predicate(self):
        hit=self.asm(0x4b897c,0x4b8a3f)
        miss=self.asm(0x4b8a3f,0x4b8ac7)
        self.assertEqual([op for _,m,op in hit if m=='call' and op.startswith('0x')],
                         ['0x48ad00','0x48ad00','0x48ad00','0x4acbf0','0x519180','0x406510'])
        self.assertEqual([op for _,m,op in miss if m=='call' and op.startswith('0x')],
                         ['0x48ad00','0x48ad00','0x48ad00','0x4058d0','0x406510'])
        self.assertIn((0x4b89cd,'mov','dword ptr [esp + 0x3c], 0x5a76d0'),hit)
        self.assertIn((0x4b89e8,'call','dword ptr [eax]'),hit)
        self.assertIn((0x4b8a2a,'mov','eax, edi'),hit)
        self.assertIn((0x4b8ab6,'xor','eax, eax'),miss)


if __name__=='__main__':
    unittest.main()
