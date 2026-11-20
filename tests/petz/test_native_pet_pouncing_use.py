import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PouncingPetUseEvidence(unittest.TestCase):
 def test_all32_pet_used_holder_and_silent_sound_bindings(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as Audit
  Audit.setUpClass();audit=Audit();read=lambda a,n:audit.exe.get_data(a-0x400000,n);slots={0x274:0x4a88f0,0x220:0x4a86e0,0x2a8:0x519180}
  self.assertEqual(hashlib.sha256(read(0x4a88f0,156)).hexdigest(),'b2c5460660b3233a9de6a9b6e88abf1df9f159b66aa65837c98a914aaf5962db');self.assertEqual(read(0x519180,3),bytes.fromhex('c20800'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8,0x5b7124]:
   for slot,target in slots.items():self.assertEqual(struct.unpack('<I',read(table+slot,4))[0],target)
  count=0
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for s in lib.imports}
   for slot,address in slots.items():
    target=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];thunk=p.get_data(target-p.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],address)
   count+=1
  self.assertEqual(count,32)
