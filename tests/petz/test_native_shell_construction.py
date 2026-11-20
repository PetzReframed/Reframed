"""Read-only shell/global/options constructor and destructor evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeShellConstructionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe').read_bytes()
        assert sha256(data).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(data=data)
        cls.decoder = Cs(CS_ARCH_X86, CS_MODE_32)
    def read(self, first, last):
        return self.pe.get_data(first - 0x400000, last - first)
    def test_complete_original_bodies(self):
        for first,last,digest in [
            (0x4789e0,0x478f71,'4b7a511e26d73cb42ddeff37a48446b2881e4f81a5974996527426dc3e5902bb'),
            (0x478f80,0x479138,'1f9dbdbf352027b1d8cd33a70d5761c8fd7781ceb1cd77c230ad97722d0cffe3'),
            (0x47aa60,0x47ab2c,'3749d26f155a87fcb176b3e9eb96479da3c3e0b43485248332fc3ca66e57fcfd'),
            (0x47ab30,0x47aba9,'404f1064aeadfc83db019fa1587628c3adfa4c2aa341e5ba699434da254c3d69'),
            (0x47a500,0x47a5c5,'c57866327c52e010240fa592a73f52b221e85bea80a32149d0eede822d474ca5'),
            (0x52e4a0,0x52e4c1,'60043df3bb35e2a15a0550bdb9a6ac6a9a1e32dd91a38538c778da4143d3019f'),
            (0x52e4d0,0x52e51a,'24d2655480a33c6e024f50763ef6bcc5d5287db6821ec2d82a34dcb5cb9acd35')]:
            with self.subTest(address=hex(first)):
                self.assertEqual(sha256(self.read(first,last)).hexdigest(),digest)
    def test_platform_imports_and_literal(self):
        imports={i.address:i.name for lib in self.pe.DIRECTORY_ENTRY_IMPORT for i in lib.imports}
        for address,name in {0x5a740c:b'time',0x5a73a8:b'rand',0x5a7024:b'CreateICA',0x5a7044:b'GetDeviceCaps',0x5a7538:b'SystemParametersInfoA',0x5a7190:b'GetModuleFileNameA',0x5a710c:b'GetCurrentDirectoryA',0x5a7110:b'SetCurrentDirectoryA',0x5a7118:b'FreeLibrary',0x5a757c:b'DestroyMenu',0x5a70b4:b'DeleteDC',0x5a71dc:b'CloseHandle',0x5a71a4:b'FormatMessageA',0x5a70e8:b'OutputDebugStringA',0x5a70ec:b'LocalFree'}.items():
            self.assertEqual(imports[address],name)
        self.assertEqual(self.read(0x63fa74,0x63fa7c),b'DISPLAY\0')
    def test_completed_member_exception_maps(self):
        self.assertEqual(sha256(self.read(0x5da468,0x5da520)).hexdigest(),'58ab4762e6f56374860e374bf064ecf5aab12aab27a06b831f73cb06c6b00da8')
        self.assertEqual(sha256(self.read(0x5da558,0x5da580)).hexdigest(),'b8be18160686b2183bcb8c6d3b4256ac5b319d18892145212c3a3edd685df37c')
        self.assertEqual(sha256(self.read(0x596a30,0x596b1c)).hexdigest(),'46cbe9149487e5ca3c10b0f9d40e69e7aeb5cb7e138463456e07e9d823e95318')
        self.assertEqual(struct.unpack('<3I',self.read(0x5da468,0x5da474)),(0x19930520,8,0x5da488))
        self.assertEqual(struct.unpack('<3I',self.read(0x5da4c8,0x5da4d4)),(0x19930520,7,0x5da4e8))
        self.assertEqual(struct.unpack('<iI',self.read(0x5da578,0x5da580)),(-1,0x596b50))
    def test_global_publication_and_native_argument(self):
        code={i.address:(i.mnemonic,i.op_str) for i in self.decoder.disasm(self.read(0x47aa60,0x47aba9),0x47aa60)}
        for address,instruction in {
            0x47aa92:('mov','ecx, dword ptr [esp + 0x18]'),
            0x47aa99:('call','0x4789e0'),
            0x47aaac:('mov','dword ptr [0x668a80], eax'),
            0x47aae9:('mov','dword ptr [0x668a84], eax'),
            0x47aafc:('call','0x47a500'),
            0x47ab01:('mov','dword ptr [0x668a88], eax'),
            0x47ab3d:('call','0x478f80'),
            0x47ab4b:('mov','dword ptr [0x668a80], 0')}.items():
            self.assertEqual(code[address],instruction)



    def test_weather_default_has_only_the_general_options_write_reference(self):
        self.assertEqual(self.read(0x478ca9,0x478cb0), bytes.fromhex('c685f804000001'))
        needle=struct.pack('<I',0x63b66c)
        references=[]
        for section in self.pe.sections:
            data=section.get_data();start=0
            while (at:=data.find(needle,start))>=0:
                references.append(0x400000+section.VirtualAddress+at);start=at+1
        self.assertEqual(references,[0x40b8d4])
        self.assertNotIn(needle,self.read(0x4795c0,0x479b3d))

if __name__ == '__main__': unittest.main()
