"""XAbstractDraw::theirIdealBitmap 662cb0: one memory with the game palette 662cd8.

The original's exported tagBIGBITMAPHEADER at 662cb0 is a 40-byte
BITMAPINFOHEADER followed by the 256-entry game palette, so 662cd8 is
662cb0+0x28 and the palette ends at 6630d8 (662cb0+1064). The port keeps
global662cd8 as a view of global662cb0+0x28 (browser-native-application.js);
check_browser_ideal_bitmap verifies the live page."""
import os, unittest
from pathlib import Path
import pefile, capstone


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original EXE')
class IdealBitmapEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.imports = {i.address: i.name for e in cls.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}

    def code(self, address, size):
        disasm = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32).disasm(self.pe.get_data(address - 0x400000, size), address)
        return {i.address: (i.mnemonic, i.op_str) for i in disasm}

    def test_export_and_layout(self):
        exports = {e.name: self.pe.OPTIONAL_HEADER.ImageBase + e.address for e in self.pe.DIRECTORY_ENTRY_EXPORT.symbols if e.name}
        self.assertEqual(exports[b'?theirIdealBitmap@XAbstractDraw@@2UtagBIGBITMAPHEADER@@A'], 0x662cb0)
        # InitPlatformScreenPort 43df30's 16-bit table loop walks 662cd8 up to 6630d8.
        code = self.code(0x43e1bc, 0x42)
        self.assertEqual(code[0x43e1bc], ('mov', 'esi, 0x662cd8'))
        self.assertEqual(code[0x43e1f8], ('cmp', 'esi, 0x6630d8'))
        self.assertEqual(0x6630d8 - 0x662cb0, 40 + 256 * 4)

    def test_screen_port_writes_the_header(self):
        # 43df30: biSize 40, biCompression BI_RGB, biClrUsed 0, biPlanes 1, biBitCount 24.
        code = self.code(0x43e0fc, 0x30)
        self.assertEqual([code[a] for a in (0x43e0fc, 0x43e106, 0x43e110, 0x43e11a, 0x43e123)], [
            ('mov', 'dword ptr [0x662cb0], 0x28'), ('mov', 'dword ptr [0x662cc0], 0'), ('mov', 'dword ptr [0x662cd0], 0'),
            ('mov', 'word ptr [0x662cbc], 1'), ('mov', 'word ptr [0x662cbe], 0x18')])

    def test_platform_port_passes_662cb0_to_create_dib_section(self):
        # 43d970: width, height and bit count written into the header, then
        # CreateDIBSection(theirSrcWinGDC, 662cb0, DIB_RGB_COLORS, ...) twice.
        head = self.code(0x43d98f, 0x1c)
        self.assertEqual(head[0x43d98f], ('mov', 'dword ptr [0x662cb8], eax'))
        self.assertEqual(head[0x43d99a], ('mov', 'dword ptr [0x662cb4], ecx'))
        self.assertEqual(head[0x43d9a4], ('mov', 'word ptr [0x662cbe], dx'))
        self.assertEqual(self.code(0x43da5d, 6)[0x43da5d], ('mov', 'edi, dword ptr [0x5a704c]'))
        self.assertEqual(self.imports[0x5a704c], b'CreateDIBSection')
        first = self.code(0x43da6b, 0x0d)
        self.assertEqual([first[a] for a in (0x43da6b, 0x43da6e, 0x43da70, 0x43da76)], [('push', '0'), ('push', '0'), ('push', '0x662cb0'), ('call', 'edi')])
        second = self.code(0x43db0d, 0x13)
        self.assertEqual([second[a] for a in (0x43db0d, 0x43db0f, 0x43db15, 0x43db1e)], [('push', '0'), ('push', '0x662cb0'), ('mov', 'word ptr [0x662cbe], 0x18'), ('call', 'edi')])

    def test_create_petz_palette_writes_662cd8_and_highlight_into_243(self):
        # 450320: palette.bmp +0x36, 256 RGBQUADs, copied to 662cd8.
        copy = self.code(0x4503c8, 0x0f)
        self.assertEqual([copy[a] for a in (0x4503c8, 0x4503cd, 0x4503d0, 0x4503d5)], [
            ('mov', 'ecx, 0x100'), ('add', 'esi, 0x36'), ('mov', 'edi, 0x662cd8'), ('rep movsd', 'dword ptr es:[edi], dword ptr [esi]')])
        # Truecolor only: GetSysColor(0..19) into these indices (243 is slot 16).
        self.assertEqual(self.code(0x45055b, 6)[0x45055b], ('mov', 'ebp, dword ptr [0x5a74a0]'))
        self.assertEqual(self.imports[0x5a74a0], b'GetSysColor')
        table = self.code(0x45056e, 0xa0)
        self.assertEqual(table[0x45056e], ('jle', '0x450647'))
        slots = [table[0x450574], table[0x450608]] + [table[a] for a in range(0x450578, 0x450608, 8)]
        self.assertEqual(slots[0], ('mov', 'dword ptr [esp + 0x20], eax'))  # eax = 8
        self.assertEqual(slots[1], ('mov', 'dword ptr [esp + 0x6c], ebx'))  # ebx = 0xff
        self.assertEqual([op.split(', ')[1] for _, op in slots[2:]], ['9'] + [hex(v) for v in range(0xe5, 0xf4)] + ['0xf6', '0xf7'])
        # Every depth (the jle target): 243 <- GetSysColor(COLOR_HIGHLIGHT 13), 231 <- GetSysColor(COLOR_MENU 4).
        tail = self.code(0x450647, 0x3b)
        self.assertEqual([tail[a] for a in (0x450647, 0x450649, 0x45064d, 0x450659, 0x45065f)], [
            ('push', '0xd'), ('call', 'ebp'), ('mov', 'byte ptr [0x6630a6], al'), ('mov', 'byte ptr [0x6630a5], dl'), ('mov', 'byte ptr [0x6630a4], al')])
        self.assertEqual(0x6630a4, 0x662cd8 + 243 * 4)
        self.assertEqual([tail[a] for a in (0x450654, 0x450664, 0x45066c, 0x450677, 0x45067d)], [
            ('push', '4'), ('call', 'ebp'), ('mov', 'byte ptr [0x663076], al'), ('mov', 'byte ptr [0x663075], cl'), ('mov', 'byte ptr [0x663074], al')])
        self.assertEqual(0x663074, 0x662cd8 + 231 * 4)


if __name__ == '__main__':
    unittest.main()
