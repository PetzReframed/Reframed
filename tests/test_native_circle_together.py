import hashlib, os, struct, unittest
from pathlib import Path
import capstone, pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class CircleTogetherEvidence(unittest.TestCase):
    def test_complete_goal_plan_and_jump_table(self):
        p = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda a, n: p.get_data(a - 0x400000, n)
        for address, size, digest in [(0x53ad80, 140, '6d9cafcf06a985f6243ca5a2484184fc87f7e502c3eee718e34f024b7571d8e7'), (0x556f00, 907, '34b1a18d982417dca72652f072833b8b3965b92e304c310a8b94883e2b9f4944')]:
            self.assertEqual(hashlib.sha256(read(address, size)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<I', read(0x5be30c, 4))[0], 0x53ad80)
        self.assertEqual(struct.unpack('<I', read(0x5beb1c, 4))[0], 0x556f00)
        self.assertEqual(struct.unpack('<7I', read(0x55728c, 28)), (0x557032, 0x557162, 0x5570e8, 0x5570e8, 0x557183, 0x5570e8, 0x5571b8))
        dis = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        instructions = {i.address: (i.mnemonic, i.op_str) for i in dis.disasm(read(0x556f00, 907), 0x556f00)}
        for address, expected in {0x556f15: ('sub', 'esp, 0x14c'), 0x556f5c: ('mov', 'dword ptr [edi + 0x34], ebp'), 0x556f62: ('mov', 'ebx, dword ptr [eax + 0x3d50]'), 0x556f80: ('mov', 'eax, dword ptr [edi + 0x2c]'), 0x557065: ('mov', 'dword ptr [esi + 0x3d80], eax'), 0x5570d4: ('mov', 'dword ptr [esi + 0x3d80], 5'), 0x5571c3: ('call', 'dword ptr [eax + 0xc]'), 0x5571c6: ('mov', 'ecx, dword ptr [edi + 0x58]')}.items():
            self.assertEqual(instructions[address], expected)

    def test_exception_scopes_retain_argument_pointer_and_goal(self):
        p = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda a, n: p.get_data(a - 0x400000, n)
        header = struct.unpack('<8I', read(0x5e8258, 32))
        self.assertEqual(header[:2], (0x19930520, 2))
        self.assertEqual([struct.unpack('<iI', read(header[2] + i * 8, 8)) for i in range(2)], [(-1, 0x5a3890), (-1, 0x5a389b)])
        dis = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        self.assertEqual([(i.mnemonic, i.op_str) for i in dis.disasm(read(0x5a3890, 22), 0x5a3890)], [('mov', 'ecx, dword ptr [ebp - 0x154]'), ('jmp', '0x4acbf0'), ('lea', 'ecx, [ebp - 0x14c]'), ('jmp', '0x4d2690')])
