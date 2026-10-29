"""USER32 behavior reached by Growing Up dialog 186's unconditional cleanup."""
import ctypes
import sys
import unittest
from ctypes import wintypes as w


@unittest.skipUnless(sys.platform == 'win32', 'Requires Windows USER32')
class ControlSubclassResetOracle(unittest.TestCase):
    def test_static_zero_userdata_can_reset_procedure_without_losing_text(self):
        u = ctypes.WinDLL('user32', use_last_error=True)
        u.CreateWindowExA.argtypes = [w.DWORD, w.LPCSTR, w.LPCSTR, w.DWORD, ctypes.c_int,
                                     ctypes.c_int, ctypes.c_int, ctypes.c_int, w.HWND,
                                     w.HMENU, w.HINSTANCE, ctypes.c_void_p]
        u.CreateWindowExA.restype = w.HWND
        suffix = 'PtrA' if ctypes.sizeof(ctypes.c_void_p) == 8 else 'A'
        get = getattr(u, 'GetWindowLong' + suffix)
        set_ = getattr(u, 'SetWindowLong' + suffix)
        get.argtypes = [w.HWND, ctypes.c_int]
        set_.argtypes = [w.HWND, ctypes.c_int, ctypes.c_ssize_t]
        get.restype = set_.restype = ctypes.c_ssize_t
        u.SendMessageA.argtypes = [w.HWND, w.UINT, w.WPARAM, w.LPARAM]
        u.SendMessageA.restype = ctypes.c_ssize_t
        u.DestroyWindow.argtypes = [w.HWND]
        u.DestroyWindow.restype = w.BOOL
        text = b'Original control text'
        hwnd = u.CreateWindowExA(0, b'STATIC', text, 0x80000000, 0, 0, 24, 24,
                                 None, None, None, None)
        self.assertTrue(hwnd)
        try:
            previous = get(hwnd, -4)
            self.assertTrue(previous)
            self.assertEqual(get(hwnd, -21), 0)
            ctypes.set_last_error(0)
            self.assertEqual(set_(hwnd, -4, 0), previous)
            self.assertEqual(ctypes.get_last_error(), 0)
            replacement = get(hwnd, -4)
            self.assertTrue(replacement)
            self.assertNotEqual(replacement, previous)
            self.assertEqual(u.SendMessageA(hwnd, 14, 0, 0), len(text))
            self.assertEqual(set_(hwnd, -4, previous), replacement)
            self.assertEqual(get(hwnd, -4), previous)
        finally:
            self.assertTrue(u.DestroyWindow(hwnd))
