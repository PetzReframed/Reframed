import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class MixSpotEvidence(unittest.TestCase):
 def test_full_spot_body_and_complete_bounded_children(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests();p=a.exe
  for address,size,digest in [
   (0x488f50,2163,'5f24717e55ca46e57d2e62eff37c82965f7668161ae95391de406ba95798b77e'),
   (0x48a8b0,43,'fc6df16f37c157d4e9e4025855e645cd31fa4a6972ff63e07cf32e015818d0a0'),
   (0x48a8e0,33,'04d55c1cd3102e7ecbe68f0e842340af8c9d425846ebe5e4f7b485e1d6c0cc3d'),
   (0x45adc0,42,'dede708b41f5aaf272aabb15ea38f4abbabc3a45ed134d266d9a04836fe57437'),
   (0x48ae90,63,'59bc13bc084f3fda23d72519c56e67b524a66f785608ff4238ab4b97aa69c2bd'),
   (0x4897d0,45,'392b654cd044af0a208819d231a94ee953812bddd17f7e8e355e5e566697d4e2'),
   (0x489800,42,'1bec8d279a84feb3a1f974f8322898d545e0a61f159046c08aa949b59dd76b32'),
   (0x46b820,102,'06e0a57bb89a9cb25c8a43a93b549ec2ed60cb3e47fac37485ce295e15403e3c'),
   (0x46c780,176,'5066473f845f16c8c7f4ce3461441fb263c59c526008ff7244e4004963674405'),
   (0x46c830,70,'63a7784c45644e4f233736eb0ad14a518642f547e732f2801eb5698e5ad78272'),
   (0x48fae0,159,'c44acf12fc1d299945d3a7cd7bfe13d1d2001a3fa4ae1524e30590575474a130'),
   (0x482160,26,'de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36'),
   (0x490570,27,'4745fab223107b454eb172c8da41f4acf1104f1970f3650d723d823cbde4b526'),
   (0x463ff0,132,'7531abfbe328f58773fc49c1b808ca8ba3fac829c8f28e4a0b5f728bf50563d8')]:
   raw=p.get_data(address-0x400000,size);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);ins=list(a.dis.disasm(raw,address));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,address+size)
 def test_complete_selector_and_original_virtual_binding(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests();p=a.exe;read=lambda address,n:p.get_data(address-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x488d70,103)).hexdigest(),'2410b17988e1a33bd9ffbf2c4000d9b68c0380cb5aa3a192496da1dcbd4d7e5d');self.assertEqual(struct.unpack('<II',read(0x5aa99c+0x90,8)),(0x488d70,0x488f50))
  instructions=list(a.dis.disasm(read(0x488d70,103),0x488d70));self.assertEqual((instructions[-1].mnemonic,instructions[-1].op_str),('ret','4'));self.assertEqual([(i.mnemonic,i.op_str)for i in instructions if i.mnemonic=='call'],[('call','dword ptr [edx + 0x94]')])
