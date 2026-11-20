import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalRunawayFilterTests(unittest.TestCase):
 def test_complete_filter_and_endpoint_selection(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x549200,1903)).hexdigest(),'6d8a346dd2e38d8b41a0efcd7959735e5c259a1e6e62987febb4911fc8b3a5c7')
  self.assertEqual(hashlib.sha256(read(0x490a00,38)).hexdigest(),'ddcb005b8e33534416629e51f528fb6a37b3e9fe99ec04c32727a2511698d80a')
  self.assertEqual(struct.unpack('<I',read(0x5be830+12,4))[0],0x549200)
  self.assertEqual(read(6622380,18),b'runawayFromSprite\0')
 def test_alert_plus_8cc_is_57d620_in_every_pet_table(self):
  # runawayFromSprite's alert (5497e9..549804) captures the owner's table, draws 0x412/0x5b1 (490a00) and calls
  # +8cc(selected,1,0). Pet/Cat/Dog and all 32 breeds point +8cc at 57d620 (native-pet-state65.js): when +18c(1)
  # is 0 it calls +b8(a0,-1,a1,a2,-1); the chase filter routes the slot there.
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  dis=Cs(CS_ARCH_X86,CS_MODE_32);ins=lambda a,n:[(i.mnemonic,i.op_str) for i in dis.disasm(read(a,n),a)]
  self.assertEqual(ins(0x5497e9,0x21),[('mov','ebx, dword ptr [esi]'),('push','0'),('push','1'),('push','0x412'),('push','0x5b1'),('call','0x490a00'),('add','esp, 8'),('mov','ecx, esi'),('push','eax'),('call','dword ptr [ebx + 0x8cc]')])
  self.assertEqual(ins(0x57d620,0x32),[('push','esi'),('mov','esi, ecx'),('push','1'),('mov','eax, dword ptr [esi]'),('call','dword ptr [eax + 0x18c]'),('test','eax, eax'),('jne','0x57d64e'),('mov','eax, dword ptr [esp + 0x10]'),('mov','ecx, dword ptr [esp + 0xc]'),('mov','edx, dword ptr [esi]'),('push','-1'),('push','eax'),('mov','eax, dword ptr [esp + 0x10]'),('push','ecx'),('push','-1'),('push','eax'),('mov','ecx, esi'),('call','dword ptr [edx + 0xb8]'),('pop','esi'),('ret','0xc')])
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):self.assertEqual(struct.unpack('<I',read(table+0x8cc,4))[0],0x57d620)
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();count=0
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   address=struct.unpack('<I',p.get_data(row['vtableRva']+0x8cc,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25')
   self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x57d620);count+=1
  self.assertEqual(count,32)
