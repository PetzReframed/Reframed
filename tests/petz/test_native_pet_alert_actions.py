import unittest,os,hashlib,struct,json,re
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original modules')
class PetAlertActionEvidence(unittest.TestCase):
 def test_full_bodies_tables_and_recovered_all57_mappings(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));c=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  self.assertEqual(hashlib.sha256(p.get_data(0x16e6c0,101)).hexdigest(),'b2af7661f7e535cbe25c6fc46ae35cea146ef0c2c35c08710e09a094d162186a')
  for a,n,d in[(0x56e230,88,'546079dc24acfcf62a66d28335b27136ffecc3464df27100229189502f67184a'),(0x56e288,39,'c7d9dfe37211470f24cbdfa82e6b87e10796f8e4e3204023921a8e35ac5de487'),(0x56e2b0,805,'b6ba9966b92ba554ef97a1d91957d51e111f70f99f8e150356a5e04802495183'),(0x56e5d8,228,'c3e75d054d31954e80a116a6ef744a001021689bd4e9b7435f81b0cc464d863c'),(0x4f4a30,27,'8d6fab858643b19b7dc7db00d05d11e69a38908cc2be86f3e5a7d94b34afafe0')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),d)
  rows=[]
  for a in struct.unpack('<57I',p.get_data(0x16e5d8,228)):
   ins=[]
   for i in c.disasm(p.get_data(a-0x400000,20),a):
    ins.append(i)
    if i.mnemonic=='ret':break
   if ins[0].mnemonic=='mov':base=int(ins[0].op_str.split(', ')[1],0);rows.append([base,base])
   else:
    self.assertEqual([i.mnemonic for i in ins],['neg','sbb','and','add','ret']);mask=int(ins[2].op_str.split(', ')[1],0);base=int(ins[3].op_str.split(', ')[1],0);rows.append([base,base-256+mask])
  source=(Path(__file__).parents[2]/'web/petz/native-pet-alert-actions.js').read_text();self.assertEqual(json.loads(re.search(r'const actions=(.*);',source).group(1)),rows)
  for table in[0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,a in[(0x820,0x56e230),(0x824,0x56e2b0),(0x6c0,0x4f4a30)]:self.assertEqual(struct.unpack('<I',p.get_data(table+slot-0x400000,4))[0],a)
