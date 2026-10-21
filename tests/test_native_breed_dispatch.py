"""Every shipped breed's startup slots must resolve to verified EXE exports."""
import json
import os
from pathlib import Path
import re
import struct
import unittest
import pefile
from tests import test_native_breed_startup_values as breed_evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeBreedDispatchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        breed_evidence.NativeBreedStartupValuesTests.setUpClass()
        cls.audit = breed_evidence.NativeBreedStartupValuesTests()
        source = Path('web/native-breed-dispatch.js').read_text().split('Object.freeze({',1)[1].split('});',1)[0]
        cls.slots = {int(a,16):int(b,16) for a,b in re.findall(r'(0x[0-9a-f]+): (0x[0-9a-f]+)',source)}
    def test_all32_concrete_module_startup_slot_imports(self):
        self.assertEqual(len(self.slots),26)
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

if __name__=='__main__':unittest.main()
