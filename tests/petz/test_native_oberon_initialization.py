"""Original Oberon startup, saved-area selection and native unwind evidence."""
import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class OberonInitializationEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(str(path))

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def test_full_bodies_and_constructor_unwind(self):
        for start, end, digest in [
            (0x4ccac0, 0x4cd195, 'db21f70e7b42325b93fc4ad8822f5b5123a76c47e806eec60467b2585adae527'),
            (0x4ceb10, 0x4cec11, 'e0f874dc94bbecd9cb0e059d5eb5f190654ce0eeb4a99fcb2c592350f18b1123'),
            (0x4cf150, 0x4cf195, '57193d01f3b923d914230d0d99bf134cf7860f9d11ddbf99a4fc3f30422743b1'),
            (0x47b130, 0x47b1b8, 'a726328846ab46f728419d79a34e66f680d9343642a025c30b70d1410fcc0258'),
            (0x478100, 0x47811e, 'c4504bfe16a075af2c3003ca7635418a519962440ecede8dcc476b9f821e73fc'),
            (0x59a510, 0x59a5b4, 'c3b2db6308ca255d961b63c6ae54287d6f1bb8307533813fe82878ab2bf3ebc5'),
        ]:
            self.assertEqual(sha256(self.read(start, end-start)).hexdigest(), digest, hex(start))
        self.assertEqual(struct.unpack('<5I', self.read(0x5de668, 20)), (0x19930520, 13, 0x5de688, 1, 0x5de6f0))
        self.assertEqual(struct.unpack('<5I', self.read(0x5de6f0, 20)), (11, 11, 12, 1, 0x5de708))

    def test_ordered_children_and_saved_scene_reload(self):
        code = {i.address: (i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x4ccac0, 0x6d5), 0x4ccac0)}
        for address, instruction in {
            0x4ccb86: ('call', 'dword ptr [edx + 0x94]'),
            0x4ccbab: ('call', '0x4e0a30'), 0x4ccbe0: ('call', '0x4e1330'),
            0x4ccc20: ('call', '0x4e84b0'), 0x4ccc47: ('call', '0x4e8600'),
            0x4ccc6b: ('call', '0x4ba5c0'), 0x4ccc92: ('call', '0x4ba6d0'),
            0x4cccb7: ('call', '0x4b3d10'), 0x4cccde: ('call', '0x4b3f10'),
            0x4ccd02: ('call', '0x4ead00'), 0x4ccd31: ('call', '0x4eadf0'),
            0x4ccea4: ('mov', 'dword ptr [0x66a800], eax'),
            0x4ccec3: ('call', '0x4b2580'), 0x4ccf21: ('call', '0x4cd270'),
            0x4ccf51: ('call', '0x4ce860'), 0x4ccf5c: ('call', '0x408db0'),
            0x4ccf79: ('call', '0x478100'), 0x4ccfb5: ('call', '0x47b130'),
            0x4ccfbf: ('mov', 'edx, dword ptr [eax + 0x38]'),
            0x4ccfca: ('mov', 'eax, dword ptr [eax + 0x34]'),
            0x4cd02e: ('mov', 'eax, dword ptr [ebx + 0x34]'),
            0x4cd031: ('mov', 'esi, dword ptr [edi + eax + 0xc]'),
            0x4cd049: ('call', 'dword ptr [0x5a7350]'),
            0x4cd0db: ('mov', 'dword ptr [0x6696c4], ecx'),
            0x4cd0e4: ('mov', 'dword ptr [0x6696c0], 0'),
        }.items():
            self.assertEqual(code[address], instruction)
        imports = {s.address: s.name for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        self.assertEqual(imports[0x5a7350], b'_stricmp')

    def test_actual_startup_strings_and_global_accessors(self):
        for address, value in [
            (0x63aebc, b'Family Room'), (0x5b7ae0, b"Oberon's Area"),
            (0x63b03c, b'Empty'), (0x63b2b0, b'Nursery'),
            (0x649818, b'\\Resource\\Area\\Family Room.env'),
            (0x6497cc, b'\\Resource\\Area\\Adoption Center.env'),
            (0x6497b0, b'\\Resource\\Area\\Editor.env'),
        ]:
            self.assertEqual(self.read(address, len(value)+1), value+b'\0')
        for setter, getter, target in [(0x4ba5b0, 0x4ba5a0, 0x66a338), (0x4b3c90, 0x4b3c80, 0x66a240), (0x4eacf0, 0x4eace0, 0x66acf8)]:
            self.assertEqual(self.read(setter, 10), bytes.fromhex('8b442404a3')+struct.pack('<I', target)+b'\xc3')
            self.assertEqual(self.read(getter, 6), b'\xa1'+struct.pack('<I', target)+b'\xc3')


if __name__ == '__main__':
    unittest.main()
