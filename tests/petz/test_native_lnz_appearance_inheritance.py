import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class AppearanceInheritanceEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_full_bodies_and_owned_children(self):
  for a,n,h in [(0x4c7ca0,648,'dbf72c8df9c9a624e1b1a43301b313f40ef29ef93da953c0c42b113e1f2891e1'),(0x4c7f30,441,'bebd9421057cba6ca77e944ba196e00eba5a5650b33a909615d707d50bb8b68b'),(0x4c80f0,335,'21c915b53684040a22ca24e361907ba5fa96b7eb7696873c3a62a23f104eaa78'),(0x4c8880,191,'fdecd46b76b573dae0876bc48a9b4aa42a3d314d049786f168fd7894edbd2b65'),(0x4c8a00,42,'4af61a41ae347def1af2de5dff23f78cc6d42122b374de8cea5d76e09423d195'),(0x4c0190,97,'f3f2a49513413025ee3efcf4604b205b722cc0b71b7fd3899db6f9a0613f73b5'),(0x4c0200,175,'15422219c23258dcb6f0117c309fa6b380b5a37884356e237129ad2136b48ab8'),(0x4c8ba0,38,'50fbaaa9dab1087a500490a853cb9dbaeb8853d0ff03ad0a14f498446c61b897'),(0x4bb880,95,'5587fa8a4b2f5998be81ac1f1782ca081b81e219401e9ff47426d924d908e631'),(0x4bb8e0,17,'ec3ae1fef0443cd093839d11316c5c3c500c7700303d3e6d2101d591de5e0c70'),(0x4bdb60,50,'35316e01105e70695f5074830e594b6bf2f7d1eba261c431198cedf338cc1667'),(0x4bdcb0,49,'5245870f6d0c9b7046566cf766d7b7b007dcc6dd78bf749757870ab1caa5c3f7'),(0x534eb0,39,'a7ece53be77daec911f92d5e8d87c7c0e8f9af51fbd3f1d57d6336e1db3f40ae'),(0x45b3a0,25,'c5377531f96be0416b813ca5eabe4c8be2a0c43c20b6074d6a0e1fae76075a33')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].address+ins[-1].size,a+n);self.assertEqual(ins[-1].mnemonic,'call'if a==0x4c7ca0 else'ret')
  self.assertEqual(struct.unpack('<I',self.read(0x5b67f0,4))[0],0x4bb8e0);self.assertEqual(struct.unpack('<I',self.read(0x5b688c,4))[0],0x4bc8e0)
 def test_mutation_map_and_eh(self):
  self.assertEqual(struct.unpack('<2I',self.read(0x4c8240,8)),(0x4c8157,0x4c81f9));self.assertEqual(list(self.read(0x4c8248,9)),[0,0,0,0,0,0,1,0,0])
  for descriptor,handler,digest in [(0x5de1e8,0x59a080,'5699f3a4c06af31944144a63d51961d416e3719a54af380647772edd5dda4ddd'),(0x5de210,0x59a0a0,'13d22d7b6d82c6c71aa6b96cfb601e0e3d9ca3107389ee691231eebc2c9d1249')]:
   h=struct.unpack('<8I',self.read(descriptor,32));self.assertEqual(h[:2],(0x19930520,1));self.assertEqual(struct.unpack('<2I',self.read(h[2],8)),(0xffffffff,handler));self.assertEqual(hashlib.sha256(self.read(handler,8)).hexdigest(),digest)
 def test_original_duplicate_index_and_parent_capture_evidence(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4c7ca0,648),0x4c7ca0)}
  self.assertEqual(c[0x4c7d3c],('call','0x4c8a00'));self.assertEqual(c[0x4c7d41],('test','eax, eax'));self.assertEqual(c[0x4c7d43],('je','0x4c7d51'))
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4c80f0,335),0x4c80f0)}
  for a,w in {0x4c813e:('mov','dword ptr [esp + 0x4c], ecx'),0x4c81cc:('mov','eax, dword ptr [esi + 0xf0]'),0x4c81f5:('mov','ecx, dword ptr [esp + 0x4c]'),0x4c81fb:('call','dword ptr [edx + 4]'),0x4c8204:('call','dword ptr [eax + 4]')}.items():self.assertEqual(c[a],w)
