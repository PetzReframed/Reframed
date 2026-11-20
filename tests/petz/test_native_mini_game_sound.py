"""Original static XSound lifetime and MiniGame playback body evidence."""
import hashlib
import os
from pathlib import Path
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

class NativeMiniGameSoundEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5')) / 'Petz 5.exe'
        if not path.is_file():
            raise unittest.SkipTest('Original executable required')
        cls.exe = pefile.PE(str(path))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def body(self, address, size, digest):
        data = self.exe.get_data(address - 0x400000, size)
        self.assertEqual(hashlib.sha256(data).hexdigest(), digest)
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(data, address)]

    def test_static_constructor_and_once_only_exit_guard(self):
        start = self.body(0x593370, 22, '3d5277fb42b0b6bff77333c52d45163a10168fe1815ae86a1e56b307bd451cf7')
        self.assertEqual(start, ['mov ecx, 0x66bf70', 'call 0x48b9b0', 'push 0x593390', 'call 0x59428c', 'pop ecx', 'ret '])
        stop = self.body(0x593390, 31, '6fd44c4c0a52bef5848e1f68668cd91c4dfd32034288dfcddc65eed4cca6d975')
        self.assertIn('mov cl, byte ptr [0x66bf68]', stop)
        self.assertIn('mov al, 1', stop)
        self.assertLess(stop.index('mov byte ptr [0x66bf68], cl'), stop.index('jmp 0x48ba10'))
        self.assertIn('mov ecx, 0x66bf70', stop)

    def test_lazy_load_retains_returned_byte_and_has_no_constructor_side_effect(self):
        body = self.body(0x593b50, 30, '2601e0809b99581f68c8d1887a54097ce13f38d8201027270a908bc2dc341ab8')
        self.assertEqual([line for line in body if line.startswith('call ')], ['call 0x48ba90'])
        for line in ['mov al, byte ptr [0x66c0a8]', 'jne 0x593b6d', 'push 0x65848c', 'mov ecx, 0x66bf70', 'mov byte ptr [0x66c0a8], al']:
            self.assertIn(line, body)
        self.assertEqual(self.exe.get_string_at_rva(0x25848c), b'\\Art\\Sprites\\MiniGames\\Sounds_MiniGame.txt')

    def test_playback_uses_six_arguments_standalone_fx_and_global_xsound(self):
        body = self.body(0x593cc0, 72, '8c7e1bec7c6d91af8872ab2fb767d920a35a3739cef9641bd261deef342a22c6')
        for line in ['sub esp, 0x10', 'mov ecx, dword ptr [esp + 0x20]', 'mov edx, dword ptr [esp + 0x24]', 'mov al, byte ptr [esp + 0x1c]', 'push 0', 'mov byte ptr [esp + 0x14], al', 'mov ecx, 0x66bf70', 'call 0x48c040', 'mov eax, esi', 'ret 0x18']:
            self.assertIn(line, body)
        self.assertEqual([line for line in body if line.startswith('call ')], ['call 0x48c040'])

if __name__ == '__main__':
    unittest.main()
