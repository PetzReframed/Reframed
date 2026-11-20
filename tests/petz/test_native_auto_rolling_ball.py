import hashlib,os,struct,unittest
from pathlib import Path
import pefile

EXE_SHA256='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
MODULE_SHA256='6a20731506cbcf6009b419d76918a159bf1fc8fe7f5ca40e1f4eb0cf1f116516'
BASE=0x10000000
# Module bodies ported in web/petz/native-auto-rolling-ball.js and the starter construction/initialization.
MODULE_BODIES={(0x10001110,0x10001314):'3ad65f71c45336319f4baf7d3c0f7fe829c7ba720e45e77ac841688fd6dcaacd', #constructor
 (0x10001360,0x100014eb):'38a4dbe260643737d5db602cd9987519406d96e19d7024037f05563d3060ba8c', #+2e4 properties
 (0x100014f0,0x100018e7):'5836472da4422b014ec7c1037fd0ba4c1dbf6db3c654713fae3116c39662834f', #Host +8 RunUpdate
 (0x100018f0,0x1000195e):'de747f793214ea5a70a08eda0be64cf8bf81f97634b4df63cbbf3e325b1e650f', #+19c
 (0x10001960,0x10001ab4):'85d1d97ccdfd410b82ecb1236d038961bc8b49a3efbef5cae742e59b5bca326a', #+208
 (0x10001ac0,0x10001ad7):'d565063dba9f1e67428049c822e4ccb6e5d4d7dce2c5c4a5179ac8ddb671b3cd', #+2b0
 (0x10001ae0,0x10002066):'d6bbc1b75d78f49aed08f65d0d08b335233ce6f3ca28c2edd2cc9432eae2ab90', #+2bc DoPhysics
 (0x10002070,0x10002577):'beeca182df5310406630a068e96faec59666d256726620d5a9da0c3265c51c27', #+334 collisions
 (0x10002580,0x100028ba):'0abbf9f214876df64189f844a00103b1525577bc46a8d2281c67274ada0be173', #+338 pet goal
 (0x100028f0,0x10002990):'7c869bcba49836d19cd2b2ac4bf9de6ec85e6dbcbbba003b62870128b68e5193'} #GetSprite
EXE_BODIES={(0x475cc0,0x475d85):'AxisRotate',(0x475f30,0x4760cc):'AsRotation',(0x475500,0x4756c4):'ConvertTo',(0x475900,0x475aa1):'Euler',
 (0x4751a0,0x4753a4):'Orthogonalize',(0x4762c0,0x4763dd):'product',(0x4763e0,0x4764c3):'transpose product',(0x4eb560,0x4eb586):'average horizon',
 (0x4afe60,0x4afe7b):'area +c4',(0x4b60e0,0x4b61db):'PtToPtAngle',(0x4a8c10,0x4a8c8e):'AddVelocity'}
EXE_DIGESTS={0x475cc0:'167b1cdcb76c0a64290a8078dfe26565d9d126c6359a43180a0be84ee9f44394',0x4b60e0:'57738b35cfb45c25290a103a58f6ea42d2067eab89570b0610c2d2be5b155485',0x475f30:'938f2ca1c3d52652d714683f8a1ffdf92e8ec94d4f154a7aa50635e4d692dda9',0x475500:'e75aebaf39f15f560410f3b0a3781741c0fa77075a3e6845671af51c91bebe4a',
 0x475900:'48bdd0092d3f2226381b14b0300b9fb8afaf76d7f440525c750be052a0f6307e',0x4751a0:'737586eaf5a4c0af831583e0dd95b48bb0840aa3266ea995754e44275829fdcc',
 0x4762c0:'0f81cba29f2c4d6e4d3b35c71a43077f57a1f85e92cd8a8912f4e9a344be5830',0x4763e0:'635dc8883c6255d19c70413a9446b6fe1c951e447816e91d31be0854470af865',
 0x4eb560:'8d49adc5ce26ac25da21212c9f9d3c5b977fea7c912dfc2e9d0794049c1fafe2',0x4afe60:'31ee112aa0ae6ca3c0cc556ebb148a530fa1f0f8d0dd3fd41c8450e6799a34aa',
 0x4a8c10:'e2b222f59a45c522b3f5a39da3b51b1067de4da9d329690838f59689b21bb2b6'}
ROOT,HOST=0x10004530,0x100044fc
LOCAL={0x19c:0x100018f0,0x208:0x10001960,0x2b0:0x10001ac0,0x2bc:0x10001ae0,0x2e4:0x10001360,0x334:0x10002070,0x338:0x10002580}
IMPORTED={0x10:0x4b2670,0x20:0x4cfdb0,0x28:0x420c10,0x34:0x48d490,0x18c:0x4206c0,0x190:0x4206d0,0x198:0x4ec6b0,0x1a4:0x4a7890,0x1ac:0x4ad580,0x1bc:0x4a7bb0,
 0x224:0x4a88b0,0x260:0x4b2670,0x274:0x4a88f0,0x298:0x4a89e0,0x29c:0x4a8c10,0x2a4:0x4a8c90,0x2a8:0x4a8ce0,0x2c8:0x4ac660,0x2e0:0x4ec1c0,0x318:0x4ec320,
 0x324:0x494610,0x328:0x4a5b50,0x32c:0x4a5b50,0x330:0x494680}

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original game files require PETZ_GAME_DIR')
class NativeAutoRollingBallTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.root=Path(os.environ['PETZ_GAME_DIR']);raw=(cls.root/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()==EXE_SHA256
  cls.exe=pefile.PE(data=raw);cls.exports={e.ordinal:0x400000+e.address for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  path=cls.root/'Resource'/'Toyz'/'Auto-Rolling Ball.toy';data=path.read_bytes();assert hashlib.sha256(data).hexdigest()==MODULE_SHA256
  cls.module=pefile.PE(data=data);cls.imports={i.address:i.ordinal for lib in cls.module.DIRECTORY_ENTRY_IMPORT for i in lib.imports}
 def m(self,a,n):return self.module.get_data(a-BASE,n)
 def mu32(self,a):return struct.unpack('<I',self.m(a,4))[0]
 def x(self,a,n):return self.exe.get_data(a-0x400000,n)
 def double(self,a,module=True):return struct.unpack('<d',(self.m if module else self.x)(a,8))[0]
 def slot(self,table,slot):
  entry=self.mu32(table+slot);thunk=self.m(entry,6)
  return self.exports[self.imports[struct.unpack('<I',thunk[2:])[0]]] if thunk[:2]==b'\xff\x25' else entry

 def test_module_bodies(self):
  for(start,end),digest in MODULE_BODIES.items():self.assertEqual(hashlib.sha256(self.m(start,end-start)).hexdigest(),digest,hex(start))

 def test_exe_bodies(self):
  for(start,end),name in EXE_BODIES.items():
   digest=EXE_DIGESTS[start]
   self.assertEqual(hashlib.sha256(self.x(start,end-start)).hexdigest(),digest,name)
  # Orthogonalize series 1, -0.5, 0.375, -0.3125, 0.2734375; Euler order 0x14 uses axes 0, 2, 1.
  self.assertEqual([struct.unpack('<I',self.x(a,4))[0] for a in(0x4751c2,0x4751d2,0x4751e2,0x4751f2,0x475202)],[0x3ff00000,0xbfe00000,0x3fd80000,0xbfd40000,0x3fd18000]);self.assertEqual(struct.unpack('<3I',self.x(0x641258+20*12,12)),(0,2,1))
  self.assertEqual([self.double(a,False) for a in(0x5aa500,0x5a7678,0x5aa4f8)],[0.0001,256.0,6.283185307179586])
  self.assertEqual(self.x(0x4761b0,0x13).hex(),'dd0578765a00dc35f8a45a00dd1da8576600c3') #6657a8 = 256 / 2pi

 def test_construction_and_tables(self):
  self.assertEqual(self.m(0x1000290e,5),b'\x68\x1c\x3d\x00\x00') #PetzNew(0x3d1c)
  self.assertEqual([self.mu32(a) for a in(0x1000114a,0x10001154)],[0x10004874,0x1000486c])
  self.assertEqual(struct.unpack('<2i',self.m(0x10004874,8)),(-0x130,0x3be0));self.assertEqual(struct.unpack('<2i',self.m(0x1000486c,8)),(-4,0x8dc))
  self.assertEqual([self.mu32(a) for a in(0x10001191,0x1000119b,0x100011a5,0x100011b3)],[ROOT,HOST,0x100044ec,0x100044dc])
  self.assertEqual(self.exports[self.imports[self.mu32(0x10001185)]],0x4ebf50) #ToySprite3D constructor
  self.assertEqual(self.m(0x100011fa,5),b'\xb9\x06\x00\x00\x00') #heading r%6
  self.assertEqual(self.m(0x10001255,3),b'\x83\xea\x03')
  self.assertEqual(self.m(0x10006590,8),b'Ball_A1\x00') #Init3D name
  self.assertEqual(self.m(0x10001365,5),b'\x68\x1c\x3d\x00\x00')

 def test_vtable_slots(self):
  for slot,body in LOCAL.items():self.assertEqual(self.mu32(ROOT+slot),body,hex(slot))
  for slot,body in IMPORTED.items():self.assertEqual(self.slot(ROOT,slot),body,hex(slot))
  self.assertEqual(self.mu32(HOST+8),0x100014f0)
  # ToySprite3D's own table for the inherited slots.
  for slot in(0x198,0x2e0,0x318,0x324,0x328,0x32c,0x330,0x1ac):self.assertEqual(struct.unpack('<I',self.x(0x5bc1c8+slot,4))[0],IMPORTED[slot],hex(slot))

 def test_constants(self):
  for address,value in{0x10004898:0.05,0x10004890:5.0,0x10004888:2.0,0x10004880:0.0,0x100048d8:0.1,0x100048d0:0.025,0x100048c8:-0.025,0x100044a8:8.0,0x100044b0:0.2,
   0x100048c0:100.0,0x100048b8:0.01,0x100048a0:10.0,0x100048a8:0.5,0x100048b0:-1.0,0x100048e0:0.7,0x100048f0:1.0,0x100048f8:8.0}.items():self.assertEqual(self.double(address),value,hex(address))
  # Sound ids by speed: 1 above 5, 0 above 2, 2 when moving; countdowns 10, 12, 14 and 50.
  self.assertEqual(self.m(0x10001791,10),bytes.fromhex('c783d80800000a000000'));self.assertEqual(self.m(0x100017b7,2),b'\x6a\x01')
  self.assertEqual(self.m(0x100017f4,2),b'\x6a\x00');self.assertEqual(self.m(0x10001831,2),b'\x6a\x02');self.assertEqual(self.m(0x1000172c,10),bytes.fromhex('c783d008000032000000'))

 def test_area_horizon_slot(self):
  for name,rva in(('Family Room',0x73e0),('Adoption Center',0x5cc0),('Nursery',0x5024)):
   pe=pefile.PE(str(self.root/'Resource'/'Area'/f'{name}.env'));imports={i.address:i.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for i in lib.imports}
   entry=struct.unpack('<I',pe.get_data(rva+0xc4,4))[0];thunk=pe.get_data(entry-pe.OPTIONAL_HEADER.ImageBase,6)
   self.assertEqual(self.exports[imports[struct.unpack('<I',thunk[2:])[0]]],0x4afe60,name)

if __name__=='__main__':unittest.main()
