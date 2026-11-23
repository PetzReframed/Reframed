"""Read-only complete Editor backdrop and reached bitmap helper evidence."""
from pathlib import Path
from hashlib import sha256
import os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class EditorBackdropEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  root=Path(os.environ['PETZ_GAME_DIR']);cls.editor=pefile.PE(str(root/'Resource/Area/Editor.env'));cls.exe=pefile.PE(str(root/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,p,r,n,base):return {i.address:(i.mnemonic,i.op_str) for i in self.md.disasm(p.get_data(r,n),base+r)}
 def test_complete_native_bodies_and_three_unwind_states(self):
  for p,a,n,h in [(self.editor,0xf300,1506,'ab1160227b45bac835f4427aecdb0bbc7e7d7d9dd54c54406524cb81d359cf32'),(self.exe,0x36ef0,1710,'8a0ff61a46fc5d0914e9f5eebd6f9c8bb436eb1731899cf3bd81451e541f3220'),(self.exe,0x3759e,96,'9ccbe7eb41c222fbabe3bf012888f3fc726df41838a2cf58e0ec591800bf749f'),(self.exe,0x36380,296,'339edd9babea8c3e3cb46b7b62dbbfe1d0dd025c446fdd90f7b7dff44ac76a63'),(self.exe,0x359b0,126,'cae0eeac428495558e6738dc6a81356f7b0aab784a27d604e118e0a59c1a8943')]:self.assertEqual(sha256(p.get_data(a,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<3I',self.editor.get_data(0x22578,12)),(0x19930520,3,0x10022598));self.assertEqual(struct.unpack('<6I',self.editor.get_data(0x22598,24)),(0xffffffff,0x1001bb80,0,0x1001bb8c,0xffffffff,0x1001bb9a))
 def test_editor_load_bitmaps_slot_calls_backdrop_force_zero(self):
  self.assertEqual(struct.unpack('<I',self.editor.get_data(0x202dc+0x9c,4))[0],0x1000f2f0)
  self.assertEqual(self.editor.get_data(0xf2f0,8),bytes.fromhex('6a00e809000000c3'))
 def test_outer_captured_imports_live_renderer_and_publication(self):
  a=self.asm(self.editor,0xf300,1506,0x10000000)
  for p,op in {0x1000f315:('sub','esp, 0x188'),0x1000f447:('mov','ebp, dword ptr [0x1001d4d8]'),0x1000f4df:('mov','ebx, dword ptr [0x1001d730]'),0x1000f4e8:('call','ebx'),0x1000f4f6:('call','ebx'),0x1000f504:('call','ebx'),0x1000f506:('mov','edi, dword ptr [esi]'),0x1000f517:('call','dword ptr [edi + 0x18]'),0x1000f593:('mov','edi, dword ptr [0x1001d584]'),0x1000f5b3:('call','edi'),0x1000f7c3:('mov','dword ptr [eax + 4], esi'),0x1000f7cd:('mov','byte ptr [eax + 0x10], 1'),0x1000f7d1:('call','dword ptr [0x1001d580]'),0x1000f7e4:('mov','esi, dword ptr [0x1001d730]'),0x1000f8c1:('call','dword ptr [0x1001d4f4]'),0x1000f8df:('ret','4')}.items():self.assertEqual(a[p],op)
  self.assertEqual(struct.unpack('<9I',self.editor.get_data(0xf8e4,36)),(0x1000f56c,0x1000f585,0x1000f60a,0x1000f64e,0x1000f6bd,0x1000f791,0x1000f727,0x1000f74e,0x1000f771))
 def test_validator_original_bmp_checks_and_explicit_jpeg_dependency(self):
  a=self.asm(self.exe,0x36ef0,1710,0x400000)
  for p,op in {0x436f08:('sub','esp, 0x3f0'),0x436fc8:('call','0x441ce0'),0x437107:('call','0x442e20'),0x437178:('call','0x442f10'),0x43733a:('cmp','dword ptr [ebp - 0x38], 0x36'),0x437464:('cmp','word ptr [ebp - 0x50], 0x4d42'),0x437497:('cmp','dword ptr [ebp - 0x1b8], ebx'),0x4374cd:('cmp','byte ptr [ebp + 0x10], bl'),0x43751b:('call','0x5942c0')}.items():self.assertEqual(a[p],op)
  self.assertEqual(a[0x43741b],('mov','eax, 0x41'));self.assertEqual(a[0x437430],('ret',''))
 def test_error_parameter_copy_preserves_explicit_original_overflow_boundary(self):
  a=self.asm(self.exe,0x374cd,80,0x400000)
  self.assertEqual(a[0x4374d9],('push','0x3ff'));self.assertEqual(a[0x4374df],('push','0x6444a8'));self.assertEqual(a[0x4374e4],('call','0x490050'))
  a=self.asm(self.exe,0x90050,55,0x400000)
  self.assertEqual(a[0x490068],('inc','ecx'));self.assertEqual(a[0x49006f],('cmp','esi, edi'));self.assertEqual(a[0x490073],('mov','byte ptr [ecx + edi - 1], 0'))
 def test_memory_load_order_flags_and_depth_unsigned_sprite_bounds(self):
  a=self.asm(self.exe,0x36380,296,0x400000)
  for p,op in {0x43638e:('je','0x43642a'),0x4364a5:('ret','0x10'),0x43644a:('call','0x4376e0'),0x43646a:('call','0x4426b0'),0x43648d:('call','0x439c30'),0x436496:('call','0x442700'),0x43649d:('jne','0x43644f')}.items():self.assertEqual(a[p],op)
  d=self.asm(self.exe,0x359b0,126,0x400000);self.assertEqual(d[0x4359d3],('movsx','edi, word ptr [esp + 0x10]'));self.assertEqual(d[0x4359f0],('jb','0x4359fa'));self.assertEqual(d[0x435a12],('jae','0x435a26'))
 def test_editor_surface_slots_are_exact_import_thunks(self):
  for slot,thunk,iat,target in [(4,0x1a978,0x1d71c,0x469860),(8,0x1a972,0x1d718,0x4098f0),(12,0x1a96c,0x1d714,0x469800),(16,0x1a966,0x1d6b4,0x45b520),(20,0x1a960,0x1d6b0,0x469710),(24,0x1a95a,0x1d708,0x43f230),(28,0x1a954,0x1d704,0x469830)]:
   self.assertEqual(struct.unpack('<I',self.editor.get_data(0x2043c+slot,4))[0],0x10000000+thunk);self.assertEqual(self.editor.get_data(thunk,6),b'\xff\x25'+struct.pack('<I',0x10000000+iat));entry=next(i for m in self.editor.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.address==0x10000000+iat);export=next(x for x in self.exe.DIRECTORY_ENTRY_EXPORT.symbols if x.ordinal==entry.ordinal);self.assertEqual(export.address+0x400000,target)
if __name__=='__main__':unittest.main()
