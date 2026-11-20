"""Original keyboard of the 407cc0 custom popup, for browser-native-popup-platform.js.

407cc0 (WinMenu::PFTrackPopupMenu) installs WH_GETMESSAGE 406620 and WH_KEYBOARD
4066a0 (the inlined body of WinMenu::DoMenuKeyboardHookProc 408bb0, on WinMenu
658868). The keyboard hook passes key releases (lParam bit 31) on and takes every
press: VK_RETURN goes to the menu window as WM_CHAR 0xd, any other key as
WM_KEYDOWN. The window procedure 406710 tail-calls WinMenu::DoMenuWndProc 408510:
WM_CREATE sets the selection +40 to -1; WM_KEYDOWN VK_MENU (0x12) and VK_ESCAPE
(0x1b) set +40 = -1 and call EndMenu 407ee0; VK_DOWN (0x28) and VK_UP (0x26) step
+40 over all rows (+24 = GetMenuItemCount), wrapping; every other key goes to
DefWindowProcA. WM_CHAR 0xd beeps (MessageBeep(-1)) on a grayed row (state & 3)
and otherwise ends the menu with row +40."""
import hashlib, os, struct, unittest
from pathlib import Path
import pefile, capstone

BODIES = [(0x408510, 1471, 'cc2ad6e383697e0a25abbc3cab7ee8492c0335c1ed98ca57e16b4edd97d29674'),
          (0x408bb0, 105, '91c5943f6b931ba2f467118cf0c3bf883fa1f69a0b34b952612a7ede95e69564'),
          (0x4066a0, 0x6e, '06057ab0281f8c5e6a9e77e06b11f510e27e1c0a409143576c679a1465ee7efc')]


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original EXE')
class BrowserNativePopupKeysEvidence(unittest.TestCase):
    def setUp(self):
        self.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        self.read = lambda a, n: self.pe.get_data(a - 0x400000, n)
        md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        self.code = lambda a, n: {i.address: (i.mnemonic, i.op_str) for i in md.disasm(self.read(a, n), a)}

    def test_bodies(self):
        for a, n, digest in BODIES:
            self.assertEqual(hashlib.sha256(self.read(a, n)).hexdigest(), digest, hex(a))

    def test_hooks_and_window_procedure(self):
        code = self.code(0x407e9a, 0x20)
        self.assertEqual([code[a] for a in (0x407e9c, 0x407ea1, 0x407ea7, 0x407eac)],
                         [('push', '0x406620'), ('push', '3'), ('push', '0x4066a0'), ('push', '2')])  # WH_GETMESSAGE, WH_KEYBOARD
        self.assertEqual(self.code(0x40672a, 5)[0x40672a], ('call', '0x408510'))
        hook = self.code(0x4066a0, 0x6e)
        self.assertEqual(hook[0x4066c5], ('test', 'edx, 0x80000000'))  # a release passes on (return 0)
        self.assertEqual(hook[0x4066d1], ('cmp', 'ecx, 0xd'))
        self.assertEqual(hook[0x4066dc], ('push', '0x102'))            # VK_RETURN as WM_CHAR
        self.assertEqual(hook[0x4066f5], ('push', '0x100'))            # any other key as WM_KEYDOWN
        imports = {i.address: i.name for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
        for address, name in [(0x5a7470, b'SetWindowsHookExA'), (0x5a7568, b'SendMessageA'), (0x5a7478, b'MessageBeep'), (0x5a7528, b'DefWindowProcA')]:
            self.assertEqual(imports[address], name)

    def test_key_dispatch(self):
        code = self.code(0x40854c, 0x10)
        self.assertEqual([code[0x40854c], code[0x40854f]], [('or', 'eax, 0xffffffff'), ('mov', 'dword ptr [esi + 0x40], eax')])  # WM_CREATE
        code = self.code(0x408637, 0x20)
        self.assertEqual([code[0x40863b], code[0x40863e], code[0x408649], code[0x40864f]],
                         [('add', 'eax, -0x12'), ('cmp', 'eax, 0x16'), ('mov', 'cl, byte ptr [eax + 0x408b7c]'), ('jmp', 'dword ptr [ecx*4 + 0x408b6c]')])
        targets = struct.unpack('<4I', self.read(0x408b6c, 16))
        cases = {0x12 + i: targets[b] for i, b in enumerate(self.read(0x408b7c, 0x17))}
        self.assertEqual({vk: hex(t) for vk, t in cases.items() if t != 0x408a43},
                         {0x12: '0x408656', 0x1b: '0x408656', 0x26: '0x4086d7', 0x28: '0x408675'})
        cancel, down, up = self.code(0x408656, 0x20), self.code(0x408675, 0x20), self.code(0x4086d7, 0x20)
        self.assertEqual([cancel[0x40865d], cancel[0x408664]], [('mov', 'dword ptr [esi + 0x40], 0xffffffff'), ('call', '0x407ee0')])
        self.assertEqual([down[0x408686]], [('mov', 'dword ptr [esi + 0x40], 0')])  # past the last row: the first
        self.assertEqual(up[0x4086e5], ('mov', 'ecx, dword ptr [esi + 0x24]'))         # before the first: count-1
        enter = self.code(0x40873d, 0x50)
        self.assertEqual([enter[a] for a in (0x40873d, 0x408758, 0x40875f, 0x408761, 0x40877a)],
                         [('cmp', 'dword ptr [esp + 0x78], 0xd'), ('test', 'byte ptr [eax + edx*4 + 0xc], 3'), ('push', '-1'), ('call', 'dword ptr [0x5a7478]'), ('call', '0x407ee0')])


if __name__ == '__main__':
    unittest.main()
