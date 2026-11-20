import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original Family Room module')
class FamilyRoomPhasesEvidence(unittest.TestCase):
    def test_complete_render_weather_and_day_bodies_and_virtual_imports(self):
        root = Path(os.environ['PETZ_GAME_DIR'])
        p = pefile.PE(str(root / 'Resource/Area/Family Room.env'))
        exe = pefile.PE(str(root / 'Petz 5.exe'))
        for address,size,digest in [
            (0x4a8c90,67,'c8847f68921f3a48a2bdeea28b510b4c02b9647f26f6c1ae1c1b1097a4641e7a'),
            (0x4eace0,6,'fd2b2f2f2304fe80589cbc3c1e9a7745d4199df5a33275488afb604b7c83a022'),
            (0x48c810,20,'9973ad3b47d27591e6ad70cedd833c5f5fec67a471bbb22f2eec57d03cdabec2'),
            (0x431200,158,'4d8aa8472f13a47e59564fdac101a1808a09c35a94b3b5eed31d5faf2e9794dd')]:
            self.assertEqual(sha256(exe.get_data(address-0x400000,size)).hexdigest(),digest)
        for rva, size, digest in [
            (0x19b0,578,'32c94e8af7822dcb691b5265f2d05ee08a9a025e8a24315c4a972c4db3c0b6cc'),
            (0x2e30,459,'42dc60ccd3a68b96df8def5406d512e99ea92803abf904cdd165a221127813e3'),
            (0x1c00,345,'c481dc1f043b9fc0a23a12897db9f228859164ade28065cd4c4803defca58dac'),
            (0x3000,221,'05fd642706bb7c2d4fc4855f82c74b62e94e11451464a452f9b3f0b745667c6a'),
            (0x1270,39,'373be5bf5986930110436e2eb3398ce2e63f987f7c3f1ad626bf68551b1f727d'),
            (0x1e40,91,'400a0b8a4bd099a068c57765730f2c28bfb14e7d7662ab3a2e792ff9c2ec5959'),
            (0x30e0,29,'e16a94b182c31bd9b37bfadc9e388b1bdd71c07722c782151536c4d79cbd6773'),
            (0x33e0,29,'e16a94b182c31bd9b37bfadc9e388b1bdd71c07722c782151536c4d79cbd6773'),
            (0x33c0,18,'d60ab5fd4b1865fa14ae9b9ec65cef60ff009a852b87fadf8ff5e2c6d2eec7b8'),
            (0x14a0,198,'1fd4ebcec773ae0d6470b7a7cd29d374263bc2ca5af483a09a8d99392f11c63d')]:
            self.assertEqual(sha256(p.get_data(rva,size)).hexdigest(),digest)
        imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        exports={s.ordinal:s.address+0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for table in [0x6a14,0x6d80,0x66a0,0x70c4]:
            for slot,target in {0x50:0x47e770,0x120:0x47e700,0x1b0:0x4098f0,0x10:0x4b2670,0x1c:0x4b2670,0x20:0x4b2670,0x18c:0x4206c0,0x21c:0x420960,0x2a4:0x4a8c90}.items():
                address,=struct.unpack('<I',p.get_data(table+slot,4));thunk=p.get_data(address-0x10000000,6)
                self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],target)
        for host in [0x69e0,0x6d4c,0x666c,0x7090]:
            address,=struct.unpack('<I',p.get_data(host+4,4));thunk=p.get_data(address-0x10000000,6)
            self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],0x4a7500)

if __name__=='__main__':unittest.main()
