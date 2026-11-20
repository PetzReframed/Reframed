"""Every shipped breed's startup slots must resolve to verified EXE exports."""
import json
from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest
import pefile
from tests.petz import test_native_breed_startup_values as breed_evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeBreedDispatchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        breed_evidence.NativeBreedStartupValuesTests.setUpClass()
        cls.audit = breed_evidence.NativeBreedStartupValuesTests()
        source = Path('web/petz/native-breed-dispatch.js').read_text().split('Object.freeze({',1)[1].split('});',1)[0]
        cls.slots = {int(a,16):int(b,16) for a,b in re.findall(r'(0x[0-9a-f]+): (0x[0-9a-f]+)',source)}
    def test_all32_concrete_module_startup_slot_imports(self):
        self.assertEqual(len(self.slots),29)
        count=0
        for row, pe, _data in self.audit.modules():
            imports={x.address:x.ordinal for library in pe.DIRECTORY_ENTRY_IMPORT for x in library.imports}
            for slot,target in self.slots.items():
                with self.subTest(module=row['name'],slot=hex(slot)):
                    address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0]
                    thunk=pe.get_data(address-0x10000000,6)
                    self.assertEqual(thunk[:2],b'\xff\x25')
                    ordinal=imports[struct.unpack('<I',thunk[2:])[0]]
                    self.assertEqual(self.audit.exports[ordinal][1],target)
            count+=1
        self.assertEqual(count,32)
    def test_leaf_getters_and_verified_adult_wrapper(self):
        def read(address,length):return self.audit.exe.get_data(address-0x400000,length)
        self.assertEqual(read(0x4cfdb0,3).hex(),'b001c3')
        self.assertEqual(read(0x4a6fe0,8).hex(),'668b8192360000c3')
        self.assertEqual(read(0x4206c0,14).hex(),'8b4424048b8481c43a0000c20400')
        self.assertEqual(read(0x4206d0,18).hex(),'8b5424048b442408898491c43a0000c20800')
        wrapper=read(0x4cfe30,11)
        self.assertEqual(wrapper[:7].hex(),'8b89644b0000e9')
        self.assertEqual(0x4cfe3b+struct.unpack('<i',wrapper[7:])[0],0x4db2c0)
        self.assertEqual(read(0x4cfe90,7).hex(),'8a81143e0000c3')

    def test_pet_frame_tick_guard_reads_shell_on_each_reached_call(self):
        body = self.audit.exe.get_data(0x4d35d0 - 0x400000, 70)
        self.assertEqual(sha256(body).hexdigest(),
                         '271d461b66d1f5b2b5bedec4e8cd7cc62253415464e9687932b07c71bbbe1b6e')
        for address in (0x4d35d3, 0x4d35ff):
            offset = address - 0x4d35d0
            self.assertEqual(body[offset], 0xe8)
            self.assertEqual(address + 5 + struct.unpack_from('<i', body, offset + 1)[0], 0x4783f0)
        self.assertEqual(body[0x0e:0x14].hex(), '8b9068030000')
        self.assertEqual(body[0x34:0x3a].hex(), '8b8068030000')

if __name__=='__main__':unittest.main()
