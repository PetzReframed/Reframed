"""Original WinMenu drawing evidence for browser-native-popup-look.js.

Pins the bodies of the owner-draw handlers in Petz 5.exe and the instructions
that give the look its numbers: 406b00 measures with DEFAULT_GUI_FONT
(GetStockObject 0x11, DrawTextA DT_CALCRECT|DT_SINGLELINE 0x420), Go To rows
text+0x29 by 0x1d, Pick A Pet rows from SM_CYMENU (0xf) and SM_CXMENUCHECK
(0x47); 407540 copies the area icon to (+3,+2), starts the text area at +0x1e,
the text at +0x21 (+1+0x20), dithers from +0x1d, embosses with DrawStateA
DST_TEXT|DSS_DISABLED (0x21) and draws DT_VCENTER|DT_SINGLELINE (0x24) text;
406db0 starts the text at left+SM_CXMENUCHECK+3 and stamps bitmap 507 with
SRCPAINT (0xee0086); 406740 creates the pink/blue sex brushes and loads 507;
407cc0 creates the WS_POPUP|WS_THICKFRAME window with WS_EX_TOPMOST|WS_EX_WINDOWEDGE."""
import hashlib, os, unittest
from pathlib import Path
import pefile, capstone

BODIES = [(0x406740, 244, '0c8a33b4a2689603f8237aae7b2b7da0a928532318c28ff79e0413140651842c'),
          (0x406b00, 683, 'd22af0f994c1c3a901a736dd09866a9709c2bd669036918a7073a6021b2d5383'),
          (0x406db0, 1924, '8f40c7ffbed65a36fdb26a6713c62fabbadfe6aa775f39cb53b911e6597458f7'),
          (0x407540, 1363, '253046866f37a914ac311c41c0a1fab28944ced760e45b8004e6ff9de4bedcf8'),
          (0x407aa0, 220, 'de50d9b4cb44ee47adbb22f216f1aeed149f745d4196c9732a4a8122ba3b1df7'),
          (0x407b80, 202, 'd4531ea01788bf3ac8dec87cd8c8f344a8cbf1a7a7aa5f91a2e027b198bea273'),
          (0x407fd0, 469, '63a168e425391330a0f608d8fc6c7ae0d0c428499ac18934a9ecc940f62bbd54'),
          (0x408340, 462, '36e319df9c4eeed5dfdddc7cb026c97047adc87c906ac327a1025d7e6a91b2c4')]
INSTRUCTIONS = {
    0x406740: [(0x4067e0, 'push', '0x2b79ef0'), (0x4067ea, 'push', '0x2ffca82'), (0x40680f, 'push', '0x1fb')],
    0x406b00: [(0x406b14, 'cmp', 'eax, 0xbb8'), (0x406b1f, 'cmp', 'eax, 0xf9f'), (0x406b54, 'push', '0x11'), (0x406b70, 'push', '0x420'),
               (0x406bb9, 'push', '0x47'), (0x406bc1, 'push', '0xf'), (0x406cfe, 'push', '0x11'), (0x406d58, 'add', 'ecx, 0x29'),
               (0x406d5e, 'mov', 'dword ptr [esi + 0x10], 0x1d')],
    0x406db0: [(0x40712c, 'lea', 'eax, [ecx + eax + 3]'), (0x40714b, 'push', '0x21'), (0x407188, 'push', '0x24'), (0x407356, 'push', '0xee0086')],
    0x407540: [(0x40774c, 'push', '0xcc0020'), (0x407751, 'add', 'edx, 2'), (0x407758, 'add', 'eax, 3'), (0x407769, 'add', 'eax, 0x1e'),
               (0x40791f, 'add', 'ecx, 0x20'), (0x407932, 'push', '0x21'), (0x40797f, 'push', '0x24'), (0x4079e5, 'add', 'eax, 0x1d'),
               (0x407a22, 'push', '0x8800c6')],
}
SIZES = {a: n for a, n, _ in BODIES}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original EXE')
class BrowserNativePopupLookEvidence(unittest.TestCase):
    def setUp(self):
        self.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))

    def test_bodies(self):
        for a, n, digest in BODIES:
            self.assertEqual(hashlib.sha256(self.pe.get_data(a - 0x400000, n)).hexdigest(), digest, hex(a))

    def test_drawing_constants(self):
        md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        for start, wanted in INSTRUCTIONS.items():
            code = {i.address: (i.mnemonic, i.op_str) for i in md.disasm(self.pe.get_data(start - 0x400000, SIZES[start]), start)}
            for address, mnemonic, operands in wanted:
                self.assertEqual(code.get(address), (mnemonic, operands), hex(address))

    def test_custom_menu_window_style(self):
        md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        code = {i.address: (i.mnemonic, i.op_str) for i in md.disasm(self.pe.get_data(0x407cc0 - 0x400000, 539), 0x407cc0)}
        self.assertEqual(code[0x407e14], ('push', '0x80040000'))  # WS_POPUP | WS_THICKFRAME
        self.assertEqual(code[0x407e23], ('push', '0x108'))       # WS_EX_WINDOWEDGE | WS_EX_TOPMOST
        imports = {i.address: i.name for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
        for address, name in [(0x5a70c4, b'GetStockObject'), (0x5a75f0, b'DrawTextA'), (0x5a75ec, b'GetSystemMetrics'), (0x5a74a0, b'GetSysColor'), (0x5a7460, b'DrawStateA'), (0x5a7508, b'CreateWindowExA')]:
            self.assertEqual(imports[address], name)

    def test_runaway_stamp_bitmap(self):
        """Bitmap 507 is the 115x100 monochrome stamp 406db0 draws for dwItemData bit 0."""
        import struct
        kind = next(e for e in self.pe.DIRECTORY_ENTRY_RESOURCE.entries if e.id == 2)
        entry = next(e for e in kind.directory.entries if e.id == 507).directory.entries[0].data.struct
        raw = self.pe.get_data(entry.OffsetToData, entry.Size)
        self.assertEqual(struct.unpack_from('<iiHH', raw, 4), (115, 100, 1, 1))


if __name__ == '__main__':
    unittest.main()
