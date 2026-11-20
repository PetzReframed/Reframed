import os
import struct
import unittest
from pathlib import Path
import pefile
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class NativeAreaInitializationEvidence(unittest.TestCase):
    def test_complete_dimension_rectangle_and_geometry_bodies(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe=evidence.NativeBreedStartupValuesTests.exe
        for address,length,digest in [
            (0x4ae7a0,335,'433f02a155a6275323a9a417606cff5a8db7169b16fb0d8f3946c802226dad85'),
            (0x4ae6e0,187,'aefb53a863d9368d0ab5a28146ca41c27593fdd6b4e1b1ff47f73fee717ecfbe'),
            (0x4ae660,117,'a9cd789d8d66a1c22363f7fe18e0e12d8787797f4edf7d721733753c2f4bf83d'),
            (0x4aeb10,436,'186b75b2c2403a7f3cff6e9647911c93e0248288b5d20c3fdd9ffbf2eaea50d3'),
            (0x439320,43,'a796d959e5b60c9c8803132aef4aea77eee528da9309e88c240c3242b64ce2d2'),
            (0x42ae80,32,'ef850fe747d4988a9c25ce9696cb42512d3d49e3649534ac3881a170065cbe00')]:
            self.assertEqual(sha256(exe.get_data(address-0x400000,length)).hexdigest(),digest)
        self.assertEqual(exe.get_data(0xad490,23).hex(),'8b4424048b4c2408c70030020000c701b8010000c20800')
        for table in [0x5b590c,0x5b5a7c]:
            for slot,target in [(0x34,0x4aeb10),(0x48,0x4ae660),(0x4c,0x4ae6e0),(0x50,0x4ad490),(0x60,0x4ae7a0)]:
                self.assertEqual(struct.unpack('<I',exe.get_data(table+slot-0x400000,4))[0],target)
        imports={i.address:i.name for dll in exe.DIRECTORY_ENTRY_IMPORT for i in dll.imports}
        self.assertEqual(imports[0x5a75ec],b'GetSystemMetrics')
        env=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Adoption Center.env'))
        imports={i.address:i.ordinal for dll in env.DIRECTORY_ENTRY_IMPORT for i in dll.imports}
        exports={i.ordinal:i.address+0x400000 for i in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for slot,target in [(0x34,0x4aeb10),(0x48,0x4ae660),(0x4c,0x4ae6e0),(0x50,0x4ad490),(0x60,0x4ae7a0)]:
            address=struct.unpack('<I',env.get_data(0x5cc0+slot,4))[0]
            thunk=env.get_data(address-0x10000000,6)
            self.assertEqual(thunk[:2],b'\xff\x25')
            self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],target)

    def test_family_room_maximum_geometry_slots(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe=evidence.NativeBreedStartupValuesTests.exe
        env=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Family Room.env'))
        imports={i.address:i.ordinal for dll in env.DIRECTORY_ENTRY_IMPORT for i in dll.imports}
        exports={i.ordinal:i.address+0x400000 for i in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for slot,target in [(0x48,0x4ae660),(0x4c,0x4ae6e0),(0x60,0x4ae7a0)]:
            address=struct.unpack('<I',env.get_data(0x73e0+slot,4))[0]
            thunk=env.get_data(address-env.OPTIONAL_HEADER.ImageBase,6)
            self.assertEqual(thunk[:2],b'\xff\x25')
            self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],target)
