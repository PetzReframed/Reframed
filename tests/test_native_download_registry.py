import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original modules')
class DownloadRegistryEvidence(unittest.TestCase):
 def test_registry_and_predicate_bodies_and_vector_switch(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,length,digest in [(0x4bb790,217,'8b9c77924a95628534e2dc8777a2aedc2034b819af08acb8dcb6c9ef25d5590d'),(0x463750,52,'03f51cce72116be6d735f04839c8801668144de1e291d145eb5ab311ddffbbed'),(0x463600,330,'2cab77c45bdcaafe83e8c71405f33ebb8952f21a6f35f1b01da5aa6ac79ef163')]:
   self.assertEqual(sha256(exe.get_data(address-0x400000,length)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<5I',exe.get_data(0x240a18,20)),(0x640a3c,0x640a3c,0x640a3c,0x640a2c,0x640a3c))
  self.assertEqual(struct.unpack('<5I',exe.get_data(0xbb86c,20)),(0x4bb7aa,0x4bb7aa,0x4bb7ef,0x4bb7ef,0x4bb82c))
 def test_all_four_toys_forward_original_parser_and_delete_library(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,rva,digest in [('Milk Bottle',0x1330,'ba381de8b53af585db6a0f6755867984300030c6f2fc4969e8023d24852c7398'),('Yarn Ball',0x1d50,'47f5ac37a8c089519ffca14c6e8217218dba24d8cf7d2d0b28a566d5641b9595'),('Bone',0x12b0,'1c4f20c70f6c4bc053f17fc8058175162efa9cbc4b47fe84defe7f8473a8c894'),('Rubber Star Ball',0x1350,'e557f786684c2a2f7b82e2cbe0c6c7115482f1f9bd1cd15248b68265c78cbaba')]:
   module=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz'/f'{name}.toy'))
   self.assertEqual(next(x.address for x in module.DIRECTORY_ENTRY_EXPORT.symbols if x.name==b'GetLoadInfo'),rva)
   code=module.get_data(rva,44);self.assertEqual(sha256(code).hexdigest(),digest)
   iat=struct.unpack('<I',code[23:27])[0]
   imported=next(x for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports if x.address==iat)
   self.assertEqual(exports[imported.ordinal],0x463880)
