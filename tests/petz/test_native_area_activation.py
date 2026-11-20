import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AreaActivationEvidence(unittest.TestCase):
 def test_complete_entry_exit_download_bitmaps_and_unwind_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x4af9b0,295,'a69e2e7bf2d3ed72af4c424ba0f319e0120039702be6a8871a5a1936c75a996b'),(0x4c9720,509,'4116c7013a0b727d8fda7f002f25911721698cc34410bd5eebd6096d6e6757e0'),(0x40d360,12,'a03df48badbf9c8c95681f54f370b0c652c1f7b32d1e438ba88dd87b18675f5a'),(0x4b0bb0,203,'36dec8c79db78dd04c685533b7a210a5662814ec47ab1f4b07be2a1761ad98fa'),(0x4b0c80,79,'71481abcd7709f54a717ec48ca3d418e8d398be8d0db99d29dc27a2581210adb'),(0x4ce3a0,262,'b676733685f6cbdc440d4f4bf9073f75505375804559290d095ac1d55b673862'),(0x4aefd0,986,'c0bf619b219b40754a67dc510a06a8ec909a7ca9ff3ac3699ff437681487f2e8'),(0x4af3c0,556,'d476ba1697e0a7d164491eca0923465b327916d1928b22d1a71f69d76173b3f7'),(0x4b0390,322,'ee3ed8b9fb11a5a7de2445d3fed828bc0ce2a458c327ead29cf9ae334e914ccc'),(0x5933b0,30,'c4e2ac20479c5884bb28e74ba6e74a133b972200807bc58164d91308bd7490b2'),(0x5933d0,38,'2c896bfa56d3f519c2b4ffc72562002754e318046eaf56cddc73ea3fd2ce14f2'),(0x598f60,33,'3e1eac4b9f3e90e97005d517ba0a67dce90456c9a8e393afd9efd746eca185db'),(0x598f90,16,'29d7e7e2c711ad4bfe00eebaaead0136f19ebd886f2d87198f701bc380a6d141')]:self.assertEqual(hashlib.sha256(a.exe.get_data(address-0x400000,size)).hexdigest(),digest)
 def test_lair_distribution_dispatches_complete_parent_transfer(self):
  import capstone
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  def body(address,size):return {i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(a.exe.get_data(address-0x400000,size),address)}
  area=body(0x4af9b0,295)
  self.assertEqual(area[0x4afa87],('mov','edx, dword ptr [eax + 0x3430]'))
  self.assertEqual(area[0x4afa8d],('lea','ecx, [eax + 0x3430]'))
  self.assertEqual(area[0x4afa97],('push','0'))
  self.assertEqual(area[0x4afa9d],('call','dword ptr [edx + 0x14]'))
  for address,size,digest in [(0x49cdd0,73,'135f5bc4d4b87d85b1cfb382ac5e43e616e6058158766d31ebbb99dc394f5d97'),(0x4c1c60,23,'5a71509cd4ca79f9dfe5adc04f68bf227d612a85a636c47d3ca4f32564215a3f'),(0x4cdf00,53,'c64c21a9191c924229eb31e6109d2f26a153c9ed3441b349cc73f49d0496c664')]:self.assertEqual(hashlib.sha256(a.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  lair=body(0x49cdd0,73)
  self.assertEqual(lair[0x49cded],('mov','ebx, dword ptr [edi]'))
  self.assertEqual(lair[0x49cdef],('call','dword ptr [eax + 0x34]'))
  self.assertEqual(lair[0x49ce00],('call','dword ptr [ebx + 0x38]'))
  self.assertEqual(lair[0x49ce0b],('call','0x4c1c60'))
  parent=body(0x4c1c60,23)
  self.assertEqual(parent[0x4c1c64],('push','-1'))
  self.assertEqual(parent[0x4c1c6d],('call','0x4cdf00'))
  transfer=body(0x4cdf00,53)
  self.assertEqual(transfer[0x4cdf08],('mov','ecx, dword ptr [esi + 0x3b64]'))
  self.assertEqual(transfer[0x4cdf13],('call','0x4c21c0'))
  self.assertEqual(transfer[0x4cdf22],('call','0x4c1fd0'))
  self.assertEqual(transfer[0x4cdf29],('call','0x4cda10'))
 def test_window_change_record_and_size_message_routes(self):
  import capstone
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  # Area::RealCheckForWindowChanges (+6c) and DownloadArea::HandleWindozMessage (+88), ported for WM_WINDOWPOSCHANGED.
  for address,size,digest in [(0x4aee50,372,'f2980751ebfc73b51c0fc1395dcce8192233210658b7dde017e7617f8a241e20'),(0x4b0b60,80,'962468ddba8046d4edc6f4accf70c506bb25ec190acfef35fc896482df9d6b64')]:
   with self.subTest(address=hex(address)):self.assertEqual(hashlib.sha256(a.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  for table,slot,target in [(0x5b590c,0x6c,0x4aee50),(0x5b5a7c,0x6c,0x4aee50),(0x5b5a7c,0x88,0x4b0b60),(0x5b5a7c,0x4c,0x4ae6e0),(0x5b5a7c,0x50,0x4ad490)]:
   with self.subTest(table=hex(table),slot=hex(slot)):self.assertEqual(struct.unpack('<I',a.exe.get_data(table+slot-0x400000,4))[0],target)
  body={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(a.exe.get_data(0x4aee50-0x400000,372),0x4aee50)}
  self.assertEqual(body[0x4aee86],('mov','cl, byte ptr [0x66a138]'))
  self.assertEqual(body[0x4aef5e],('mov','byte ptr [esi + 0x10], cl'))
  self.assertEqual(body[0x4aef61],('mov','byte ptr [esi + 0x11], dl'))
  self.assertEqual(body[0x4aef92],('call','dword ptr [eax + 0x4c]'))
  # WM_SIZE in PetzApp::DoWndProc calls Oberon::FixSpritesOffscreen.
  wnd={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(a.exe.get_data(0x403590-0x400000,2855),0x403590)}
  self.assertIn(('call','0x4ce3a0'),wnd.values())
 def test_photo_dialog_block_and_the_one_writer_of_its_transition_flag(self):
  import capstone
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  imports={i.address:i.name for e in a.exe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  def body(address,size):return {i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(a.exe.get_data(address-0x400000,size),address)}
  def api(row):return imports[int(row[1].split('[')[1].rstrip(']'),16)]
  # Area::RealGoToArea: DlgGlobals (478410) +24 non-NULL, IsWindow, +28 and +30 set -> ShowWindow(5), SetForegroundWindow,
  # PostMessageA(0x85d, 0x84a50000, 0); then +30 = 0 (ebx is zero) and s_WMWinPosNoUpdate = false.
  area=body(0x4aefd0,986)
  self.assertEqual([area[x] for x in (0x4af283,0x4af286,0x4af28d,0x4af299,0x4af2a0,0x4af2a3,0x4af2aa,0x4af2ad)],[('cmp','dword ptr [eax + 0x24], ebx'),('je','0x4af2e9'),('mov','ecx, dword ptr [eax + 0x24]'),('je','0x4af2e9'),('cmp','byte ptr [eax + 0x28], bl'),('je','0x4af2e9'),('cmp','byte ptr [eax + 0x30], bl'),('je','0x4af2e9')])
  self.assertEqual([api(area[x]) for x in (0x4af291,0x4af2ba,0x4af2c9,0x4af2e3)],[b'IsWindow',b'ShowWindow',b'SetForegroundWindow',b'PostMessageA'])
  self.assertEqual([area[x] for x in (0x4af2af,0x4af2cf,0x4af2d0,0x4af2d5,0x4af2ee,0x4af2f9)],[('push','5'),('push','ebx'),('push','0x84a50000'),('push','0x85d'),('mov','byte ptr [eax + 0x30], bl'),('mov','byte ptr [0x66a138], bl')])
  # TransitionArea::RealGoToArea (+78 of its Host table 5b5bec) sets +30 and hides the dialog: IsWindow, +28, ShowWindow(0).
  self.assertEqual(hashlib.sha256(a.exe.get_data(0x4b1660-0x400000,275)).hexdigest(),'8b81aed3747ba96e4c03d9bb144c080a5e7421647aaeaeea856b8de2d2ae20bf')
  self.assertEqual(struct.unpack('<I',a.exe.get_data(0x5b5bec+0x78-0x400000,4))[0],0x4b1660)
  trn=body(0x4b1660,275)
  self.assertEqual([trn[x] for x in (0x4b16b7,0x4b16e8,0x4b16ef)],[('mov','byte ptr [eax + 0x30], 1'),('mov','cl, byte ptr [eax + 0x28]'),('push','0')])
  self.assertEqual([api(trn[x]) for x in (0x4b16d9,0x4b16fa)],[b'IsWindow',b'ShowWindow'])
  # No other code writes DlgGlobals +30 through Get_DlgGlobals: every call of 478410 followed by a byte store to [eax + 0x30].
  text=next(s for s in a.exe.sections if s.Name.startswith(b'.text'));base=0x400000+text.VirtualAddress;data=text.get_data();cs=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);writers=[];at=data.find(b'\xe8')
  while at>=0 and at+5<=len(data):
   if base+at+5+struct.unpack_from('<i',data,at+1)[0]==0x478410:
    following=next(cs.disasm(data[at+5:at+20],base+at+5),None)
    if following is not None and following.mnemonic=='mov' and following.op_str.startswith('byte ptr [eax + 0x30]'):writers.append((following.address,following.op_str))
   at=data.find(b'\xe8',at+1)
  self.assertEqual(writers,[(0x4af2ee,'byte ptr [eax + 0x30], bl'),(0x4b16b7,'byte ptr [eax + 0x30], 1')])
  # Area_Fullscreen::RealGoToArea 4b2250 and Area_Transitory::CloseNonModalDialogs 4b21f0 destroy the dialog instead.
  close=body(0x4b21f0,28);self.assertEqual(close[0x4b21f5],('mov','ecx, dword ptr [eax + 0x24]'));self.assertEqual(api(close[0x4b2205]),b'DestroyWindow')
 def test_canonical_actor_finalization_tables(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  for table in [0x5b5510,0x5b7e28,0x5b88c0,0x5b92d8,0x5b9e98,0x5bad18,0x5b64c8,0x5ba5c8]:
   with self.subTest(table=hex(table)):self.assertEqual(struct.unpack('<I',a.exe.get_data(table+0x208-0x400000,4))[0],0x4a83a0)
 # Area::RealExit 4af3c0 asks every sprite left in the room for +1b0, +10, +1c, +20 (and +18c(5) for a toy). The
 # Bird Feeder's birds (Sprite_BirdFeederBird, module table 3520) stay while it hangs: their table imports
 # AlpoSprite::FixSound 4098f0, XSprite::GetIsPetz/GetIsMice/GetIsToyz 4b2670 and AlpoSprite::GetAdjValue 4206c0.
 def test_bird_feeder_birds_answer_the_exit_virtuals(self):
  import pefile;from pathlib import Path
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'),fast_load=True);exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']])
  exports={e.ordinal:e.address+exe.OPTIONAL_HEADER.ImageBase for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  data=(root/'Resource'/'Toyz'/'Bird Feeder.toy').read_bytes();self.assertEqual(hashlib.sha256(data).hexdigest(),'4ad969267f0caf633fec07b37a08ba7159d06f33785fef48b84578c0e25c6699')
  module=pefile.PE(data=data);base=module.OPTIONAL_HEADER.ImageBase;imports={i.address:i.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  def target(slot):
   thunk=struct.unpack('<I',module.get_data(0x3520+slot,4))[0];code=module.get_data(thunk-base,6);self.assertEqual(code[:2],bytes((0xff,0x25)))
   return exports[imports[struct.unpack('<I',code[2:])[0]]]
  self.assertEqual({hex(s):hex(target(s)) for s in (0x10,0x1c,0x20,0x18c,0x1b0)},{'0x10':'0x4b2670','0x1c':'0x4b2670','0x20':'0x4b2670','0x18c':'0x4206c0','0x1b0':'0x4098f0'})
if __name__=='__main__':unittest.main()
