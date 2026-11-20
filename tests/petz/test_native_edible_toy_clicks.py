import hashlib,os,struct,unittest
from pathlib import Path
import pefile

EXE_SHA256='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
# EdibleSprite (ToySprite3D) bodies ported in web/petz/native-edible-toy-clicks.js, through their final RET.
BODIES={(0x4ec6b0,0x4ec799):'43bc47c850f8df8663a02ca7056677372593c664adc53097f22add2e4d4221e5', #RunClicksGrabbed
 (0x4ec7a0,0x4ec92b):'bea739f0dda8a674b09836c881733a20e37407c8539c1e304e86feb248dd4291', #RunClicksDropped
 (0x4ec930,0x4ecc21):'e57f1e0bf4aa36659b30d0fab4ade63d31de4bd85f1aa874adfb973d18e6791d', #+2ec held update
 (0x4ed080,0x4ed1bf):'bec7ac5639d1373ad08be5d7f33bd7eeaf1a8171ad040688b49e7451b5d226fb', #+2f4 nearest pet
 (0x4ed290,0x4ed338):'c21d0aa070c47f801600dbb6e372878da3d678bc5a1d0a7e25ca06420087e6d9', #+2fc ball under the mouse
 (0x4ed570,0x4ed61d):'a8b2555e3976b730c452266d63cfa68bb69127467b866986882a9189ec2049bd', #+304 distance
 (0x4ed740,0x4edbb6):'cb3e8894507aaa9e40ecdabdb6082b952ca0ce3333e5831cfa7ff51ed4bb3f24', #+310 placement
 (0x4edbc0,0x4edbd7):'dbae5f1df404fc513bbceae8a977cfdcdf553f43c51f8f49e920370129a9af01'} #+314 drink ball
EDIBLE=0x5bc1c8
# Module root tables: every EdibleSprite module imports these EXE bodies.
MODULES={'Bone':0x24cc,'Fish Bone':0x24cc,'Stick':0x24e4,'Driftwood':0x24e4,'Milk Bottle':0x24dc,'Tug Toy':0x24dc}
SHARED={0x10:0x4b2670,0x198:0x4ec6b0,0x19c:0x4ec7a0,0x1a4:0x4a7890,0x1bc:0x4a7bb0,0x224:0x4a88b0,0x240:0x4b2670,0x274:0x4a88f0,0x298:0x4a89e0,0x27c:0x420b50,0x190:0x4206d0}
# Ball modules share the Alpo +10, +40, +224, +274, +298, +1a4 and +1bc bodies routed for them.
BALLS={'Jingle Ball':0x249c,'Yarn Ball':0x34a0,'Chewy Sneaker':0x249c}
BALL_SHARED={0x10:0x4b2670,0x40:0x4a82b0,0x224:0x4a88b0,0x298:0x4a89e0,0x1a4:0x4a7890,0x1bc:0x4a7bb0}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original game files require PETZ_GAME_DIR')
class NativeEdibleToyClicksTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.root=Path(os.environ['PETZ_GAME_DIR']);raw=(cls.root/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()==EXE_SHA256
  cls.exe=pefile.PE(data=raw);cls.exports={e.ordinal:0x400000+e.address for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
 def read(self,a,n):return self.exe.get_data(a-0x400000,n)
 def u32(self,a):return struct.unpack('<I',self.read(a,4))[0]
 def double(self,a):return struct.unpack('<d',self.read(a,8))[0]

 def test_bodies_are_the_ported_instructions(self):
  for(start,end),digest in BODIES.items():self.assertEqual(hashlib.sha256(self.read(start,end-start)).hexdigest(),digest,hex(start))

 def test_edible_table_slots(self):
  for slot,body in{0x198:0x4ec6b0,0x19c:0x4ec7a0,0x2ec:0x4ec930,0x2f4:0x4ed080,0x2fc:0x4ed290,0x304:0x4ed570,0x310:0x4ed740,0x314:0x4edbc0}.items():self.assertEqual(self.u32(EDIBLE+slot),body,hex(slot))
  # Footprint 5bb078 is a drop candidate with the same Alpo bodies.
  self.assertEqual((self.u32(0x5bb078+0x1a4),self.u32(0x5bb078+0x1bc)),(0x4a7890,0x4a7bb0))

 def test_constants_and_tails(self):
  self.assertEqual(self.double(0x5bc158),30.0) #spin threshold
  self.assertEqual(self.double(0x5bc150),6.283185307179586);self.assertEqual(self.read(0x4eb73b,6),bytes.fromhex('a3 58 ad 66 00 89'.replace(' ','')))
  self.assertEqual(self.double(0x5a7678),256.0)
  # Pickup tail: holder = +21c()==cursor ? cursor : 0 into the 3358 reference.
  self.assertEqual(self.read(0x4ec72d,0x1c).hex(),'8b038bcbff901c0200008bf0e862defcff3bf07507e859defcffeb02')
  # Release tail: +330(1), +32c(1), +328(1), +110(x,y,z,0) when not spinning.
  self.assertEqual(self.read(0x4ec8d0,0x2a).hex(),'8b3e536a018bceff97300300008b16506a018bceff922c030000508b066a018bceff9028030000508bce')
  # Held update with a pet: options byte0=0 byte1=1, byte c=1, d=0, aims -129, reach -1.
  self.assertEqual(self.read(0x4ecac4,0x14).hex(),'885c2428885c241d8bcec644241c00c644242900')
  # +314: adjective 2 = 18 gives ball 19, otherwise 3.
  self.assertEqual(self.read(0x4edbc0,0x17).hex(),'8b016a02ff908c01000083e812f7d81bc024f083c013c3')

 def test_modules_import_the_shared_bodies(self):
  def check(name,rva,shared):
   pe=pefile.PE(str(self.root/'Resource'/'Toyz'/f'{name}.toy'));base=pe.OPTIONAL_HEADER.ImageBase
   imports={i.address:i.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for i in lib.imports}
   for slot,target in shared.items():
    entry=struct.unpack('<I',pe.get_data(rva+slot,4))[0];thunk=pe.get_data(entry-base,6)
    self.assertEqual(thunk[:2],b'\xff\x25',(name,hex(slot)));self.assertEqual(self.exports[imports[struct.unpack('<I',thunk[2:])[0]]],target,(name,hex(slot)))
  for name,rva in MODULES.items():check(name,rva,SHARED)
  milk={0x2ec:0x4ec930,0x2f4:0x4ed080,0x2fc:0x4ed290,0x304:0x4ed570,0x310:0x4ed740,0x314:0x4edbc0}
  check('Milk Bottle',MODULES['Milk Bottle'],milk)
  for name,rva in BALLS.items():check(name,rva,BALL_SHARED)

if __name__=='__main__':unittest.main()
