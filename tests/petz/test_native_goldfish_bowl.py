"""Original Goldfish Bowl owned-child, Host, draw and paired resource evidence."""
from pathlib import Path
import hashlib,json,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from server.petz.assets import PeFile
from tools.petz.assets.source import game_file
ROOT=Path(__file__).resolve().parents[2]
BODIES={8864: (261, '74bf552c9f920dc3198b508919b727388b6889aa056db24c5fd3d0e8d992c607'), 9136: (43, 'f881d4cc06ae7fcecc8ba341fce395f63d37ecdb9dd22cf3a0100dac1aa75f43'), 9184: (148, '0df78762cedb5a377602a56264e3cb54bf09e5998947b12781e1bf2be8d58d2a'), 9344: (185, 'a11ace45cddd29d30351d73cca2decab6e2a2619a3b628d905060b608b4c6464'), 9536: (157, '879a0566c915e34ba2ba9cfa75d4f8533637804b6f8a85253cb529b125f21e73'), 9696: (410, '4595e7c9ef7ed62362d66e01cf8d25c964b4061cd8602dcb033a351c0eb7ea72'), 10112: (19, '4ffc1c84fdd275a5177c5c5503ac88d6e2e9e9d9c1a39cd0df5612369d6bda89'), 10144: (157, '641b67b9a55559ef5bc40d31857c1709c71f3d8bee695b055a06588d278c7f64'), 10304: (310, 'ce14261c622a2ea54e415351c5200928a16f86d5862df4d6ac931d69acb3a5ae'), 10624: (488, '76a244b62265c948f46aa07b16c774d894b72a5ff06a821efc1aa85cd570a3a9'), 11120: (7, '51df9a36c574be6ca49491bb9d276aed76291b592778a7220fae252b0bcec31e'), 11136: (20, 'c00bccb0729498d5946b5754b1e41ea00a0314fc2b217019e172db1d6376d64e'), 11168: (97, '9983f2995ab98b28a4a04cd4f94e100aa8420d739b7a855d88043c5cc288bb7f'), 11280: (19, 'fe01c12dfad3a8c252ec0cf1afbd18c6722cec2ea28909e5ed2882c673c490e1'), 11312: (237, 'b40aca8d930360b90444771e1523042f355e310f3048d39b33c8b5e5a2580b22'), 11552: (42, 'cb0145e36d6cb101c2cce181d5f2f109c5e41642bb63ed689ffa4374e41d9199'), 11648: (189, '73232e968df35494fbd9b9e256ab37d5e20f5ed69300d1bd733b3ac42a056eb1')}
EH={20768: [[429065504, 1, 268456256], [[-1, 268449664]]], 20808: [[429065504, 1, 268456296], [[-1, 268449712]]], 20848: [[429065504, 3, 268456336], [[-1, 268449744], [0, 268449752], [0, 268449761]]], 20904: [[429065504, 2, 268456392], [[-1, 268449792], [0, 268449800]]], 20952: [[429065504, 2, 268456440], [[-1, 268449824], [0, 268449832]]]}
class GoldfishBowlSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Goldfish Bowl.toy');cls.p=pefile.PE(data=cls.path.read_bytes());cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def test_complete_bodies_and_ownership_unwind_tables(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'6329fbc954685646569655b549eb2e8d9c585c01306a701f521c58be06a6646f')
  for a,(n,sha)in BODIES.items():
   with self.subTest(rva=hex(a)):
    code=self.p.get_data(a,n);self.assertEqual(hashlib.sha256(code).hexdigest(),sha);last=list(self.md.disasm(code,a))[-1];self.assertEqual(last.mnemonic,'ret');self.assertEqual(last.address+last.size,a+n)
  for a,(head,rows)in EH.items():
   self.assertEqual(list(struct.unpack('<3I',self.p.get_data(a,12))),head);self.assertEqual([list(struct.unpack('<iI',self.p.get_data(head[2]-0x10000000+i*8,8)))for i in range(head[1])],rows)
 def test_factory_primary_secondary_exact_sizes_tables_and_interface(self):
  for slot,target in {0:0x23b0,0x74:0x2c30,0x1ac:0x2ba0,0x2a8:0x2540,0x2e4:0x2480,0x2e8:0x2780}.items():self.assertEqual(self.p.get_dword_at_rva(0x49a0+slot),0x10000000+target)
  self.assertEqual(self.p.get_dword_at_rva(0x496c+8),0x10002980);self.assertEqual(self.p.get_dword_at_rva(0x496c+0x14),0x10002c10);self.assertEqual(self.p.get_dword_at_rva(0x4954),0x10002b80)
  self.assertEqual(self.p.get_data(0x2d9e,5),bytes.fromhex('688c3c0000'));self.assertEqual(self.p.get_data(0x2dbd,5),bytes.fromhex('68b43d0000'));self.assertEqual(struct.unpack('<2i',self.p.get_data(0x4c9c,8)),(-0x130,0x3c80-0x130));self.assertEqual(struct.unpack('<2i',self.p.get_data(0x4908,8)),(-0x130,0x3da8-0x130))
 def test_pair_candidate_preserves_all_original_data_resources(self):
  rows=json.loads((ROOT/'tests/petz/fixtures/fish-pair-candidate/inventory.json').read_text());self.assertEqual(len(rows),2);self.assertEqual([len(r['resources'])for r in rows],[12,18])
  for row in rows:
   pe=PeFile(game_file('Resource')/row['container']);self.assertEqual(row['sha256'],hashlib.sha256(pe.data).hexdigest());self.assertEqual(row['size'],len(pe.data));self.assertEqual([(r['type'],r['name'],r['language'],r['offset'],r['size'])for r in row['resources']],[(r.kind,r.name,r.language,r.offset,r.size)for r in pe.resources])
   for r in row['resources']:self.assertEqual(hashlib.sha256(pe.data[r['offset']:r['offset']+r['size']]).hexdigest(),r['sha256'])
 def test_mask_frame_empty_path_and_complete_dirty_region_argument(self):
  asm={i.address:f'{i.mnemonic} {i.op_str}'.strip()for i in self.md.disasm(self.p.get_data(0x2840,0x2c01-0x2840),0x2840)}
  self.assertEqual(asm[0x28b2],'mov byte ptr [esp + eax + 0x23], 0x4d');self.assertEqual(asm[0x295f],'mov dword ptr [eax + 8], 0');self.assertEqual(asm[0x2966],'mov dword ptr [eax], 0');self.assertEqual(asm[0x2b06],'add esi, 0x160');self.assertEqual(asm[0x2bc4],'call dword ptr [edx + 0x28]');self.assertEqual(asm[0x2bca],'call dword ptr [ebx + 0x48]')
if __name__=='__main__':unittest.main()
