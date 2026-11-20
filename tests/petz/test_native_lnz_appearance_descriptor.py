import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class AppearanceDescriptorEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_descriptor_and_owned_children(self):
  for a,n,digest in [(0x4c8260,1225,'d1dbfeeb3456bcb89079ab7223e0e722af1afe2cec869b36ebb9a74d5b33994d'),(0x4c8760,207,'acd693d5235995437b9aed33484170c88e1ed4be7e84d7749a5b5e7922947bfa'),(0x4c8730,42,'22ead0671da51caf567c58a414c66f2056da91ae399596534c5cad54cae19958'),(0x4c8940,62,'4301440427ba7b46ca9e286dbddf806f38788bc96033854e28ed186d88805305'),(0x4c8980,30,'7fa9ef3720fce09bb3adc5d084c4e7daf469aac1d710a9a691220258e4ce8e90'),(0x4c8ab0,233,'157700554f186f5757848a616018cf41ce61447f06534c18e5b4a09e773ad167'),(0x4c89e0,31,'7dc0df2db0c5144a84b4c75e39db98357ded0f18cbff0f96d70e56198995ec9c'),(0x4418b0,152,'ab557a6a7d1626e395ceb27b2e596febfed08ff9ace74f4ab918cbb5b036e2f6'),(0x4bb900,176,'fced6d926ef04e7362ad4cba6b11defb96da904dc000f664f31ca71c2951e40b'),(0x4cf360,43,'66c1c42bc36bd47e678bb9db5e2af8db26c74ffd987e93d75c1b9affe311c320'),(0x41b300,46,'647cd82c103e6dabc6c74091aa1e2d02192d12e9a0bc67a6decd7d4edcc47276'),(0x4c8850,42,'5151db87711ad1df1e910944e0979baa955858c4498757ab4b1ed2cd9e7d998c'),(0x530da0,59,'7fa10c7ee510bc2a7c5d3a03f4857deac0b34d59b3e87c65fe142a3587502db7'),(0x490ef0,72,'4db527a8e5e654ff0f34e4f2ed71c7241c475d421fb72ec864c4d5ab5bdba5e0')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].address+ins[-1].size,a+n);self.assertEqual(ins[-1].mnemonic,'ret')
 def test_all_twelve_unwind_states(self):
  h=struct.unpack('<8I',self.read(0x5de238,32));self.assertEqual(h[:2],(0x19930520,12));entries=struct.unpack('<24I',self.read(h[2],96));self.assertEqual(entries[::2],(0xffffffff,0,1,0xffffffff,3,3,3,3,3,0xffffffff,9,10));self.assertEqual(entries[1::2],tuple(0x59a0c0+i*11 for i in range(12)));self.assertEqual(hashlib.sha256(self.read(0x59a0c0,132)).hexdigest(),'ec5e8248bac56adfb9824f01d5a84683f47478cfff40b39abffe500733ae14e1')
 def test_all32_parent_virtuals_and_filename_constants(self):
  for row,pe,_ in self.audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   for slot,target in [(0x494,0x420bb0),(0x498,0x4207a0),(0x49c,0x519180),(0x18,0x4fa790 if row['name'].endswith('.dog') and row['name']!='Pig.dog' else 0x4b9230)]:
    address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];body=pe.get_data(address-0x10000000,6)
    if body[:2]==b'\xff\x25':self.assertEqual(self.audit.exports[imports[struct.unpack('<I',body[2:])[0]]][1],target)
    elif slot==0x49c:self.assertEqual(row['name'],'Chinchilla Persian.cat');self.assertEqual(body[:3],b'\xc2\x08\x00')
    else:self.assertIn(row['name'],['Bunny.cat','Pig.dog']);self.assertEqual(slot,0x18);self.assertEqual(body[:3],b'\x32\xc0\xc3')
  for a,value in [(0x64928c,b'\\PtzFiles\\Dog\\\0'),(0x64927c,b'\\PtzFiles\\Cat\\\0'),(0x649274,b'.lnz\0'),(0x6459e4,b'%s%s\\%s%s\0')]:self.assertEqual(self.read(a,len(value)),value)
