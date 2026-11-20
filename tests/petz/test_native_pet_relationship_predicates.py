import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class RelationshipPredicateEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_predicate_bodies(self):
  for slot,address,size,digest in ENTRIES:
   raw=self.read(address,size);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);ins=list(self.audit.dis.disasm(raw,address));self.assertEqual(ins[-1].address+ins[-1].size,address+size);self.assertEqual(ins[-1].mnemonic,'ret')
  self.assertEqual(self.read(0x4ad570,7).hex(),'8b8174060000c3')
  self.assertEqual(struct.unpack('<d',self.read(0x5b9db0,8))[0],1.1574074074074073e-5)
 def test_all_breed_bindings(self):
  for slot,address,_,_ in ENTRIES:
   for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],address)
   for row,pe,_ in self.audit.modules():
    imports={s.address:s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports};target=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];code=pe.get_data(target-pe.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(self.audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],address,(row['name'],slot))


 def test_recognized_area_e0_bindings_are_exact_live_field674_getter(self):
  from pathlib import Path
  import pefile
  for table in [0x5b590c,0x5b7c54,0x5b5a7c]:
   self.assertEqual(struct.unpack('<I',self.read(table+0xe0,4))[0],0x4ad570)
  for name,rva,digest in [('Adoption Center.env',0x5cc0,'45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6'),('Family Room.env',0x73e0,'aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb')]:
   path=Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/name
   data=path.read_bytes();self.assertEqual(hashlib.sha256(data).hexdigest(),digest)
   pe=pefile.PE(data=data);target=struct.unpack('<I',pe.get_data(rva+0xe0,4))[0];thunk=pe.get_data(target-pe.OPTIONAL_HEADER.ImageBase,6)
   self.assertEqual(thunk[:2],b'\xff\x25')
   imports={symbol.address:symbol.ordinal for library in pe.DIRECTORY_ENTRY_IMPORT for symbol in library.imports}
   self.assertEqual(self.audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x4ad570,name)
  self.assertEqual(self.read(0x4ad570,7),bytes.fromhex('8b8174060000c3'))

ENTRIES=[(1404, 5415184, 243, '41a5b7390433eb3a601dba7633e25f0a70111aef228b33e281f03a4eb44513c4'), (1408, 5415440, 98, '13eee2b5bf6ca3c39f2f6dbfd63022778f1bc7f67796938adee7cbd10e2bb0ad'), (1412, 5415552, 8, '8f4c40424b51cc54d6e14f071a4eaa216475c55aecd8766d07b9346bfb8f7070'), (1416, 5415568, 62, '1fd1bb0e9c96bb8991472f04afbd95df90caeb94319f1df110c5fa5b3ce88e6b'), (1420, 5415632, 99, '68745184dca07c71975b8c7517b1f0fa0dd4b59bee9b133d8e7917d9392a8e02'), (1444, 5415744, 94, '1294fb0b4e29fa28bde6a5f5c834b7f44418ef949d457bf562342e6f36859ab3'), (1448, 5415840, 93, '929fbe07c51210bc98e4687798fad403850b010c02d9f62ec2598fc9b227967d'), (1452, 5415936, 104, '5f4675c7fbc1c8101788165f2b532c04cde84b824a71f0a0e6bd561dc4b08a1c'), (1424, 5416048, 124, '898edb8232a5f0e7549365d9d7fcd2467cb2e7deadad39949fbb0979a8569a69'), (1428, 5416176, 72, 'fc9017d06b3377fbc2bf17e173b2c100141925bfc8b5db2792c8539a8c3dc996'), (1432, 5416256, 240, 'ddcffb9324522adde09a85288ee1838e1bf9187baeda5458d0ca00a95b56189b')]
