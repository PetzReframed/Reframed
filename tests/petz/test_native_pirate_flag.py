"""Read-only original Pirate Flag module bodies, virtual dispatch and branch evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class PirateFlagEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ['PETZ_GAME_DIR'])
  cls.module=pefile.PE(str(root/'Resource'/'Toyz'/'Pirate Flag.toy'))
  cls.exe=pefile.PE(str(root/'Petz 5.exe'))
  cls.exports={e.ordinal:e.address+0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  cls.imports={e.address:e for d in cls.module.DIRECTORY_ENTRY_IMPORT for e in d.imports}
 def asm(self,rva,size):
  return {i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.module.get_data(rva,size),0x10000000+rva)}
 def target(self,address):
  code=self.module.get_data(address-0x10000000,6)
  return self.exports[self.imports[struct.unpack('<I',code[2:])[0]].ordinal] if code[:2]==b'\xff\x25' else address
 def test_complete_original_bodies(self):
  self.assertEqual(sha256(self.module.__data__).hexdigest(),'d3145a0070b40b0bf0d6d166bbf2e593085327498208b0dec502c6f33c2952a6')
  for a,n,d in [
   (0x1110,218,'3c374baf81ebd3678a2e15edfbe38dbff449756ea878366cbd47a7f586daa29c'),
   (0x11f0,43,'1891ffe72df3838621c8f2e59c8b7773bc2cf51e75e6c3b23e746c312adb5463'),
   (0x1220,247,'ddd0c5b5098fda4f435c1e070f0954ab28656fdcdf6ea62995883dd976f3cca7'),
   (0x13d0,137,'b2df2eec1c52a4884aeb1be742b75e5e760a09822399d759b96954f761bfd9a9'),
   (0x1460,558,'689b063733903574877ba2f7f15bd2dffec5b6b6e2b5e233b6dfd87b82bcfe8a'),
   (0x1690,34,'840d2b6fa26f04eaaac264aeef59e1d04c4e898f1840a7595df7c54fa80c4fad'),
   (0x1700,608,'f7a58440004006e0cd78dee88abd8ba480f9ee44d902ee04ba2fd61acb6e41fe'),
   (0x1980,308,'0ae6cdf092e38b130b9e83c8f0d83781dae4b52c8c5a1d20fb99dae7a6a3197f'),
   (0x1ac0,94,'cd997ab18afb61fb31805d249aca9a728b459d4fbaf370f0b0d5241439d1b634')]:
   self.assertEqual(sha256(self.module.get_data(a,n)).hexdigest(),d,hex(a))
 def test_complete_root_and_host_tables_and_layout(self):
  root=struct.unpack('<187I',self.module.get_data(0x34e0,748));base=struct.unpack('<187I',self.exe.get_data(0x1ab954,748))
  self.assertEqual({i*4:self.target(a) for i,(a,b) in enumerate(zip(root,base)) if self.target(a)!=b},{0:0x100011f0,0x19c:0x10001690,0x2a8:0x10001ac0,0x2e0:0x10001460,0x2e4:0x100013d0})
  self.assertEqual(struct.unpack('<I',self.module.get_data(0x34b4,4))[0],0x10001980)
  ctor=self.asm(0x1110,218)
  for op in [('mov','dword ptr [esi], 0x100034e0'),('mov','dword ptr [esi + 0x3430], 0x100034ac'),('mov','dword ptr [esi + 0x364c], 0x1000349c'),('mov','dword ptr [esi + 0x130], 0x100037d4'),('lea','eax, [esi + 0x3c78]'),('mov','dword ptr [esi + 0x3c68], ebx')]:self.assertIn(op,ctor.values())
  self.assertFalse(any('0x3c6c' in op for _,op in ctor.values()))
  self.assertEqual(self.asm(0x1b50,158)[0x10001b6e],('push','0x3c84'))
  # Original LoadInfo resource1003 has flags1: Case admission's bit2 test refuses it.
  resource=next(r for group in self.module.DIRECTORY_ENTRY_RESOURCE.entries if group.id==10 for r in group.directory.entries if r.id==1003).directory.entries[0].data.struct
  data=self.module.get_data(resource.OffsetToData,resource.Size)
  self.assertEqual(struct.unpack('<I',data[-4:])[0],1)
 def test_state_dispatch_live_reload_and_sound_fallthrough(self):
  self.assertEqual(struct.unpack('<5I',self.module.get_data(0x1960,20)),(0x1000174a,0x10001781,0x100017eb,0x10001863,0x100018f8))
  choose=self.asm(0x1700,608)
  self.assertEqual(choose[0x1000172e],('call','dword ptr [0x100033a8]'))
  self.assertEqual(choose[0x10001734],('mov','eax, dword ptr [esi + 0x3c68]'))
  self.assertEqual(choose[0x1000173d],('ja','0x1000195e'))
  update=self.asm(0x1980,308)
  for address,op in {
   0x10001988:('call','dword ptr [0x100033b4]'),0x100019c0:('jg','0x100019c9'),
   0x100019d2:('mov','dword ptr [esi + 0x83c], edx'),0x100019f3:('je','0x10001a43'),
   0x10001a54:('jl','0x10001aa3'),0x10001a5c:('call','dword ptr [edx + 0x2b8]'),
   0x10001a36:('call','dword ptr [eax + 0x1f8]'),0x10001aa7:('call','dword ptr [eax + 0x1f8]')}.items():self.assertEqual(update[address],op)
  self.assertEqual(struct.unpack('<4i',self.module.get_data(0x3458,16)),(5,5,15,15))
 def test_owned_strip_alias_and_captured_foley_root(self):
  load=self.asm(0x1460,558)
  for address,op in {0x1000154b:('mov','dword ptr [esi + 0x3c70], eax'),0x100015b7:('mov','dword ptr [esi + 0x3c74], ecx'),0x100015e3:('mov','dword ptr [esi + 0x3c24], ecx'),0x100015ff:('call','dword ptr [0x100033a8]')}.items():self.assertEqual(load[address],op)
  self.assertEqual(self.module.get_data(0x55d8,22),b'%s%s\\%s_FlapLarge.spr\0')
  foley=self.asm(0x1ac0,94)
  self.assertEqual(foley[0x10001ad4],('mov','edi, dword ptr [esi]'))
  self.assertEqual(foley[0x10001ade],('call','dword ptr [0x10003008]'))
  self.assertEqual(foley[0x10001afb],('call','dword ptr [edi + 0x2a4]'))
