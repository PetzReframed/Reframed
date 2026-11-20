"""Original UserTugging complete body and every shipped breed virtual slot."""
import hashlib, os, struct, unittest
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativePetUserTuggingTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        cls.audit = evidence.NativeBreedStartupValuesTests()

    def test_complete_body_and_captured_tables(self):
        code = self.audit.exe.get_data(0x11e910, 588)
        self.assertEqual(hashlib.sha256(code).hexdigest(), 'f5f8307c64808627afaf31b993f4df89bd36a1ff4903b540d00d42d5a6c4ec80')
        ins = {i.address: (i.mnemonic, i.op_str) for i in self.audit.dis.disasm(code, 0x51e910)}
        for address, expected in {
            0x51E972: ('mov', 'edi, dword ptr [esi]'),
            0x51E974: ('call', '0x4ba5a0'),
            0x51E981: ('call', 'dword ptr [edi + 0x318]'),
            0x51EA03: ('mov', 'edi, dword ptr [esi]'),
            0x51EA0D: ('call', 'dword ptr [edi + 0x410]'),
            0x51EA16: ('call', 'dword ptr [edi + 0x2b8]'),
            0x51EA8D: ('mov', 'byte ptr [esi + 0x496c], 1'),
            0x51EAEA: ('call', 'dword ptr [edx + 0x84]'),
            0x51EAF4: ('call', '0x4d32f0'),
            0x51EB41: ('call', 'dword ptr [edx + 8]'),
        }.items():
            self.assertEqual(ins[address], expected)

    def test_all32_breed_and_three_root_slots(self):
        slots = {0x500: 0x51e910, 0x100: 0x420d10, 0x26c: 0x420b10,
                 0x318: 0x4b5130, 0x328: 0x4b5490, 0x240: 0x4b2670,
                 0x410: 0x4b8b40, 0x2b8: 0x420b90, 0x84: 0x57f980, 0x108: 0x47f4a0,
                 0x4f8: 0x51d9d0, 0x514: 0x51e1f0, 0x518: 0x51e2f0,
                 0x47c: 0x4cfdf0, 0x480: 0x4cfe00, 0x72c: 0x4f5c70,
                 0x18c: 0x4206c0, 0x2a4: 0x4a8c90}
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            for slot, target in slots.items():
                self.assertEqual(struct.unpack('<I', self.audit.exe.get_data(table + slot - 0x400000, 4))[0], target)
        count = 0
        for row, pe, _ in self.audit.modules():
            imports = {x.address: x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
            for slot, target in slots.items():
                address = struct.unpack('<I', pe.get_data(row['vtableRva'] + slot, 4))[0]
                thunk = pe.get_data(address - 0x10000000, 6)
                self.assertEqual(thunk[:2], b'\xff\x25')
                self.assertEqual(self.audit.exports[imports[struct.unpack('<I', thunk[2:])[0]]][1], target)
            count += 1
        self.assertEqual(count, 32)
        for table, target in [(0x5bbe20, 0x4b2670), (0x5b7e28, 0x4cfdb0), (0x5b88c0, 0x4cfdb0), (0x5b92d8, 0x4cfdb0)]:
            self.assertEqual(struct.unpack('<I', self.audit.exe.get_data(table + 0x10 - 0x400000, 4))[0], target)
        self.assertEqual(self.audit.exe.get_data(0xb2670, 3), bytes.fromhex('32c0c3'))
        self.assertEqual(self.audit.exe.get_data(0xcfdb0, 3), bytes.fromhex('b001c3'))

    def test_shift_sprite_complete_body_and_capture_reload_order(self):
        code = self.audit.exe.get_data(0x7f4a0, 110)
        self.assertEqual(hashlib.sha256(code).hexdigest(), '4888e5e0b6b61053e22efec94f126d13e42cc78c36e5d46e0fe859e5dc20d904')
        ins = {i.address: (i.mnemonic, i.op_str) for i in self.audit.dis.disasm(code, 0x47f4a0)}
        for address, expected in {
            0x47F4C1: ('mov', 'ebx, dword ptr [edi]'),
            0x47F4C6: ('call', 'dword ptr [eax + 0x3c]'),
            0x47F4D2: ('call', 'dword ptr [ebx + 0x10c]'),
            0x47F4E5: ('mov', 'edi, dword ptr [esi]'),
            0x47F4E9: ('call', 'dword ptr [edx + 0x28]'),
            0x47F4EF: ('call', 'dword ptr [edi + 0x48]'),
            0x47F4F2: ('mov', 'ecx, dword ptr [esi + 0x32fc]'),
            0x47F4FA: ('add', 'ecx, 0x160'),
            0x47F505: ('call', 'dword ptr [eax + 0x44]'),
        }.items(): self.assertEqual(ins[address], expected)

    def test_case_z_sort_and_foot_selector_complete_bodies(self):
        for address, length, digest in [
            (0x51d9d0, 2072, '235d41d264e2c1e7212c8c239853a7bc91711ceba0005fa14672ed466cc61d9d'),
            (0x51e2f0, 277, '2ed1e6660da8bba7d08e38b16a38d19b9fc9f6335c111ceb18a66e198d1832c2'),
            (0x51e1f0, 250, 'd0172725ec5cf073dca6e55df2b7b1b66556df65ffc46cfa6e54bab3ea8d72da'),
        ]:
            self.assertEqual(hashlib.sha256(self.audit.exe.get_data(address - 0x400000, length)).hexdigest(), digest)
        code = self.audit.exe.get_data(0x11d9d0, 2072)
        ins = {i.address: (i.mnemonic, i.op_str) for i in self.audit.dis.disasm(code, 0x51d9d0)}
        for address, expected in {
            0x51D9E5: ('sub', 'esp, 0x58'),
            0x51D9F8: ('mov', 'dword ptr [esi + 0x4924], edi'),
            0x51DB2A: ('push', 'ebp'),
            0x51DEA4: ('lea', 'ecx, [esp + 0x2c]'),
            0x51DF44: ('lea', 'edx, [esp + 0x40]'),
            0x51DF49: ('call', 'dword ptr [ebp + 0x2a4]'),
            0x51DA1D: ('call', 'dword ptr [edx + 0x330]'),
            0x51DA37: ('mov', 'dword ptr [esp + 0x54], 0x5a76ac'),
            0x51DC3D: ('call', 'dword ptr [edx + 0x298]'),
            0x51DF63: ('call', 'dword ptr [eax + 0x518]'),
            0x51E1A2: ('call', 'dword ptr [edx + 0x514]'),
            0x51E1AA: ('mov', 'dword ptr [esi + 0x3de8], ecx'),
        }.items(): self.assertEqual(ins[address], expected)

if __name__ == '__main__': unittest.main()
