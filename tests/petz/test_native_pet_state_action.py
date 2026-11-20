import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class ActionStateEvidence(unittest.TestCase):
 def test_body_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x104250,0xb1a)).hexdigest(),'0c8a4cd37fc49fe782f3850e195ef69521a0ae42eaf498e9da97bf3defb11107')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be0f8+4,4))[0],0x504250)
  self.assertEqual(p.get_data(0x69cd0,15),bytes.fromhex('8b442404c7410803000000894174c2'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x1ba5c8+0x2a8,4))[0],0x4a8ce0)
 def test_scratching_post_sound_dispatch_and_complete_selector(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Wool Scratching Post.toy'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x249c+0x2a8,4))[0],0x10001220)
  self.assertEqual(hashlib.sha256(p.get_data(0x1220,90)).hexdigest(),'5a31911eb96325b523f5c508b0689baa62f56dc72a79c9524bb2cad25e7ec352')

 def test_event13_infant_default_complete_predicate_and_all_breed_bindings(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests()
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x4cfdf0,11,'aff2ae5d398814da9b2e99b544fe470f85f00824183cc2313077aa27f9131133'),(0x4db1a0,35,'861e308831c20017183858a4367ccd25e829c274f4c1ff1006f2223318223bf3')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(p.get_data(0x1048c1,21),bytes.fromhex('8b168bceff927c04000084c07507c686894b000001'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table-0x400000+0x47c,4))[0],0x4cfdf0)
  count=0
  for row,module,_ in audit.modules():
   imports={symbol.address:symbol.ordinal for entry in module.DIRECTORY_ENTRY_IMPORT for symbol in entry.imports}
   pointer=struct.unpack('<I',module.get_data(row['vtableRva']+0x47c,4))[0]
   code=module.get_data(pointer-module.OPTIONAL_HEADER.ImageBase,6)
   self.assertEqual(code[:2],bytes.fromhex('ff25'))
   self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4cfdf0,row['name']);count+=1
  self.assertEqual(count,32)
 def test_event6_bats_a_non_pet_object(self):
  # 5043e8: target +4b2c answers +10 (pet) first; 50452b..5045ba: +4b1c SetSpeed(rand2(5,20)),
  # pet +374 twice, SetAngle(NormalizeAngle(a<0 ? a+0x80 : 0x80-a)), +274(pet).
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(p.get_data(0x5043e8-0x400000,19).hex(),'8b8e2c4b00008b11ff521084c00f8430010000')
  self.assertEqual(hashlib.sha256(p.get_data(0x50452b-0x400000,143)).hexdigest(),'5cb18a534911a5923ca5de93ff9aefe64cd5c295be6fc387e9d92dd7b7b52cb9')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table-0x400000+0x374,4))[0],0x4b6050)
  self.assertEqual(p.get_data(0x504531-0x400000,4).hex(),'6a146a05')
  self.assertEqual(struct.unpack('<i',p.get_data(0x504538-0x400000,4))[0]+0x50453c,0x490bc0)
  self.assertEqual(struct.unpack('<i',p.get_data(0x504591-0x400000,4))[0]+0x504595,0x490760)

 def test_event6_peer_pet_branch(self):
  # 5043fb..50452b: a pet target. +47c GetIsNewborn: +84 ResetStack(2,5), +bc, +8b8 PushUAction(0x20), then 5045ba
  # (event 8). Otherwise +924 AmIAChildToYou(peer) jumps to 504d40; else GoalToken 51a460(0x41, 0x64, Empty, this,
  # -1,-1,-1) at esp+0x88 goes to peer+3d50 +10, the token is destroyed (500900, 51aaf0 twice) and 504d40 follows.
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x5043fb,304)).hexdigest(),'5ea909fa274f5ee35bd2cf03f47fc9056cce2732f28ca3e5b1b23d2ba4fa727c')
  self.assertEqual(read(0x504403,8).hex(),'ff907c04000084c0')
  self.assertEqual(read(0x504413,4).hex(),'6a056a02');self.assertEqual(read(0x504419,6).hex(),'ff9284000000')
  self.assertEqual(read(0x504427,6).hex(),'ff90bc000000');self.assertEqual(read(0x504433,2).hex(),'6a20');self.assertEqual(read(0x504437,6).hex(),'ff92b8080000')
  self.assertEqual(read(0x50443d,5).hex(),'e978010000') # jmp 5045ba
  self.assertEqual(read(0x50444d,14).hex(),'ff922409000084c00f85e5080000') # +924, jne 504d40
  self.assertEqual(read(0x50445b,3).hex()+read(0x50445e,3).hex(),'83cfff575757')
  rel=lambda at:struct.unpack('<i',read(at+1,4))[0]+at+5
  self.assertEqual(read(0x50446a,1).hex(),'56');self.assertEqual(rel(0x50446b),0x4d3f80) # second target: this pet, built first
  self.assertEqual(rel(0x504477),0x4eace0);self.assertEqual(rel(0x504486),0x4d3f80) # first target: Get_EmptySprite
  self.assertEqual(read(0x50448b,4).hex(),'6a646a41');self.assertEqual(read(0x50448f,7).hex(),'8d8c24bc000000');self.assertEqual(rel(0x50449d),0x51a460)
  self.assertEqual(read(0x5044a2,6).hex(),'8b8e2c4b0000');self.assertEqual(read(0x5044b4,11).hex(),'8b89503d00008b11ff5210')
  self.assertEqual([rel(0x5044fa),rel(0x50450e),rel(0x504521)],[0x500900,0x51aaf0,0x51aaf0]);self.assertEqual(read(0x504526,5).hex(),'e915080000')
  self.assertEqual(read(0x504d40,15).hex(),'8bb6503d00006a038bce8b16ff525c') # this pet's manager +5c(3)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   self.assertEqual([struct.unpack('<I',read(table+slot,4))[0] for slot in (0x47c,0x924,0x84,0xbc,0x8b8)],[0x4cfdf0,0x57f9f0,0x57f980,0x480a60,0x57d400])
  self.assertEqual(read(0x57f9fb,6).hex()+read(0x57fa0f,6).hex(),'ff906c020000'+'ff9220090000') # AmIAChildToYou: +26c(peer), then peer +920(this)

 def test_event8_pet_target_foley_sound_ret8_and_set_used(self):
  # 5045c7..5045ec: event 8 calls target +2a8(2,-1), then +18c(7) against 12. Every pet table's +2a8 is
  # PetSprite::PlayFoleySound 519180 (export 5668), whose whole body is RET 8.
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests()
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  # Otherwise 5045ee..5045f7 calls target +274(this): AlpoSprite::SetUsed 4a88f0 (export 6290), whose
  # no-UsedA branch 4a8956..4a8961 calls +220(0, source), AlpoSprite::SetGrabbing 4a86e0 (export 6152).
  self.assertEqual(read(0x5045c7,37).hex(),'8b8e1c4b00006aff6a028b01ff90a80200008b8e1c4b00006a078b11ff928c01000083f80c')
  self.assertEqual(read(0x5045ee,15).hex(),'8b8e1c4b0000568b01ff9074020000')
  self.assertEqual(read(0x4a8956,17).hex(),'8b4424088b16506a008bceff9220020000')
  self.assertEqual(read(0x519180,3).hex(),'c20800')
  self.assertEqual(audit.exports[5668],(b'?PlayFoleySound@PetSprite@@UAEXW4EFoleySound@@W4EFlavor@@@Z',0x519180))
  self.assertEqual(audit.exports[6290],(b'?SetUsed@AlpoSprite@@UAEXPAV1@@Z',0x4a88f0))
  self.assertEqual(audit.exports[6152],(b'?SetGrabbing@AlpoSprite@@UAEPAV1@PAV1@0@Z',0x4a86e0))
  slots={0x2a8:0x519180,0x274:0x4a88f0,0x220:0x4a86e0}
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual({slot:struct.unpack('<I',read(table+slot,4))[0] for slot in slots},slots)
  count=0
  for row,module,_ in audit.modules():
   imports={symbol.address:symbol.ordinal for entry in module.DIRECTORY_ENTRY_IMPORT for symbol in entry.imports}
   for slot,target in slots.items():
    pointer=struct.unpack('<I',module.get_data(row['vtableRva']+slot,4))[0]
    code=module.get_data(pointer-module.OPTIONAL_HEADER.ImageBase,6)
    self.assertEqual(code[:2],bytes.fromhex('ff25'))
    self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target,row['name'])
   count+=1
  self.assertEqual(count,32)
