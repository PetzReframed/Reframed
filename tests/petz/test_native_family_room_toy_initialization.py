import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class FamilyRoomToyInitializationEvidence(unittest.TestCase):
 def test_complete_module_properties_and_clock_settings(self):
  root=Path(os.environ['PETZ_GAME_DIR'])
  for name,rva,size,digest in [('Cuckoo Clock', 4656, 262, '94a216dc3f629ac67937f355bf8b2a97fc5332db9b5e63e08318536dd1e1b46b'), ('White Pillow', 4816, 257, '98475afef69cde05455a50b0693deb5e1d1256dac3503b7eedb79f2261011a36'), ('Blue Pillow', 4816, 257, 'd7120d6f831dacd03b3d1d5472265629ded8cf6f42558d7b4b398bf2a1503a15'), ('Wool Scratching Post', 4368, 257, 'e5c5c0974a16cb144c4675a32e1749540bc846f3ddaad3c765a9a5ae73f2bd75'), ('Blue Dog Brush', 4368, 330, 'ad84d157c09c7fa4adce083c2c5cd1d8fff88fd724dd2974729e13c3ba4f2749')]:
   pe=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'))
   self.assertEqual(sha256(pe.get_data(rva,size)).hexdigest(),digest)
  exe=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(sha256(exe.get_data(0x95e90,0x79)).hexdigest(),'da30ba0a973f66e16ef2345fa5d90323f489925e10e242ef42b43568d6c7169c')
  self.assertEqual(sha256(exe.get_data(0x961d0,0xff)).hexdigest(),'bc915358ffe148c9d3cf7bd3b1294ef611fedfc6159ab47c08d44decf7607319')
  self.assertEqual(sha256(exe.get_data(0x962d0,0x45)).hexdigest(),'0ace0dc80b054066a71a783ce53d1b416a4716104e93dfd2349f8f6517faeac1')
  self.assertEqual(sha256(exe.get_data(0xa07b0,0xa7)).hexdigest(),'76169a84d66bb0268ed2cb6d83a685d0de8b2098ea8ac4e5054ec42f7c84f44c')
  self.assertEqual(sha256(exe.get_data(0x20660,0x7)).hexdigest(),'c4dd2c4dbca34e2c76855e54a3a49db8c1dc12369ed5258f88bd5dcc9f723b77')
  self.assertEqual(sha256(exe.get_data(0x18bd00,0x1c)).hexdigest(),'1c3be6035ea542b94032eacc6a1a009dd041d1869a0d2b0e59e3214d8a2bb74b')
  self.assertEqual(sha256(exe.get_data(0xa03d0,0x81)).hexdigest(),'db0ab61c3757e3a9f2bad3f3fbaab912526163fdc2686a2bffb49c4c11754b43')
  self.assertEqual(sha256(exe.get_data(0x95f10,0x30)).hexdigest(),'002b46bb496c3c1a3477e2bd51bd67f178ecf924f08df3034c61678e80cb4add')
  clock=pefile.PE(str(root/'Resource/Toyz/Cuckoo Clock.toy'))
  self.assertEqual(sha256(clock.get_data(0x1340,0x20e)).hexdigest(),'1b6f8dfe246753b463361ab0bb2024bd5a998344caa5af0b8ddc9cc19a95cd99')
  self.assertEqual(clock.get_data(0x31cc,6),b'BirdA\0')
  self.assertEqual(clock.get_data(0x13da,4),bytes.fromhex('8d442424'))
  self.assertEqual(clock.get_data(0x13ef,4),bytes.fromhex('8d542414'))
  self.assertEqual(sha256(exe.get_data(0x9ff60,0x11e)).hexdigest(),'2392423597076bb4272071ea81239459e2cdc6e4cf0dc907d711d46022157d11')
  self.assertEqual(sha256(exe.get_data(0x96320,0x335)).hexdigest(),'8f4d3824945164de83cd69a5b3a069eca02029f3c5fd77c17bcaf0148eccfeb3')
  self.assertEqual(sha256(exe.get_data(0x96660,0x2f)).hexdigest(),'1e86c1a9a41271326ac9254f54608bdce44eec6b691cba500f64b51527aa24c1')
  self.assertEqual(sha256(exe.get_data(0x95b00,0x17)).hexdigest(),'4555af089ff2b5dc9fe6306403a47414cc5bd6c1c75ae77afd98513ed05a9f1d')
  self.assertEqual(sha256(exe.get_data(0x95b20,0x17)).hexdigest(),'db20cd49d5d38fdfc3a166a7fb1d236b682e091c2e451cac26336a6a0c07c955')
  self.assertEqual(sha256(clock.get_data(0x1600,0x5e)).hexdigest(),'c982a837de4bd8c651c43e83d513f17cde4036a295f7719bf005bccefb52cc70')
  self.assertEqual(sha256(exe.get_data(0x952d0,0x1c4)).hexdigest(),'0248d9667fe4b3017a3ddf974e20bbe0fb301bcf2b27c8483e4a257cad47bdce')
  self.assertEqual(exe.get_data(0x24510c,6),b'UsedA\0')
  self.assertEqual(sha256(exe.get_data(0x1b990,0x167)).hexdigest(),'be2f8d586f1991ca70b0a9f57665dd3b42fc4fd27d8e3d06e3f847a4ffe58b58')
  self.assertEqual(sha256(pefile.PE(str(root/'Resource/Toyz/Cuckoo Clock.toy')).get_data(0x1580,0x7e)).hexdigest(),'e0845562a51219b8edf12614f15ac996b926dc0ee414c0ffc16aaabd149b9823')
  self.assertEqual(sha256(pefile.PE(str(root/'Resource/Toyz/Blue Dog Brush.toy')).get_data(0x1260,0x5a)).hexdigest(),'9801957a062401658034e87363e4938bdaa64c94c94222f7e3fbb3ab9719207c')
if __name__=='__main__':unittest.main()
