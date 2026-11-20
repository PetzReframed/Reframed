import struct,unittest
from pathlib import Path
from server.petz.import_assets import load_project_assets
import pefile
class RuntimeCatalogModuleEvidence(unittest.TestCase):
 def test_all_breeds_and_supported_areas_forward_loadinfo_and_return_original_version(self):
  assets=load_project_assets();paths=[path for _,path in assets.breeds.values()]+[assets.resource_root/'Area'/'Family Room.env',assets.resource_root/'Area'/'Adoption Center.env'];self.assertEqual(len(paths),34)
  for path in paths:
   with self.subTest(module=path.name):
    pe=pefile.PE(data=path.read_bytes());exports={r.name:r.address for r in pe.DIRECTORY_ENTRY_EXPORT.symbols};body=pe.get_data(exports[b'GetLoadInfo'],44)
    self.assertEqual(body[:23].hex(),'8b44240c8b4c24088b542404568b74241456505152ff15');self.assertEqual(body[27:].hex(),'83c41085f674088b066a018bceff105ec3')
    address=struct.unpack('<I',body[23:27])[0];imported=next(row for dll in pe.DIRECTORY_ENTRY_IMPORT for row in dll.imports if row.address==address);self.assertEqual(imported.ordinal,4305)
    version=pe.get_data(exports[b'GetDLLVersion'],6);self.assertEqual(version[0],0xa1);self.assertEqual(version[5],0xc3);data=struct.unpack('<I',version[1:5])[0]-pe.OPTIONAL_HEADER.ImageBase;self.assertEqual(struct.unpack('<I',pe.get_data(data,4))[0],0x44000004)
 @unittest.skipUnless(Path(r'C:\Windows\SysWOW64\msvcirt.dll').exists(),'requires inspected x86 MSVCIRT profile')
 def test_ifstream_open_protection_profile(self):
  pe=pefile.PE(r'C:\Windows\SysWOW64\msvcirt.dll');entry=next(row for row in pe.DIRECTORY_ENTRY_EXPORT.symbols if row.name==b'?openprot@filebuf@@2HB');self.assertEqual(struct.unpack('<I',pe.get_data(entry.address,4))[0],420)
if __name__=='__main__':unittest.main()
