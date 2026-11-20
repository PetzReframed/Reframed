"""Original Carnation/Rose/Violet factories and seed behavior differences."""
import hashlib,json,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from server.petz.assets import PeFile
ROWS={'Carnation Seeds': ('c8d3f5d4309ba7b74567cae4785998157493417d3b14906bedf473af1700233a',
                     'C2',
                     182054),
 'Rose Seeds': ('879919e723eaacaf8b9fa6ae1f42656fb4af866556e6059b0151b8efb3a593b2',
                'R1',
                201918),
 'Violet Seeds': ('552c198f966e07519208109ed23bd0928de48621a7194705c236ee09afde8b7d',
                  'V1',
                  119424)}
BODIES={'Carnation Seeds': [(4368,
                      266,
                      '74a7d30703c91bd26bbbbd2fc304f4d5f5cd440b2089bc86ae356da96ca6ac8b'),
                     (4640,
                      32,
                      '9ed0380478d93a91eefb24c7a0819b9686dc9267c3f6a309dbe2d9765721839e'),
                     (4672,
                      271,
                      '3e9ae2d6bf27967667c235bf6cce4ef4ca0ae19d9c751e43237edaff3a9acb21'),
                     (4944,
                      242,
                      '32a12357b10f1a7c23b93759d8641751fbb4362cee6c12be0e2770397c7aab1f'),
                     (5200,
                      167,
                      'ecc0851cbc6b52e173a75bbb4ad6f63fdd94d3c00bef8960503c8b2a557266f6'),
                     (5424,
                      394,
                      '581b174b32129f5cc769e23d8281651a8125f960d863ed6677e185e998a8b0fa'),
                     (5840,
                      42,
                      'e075c962cd7a2c9a7c39a9e1026046c0c058be9d49bd227969056b724aa55939'),
                     (5888,
                      32,
                      '78bf574a948f5806064cb92d4c51a42814caab3e6a3a4ba4022923f147b51b0c'),
                     (5920,
                      43,
                      'a2b3e88df4d3100a30d3d9bdff69095b46b5e1b8790c53bd70c00c645bb5993e'),
                     (5968,
                      43,
                      '0fdabf1d43f05c7c444dc74d72c15665f3a5725282023c1c6688733b0f9712a4'),
                     (6016,
                      148,
                      'bb6009ebea85fd735161a0a6ec0ffe614548c3b77970dd10e74b1b845916a10f'),
                     (6176,
                      148,
                      '4d036a78bf407bbb9be302c543fbfd23bb45fbaede0b2b1bbef9fd92f6625228'),
                     (6336,
                      33,
                      '1a92447bf2b2baa9628fd356c534c1806b53f928d2ddac8cd32a00d9212bfc26')],
 'Rose Seeds': [(4368,
                 266,
                 '74a7d30703c91bd26bbbbd2fc304f4d5f5cd440b2089bc86ae356da96ca6ac8b'),
                (4640,
                 32,
                 '9ed0380478d93a91eefb24c7a0819b9686dc9267c3f6a309dbe2d9765721839e'),
                (4672,
                 257,
                 'af47648f9823879fdf28bc781c7dc9c06984abe4669a439d741450b57c184f4a'),
                (4944,
                 242,
                 '32a12357b10f1a7c23b93759d8641751fbb4362cee6c12be0e2770397c7aab1f'),
                (5200,
                 167,
                 'ecc0851cbc6b52e173a75bbb4ad6f63fdd94d3c00bef8960503c8b2a557266f6'),
                (5424,
                 394,
                 '581b174b32129f5cc769e23d8281651a8125f960d863ed6677e185e998a8b0fa'),
                (5840,
                 42,
                 'e075c962cd7a2c9a7c39a9e1026046c0c058be9d49bd227969056b724aa55939'),
                (5888,
                 32,
                 '78bf574a948f5806064cb92d4c51a42814caab3e6a3a4ba4022923f147b51b0c'),
                (5920,
                 43,
                 'a2b3e88df4d3100a30d3d9bdff69095b46b5e1b8790c53bd70c00c645bb5993e'),
                (5968,
                 43,
                 '0fdabf1d43f05c7c444dc74d72c15665f3a5725282023c1c6688733b0f9712a4'),
                (6016,
                 148,
                 'bb6009ebea85fd735161a0a6ec0ffe614548c3b77970dd10e74b1b845916a10f'),
                (6176,
                 148,
                 '4d036a78bf407bbb9be302c543fbfd23bb45fbaede0b2b1bbef9fd92f6625228'),
                (6336,
                 33,
                 '1a92447bf2b2baa9628fd356c534c1806b53f928d2ddac8cd32a00d9212bfc26')],
 'Violet Seeds': [(4368,
                   266,
                   '74a7d30703c91bd26bbbbd2fc304f4d5f5cd440b2089bc86ae356da96ca6ac8b'),
                  (4640,
                   32,
                   '9ed0380478d93a91eefb24c7a0819b9686dc9267c3f6a309dbe2d9765721839e'),
                  (4672,
                   271,
                   '3e9ae2d6bf27967667c235bf6cce4ef4ca0ae19d9c751e43237edaff3a9acb21'),
                  (4944,
                   242,
                   '32a12357b10f1a7c23b93759d8641751fbb4362cee6c12be0e2770397c7aab1f'),
                  (5200,
                   167,
                   'ecc0851cbc6b52e173a75bbb4ad6f63fdd94d3c00bef8960503c8b2a557266f6'),
                  (5424,
                   394,
                   '581b174b32129f5cc769e23d8281651a8125f960d863ed6677e185e998a8b0fa'),
                  (5840,
                   42,
                   'e075c962cd7a2c9a7c39a9e1026046c0c058be9d49bd227969056b724aa55939'),
                  (5888,
                   32,
                   '78bf574a948f5806064cb92d4c51a42814caab3e6a3a4ba4022923f147b51b0c'),
                  (5920,
                   43,
                   'a2b3e88df4d3100a30d3d9bdff69095b46b5e1b8790c53bd70c00c645bb5993e'),
                  (5968,
                   43,
                   '0fdabf1d43f05c7c444dc74d72c15665f3a5725282023c1c6688733b0f9712a4'),
                  (6016,
                   148,
                   'bb6009ebea85fd735161a0a6ec0ffe614548c3b77970dd10e74b1b845916a10f'),
                  (6176,
                   148,
                   '4d036a78bf407bbb9be302c543fbfd23bb45fbaede0b2b1bbef9fd92f6625228'),
                  (6336,
                   33,
                   '1a92447bf2b2baa9628fd356c534c1806b53f928d2ddac8cd32a00d9212bfc26')]}
class FlowerSeedVariantsSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
  if not (cls.root/'Petz 5.exe').is_file():raise unittest.SkipTest('Original modules required')
  cls.exe=pefile.PE(str(cls.root/'Petz 5.exe'));cls.exports={s.ordinal:s.address+0x400000 for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols};cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def module(self,name):return pefile.PE(str(self.root/'Resource/Toyz'/(name+'.toy')))
 def imports(self,p):return {s.address:self.exports.get(s.ordinal,s.name)for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
 def word(self,p,a):return struct.unpack('<I',p.get_data(a,4))[0]
 def resolved(self,p,a):
  target=self.word(p,a);raw=p.get_data(target-0x10000000,6)
  return self.imports(p)[struct.unpack('<I',raw[2:])[0]]if raw[:2]==b'\xff\x25'else target
 def code(self,p,a,n):return [f'{i.mnemonic} {i.op_str}'for i in self.md.disasm(p.get_data(a,n),0x10000000+a)]
 def test_complete_modules_and_all_owned_bodies(self):
  for name,(digest,code,size)in ROWS.items():
   p=self.module(name);self.assertEqual(hashlib.sha256(p.__data__).hexdigest(),digest)
   for a,n,h in BODIES[name]:
    with self.subTest(module=name,address=hex(a)):
     raw=p.get_data(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);self.assertEqual(list(self.md.disasm(raw,0x10000000+a))[-1].mnemonic,'ret')
 def test_factory_both_layouts_full_vtables_and_imports_match_daisy(self):
  baseline=self.module('Daisy Seeds')
  for name in ROWS:
   p=self.module(name)
   self.assertEqual(p.get_data(0x1530,394),baseline.get_data(0x1530,394))
   self.assertEqual(struct.unpack('<5I',p.get_data(0x16bc,20)),(0x10001557,0x100015dc,0x1000165e,0x1000165e,0x1000167f))
   for table,end in [(0x355c,0x2fc),(0x38c0,0x2f4)]:self.assertEqual([self.resolved(p,table+s)for s in range(0,end,4)],[self.resolved(baseline,table+s)for s in range(0,end,4)])
   for a,values in [(0x3858,(-4,0x85c)),(0x3860,(-0x130,0x3b60)),(0x3bb4,(-4,0x844)),(0x3bbc,(-0x130,0x3b48))]:self.assertEqual(struct.unpack('<2i',p.get_data(a,8)),values)
   self.assertEqual(set(self.imports(p).values()),set(self.imports(baseline).values()))
   code=self.code(p,0x1530,394)
   for line in ['push 0x3c84','push 0x3c9c','lea eax, [esi + 0x3c78]','lea eax, [esi + 0x3c90]','mov dword ptr [esi], 0x100034fc']:self.assertIn(line,code)
 def test_carnation_and_violet_add_only_adjective17_before_last_random_draw(self):
  baseline=self.module('Daisy Seeds').get_data(0x1240,257)
  for name in ROWS:
   p=self.module(name);n=257 if name=='Rose Seeds'else 271;raw=p.get_data(0x1240,n)
   code=self.code(p,0x1240,n);self.assertEqual(code.count('call edi'),5)
   if name=='Rose Seeds':self.assertEqual(raw,baseline)
   else:
    self.assertEqual(raw[0xc1:0xcf],bytes.fromhex('8b066a056a118bceff9090010000'))
    normalized=bytearray(raw[:0xc1]+raw[0xcf:]);normalized[0xc]=baseline[0xc];self.assertEqual(normalized,baseline)
   self.assertEqual(p.get_data(0x1350,242),self.module('Daisy Seeds').get_data(0x1350,242))
 def test_exact_resource_literals_film_tables_and_secondary_factory(self):
  for name,(_,code,_)in ROWS.items():
   p=self.module(name)
   for a,text in [(0x5054,'Sprite_Seed_'+code),(0x5064,'Sprite_SBox_'+code),(0x50d0,'\\Art\\Sprites\\Toyz\\SBox_'+code+'\\BEvent_Seed_'+code+'.txt'),(0x5100,'\\Art\\Sprites\\Toyz\\SBox_'+code+'\\Seed_'+code+'_Away.spr'),(0x512c,'\\Art\\Sprites\\Toyz\\SBox_'+code+'\\Seed_'+code+'.spr'),(0x52d0,'\\Resource\\Toyz\\'+name+'.toy')]:self.assertEqual(p.get_string_at_rva(a),text.encode())
   resource=self.code(p,0x1110,266);self.assertEqual(resource.count('mov dword ptr [edi], 0x100034f0'),2);self.assertEqual(resource.count('mov dword ptr [edi + 8], 0x100034cc'),2)
   factory=self.code(p,0x16d0,42)
   for line in ['push 1','push 0x100052d0','push 2']:self.assertIn(line,factory)
 def test_property_captures_and_complete_restored_seed_continuation(self):
  for name in ROWS:
   p=self.module(name);n=257 if name=='Rose Seeds'else 271;code=self.code(p,0x1240,n)
   self.assertEqual(code.count('mov edi, dword ptr [0x1000302c]'),1)
   draws=[i for i,x in enumerate(code)if x=='call edi'];self.assertEqual(len(draws),5)
   for i in draws:self.assertEqual(code[i-1],'mov ebp, dword ptr [esi]')
   self.assertEqual(code.count('call dword ptr [ebp + 0x190]'),5)
   self.assertEqual(self.imports(p)[0x10003060],0x4a1f00)
   self.assertEqual(code[-7:],['mov ecx, esi','push eax','push ebx','call dword ptr [0x10003060]','pop esi','pop ebx','ret 8'])
  raw=self.exe.get_data(0xa1f00,137);self.assertEqual(hashlib.sha256(raw).hexdigest(),'fc6aaf8dc1350fe89ecaf6e797363caa02e17c057db42bed55ca75a9e3d1bdfb')
  code=[f'{i.mnemonic} {i.op_str}'for i in self.md.disasm(raw,0x4a1f00)]
  for line in ['jne 0x4a1f85','call dword ptr [eax + 0x2f0]','mov ecx, dword ptr [esi + 0x3c74]','call dword ptr [0x5a73a8]','mov eax, dword ptr [esi + 0x3c6c]','mov ecx, dword ptr [esi + 0x3c24]','call 0x4351a0']:self.assertIn(line,code)
 def test_candidate_resources_are_complete_original_bytes(self):
  rows=json.loads((Path(__file__).parent/'fixtures/flower-seed-candidates/inventory.json').read_text())
  self.assertEqual({r['container']for r in rows},{'Toyz/'+name+'.toy'for name in ROWS});self.assertEqual(sum(len(r['resources'])for r in rows),48)
  for row in rows:
   name=Path(row['container']).stem;p=PeFile(self.root/'Resource'/row['container']);self.assertEqual(row['sha256'],ROWS[name][0]);self.assertEqual(row['size'],len(p.data))
   expected=[dict(type=r.kind,name=r.name,language=r.language,offset=r.offset,size=r.size,sha256=hashlib.sha256(p.data[r.offset:r.offset+r.size]).hexdigest())for r in p.resources];self.assertEqual(row['resources'],expected);self.assertEqual(sum(r.size for r in p.resources),ROWS[name][2])
if __name__=='__main__':unittest.main()
