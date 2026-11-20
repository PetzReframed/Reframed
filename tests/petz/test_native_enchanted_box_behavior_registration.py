import os,hashlib,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class EnchantedBoxBehaviorEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ['PETZ_GAME_DIR']);cls.pe=pefile.PE(str(root/'Resource/Toyz/Enchanted Box.toy'));cls.exe=pefile.PE(str(root/'Petz 5.exe'));cls.dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
 def test_module_clone_and_destructor_bodies(self):
  for a,n,d in [(0x1b70,12,'a49e4ac1d3c75059ff7c8f714c33ca17dc70ab1a6da3a288e5dd66508e4cd519'),(0x1b80,87,'349c8c3c805d0ee143823c2d6b17fca67048d2b45e307964bb156e58a5b44fc1'),(0x1be0,31,'c5197eb2a10dd9ed7d6aecf622d46f2ec36922dfbced7e786086f4f817c49400'),(0x1c00,12,'5770a671f31c4f635473f009d9ae58b296fafae43f2bef379b975c926f53360a'),(0x1c10,87,'7622f213e0751fe95fadea6da90522622e3e898b212cde49f4a07b92632c4d5a'),(0x1c70,31,'c5197eb2a10dd9ed7d6aecf622d46f2ec36922dfbced7e786086f4f817c49400'),(0x1c90,46,'38732a0881a672bf55658a63f7149d7354466b9d53e53fd5bcd3c84f7cad8044'),(0x1cc0,87,'ca30ee55cc5a352852c5846bff111a769632f470015ed534783882e170794809'),(0x1d20,31,'1bbd2fc85a44e47998ba74ab16e287d6079e45326388e3f11710f7e77e49c80e')]:
   raw=self.pe.get_data(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),d);rows=list(self.dis.disasm(raw,0x10000000+a));self.assertEqual(rows[-1].address+rows[-1].size,0x10000000+a+n);self.assertIn(rows[-1].mnemonic,['ret','jmp'])
 def test_base_constructor_copy_and_destroy_bodies(self):
  for a,n,d in [(0x51ae60,84,'c13c1750f9965a33be17f8e5ac595c34152b41cce8afd4988f0f27ce96271fe2'),(0x51aec0,138,'91632d511fbb1af9b34f8fb1589cb67197dd21f0d2406e3b5fd070046f0ffa2c'),(0x51af50,31,'b763da2b80b98b5bb112f8f52c19ba1ef7652e72c922e96651729c82577c9260'),(0x51b000,46,'7b6a92c97776b0ed946a453bf31f40650948400b8319be6fa6106bdb6285d010'),(0x51b030,70,'404be908aa81abde066056210ed35065da0c01cf8fe28182eb18f77fad3e158f'),(0x524a40,41,'7d0fb35e468fe0102dea71e4ce4595ab8edc71cd8d11191f13031a1646c2643e'),(0x524a70,66,'146d75c834465040d25c9ae3193a4d538eb6c2927b64392edb7725181eff8ed9')]:self.assertEqual(hashlib.sha256(self.exe.get_data(a-0x400000,n)).hexdigest(),d)
 def test_tables_and_original_names(self):
  for table,delete,copy in [(0x68dc,0x1be0,0x1b80),(0x68f8,0x1d20,0x1cc0),(0x6908,0x1c70,0x1c10)]:
   self.assertEqual(struct.unpack('<I',self.pe.get_data(table,4))[0],0x10000000+delete);self.assertEqual(struct.unpack('<I',self.pe.get_data(table+8,4))[0],0x10000000+copy)
  self.assertEqual(struct.unpack('<I',self.pe.get_data(0x8144,4))[0],0x1000817c)
  self.assertEqual(self.pe.get_data(0x817c,18),b'MusicBox_behavior\0');self.assertEqual(self.pe.get_data(0x8774,14),b'MusicBox_plan\0')
