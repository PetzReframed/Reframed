"""Independent USER32 evidence on a private, never-activated desktop."""
import ctypes as c
from ctypes import wintypes as w
import os
import unittest


@unittest.skipUnless(os.name == 'nt', 'Requires Windows USER32')
class WindowsMinimizeTests(unittest.TestCase):
    def test_startup_minimize_and_restore_preserve_normal_and_maximized_states(self):
        user = c.WinDLL('user32', use_last_error=True)
        kernel = c.WinDLL('kernel32', use_last_error=True)

        def api(library, name, result, args):
            function = getattr(library, name)
            function.restype, function.argtypes = result, args
            return function

        create_desktop = api(user, 'CreateDesktopW', w.HANDLE,
                             [w.LPCWSTR, w.LPCWSTR, c.c_void_p, w.DWORD, w.DWORD, c.c_void_p])
        get_desktop = api(user, 'GetThreadDesktop', w.HANDLE, [w.DWORD])
        set_desktop = api(user, 'SetThreadDesktop', w.BOOL, [w.HANDLE])
        close_desktop = api(user, 'CloseDesktop', w.BOOL, [w.HANDLE])
        get_thread = api(kernel, 'GetCurrentThreadId', w.DWORD, [])
        create = api(user, 'CreateWindowExW', w.HWND,
                     [w.DWORD, w.LPCWSTR, w.LPCWSTR, w.DWORD, c.c_int, c.c_int, c.c_int, c.c_int,
                      w.HWND, w.HMENU, w.HINSTANCE, c.c_void_p])
        destroy = api(user, 'DestroyWindow', w.BOOL, [w.HWND])
        show = api(user, 'ShowWindow', w.BOOL, [w.HWND, c.c_int])
        client_rect = api(user, 'GetClientRect', w.BOOL, [w.HWND, c.POINTER(w.RECT)])
        client_to_screen = api(user, 'ClientToScreen', w.BOOL, [w.HWND, c.POINTER(w.POINT)])
        window_rect = api(user, 'GetWindowRect', w.BOOL, [w.HWND, c.POINTER(w.RECT)])

        class Placement(c.Structure):
            _fields_ = [('length', w.UINT), ('flags', w.UINT), ('showCmd', w.UINT),
                        ('minimum', w.POINT), ('maximum', w.POINT), ('normal', w.RECT)]

        placement = api(user, 'GetWindowPlacement', w.BOOL, [w.HWND, c.POINTER(Placement)])
        previous = get_desktop(get_thread())
        private = create_desktop(f'PetzMinimizeTest{os.getpid()}', None, None, 0, 0x1ff, None)
        self.assertTrue(private, c.get_last_error())
        hwnd = None
        try:
            self.assertTrue(set_desktop(private), c.get_last_error())
            hwnd = create(0, 'STATIC', 'Private window semantics test', 0xcf0000,
                          100, 120, 800, 600, None, None, None, None)
            self.assertTrue(hwnd, c.get_last_error())

            def state():
                value, rect = Placement(), w.RECT()
                value.length = c.sizeof(value)
                self.assertTrue(placement(hwnd, c.byref(value)))
                self.assertTrue(client_rect(hwnd, c.byref(rect)))
                return value.showCmd, value.flags, tuple(getattr(value.normal, k) for k in
                       ('left', 'top', 'right', 'bottom')), (rect.right, rect.bottom)

            initial = state()
            self.assertEqual(initial[:3], (1, 0, (100, 120, 900, 720)))
            self.assertFalse(show(hwnd, 6))  # Hidden initial owner becomes minimized.
            self.assertEqual(state(), (2, 0, initial[2], (0, 0)))
            point, minimized_rect = w.POINT(), w.RECT()
            self.assertTrue(client_to_screen(hwnd, c.byref(point)))
            self.assertTrue(window_rect(hwnd, c.byref(minimized_rect)))
            # Desktop policy chooses the icon position; ClientToScreen uses
            # that origin without the restored window's chrome offsets.
            self.assertEqual((point.x, point.y), (minimized_rect.left, minimized_rect.top))
            offset = w.POINT(-17, 23)
            self.assertTrue(client_to_screen(hwnd, c.byref(offset)))
            self.assertEqual((offset.x, offset.y), (point.x-17, point.y+23))
            self.assertTrue(show(hwnd, 9))
            self.assertEqual(state(), initial)
            self.assertTrue(show(hwnd, 3))
            maximized = state()
            self.assertEqual(maximized[:3], (3, 2, initial[2]))
            self.assertTrue(show(hwnd, 6))
            self.assertTrue(show(hwnd, 6))
            self.assertEqual(state(), (2, 2, initial[2], (0, 0)))
            self.assertTrue(show(hwnd, 9))
            self.assertEqual(state(), maximized)
            self.assertTrue(show(hwnd, 9))
            self.assertEqual(state(), (1, 2, initial[2], initial[3]))
            self.assertTrue(show(hwnd, 6))
            self.assertEqual(state(), (2, 0, initial[2], (0, 0)))
            self.assertTrue(show(hwnd, 9))
            self.assertEqual(state(), initial)
        finally:
            if hwnd:
                destroy(hwnd)
            set_desktop(previous)
            close_desktop(private)
