"""Exact original missing pillow/post variants; no production inventory changes."""
from pathlib import Path
import hashlib,json,os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from server.petz.assets import PeFile
ROWS={'Burlap Scratching Post': ('c63bcd9108b1e6f644683d87dc4edce4a4ce7ecdd865c46ebbe3d577bb1e0a7b',
                            'Post_B1',
                            'Wool Scratching Post',
                            9,
                            12,
                            4784),
 'Red Pillow': ('34704288e940fe731abbad4d581f83f7a2b118f988b470d2a66bf3b32f8e930b', 'Pill_R1', 'White Pillow', 2, 10, 5136),
 'Red Round Pillow': ('51334ca94e3e95a9e5875668ee0edd644f43f0bc03be1f3e4ed0ceb319e71c77',
                      'Pill_R2',
                      'Blue Tasselled Pillow',
                      2,
                      10,
                      5168),
 'Satin Pillow': ('7d4cf40accd097f5e75d7fc5cbe30db6ad22819d9b09ba86ed06dd30d6df5abf', 'Pill_H1', 'Blue Pillow', 5, 10, 5136)}
BODIES={'Burlap Scratching Post': [(4368, 257, 'cbf11993f9932a28a006f5b2954d28ee20414e21a5096f6dacda04ec0d6ebc97'),
                            (4640, 90, '5a31911eb96325b523f5c508b0689baa62f56dc72a79c9524bb2cad25e7ec352'),
                            (4784, 261, 'da0113e728eed0d53539c9d3080f553d68127f1a3ded4a3a0472722beefff859'),
                            (5104, 43, 'e157619d22ffddfbd6039f37fa500ec4cc0245023c068cc27871c4f5e45636b5'),
                            (5152, 148, '67e28406de9693739ae6332444282d380b849ca192f6299d1263cfd94cf9e9e8')],
 'Red Pillow': [(4368, 406, '07b5fa349db905c7d3f1c85be65ad8a879b2775fccde154c84ce83bc30b80fb0'),
                (4816, 257, '37259accb6edc1e0c5f23324ffe5667a060f7922e17618686b9bd3489e79c72d'),
                (5136, 261, '04bd3a7ff6054008d5df09bc65a7b328f3b45403a53031e05241bc7483b1008d'),
                (5456, 43, '0f62daf164c06ff592c83efc469ea2d2e04b8cf2bef006634e06079d522e01d6'),
                (5504, 148, '9f7c5cc3cc3689c69a3e7c8e83e527f7669115b0c8ddb15fac8982284ed483c3')],
 'Red Round Pillow': [(4368, 406, '836a00b222d7b2b1f242b842002bac3aefa506f04ebbedaf50d02c5a1024badc'),
                      (4816, 257, '37259accb6edc1e0c5f23324ffe5667a060f7922e17618686b9bd3489e79c72d'),
                      (5168, 261, 'c9819facddd1b40a5de204bfdce3088a5f39dc136218bde5d764c63a9e65d00c'),
                      (5488, 43, '0f62daf164c06ff592c83efc469ea2d2e04b8cf2bef006634e06079d522e01d6'),
                      (5536, 148, '13303838406d4e60bf5f474653aaf30e28dbca81490f40389d4c68e52bc441bc'),
                      (5088, 24, 'f46986595a2528f1fbe10612c4356e3fd0d66595ba22ba22d780b6296235a5ed')],
 'Satin Pillow': [(4368, 406, '07b5fa349db905c7d3f1c85be65ad8a879b2775fccde154c84ce83bc30b80fb0'),
                  (4816, 257, 'd7120d6f831dacd03b3d1d5472265629ded8cf6f42558d7b4b398bf2a1503a15'),
                  (5136, 261, '04bd3a7ff6054008d5df09bc65a7b328f3b45403a53031e05241bc7483b1008d'),
                  (5456, 43, '0f62daf164c06ff592c83efc469ea2d2e04b8cf2bef006634e06079d522e01d6'),
                  (5504, 148, '9f7c5cc3cc3689c69a3e7c8e83e527f7669115b0c8ddb15fac8982284ed483c3')]}
class PillowPostVariantsSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
  if not (cls.root/'Petz 5.exe').is_file():raise unittest.SkipTest('Original game modules required')
  cls.exe=pefile.PE(str(cls.root/'Petz 5.exe'));cls.exports={s.ordinal:s.address+0x400000 for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols};cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def module(self,name):return pefile.PE(str(self.root/'Resource/Toyz'/(name+'.toy')))
 def imports(self,p):return {s.address:self.exports.get(s.ordinal,s.name)for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
 def word(self,p,a):return struct.unpack('<I',p.get_data(a,4))[0]
 def resolved(self,p,a):
  address=self.word(p,a);raw=p.get_data(address-0x10000000,6)
  return self.imports(p)[struct.unpack('<I',raw[2:])[0]] if raw[:2]==b'\xff\x25' else address
 def asm(self,p,a,n):return [f'{i.mnemonic} {i.op_str}'for i in self.md.disasm(p.get_data(a,n),0x10000000+a)]
 def test_complete_module_identity_factory_properties_resources_and_destructors(self):
  for name,row in ROWS.items():
   p=self.module(name);self.assertEqual(hashlib.sha256(p.__data__).hexdigest(),row[0])
   for address,size,digest in BODIES[name]:
    with self.subTest(module=name,address=hex(address)):
     raw=p.get_data(address,size);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);self.assertEqual(list(self.md.disasm(raw,0x10000000+address))[-1].mnemonic,'ret')
 def test_full_resolved_tables_and_factory_layout_equal_their_existing_classes(self):
  for name,row in ROWS.items():
   p=self.module(name);baseline=self.module(row[2]);post=name.startswith('Burlap');root=0x249c if post else 0x24fc
   self.assertEqual([self.resolved(p,root+o)for o in range(0,0x2ec,4)],[self.resolved(baseline,root+o)for o in range(0,0x2ec,4)])
   self.assertEqual(p.get_data(row[5],261),baseline.get_data(row[5],261))
   self.assertEqual(struct.unpack('<iiii',p.get_data(0x2788 if post else 0x27e8,16)),(-4,0x834,-0x130,0x3b38))
   ctor=self.asm(p,row[5],261);self.assertIn('push 0x3c74',ctor);self.assertIn('lea eax, [esi + 0x3c68]',ctor)
   self.assertIn('mov dword ptr [esi], '+hex(0x10000000+root),ctor)
   strings=[p.get_string_at_rva(self.word(p,(0x3030 if post else 0x4030)+4*i)-0x10000000)for i in range(5)]
   self.assertEqual(strings,[('Sprite_'+row[1]).encode()]+[b'XDownload']*4)
 def test_properties_differ_only_in_source_color_and_burlap_size(self):
  for name,row in ROWS.items():
   post=name.startswith('Burlap');start=0x1110 if post else 0x12d0;p=self.module(name);baseline=self.module('Wool Scratching Post' if post else 'White Pillow');a=bytearray(p.get_data(start,257));b=baseline.get_data(start,257)
   self.assertEqual(a[0x20],row[3]);self.assertEqual(a[0x2e],row[4]);a[0x20]=b[0x20];a[0x2e]=b[0x2e];self.assertEqual(a,b)
   code=self.asm(p,start,257);self.assertEqual(code.count('call edi'),6);self.assertEqual(sum('mov ebx, dword ptr [esi]'==x for x in code),6)
 def test_pillow_resource_banners_and_embedded_film_tables(self):
  for name,row in ROWS.items():
   if name.startswith('Burlap'):continue
   p=self.module(name);code=self.asm(p,0x1110,406)
   self.assertEqual(p.get_string_at_rva(0x40c0),('\\Art\\Sprites\\Toyz\\'+row[1]+'\\BEvent_'+row[1]+'.txt').encode())
   self.assertEqual(p.get_string_at_rva(0x4104),b'%s%s\\%s.spr');self.assertEqual(p.get_string_at_rva(0x40f0),b'%s%s\\%s_Away.spr')
   self.assertEqual(sum('0x10002490' in x for x in code),2);self.assertEqual(sum('0x1000246c' in x for x in code),2)
   self.assertIn('push 0x3ea',code);self.assertIn('push 0x100040c0',code)
 def test_red_round_plain_removal_and_burlap_foley_are_exact_existing_bodies(self):
  p=self.module('Red Round Pillow');self.assertEqual(p.get_data(0x13e0,24),self.module('Blue Tasselled Pillow').get_data(0x13e0,24));self.assertEqual(self.imports(p)[0x1000206c],0x4ebe10)
  self.assertEqual(self.resolved(p,0x24fc+0x200),0x100013e0)
  for name in ['Red Pillow','Satin Pillow','Burlap Scratching Post']:
   p=self.module(name);self.assertEqual(self.resolved(p,(0x249c if name.startswith('Burlap')else 0x24fc)+0x200),0x4a07b0)
  p=self.module('Burlap Scratching Post');self.assertEqual(self.imports(p)[0x10002390],0x4a8ce0);self.assertEqual(p.get_data(0x1220,90),self.module('Wool Scratching Post').get_data(0x1220,90));code=self.asm(p,0x1220,90)
  for line in ['cmp eax, 8','mov edi, dword ptr [esi]','call dword ptr [edi + 0x2a4]','sar eax, 2','and eax, 0x80000007']:self.assertIn(line,code)
 def test_both_posts_inherit_exact_hold_and_grabbed_geometry_slots(self):
  expected={0x28:0x420c10,0x34:0x48d490,0x3c:0x4a8180,0x40:0x4a82b0,0x4c:0x4a7d00,0x1a0:0x4a7780,0x204:0x420920,0x208:0x4a83a0}
  for name in ['Wool Scratching Post','Burlap Scratching Post']:
   p=self.module(name)
   with self.subTest(module=name):self.assertEqual({slot:self.resolved(p,0x249c+slot)for slot in expected},expected)
 def test_candidate_inventory_contains_every_original_resource(self):
  rows=json.loads((Path(__file__).parent/'fixtures/pillow-post-candidates/inventory.json').read_text(encoding='utf-8'))
  self.assertEqual({r['container']for r in rows},{'Toyz/'+n+'.toy'for n in ROWS});self.assertEqual(sum(len(r['resources'])for r in rows),33)
  for row in rows:
   pe=PeFile(self.root/'Resource'/row['container']);self.assertEqual(row['size'],len(pe.data));self.assertEqual(row['sha256'],hashlib.sha256(pe.data).hexdigest())
   expected=[dict(type=r.kind,name=r.name,language=r.language,offset=r.offset,size=r.size,sha256=hashlib.sha256(pe.data[r.offset:r.offset+r.size]).hexdigest())for r in pe.resources];self.assertEqual(row['resources'],expected)
if __name__=='__main__':unittest.main()
