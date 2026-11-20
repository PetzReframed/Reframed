"""Original evidence for the special breed Case icon (PetzIcons 4d6950).

GetIcon 4d70a0 and GetText 4d7170 use the breed cache only for a LoadInfo whose
flags have bit 8 or 16 set, or bit 1 clear. Of the installed breeds only
Bunny.cat and Pig.dog qualify (flags 0x19 in RT_RCDATA 1003). The cache loads
the breed module and calls LoadAnIcon(module, 0x41a) (LoadBitmapA) and
LoadStringA(module, 0x44c / 0x44d). No installed breed module has any RT_BITMAP
or the RT_STRING block 69 that holds 0x44c..0x45b, so the original gets NULL and
zero lengths and keeps the species default icon and text."""
import hashlib
import os
import struct
import unittest
from pathlib import Path

import pefile

SPECIAL = {
    'Catz/Bunny.cat': '8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a',
    'Dogz/Pig.dog': 'be9ef0311d2a7bea351b88704f6e7d54b755f94a323e281e4751ae8589ccd6e8',
}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Original breed modules require PETZ_GAME_DIR')
class SpecialBreedCaseIconResourceTests(unittest.TestCase):
    def test_only_bunny_and_pig_use_the_cache_and_no_breed_module_has_the_resources(self):
        root = Path(os.environ['PETZ_GAME_DIR']) / 'Resource'
        modules = sorted([*root.glob('Catz/*.cat'), *root.glob('Dogz/*.dog')])
        self.assertEqual(len(modules), 32)
        cached = {}
        for path in modules:
            name = path.relative_to(root).as_posix()
            pe = pefile.PE(str(path), fast_load=True)
            pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_RESOURCE']])
            types = {(t.id if t.name is None else str(t.name)): t for t in pe.DIRECTORY_ENTRY_RESOURCE.entries}
            with self.subTest(module=name):
                self.assertNotIn(pefile.RESOURCE_TYPE['RT_BITMAP'], types)
                self.assertNotIn((0x44c >> 4) + 1, [n.id for n in types[pefile.RESOURCE_TYPE['RT_STRING']].directory.entries])
                row = next(n for n in types[pefile.RESOURCE_TYPE['RT_RCDATA']].directory.entries if n.id == 1003).directory.entries[0].data.struct
                data = pe.get_data(row.OffsetToData, row.Size)
                count = struct.unpack_from('<i', data, 0)[0]
                flags = {struct.unpack_from('<i', data, 4 + i * 72 + 68)[0] for i in range(count)}
                if any(f & 8 or not f & 1 or f & 16 for f in flags):
                    cached[name] = (sorted(flags), hashlib.sha256(path.read_bytes()).hexdigest())
        self.assertEqual(cached, {name: ([0x19], digest) for name, digest in SPECIAL.items()})


if __name__ == '__main__':
    unittest.main()
