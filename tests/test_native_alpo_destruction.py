import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable and ENV')
class AlpoDestructionEvidence(unittest.TestCase):
 def test_original_destructors_registry_and_constructor_unwind(self):
  root=Path(os.environ['PETZ_GAME_DIR']);e=pefile.PE(str(root/'Petz 5.exe'));p=pefile.PE(str(root/'Resource/Area/Adoption Center.env'))
  for address,size,digest in [(0x4a6bf0,486,'bf084abab0c3f9088e764ef3228948d02965a9531e836d3fa52cab4d6e4940e4'),(0x47c280,715,'13638e3a888b7450e82c6acd08f0b4f3918e00241bd62d8116b95945863b0a90'),(0x47c030,183,'167047acd7f4043ac7b6f2d611a81545c433bcabae2ad1d419e02e666815ad82'),(0x48ba10,122,'6742cbbcbedf2fb7e8cb68999f95fb7c5b019d851022f704bef1390e24e0a384'),(0x4635b0,31,'4e8136ad3856855f0f2c0370c177a5cf979a93285fc50dfa75262bfbef92fe5c'),(0x4c0620,360,'5213baa000e1949b7150f0d57797c3589c7bd1d37753bf607356fb4b2faefd9a'),(0x4cde40,125,'ca9dadf4d7816651a5dff872a428971a414eb4124fbfe6e58656c8cba45fb25c')]:self.assertEqual(sha256(e.get_data(address-0x400000,size)).hexdigest(),digest)
  exports={x.ordinal:0x400000+x.address for x in e.DIRECTORY_ENTRY_EXPORT.symbols};imports={x.address:exports.get(x.ordinal)for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
  self.assertEqual(p.get_data(0x45de,9),bytes.fromhex('8b4df0ff253c530010'));self.assertEqual(imports[0x1000533c],0x4a6bf0)
  self.assertEqual(struct.unpack('<4I',p.get_data(0x6840,16)),(0xffffffff,0x100045c0,0,0x100045de))
  states=struct.unpack('<20I',e.get_data(0x1dca58,80));self.assertEqual(states[::2],(0xffffffff,0,1,2,3,4,5,6,7,8))
  self.assertEqual(states[1::2],(0x598b80,0x598b88,0x598bb7,0x598be0,0x598bee,0x598bfc,0x598c0a,0x598c18,0x598c26,0x598c34))

 def test_event_delivery_snapshot_loops_and_host_capture_order(self):
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x4cefd0,376,'27abdc1964823d14b9d89b840d2ffa047a1db4fbfd51ab70edbc10774e14fa60'),(0x4c9720,509,'4116c7013a0b727d8fda7f002f25911721698cc34410bd5eebd6096d6e6757e0')]:self.assertEqual(sha256(e.get_data(address-0x400000,size)).hexdigest(),digest)
  dis=Cs(CS_ARCH_X86,CS_MODE_32)
  event={i.address:(i.mnemonic,i.op_str) for i in dis.disasm(e.get_data(0xcefd0,376),0x4cefd0)}
  for address,expected in [(0x4cf041,('call','0x4c9720')),(0x4cf06f,('call','dword ptr [edx + 0x460]')),(0x4cf07e,('mov','dword ptr [esp + 0x10], ebx')),(0x4cf0ab,('call','0x4c9720')),(0x4cf10d,('call','dword ptr [edx + 0x790]'))]:self.assertEqual(event[address],expected)
  self.assertEqual(struct.unpack('<8I',e.get_data(0x1de908,32)),(0xffffffff,0x59a750,0,0x59a758,0,0x59a760,0,0x59a768))
  host={i.address:(i.mnemonic,i.op_str) for i in dis.disasm(e.get_data(0xc0620,360),0x4c0620)}
  for address,expected in [(0x4c069b,('mov','edx, dword ptr [edi]')),(0x4c06a0,('call','dword ptr [edx + 0x10]')),(0x4c06c9,('lea','ebp, [eax + edi*4]')),(0x4c06d6,('mov','dword ptr [ebp], 0')),(0x4c073b,('call','dword ptr [edx + 0x6c]')),(0x4c0749,('mov','eax, dword ptr [esi - 0x10c]'))]:self.assertEqual(host[address],expected)
  self.assertEqual(e.get_string_at_rva(0x1b68e0),b"Host %s's OnceOnly")

 def test_persistent_host_save_does_not_propagate_into_deferred_children(self):
  from capstone import Cs,CS_ARCH_X86,CS_MODE_32
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  body=e.get_data(0xc0620,360)
  self.assertEqual(sha256(body).hexdigest(),'5213baa000e1949b7150f0d57797c3589c7bd1d37753bf607356fb4b2faefd9a')
  host={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(body,0x4c0620)}
  # Save checks shutdown or this Host's persist byte. The later delete-mode
  # branch checks shutdown alone; child +6c(1) carries no persistence intent.
  for address,expected in [
   (0x4c0681,('mov','cl, byte ptr [eax + 0x2d]')),
   (0x4c0686,('jne','0x4c0696')),
   (0x4c0688,('mov','al, byte ptr [esi - 0x112]')),
   (0x4c0690,('jne','0x4c0696')),
   (0x4c0692,('xor','eax, eax')),
   (0x4c0696,('mov','eax, 1')),
   (0x4c069d,('push','eax')),
   (0x4c06a0,('call','dword ptr [edx + 0x10]')),
   (0x4c06a8,('mov','cl, byte ptr [eax + 0x2d]')),
   (0x4c06ad,('je','0x4c06eb')),
   (0x4c06eb,('mov','al, byte ptr [esi - 0x112]')),
   (0x4c06f3,('jne','0x4c071e')),
   (0x4c0719,('call','0x477fd0')),
   (0x4c0739,('push','1')),
   (0x4c073b,('call','dword ptr [edx + 0x6c]')),
  ]:self.assertEqual(host[address],expected)
