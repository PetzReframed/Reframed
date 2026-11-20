import os
from pathlib import Path
from hashlib import sha256
import unittest
import pefile
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from tools.petz.assets.source import game_file


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class NativeBreedLoadInfoEvidence(unittest.TestCase):
    def test_parser_constructor_variants_calloc_copy_and_unwind_bodies(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(), '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        exports = pefile.PE(data=pe.data).DIRECTORY_ENTRY_EXPORT.symbols
        exported = next(row for row in exports if row.ordinal == 4305)
        self.assertEqual(exported.address, 0x63880)
        self.assertEqual(exported.name, b'?GetDefaultLoadInfoFromDLL@XDownload@@SA_NAAV?$pfvector@VLoadInfo@@PBD@@W4ELoadType@@PBDPAVXLibraryList@@@Z')
        for start, end, digest in [
            (0x463880, 0x463df6, '263787819623d36cff09579ca883bd44fb135891c565f2436c714f0aee8f3071'),
            (0x4c8f70, 0x4c9084, '95c3d336c566d8b6e35e199715c44aca3f496c4bb5f0cf28d37ae3d9020aa194'),
            (0x4c9090, 0x4c912e, '9e1ee7fac78790ea634eef44245e75d8944419450261d727a0948841687546cf'),
            (0x4c9130, 0x4c913b, 'bf7a57899780b2ca602b84a6b9091824744e258ee50ba17a18bf2073aa771f85'),
            (0x463f60, 0x463fe0, '9aee573dd9a2f84ad562f39f94526f699cf049695c07460cfe4822349aa94f3b'),
            (0x464080, 0x4640b8, 'e187fd25fefd8e7ede012073af067d6a800e2039139eb39fa120a56b01f1cf7d'),
            (0x4640c0, 0x4640df, '13fc19d1aac31185557eeea3a734bb84fbd8d3a76515a9214ddebdd088ca9f47'),
            (0x4902d0, 0x490315, '308fa839fb88cd8be6ff54825e8eca4b559ad1559afe54ae72f48f49c69ed1dc'),
            (0x490320, 0x490393, '8c8c90d9532acddca1ca8fb78886378a63e1307172056ddb92bcfdb256b39221'),
            (0x5960e0, 0x5960eb, 'ae2883ce8c2b30913a7b20aefe94e7abbdd44c43e4eb49ff12c15bdfcf711a8c'),
        ]:
            with self.subTest(address=hex(start)):
                offset = pe.rva_offset(start - 0x400000, end - start)
                self.assertEqual(sha256(pe.data[offset:offset + end - start]).hexdigest(), digest)
        for address, expected in [(0x640b11, b'toy\0'), (0x640b09, b'clo\0')]:
            offset = pe.rva_offset(address - 0x400000, len(expected))
            self.assertEqual(pe.data[offset:offset + len(expected)], expected)
        # DirSpyTask maps actual Resource/Catz discovery to ELoadType0, Dogz1,
        # then forwards that same argument to XDownload::GetLoadInfoFromDLL.
        for address, expected in [
            (0x41c0c0, bytes.fromhex('6a01688cbd6300e8d4160000')),
            (0x41c106, bytes.fromhex('6a00687cbd6300e88e160000')),
            (0x63bd8c, b'\\Resource\\Dogz\0'),
            (0x63bd7c, b'\\Resource\\Catz\0'),
            (0x41d8b8, bytes.fromhex('8b8c244c0400008d84241c01000050516898a56600e8be5e0400')),
        ]:
            offset = pe.rva_offset(address - 0x400000, len(expected))
            self.assertEqual(pe.data[offset:offset + len(expected)], expected)


@unittest.skipUnless(game_file('manifest.json').exists(), 'Imported resources unavailable')
class NativeBreedLoadInfoForwardingEvidence(unittest.TestCase):
    def test_all_32_exports_forward_then_delete_library_without_preserving_parser_eax(self):
        store = load_project_assets()
        self.assertEqual(len(store.breeds), 32)
        for _, path in store.breeds.values():
            with self.subTest(breed=path.name):
                pe = pefile.PE(data=path.read_bytes())
                export = next(row for row in pe.DIRECTORY_ENTRY_EXPORT.symbols if row.name == b'GetLoadInfo')
                body = pe.get_data(export.address, 44)
                self.assertEqual(body[:23].hex(), '8b44240c8b4c24088b542404568b74241456505152ff15')
                self.assertEqual(body[27:].hex(), '83c41085f674088b066a018bceff105ec3')
                imported = next(row for dll in pe.DIRECTORY_ENTRY_IMPORT for row in dll.imports
                                if row.address == int.from_bytes(body[23:27], 'little'))
                self.assertEqual(imported.ordinal, 4305)


if __name__ == '__main__':
    unittest.main()
