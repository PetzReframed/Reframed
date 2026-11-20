"""The browser PC key table against Windows' own US keyboard layout tables.

Loads this machine's kbdus.dll, reads its KbdLayerDescriptor scan-code tables
(base, E0 and E1 prefixes) and checks every BROWSER_PC_KEYS row: the scan code
and prefix must give the row's VK (generic Shift/Ctrl/Alt, as WM_KEYDOWN reports
them), numpad rows must carry KBDNUMPAD with their NumLock-off VK, and a row
with no US VK must be a scan the layout leaves unmapped. Windows only.
"""
import ctypes, json, pathlib, subprocess, sys, unittest
from ctypes import POINTER, Structure, c_ubyte, c_uint32, c_ushort, c_void_p

ROOT = pathlib.Path(__file__).resolve().parents[2]
NODE = ROOT / '.venv/Lib/site-packages/playwright/driver/node.exe'
GENERIC = {0xa0: 0x10, 0xa1: 0x10, 0xa2: 0x11, 0xa3: 0x11, 0xa4: 0x12, 0xa5: 0x12}
KBDNUMPAD = 0x800


class KBDTABLES(Structure):
    _fields_ = [('modifiers', c_void_p), ('vkToWchar', c_void_p), ('deadKey', c_void_p), ('keyNames', c_void_p),
                ('keyNamesExt', c_void_p), ('keyNamesDead', c_void_p), ('vscToVk', POINTER(c_ushort)), ('maxVsc', c_ubyte),
                ('vscToVkE0', c_void_p), ('vscToVkE1', c_void_p), ('localeFlags', c_uint32)]


class VSC_VK(Structure):
    _fields_ = [('vsc', c_ubyte), ('vk', c_ushort)]


def layout():
    descriptor = ctypes.WinDLL('kbdus.dll').KbdLayerDescriptor
    descriptor.restype = POINTER(KBDTABLES)
    t = descriptor().contents

    def pairs(p):
        rows, a, i = {}, ctypes.cast(p, POINTER(VSC_VK)), 0
        while a[i].vsc:
            rows[a[i].vsc] = a[i].vk; i += 1
        return rows
    return [t.vscToVk[i] for i in range(t.maxVsc)], pairs(t.vscToVkE0), pairs(t.vscToVkE1)


@unittest.skipUnless(sys.platform == 'win32' and NODE.is_file(), 'needs Windows kbdus.dll and the Playwright Node runtime')
class BrowserPcKeysKbdusTest(unittest.TestCase):
    def test_every_row_matches_the_windows_us_layout(self):
        script = "import {BROWSER_PC_KEYS} from './web/petz/browser-application-client-input.js';process.stdout.write(JSON.stringify(BROWSER_PC_KEYS));"
        result = subprocess.run([str(NODE), '--input-type=module', '-e', script], text=True, capture_output=True, cwd=ROOT)
        self.assertEqual(result.returncode, 0, result.stderr)
        keys = json.loads(result.stdout)
        base, e0, e1 = layout()

        def us(scan):  # VK with flags for a scan code (0x100 = E0 prefix)
            return e0.get(scan & 255, 0xff) if scan & 0x100 else base[scan] if scan < len(base) else 0xff

        def vk(raw):
            return GENERIC.get(raw & 255, raw & 255)
        for code, row in keys.items():
            scan, want = row[0], row[1]
            with self.subTest(code=code):
                if code == 'Pause':  # E1 1D 45: lParam carries scan 45, unextended
                    self.assertEqual((scan, want, vk(e1[0x1d])), (0x45, 0x13, 0x13)); continue
                if code == 'NumLock':  # scan 45 without E1 is Num Lock; Windows flags it extended
                    self.assertEqual((scan, vk(base[0x45])), (0x145, want)); continue
                raw = us(scan)
                if len(row) == 3:
                    self.assertTrue(raw & KBDNUMPAD, hex(raw)); self.assertEqual(vk(raw), row[2]); self.assertTrue(0x60 <= want <= 0x6e)
                elif want == 0:
                    self.assertEqual(raw & 255, 0xff)
                else:
                    self.assertEqual(vk(raw), want)
        # The variants chosen at run time: Ctrl+Pause (Break) and Alt+Print Screen (SysRq).
        self.assertEqual(vk(e0[0x46]), 0x03)
        self.assertEqual(vk(base[0x54]), 0x2c)


if __name__ == '__main__':
    unittest.main()
