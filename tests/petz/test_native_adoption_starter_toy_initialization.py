import os
import struct
import unittest
from pathlib import Path
from hashlib import sha256
import pefile
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original resources')
class StarterToyInitializationEvidence(unittest.TestCase):
    def test_complete_shared_and_module_initialization_bodies(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe=evidence.NativeBreedStartupValuesTests.exe
        for address,length,digest in [(0x4a6e30,61,'75e311a37bd5d56c3f1b43aff56aab9f8aeb409feea00cc6ea60c0bd87e631d4'),(0x4eb890,106,'06e1afad2708ba95abfef38da58862e27365b83db25420a5f72910c44e428d5c'),(0x4ec1c0,338,'7080bc6273b2500a4bee3ee0c212b85c586dada7e1aab6959167beb57cc7af16')]:
            self.assertEqual(sha256(exe.get_data(address-0x400000,length)).hexdigest(),digest)
        self.assertEqual(sha256(exe.get_data(0xec320,590)).hexdigest(),'0120bc192b6049a623456bdfb0dcb6913b483db310af2a7508e46e7920967249')
        for address,length,digest in [
            (0x4edbe0,196,'3ea6a86c2231acd4eae757f77266595b58600b08997a49ce81b824f38a44a863'),
            (0x494620,91,'5139045ad760823bf12015117734f3766b2493b53914cae9ad8748ce5fa745c6'),
            (0x47f530,204,'6b6343f030d763276edb6b304bded6568b4868587ad13ed348aca89d29bb1880'),
            (0x494680,25,'8f6f5fd807489c5f21206d2e53f13b1c558903766641c9090fa5852126ed27fc'),
            (0x49d1d0,11,'b86bd0b7bffdbecf72be21c4cca50fd6a41145b78e03f7a0b45fe743fa563baa'),
            (0x4a5b50,5,'5fed5afb29946811bf02359627a94bc01d08d31b779528feaadde3866af9c855'),
            (0x492cf0,5,'040803cbaf3e5694e237d9f7dc87f51f6bff0cc26f83d3ca003601c8d3482838'),
            (0x4a6fe0,8,'aef0fa5f77db15ce2b269b4b6666d0709812693c82d2e23c69bb67195846088e')]:
            self.assertEqual(sha256(exe.get_data(address-0x400000,length)).hexdigest(),digest)
        exports={i.ordinal:i.address+0x400000 for i in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        for name,root,member,digest in [('Milk Bottle',0x24dc,0x2498,'8dbf5c621dc6735fa21adabf22fd33b25245409f9da0c88f4f9b76511e00a57b'),('Bone',0x24cc,0x2488,'88ea248ea0eef17724f17be8c8cffed19b2dc74bfd57e7537cd41b2bbb542687')]:
            module=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz'/f'{name}.toy'))
            self.assertEqual(sha256(module.get_data(0x1110,307)).hexdigest(),digest)
            self.assertEqual(module.get_data(0x3064,5),b'Milk\0' if name=='Milk Bottle' else b'Bone\0')
            imports={i.address:i.ordinal for dll in module.DIRECTORY_ENTRY_IMPORT for i in dll.imports}
            rotation=[(root+0x110,0x47f530),(root+0x188,0x492cf0),(root+0x330,0x49d1d0 if name=='Milk Bottle' else 0x494680),(root+0x32c,0x4a5b50 if name=='Milk Bottle' else 0x494620),(root+0x328,0x4a5b50 if name=='Milk Bottle' else 0x494620)]
            for offset,target in [(root+0x200,0x4edbe0),(root+0x31c,0x494610),(root+0x320,0x494610),(root+0x90,0x481340),(root+8,0x4cfdb0),(root+12,0x4b2670),(root+0x18,0x4b2670),(root+0x5c,0x4b2670),(root+0x60,0x4b2670),(root+0x64,0x4b2670),(root+0xe4,0x485e20),(root+0xf0,0x4861d0),(root+0x34,0x48d490),(root+0x54,0x420c30),(root+0x58,0x420c60),(root+0xc4,0x480cb0),(root+0x124,0x485960),(root+0x28,0x420c10),(root+4,0x4a6e30),(root+0x2d8,0x4eb890),(root+0x2e0,0x4ec1c0),(root+0x2e8,0x4098f0),(root+0x1ac,0x4ad580),(member+8,0x4b3af0),(member+4,0x420910)]+rotation:
                address=struct.unpack('<I',module.get_data(offset,4))[0]
                thunk=module.get_data(address-0x10000000,6)
                self.assertEqual(thunk[:2],b'\xff\x25')
                self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]]],target)






    def test_clothes_closet_global_is_loader_zero_until_salon_publishes_owner(self):
        evidence.NativeBreedStartupValuesTests.setUpClass()
        exe=evidence.NativeBreedStartupValuesTests.exe
        symbol=next(i for i in exe.DIRECTORY_ENTRY_EXPORT.symbols if i.ordinal==6802)
        self.assertEqual(symbol.name,b'?g_CClo@@3PAVSprite_CClo@@A')
        self.assertEqual(symbol.address,0x26ab98)
        section=next(s for s in exe.sections if s.VirtualAddress<=symbol.address<s.VirtualAddress+s.Misc_VirtualSize)
        self.assertGreaterEqual(symbol.address-section.VirtualAddress,section.SizeOfRawData)
        salon=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Salon.env'))
        self.assertEqual(next(i.ordinal for d in salon.DIRECTORY_ENTRY_IMPORT for i in d.imports if i.address==0x100074f4),6802)
        self.assertEqual(salon.get_data(0x43a4,8),bytes.fromhex('8b15f4740010893a'))
        self.assertEqual(salon.get_data(0x4697,16),bytes.fromhex('8b15f4740010c744242cffffffff8932'))
