import hashlib,struct,unittest,os
import pefile
from server.petz.import_assets import load_project_assets
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NurseryInheritanceEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  a=load_project_assets();raw=a.pe(a.resource_root/'Area/Nursery.env').data;cls.env=pefile.PE(data=raw);cls.exe=pefile.PE(os.path.join(os.environ['PETZ_GAME_DIR'],'Petz 5.exe'));exports={e.ordinal:e.address+0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols};cls.imports={i.address:exports[i.ordinal]for m in cls.env.DIRECTORY_ENTRY_IMPORT if m.dll==b'*invalid*'for i in m.imports};assert hashlib.sha256(raw).hexdigest()=='20619f5e170eed6e904ce025948c3c3c7dc4dab5e6a7f4afceb98751e90f0bcd'
 def resolve(self,slot):
  target=struct.unpack('<I',self.env.get_data(0x5024+slot,4))[0];code=self.env.get_data(target-0x10000000,6)
  return self.imports[struct.unpack('<I',code[2:])[0]]if code[:2]==b'\xff\x25'else target
 def test_complete_root_and_inherited_shared_area_host_slots(self):
  self.assertEqual(hashlib.sha256(self.env.get_data(0x5024,0x138)).hexdigest(),'3b53e1adc5acc01f331fe61a22134c132f6bc28bbe70d17759cfb8ef209576c5')
  for slot,target in {0:0x4c0b50,4:0x4c0bc0,0xc:0x4c15d0,0x10:0x4c18d0,0x14:0x4c1c60,0x18:0x4c08e0,0x20:0x4c0a80,0x24:0x4c09c0,0x28:0x4ad580,0x2c:0x4af990,0x34:0x4aeb10,0x38:0x4b0900,0x3c:0x4cfdb0,0x40:0x4cfdb0,0x44:0x4ad470,0x48:0x4ae660,0x4c:0x4ae6e0,0x50:0x4ad490,0x54:0x4932b0,0x58:0x4b0bb0,0x5c:0x4af9b0,0x60:0x4ae7a0,0x70:0x4ad4b0,0x74:0x4ad4c0,0x7c:0x4b0d50,0x88:0x4b0b60,0x9c:0x4b0390,0xa4:0x4ad4f0,0xa8:0x4afe80,0xac:0x4ae420,0xb0:0x4ad510,0xb4:0x4afc60,0xb8:0x4b04e0,0xbc:0x4afd20,0xc0:0x4afda0,0xd0:0x4ad550,0xd8:0x4afe40,0xdc:0x4cfdb0,0xe0:0x4ad570,0xe4:0x4b2670,0xe8:0x4b2670,0xec:0x4b2670,0xf0:0x4aeab0,0xf8:0x4ad580,0x108:0x4b0c80,0x10c:0x4b0530,0x12c:0x4b0d70,0x130:0x4b0dc0}.items():self.assertEqual(self.resolve(slot),target,hex(slot))
 def test_local_overrides_not_misclassified_as_family_room(self):
  for slot,target in {8:0x10002c90,0x1c:0x10002ba0,0x30:0x10002d20,0x78:0x10002b70,0x80:0x10002550,0x84:0x100023c0,0x8c:0x10002780,0x90:0x10002930,0xcc:0x10002a40,0xf4:0x10002ad0}.items():self.assertEqual(self.resolve(slot),target)
  self.assertEqual(self.exe.get_data(0xb2670,3),bytes.fromhex('32c0c3'));self.assertEqual(self.env.get_data(0x2a40,3),bytes.fromhex('b001c3'))
 def test_ledge_deleting_thunk_and_shared_destructor(self):
  self.assertEqual(struct.unpack('<I',self.env.get_data(0x5168+8,4))[0],0x10002ef0)
  self.assertEqual(self.env.get_data(0x2ef0,32),bytes.fromhex('568bf1ff1528450010f644240801740a56ff154843001083c4048bc65ec20400'))
  self.assertEqual(self.imports[0x10004528],0x4c6c00);self.assertEqual(self.imports[0x10004348],0x463fe0)
 def test_original_stock_ledges_and_temporary_only_retirement(self):
  import capstone
  dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  bodies={}
  for rva,size,digest in [(0x2ba0,230,'b7e4f85a1254cf0cd03b38d012abccae964698a041a9a520b11b1f119deadd50'),(0x2d20,449,'22b055095475b73ef10a2c00c9f28135c95f77a6c0863c8f2c3a116c182d8216'),(0x2930,57,'c18033154824f924a749e34b130d2223e1a9216d292f6612ca6da7cf7a9b207f')]:
   raw=self.env.get_data(rva,size);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest)
   rows=list(dis.disasm(raw,0x10000000+rva));self.assertEqual(rows[-1].mnemonic,'ret');self.assertEqual(rows[-1].address+rows[-1].size,0x10000000+rva+size);bodies[rva]={i.address:(i.mnemonic,i.op_str) for i in rows}
  fill=bodies[0x2ba0]
  # The first-fill viewport left is the actual DWORD, not an embedded RECT value.
  self.assertEqual(fill[0x10002baf],('mov','ebx, dword ptr [eax + 0x2ac]'))
  self.assertEqual(fill[0x10002bd0],('lea','eax, [edi + ebx]'))
  self.assertEqual(fill[0x10002bf8],('call','dword ptr [eax + 0xbc]'))
  self.assertEqual(self.env.get_string_at_rva(0x779c),b'Enchanted Box')
  for at,op in {0x10002c27:('mov','al, byte ptr [esp + 0x3c]'),0x10002c30:('jne','0x10002c7c'),0x10002c63:('push','0'),0x10002c65:('push','0x1000779c'),0x10002c79:('call','dword ptr [edx + 0x20]')}.items():self.assertEqual(fill[at],op)
  init=bodies[0x2d20]
  for at,offset,value in [(0x2d6b,0x2c,710),(0x2d73,0x30,299),(0x2d7b,0x34,840),(0x2d83,0x38,304),(0x2e07,0x3c,150),(0x2e0f,0x40,348),(0x2e17,0x44,375),(0x2e1f,0x48,353)]:self.assertEqual(init[0x10000000+at],('mov',f'dword ptr [esp + {hex(offset)}], {hex(value)}'))
  cleanup=bodies[0x2930]
  self.assertEqual([op for op in cleanup.values() if op[0]=='call'],[('call','dword ptr [eax]'),('call','dword ptr [edx]')])
  self.assertEqual(cleanup[0x10002943],('mov','dword ptr [esi + 0xc6c], 0'))
  self.assertEqual(cleanup[0x1000295d],('mov','dword ptr [esi + 0xc70], 0'))
if __name__=='__main__':unittest.main()
