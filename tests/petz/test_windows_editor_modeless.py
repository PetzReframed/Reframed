"""Hidden USER32 oracle for the original Editor modeless dialog template."""
import ctypes as c
import os
import sys
import unittest
from ctypes import wintypes as w
from pathlib import Path
from server.petz.assets import AssetStore
from server.petz.native_application_ui_resources import extract_application_ui_resources


@unittest.skipUnless(sys.platform == 'win32' and os.environ.get('PETZ_GAME_DIR'), 'Requires Windows and verified original assets')
class EditorModelessOracle(unittest.TestCase):
    def test_hidden_creation_and_destruction_order(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        assets = AssetStore(root)
        extract_application_ui_resources(assets)  # verify the executable and resource provenance
        pe = assets.pe(root / 'Petz 5.exe')
        resource = next(r for r in pe.resources if (r.kind, r.name, r.language) == ('5', '252', '1033'))
        raw = c.create_string_buffer(pe.data[resource.offset:resource.offset + resource.size])
        u, k = c.WinDLL('user32', use_last_error=True), c.WinDLL('kernel32', use_last_error=True)
        k.LoadLibraryExW.argtypes = [w.LPCWSTR, w.HANDLE, w.DWORD]
        k.LoadLibraryExW.restype = w.HMODULE
        k.FreeLibrary.argtypes = [w.HMODULE]
        module = k.LoadLibraryExW(str(root / 'Petz 5.exe'), None, 2)  # LOAD_LIBRARY_AS_DATAFILE; no original code runs
        self.assertTrue(module)
        proc_type = c.WINFUNCTYPE(c.c_ssize_t, w.HWND, w.UINT, w.WPARAM, w.LPARAM)
        u.CreateDialogIndirectParamA.argtypes = [w.HINSTANCE, c.c_void_p, w.HWND, proc_type, w.LPARAM]
        u.CreateDialogIndirectParamA.restype = w.HWND
        u.GetDlgItem.argtypes = [w.HWND, c.c_int]
        u.GetDlgItem.restype = w.HWND
        u.DestroyWindow.argtypes = [w.HWND]
        u.IsWindow.argtypes = u.IsWindowVisible.argtypes = [w.HWND]
        u.CheckDlgButton.argtypes = [w.HWND, c.c_int, w.UINT]
        u.SendMessageA.argtypes = [w.HWND, w.UINT, w.WPARAM, w.LPARAM]
        u.SendMessageA.restype = c.c_ssize_t
        try:
            for destroy_init in (False, True):
                with self.subTest(destroy_init=destroy_init):
                    events, missing, selections = [], [], []
                    @proc_type
                    def procedure(hwnd, message, wp, lp):
                        if message in (48, 272, 2, 130):
                            events.append((message, bool(u.GetDlgItem(hwnd, 10001)), bool(u.IsWindowVisible(hwnd))))
                        if message == 272:
                            missing.append(u.CheckDlgButton(hwnd, 1270, 0))
                            combo = u.GetDlgItem(hwnd, 1379)
                            for text in (b'First scene', b'Second scene'):
                                value = c.create_string_buffer(text)
                                u.SendMessageA(combo, 0x143, 0, c.addressof(value))
                                selections.append(u.SendMessageA(combo, 0x147, 0, 0))
                            if destroy_init:
                                u.DestroyWindow(hwnd)
                            return 1
                        return 0
                    hwnd = u.CreateDialogIndirectParamA(module, raw, None, procedure, 0)
                    try:
                        self.assertEqual(bool(hwnd), not destroy_init)
                        self.assertEqual(missing, [0])
                        self.assertEqual(selections, [-1, -1])
                    finally:
                        if hwnd and u.IsWindow(hwnd):
                            u.DestroyWindow(hwnd)
                    self.assertEqual(events, [(48, False, False), (272, True, False), (2, True, False), (130, False, False)])
        finally:
            k.FreeLibrary(module)
