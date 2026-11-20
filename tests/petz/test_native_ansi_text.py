"""web/petz/native-ansi-text.js against Windows' own Windows-1252 conversions, for every byte and UTF-16 code unit."""
import ctypes, json, os, subprocess, unittest
from pathlib import Path

ROOT = Path(__file__).parents[2]; NODE = ROOT / '.venv/Lib/site-packages/playwright/driver/node.exe'
SCRIPT = ("import{NATIVE_ANSI_CHARACTERS,nativeAnsiByte}from'./web/petz/native-ansi-text.js';"
          "process.stdout.write(JSON.stringify({characters:NATIVE_ANSI_CHARACTERS.map(c=>c.charCodeAt(0)),bytes:Array.from({length:65536},(_,u)=>nativeAnsiByte(u))}));")


@unittest.skipUnless(os.name == 'nt' and NODE.exists(), 'Windows and Node required')
class NativeAnsiText(unittest.TestCase):
    def test_every_byte_and_code_unit_as_windows_converts_them(self):
        made = json.loads(subprocess.run([str(NODE), '--input-type=module', '-e', SCRIPT], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
        k = ctypes.windll.kernel32
        k.MultiByteToWideChar.argtypes = [ctypes.c_uint, ctypes.c_uint, ctypes.c_char_p, ctypes.c_int, ctypes.c_wchar_p, ctypes.c_int]
        k.WideCharToMultiByte.argtypes = [ctypes.c_uint, ctypes.c_uint, ctypes.c_void_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_void_p]
        wide = ctypes.create_unicode_buffer(2)
        for byte in range(256):
            self.assertEqual(k.MultiByteToWideChar(1252, 0, bytes([byte]), 1, wide, 2), 1)
            self.assertEqual(made['characters'][byte], ord(wide[0]), hex(byte))
        different = []
        for unit in range(0x10000):
            source = (ctypes.c_uint16 * 1)(unit); out = ctypes.create_string_buffer(4)
            # A lone surrogate half has no character: one '?' each, as for the two WM_CHAR messages of a pair.
            expected = out.raw[0] if k.WideCharToMultiByte(1252, 0, source, 1, out, 4, None, None) == 1 else None
            if 0x80 <= unit < 0xa0: expected = unit  # the module's one difference: C1 controls keep their value
            if made['bytes'][unit] != expected: different.append((hex(unit), made['bytes'][unit], expected))
        self.assertEqual(different[:20], [])


if __name__ == '__main__':
    unittest.main()
