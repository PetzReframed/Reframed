import ctypes,sys,unittest
from ctypes import wintypes
@unittest.skipUnless(sys.platform=='win32','requires real Windows USER32')
class DefaultMenuMessageOracle(unittest.TestCase):
 def test_live_hidden_window_default_initmenupopup_returns_zero_and_retains_menu(self):
  u=ctypes.WinDLL('user32',use_last_error=True)
  u.CreateWindowExW.argtypes=[wintypes.DWORD,wintypes.LPCWSTR,wintypes.LPCWSTR,wintypes.DWORD,ctypes.c_int,ctypes.c_int,ctypes.c_int,ctypes.c_int,wintypes.HWND,wintypes.HMENU,wintypes.HINSTANCE,ctypes.c_void_p];u.CreateWindowExW.restype=wintypes.HWND
  u.CreatePopupMenu.restype=wintypes.HMENU
  u.DefWindowProcA.argtypes=[wintypes.HWND,wintypes.UINT,wintypes.WPARAM,wintypes.LPARAM];u.DefWindowProcA.restype=wintypes.LPARAM
  u.IsMenu.argtypes=[wintypes.HMENU];u.IsMenu.restype=wintypes.BOOL
  u.DestroyMenu.argtypes=[wintypes.HMENU];u.DestroyWindow.argtypes=[wintypes.HWND]
  hwnd=u.CreateWindowExW(0,'STATIC','Petz default-menu oracle',0x80000000,0,0,16,16,None,None,None,None);self.assertTrue(hwnd)
  menu=u.CreatePopupMenu();self.assertTrue(menu)
  try:
   for flags in [0,1,0x10000]:
    self.assertEqual(u.DefWindowProcA(hwnd,0x117,menu,flags),0);self.assertTrue(u.IsMenu(menu))
  finally:
   self.assertTrue(u.DestroyMenu(menu));self.assertTrue(u.DestroyWindow(hwnd))
