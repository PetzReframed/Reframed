"""Discover authored breed modules and resolve their juvenile LNZ with the game asset reader."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import AssetStore
from tests.petz.fixtures.resource_pe import resource_pe
from tools.petz.assets.kinds import Entry
from tools.petz.assets.pe import read_pe, resource_section


def breed_module(adult_scales, juvenile_scales):
    adult = (b"[Ballz Info]\r\n1\r\n\r\n[Little one]\r\n"
             b"\\ptzfiles\\fixture\\baby.lnz\r\n\r\n[Default Scales]\r\n" + adult_scales)
    baby = b"[Default Linez File]\r\ngrown.lnz\r\n"
    if juvenile_scales:
        baby += b"\r\n[Default Scales]\r\n" + juvenile_scales
    # Reuse the PE fixture's headers and the asset packer's named resource
    # directory writer. The application opens the resulting .cat/.dog with PeFile.
    template, _ = resource_pe({(10, 1): bytes(1024)})
    module = read_pe(template)
    section = module.sections[module.resource_section]
    entries = [Entry('LNZ', name, 1033, data=data, rva=section.rva + offset)
               for name, data, offset in [('BABY', baby, 512), ('GROWN', adult, 768)]]
    data = resource_section(entries, section, module.resource_rva, [], {e: e.data for e in entries})
    return template[:section.offset] + data


class AuthoredBreedAgeTests(unittest.TestCase):
    def test_catalogued_cat_and_dog_resolve_juvenile_scales_in_their_own_modules(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            for folder in ('Catz', 'Dogz', 'Area'):
                (root / 'Resource' / folder).mkdir(parents=True)
            (root / 'Resource/Area/Fixture.env').touch()
            (root / 'Resource/Catz/Alder.cat').write_bytes(breed_module(b'101\r\n122\r\n', b'61\r\n78\r\n'))
            (root / 'Resource/Dogz/Alder.dog').write_bytes(breed_module(b'113\r\n135\r\n', None))
            store = AssetStore(root)
            breeds = store.catalog()['breeds']
            self.assertCountEqual([(b['species'], b['name']) for b in breeds], [('cat', 'Alder'), ('dog', 'Alder')])
            for breed in breeds:
                species = breed['species']
                adult, juvenile = ((101, 122), (61, 78)) if species == 'cat' else ((113, 135), (113, 135))
                with self.subTest(species=species):
                    self.assertEqual(store.age_scales(breed['id']), {
                        'breed': 'Alder', 'species': species, 'scope': 'scales-only',
                        'adult': {'points': adult[0], 'balls': adult[1]},
                        'juvenile': {'points': juvenile[0], 'balls': juvenile[1]},
                        'source': {'container': f'Alder.{species}', 'adult': 'GROWN', 'juvenile': 'BABY'},
                    })
