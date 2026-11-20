"""Exact original Bird Feeder bodies, layouts, inherited calls and ownership maps."""
from pathlib import Path
from hashlib import sha256
import os,struct,unittest
import pefile
ROOT=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
FILE=ROOT/'Resource/Toyz/Bird Feeder.toy'
@unittest.skipUnless(FILE.exists(),'original Bird Feeder module unavailable')
class BirdFeederSourceTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.p=pefile.PE(str(FILE));cls.raw=FILE.read_bytes()
 def test_complete_original_bodies(self):
  self.assertEqual(sha256(self.raw).hexdigest(),'4ad969267f0caf633fec07b37a08ba7159d06f33785fef48b84578c0e25c6699')
  for rva,(size,digest) in BODIES.items():
   with self.subTest(rva=hex(rva)):self.assertEqual(sha256(self.p.get_data(rva,size)).hexdigest(),digest)
 def test_primary_and_internal_bird_tables_and_factory(self):
  for base,slots in [(0x3520,{0:0x1160,0x188:0x1150,0x2d8:0x1290}),(0x34ec,{8:0x1390}),(0x38b0,{0:0x1920,0x40:0x1890,0x74:0x20a0,0x198:0x1b60,0x19c:0x1c90,0x1ac:0x20c0,0x2a8:0x2020,0x2e0:0x19b0,0x2e4:0x1ba0,0x2ec:0x1910}),(0x387c,{8:0x1c80})]:
   for slot,body in slots.items():self.assertEqual(struct.unpack('<I',self.p.get_data(base+slot,4))[0],0x10000000+body)
  for rva,values in [(0x3804,(-0x130,0x3b50)),(0x37fc,(-4,0x84c)),(0x3ba8,(-0x130,0x3b78)),(0x3ba0,(-4,0x874))]:self.assertEqual(struct.unpack('<2i',self.p.get_data(rva,8)),values)
  self.assertIn(bytes.fromhex('68b43c0000'),self.p.get_data(0x21f0,158));self.assertIn(bytes.fromhex('c706bc3b0010'),self.p.get_data(0x21f0,158))
 def test_native_paths_flight_constants_and_exception_owners(self):
  for rva,text in [(0x51c8,br'\Art\Sprites\Toyz\\Clock_B1\BirdFeederBird.spr'),(0x51f8,b'BirdFeederBird'),(0x5208,b'HumBirdLftAnim'),(0x5218,b'HumBirdRtAnim'),(0x52dc,b'Cloc_B1'),(0x52e4,b'HangingA'),(0x52f0,b'MountedA')]:self.assertEqual(self.p.get_data(rva,len(text)+1),text+b'\0')
  self.assertEqual(struct.unpack('<3d',self.p.get_data(0x3840,24)),(10.,3.14,.1))
  for rva,rows in [(0x3f80,[(-1,0x2f20)]),(0x3fa8,[(-1,0x2f40)]),(0x3fd0,[(-1,0x2f70),(-1,0x2f7e)]),(0x4000,[(-1,0x2fa0),(0,0x2fa8),(0,0x2fb1),(0,0x2fbc)]),(0x4040,[(-1,0x2fe0)])]:
   magic,count,pointer=struct.unpack('<3I',self.p.get_data(rva,12));self.assertEqual((magic,count),(0x19930520,len(rows)))
   self.assertEqual([struct.unpack('<iI',self.p.get_data(pointer-0x10000000+i*8,8)) for i in range(count)],[(state,body+0x10000000) for state,body in rows])
 def test_bird_inherited_drop_target_imports(self):
  for slot,thunk,iat,ordinal in [(0x1a4,0x2b30,0x100030a4,0),(0x1bc,0x2b0c,0,0)]:
   self.assertEqual(struct.unpack('<I',self.p.get_data(0x3520+slot,4))[0],thunk+0x10000000)
   data=self.p.get_data(thunk,6);self.assertEqual(data[:2],b'\xff\x25')
   target=struct.unpack('<I',data[2:])[0];imports={v.address:v.ordinal for dll in self.p.DIRECTORY_ENTRY_IMPORT for v in dll.imports}
   exe=pefile.PE(str(ROOT/'Petz 5.exe'));exports={e.ordinal:e.address+0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
   self.assertEqual(exports[imports[target]],{0x1a4:0x4a7890,0x1bc:0x4a7bb0}[slot])
 def test_inherited_clock_update_and_draw_are_not_cuckoo_module_bodies(self):
  p=pefile.PE(str(ROOT/'Petz 5.exe'));self.assertEqual(p.get_data(0x95f10,48),bytes.fromhex('56578bf9e8571701008b87d0cbffff8db7d0cbffff81c7380800006a01578bceff50488b168bceff92f80100005f5ec3'));self.assertEqual(p.get_data(0x96684,6),bytes.fromhex('ff90ec020000'))
BODIES={
 0x1110:(52,'7617d469143719b26814f251ddb5556bccabd9eb8e8f2cb5bce389304e775e09'),
 0x1150:(5,'0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),
 0x1160:(43,'b897612bc318ceb8528597564e4c864859982b98c960dc4ae2f88db4228f75ec'),
 0x1190:(254,'c129735dca0c4bdb296b94f03eaa9b2f5d8d754a0e04bd0bea6db2ff7881ac62'),
 0x1290:(222,'1d819bd92cbee35cc0fb1b599853c253667f7dbc9bf6ccbef720ab63aa975eee'),
 0x1390:(675,'afd0d9d85f69e509b4e63ad50ad9197ff4e7aa524a424d75e0591d146b1e66e2'),
 0x1640:(346,'3dde5caebdeb2bd5c5ffd6914bb0401be3a89baca00154c1456673a669504527'),
 0x17a0:(234,'c871bbc2c9135ea5888150f3ad201c84bf7d91d31c029ac2963ae9484e2699c9'),
 0x1890:(126,'e49736f7804226815c0ff8585bc611073f16613ced3859d1be1ee925339ce8c0'),
 0x1910:(3,'e598d0c3ba86d917b177d7adde0556aa99bc355543c57aee0a3e50b684dd7e99'),
 0x1920:(43,'1773c615fb7c6de1a8def29e1dae19cdc8fb299facd80a3b517c7bbd3d982c7d'),
 0x1950:(86,'63ee83cb0ff0431284ac09dca647f02a51d39b4c419e1da75bbbe32e94a330f7'),
 0x19b0:(428,'73e80bf3ae13eaf60f7b10e912f8aa38d836fa2608ed6a31c9adfb8db75c12e0'),
 0x1b60:(62,'f3efb823211e568e186ca2262cfc326d62e179426cedb85d67c5a26b7937e7b2'),
 0x1ba0:(210,'38a5d25fd1f1548511ac1841ba5453526bdaa2e778cfab95675971d379b10926'),
 0x1c80:(6,'cbcd4314c4805003099690dadc0391be82c56794bc844b516eeb66cbd00a142f'),
 0x1c90:(912,'ff0ba1a4122292fa1bea5c9e9489b535d75ced87686a1fb6753893f820bd8b91'),
 0x2020:(124,'101bd34df13a91f17b3d24c75c977abe62e93138b62f46701aef143f0194ad6e'),
 0x20a0:(29,'cfeb3489e11ff98667777110f6c924d83060711fe78e11328d749a1a23040f58'),
 0x20c0:(255,'0033ddd1f1e668f5961e655f43fac9dd74b1b1517fabdf79283a67ff0f9d51b1'),
 0x21f0:(158,'3b9bcc3856bbb20de6208676ae10316a2195fb5b426ad113ba4a73299d3b1e5f'),
 0x22d0:(33,'a480ac09683e69013b4b0bf7577176898c5f4e7dc22de8c8a7f20ee523b2ab2a'),
 0x2330:(80,'0c24e99d74abe77edd58b3de7769a567e7ab0b67db8a26629a103fc51a17150e'),
 0x2380:(131,'0432aa5fa6c933cfa74ed51dbd42b1187f77cd52267f2fdfb55e5e71f5cd2224'),
 0x2410:(27,'df85086d23aa3f274cf47890318970ffceedf0d0c1a69fa70f8603cc75fb9489'),
 0x2430:(361,'08457914e2811b479121f6c1cbb011bace6e501c943005b4a30882221d5fd88f'),
}
