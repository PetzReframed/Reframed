import os,struct,tempfile,unittest
from types import SimpleNamespace
from pathlib import Path
from server.petz.assets import AssetStore,AssetError
from server.petz.native_application_icon_resources import APPLICATION_ICON_BUNDLE_FILE,extract_application_icon_resources,decode_application_icon_resources,native_application_icon_sources
class ApplicationIconTests(unittest.TestCase):
 def test_original_group_and_complete_members(self):
  root=os.environ.get('PETZ_GAME_DIR')
  if not root:self.skipTest('PETZ_GAME_DIR required')
  assets=AssetStore(Path(root));bundle=extract_application_icon_resources(assets);group,small,large=decode_application_icon_resources(bundle)
  self.assertEqual(struct.unpack_from('<HHH',group),(0,1,2))
  self.assertEqual([struct.unpack_from('<H',group,i)[0] for i in [18,32]],[99,100])
  self.assertEqual([struct.unpack_from('<I',group,i)[0] for i in [14,28]],[len(small),len(large)])
  self.assertEqual([struct.unpack_from('<ii',b,4) for b in [small,large]],[(16,32),(32,64)])
  with tempfile.TemporaryDirectory() as folder:
   Path(folder,APPLICATION_ICON_BUNDLE_FILE).write_bytes(bundle)
   self.assertEqual(native_application_icon_sources(SimpleNamespace(root=Path(folder))),native_application_icon_sources(assets))
  for offset in [0,len(bundle)-1]:
   changed=bytearray(bundle);changed[offset]^=1
   with self.assertRaises(AssetError):decode_application_icon_resources(bytes(changed))
  with self.assertRaises(AssetError):decode_application_icon_resources(bundle+b'\0')

 @unittest.skipUnless(os.name=='nt','Windows shared-icon lifetime oracle')
 def test_windows_shared_load_icon_survives_destroy_until_module_retirement(self):
  import ctypes
  from ctypes import wintypes as w
  root=os.environ.get('PETZ_GAME_DIR')
  if not root:self.skipTest('PETZ_GAME_DIR required')
  # LOAD_LIBRARY_AS_DATAFILE maps original resources without executing game code.
  kernel=ctypes.WinDLL('kernel32',use_last_error=True);user=ctypes.WinDLL('user32',use_last_error=True)
  kernel.LoadLibraryExW.argtypes=[w.LPCWSTR,w.HANDLE,w.DWORD];kernel.LoadLibraryExW.restype=w.HMODULE
  kernel.FreeLibrary.argtypes=[w.HMODULE];kernel.FreeLibrary.restype=w.BOOL
  user.LoadIconW.argtypes=[w.HINSTANCE,ctypes.c_void_p];user.LoadIconW.restype=w.HICON
  user.DestroyIcon.argtypes=[w.HICON];user.DestroyIcon.restype=w.BOOL
  module=kernel.LoadLibraryExW(str(Path(root,'Petz 5.exe')),None,2)
  self.assertTrue(module)
  try:
   icon=user.LoadIconW(module,100);self.assertTrue(icon)
   self.assertEqual(user.DestroyIcon(None),0)
   for _ in range(2):
    self.assertNotEqual(user.DestroyIcon(icon),0)
    self.assertEqual(user.LoadIconW(module,100),icon)
  finally:self.assertNotEqual(kernel.FreeLibrary(module),0)
