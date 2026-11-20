"""Complete MiniGame common initialization, puff-smoke and prize-table evidence."""
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BODIES = {
    0x593850: (758, '63c099cf05d93725b3fdb294bde6cd583320a2c7b80285e9de709fafaed74aff'),
    0x593ef0: (201, '37bbbec0fcc52552ace29deb8ad611d6479f270e4dff5916fd1c840af0f52aae'),
    0x593fc0: (41, '01fc4d6a23a8fad0fc6af6ec57a508c5b4bbc790be60c6e484de10e69d0468ad'),
    0x593ff0: (51, 'e1451c480178a7f65846bf6fa41856eaa6cb01a0f247fe0cfb793dafdc83edce'),
    0x594030: (260, 'e7c8e197a9607291c2e22d8bf6c8bc7c3fe98102e11b011f1c007cc7ebf730d7'),
    0x5882b0: (38, 'f5f289ed068e178a9fde8ac374b132a6e9209a51bffb4570a284aae095f1c569'),
    0x588d10: (38, '18b6331685e430a37a0fe59e9f83f634c1e5eae27bdb6dcd49647446d4e9af24'),
    0x5885a0: (5, '264612847382881bd951a07d54c7687284c6d02d6192a824be0696ac5b8738fd'),
    0x594150: (13, '1002ae778f3f052cb33538ca6a7661558927a795ef016da743b425f1008bce78'),
    0x42e0b0: (55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'),
    0x4efa00: (86, '9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c'),
    0x481f90: (17, '4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c'),
    0x5a6460: (14, '59ec8eb992466f50ef7b9e5ad3639c94a1ea812be73beb30c0fe3c60efdbefaa'),
    0x5a6480: (29, 'afb5e746f6fb36a08ba2cccb060d2577d43659f553c8f7729a12fa0dc7c47027'),
    0x5a64b0: (14, 'c2003cce0cb3844e564fb6ec7d2ccdf123b2da2638d65f72abf066295c17e195'),
}
class NativeMiniGameInitializationEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Petz 5.exe'
        if not path.is_file(): raise unittest.SkipTest('Original executable required')
        cls.pe=pefile.PE(str(path));cls.ops={}
        for start,(size,_) in BODIES.items():
            cls.ops.update({i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(cls.pe.get_data(start-0x400000,size),start)})
    def words(self,a,n): return struct.unpack('<'+'I'*n,self.pe.get_data(a-0x400000,n*4))
    def check(self,rows):
        for a,op in rows.items(): self.assertEqual(self.ops[a],op,hex(a))
    def test_all_complete_bodies_including_entire_common_init_and_vector_helpers(self):
        for a,(n,digest) in BODIES.items():self.assertEqual(sha256(self.pe.get_data(a-0x400000,n)).hexdigest(),digest,hex(a))
    def test_exact_borrowed_prize_names_addresses_aliases_and_sentinels(self):
        text=(Path(__file__).parents[2]/'web/petz/native-mini-game-prize-data.js').read_text()
        data=json.loads(text.split('Object.freeze(',1)[1].rsplit(');',1)[0])
        self.assertEqual({key:len(rows)-1 for key,rows in data.items()},{'0x657d30':53,'0x657e08':54,'0x657ee4':57})
        for key,rows in data.items():
            self.assertEqual(self.words(int(key,16),len(rows)),tuple(row[0] for row in rows))
            for address,name in rows:self.assertEqual(self.pe.get_string_at_rva(address-0x400000),name.encode('ascii'))
            self.assertEqual(rows[-1],[0x658824,''])
    def test_common_capture_and_publication_order_with_pending_allocation_only_eh(self):
        self.assertEqual(self.words(0x5eb200,7),(0x19930520,1,0x5eb220,0,0,0,0))
        self.assertEqual(self.words(0x5eb220,2),(0xffffffff,0x5a6460))
        self.check({0x593865:('sub','esp, 0x434'),0x593881:('mov','edi, dword ptr [esi]'),
                    0x5938a7:('call','dword ptr [edi + 0x1f4]'),0x5938e9:('call','0x593ef0'),
                    0x5938f2:('mov','ecx, dword ptr [esi + 0x3c64]'),0x5938f8:('mov','dword ptr [esi + 0x4278], eax'),
                    0x5938fe:('mov','edi, dword ptr [eax]'),0x59390d:('call','dword ptr [edx + 0xa8]'),
                    0x59391e:('mov','ecx, dword ptr [esi + 0x4278]'),0x593928:('call','dword ptr [edi + 0x2d8]'),
                    0x593932:('call','dword ptr [eax + 0x304]'),0x593a42:('mov','ecx, dword ptr [eax + 0x278]'),
                    0x4efa0b:('mov','dword ptr [esi + 8], eax'),0x4efa12:('call','0x463ff0'),
                    0x4efa1e:('mov','dword ptr [esi], edi'),0x4efa46:('call','0x463fe0')})
        self.assertEqual(self.words(0x5b5a7c+0xa8,1),(0x4afe80,));self.assertEqual(self.pe.get_data(0xafe80,7),bytes.fromhex('8b81ec0a0000c3'))
        self.assertEqual(self.words(0x5b590c+0xa8,1),(0x494610,))
    def test_smoke_tables_artwork_and_exact_single_pending_film_eh(self):
        for slot,entry in [(0,0x593fc0),(0x74,0x5882b0),(0x188,0x584210),(0x1ac,0x4ad580),(0x1f8,0x4a7f70),(0x278,0x594140),(0x2d8,0x594030),(0x2dc,0x594140)]:self.assertEqual(self.words(0x5c8be8+slot,1),(entry,))
        self.assertEqual(self.words(0x5c8bb4,1),(0x5885a0,));self.assertEqual(self.words(0x5c8bb4+8,1),(0x588d10,))
        for a,text in [(0x658480,b'MiniGame'),(0x6585f8,b'ToyPuffSmoke'),(0x655930,b'\\Art\\Sprites\\MiniGames\\ScarbSmoke.spr'),(0x655924,b'smokeanim')]:self.assertEqual(self.pe.get_string_at_rva(a-0x400000),text)
        for info,table,cleanup in [(0x5eb228,0x5eb248,0x5a6480),(0x5eb250,0x5eb270,0x5a64b0)]:
            self.assertEqual(self.words(info,7),(0x19930520,1,table,0,0,0,0));self.assertEqual(self.words(table,2),(0xffffffff,cleanup))
        self.check({0x594045:('sub','esp, 0x434'),0x59406a:('mov','edi, dword ptr [esi]'),
                    0x594083:('call','dword ptr [edi + 0x1f4]'),0x5940b0:('call','0x434980'),
                    0x5940cb:('mov','dword ptr [esi + 0x3c24], eax'),0x5940d1:('call','0x434c40'),
                    0x588d13:('call','0x4a7670'),0x588d18:('mov','al, byte ptr [esi + 0x830]'),
                    0x588d2e:('call','dword ptr [eax + 0x1f8]')})
if __name__=='__main__':unittest.main()
