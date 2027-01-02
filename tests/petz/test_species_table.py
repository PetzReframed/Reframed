"""The species tables agree: web/petz/species.js, server/petz/species.py and SPECIES of tools/petz/assets/tree.py.

Needs no installation and no assets. The browser's table is read by Node from the module itself.
"""
import json
from pathlib import Path
import shutil
import subprocess
import unittest

from server.petz.pet_file import FOLDERS
from server.petz.species import ENGINE_TYPES, SPECIES
from tools.petz.assets.tree import SPECIES as TREE

ROOT = Path(__file__).resolve().parents[2]
NODE = shutil.which('node')
SCRIPT = ("import('./web/petz/species.js').then(m=>console.log(JSON.stringify("
          "{species:m.PETZ_SPECIES,engines:m.PETZ_ENGINE_TYPES,hosted:m.PETZ_HOSTED_SPECIES,port:m.PETZ_PORT_SPECIES})))")


def engine_species(row):
    """The engine's own species of a row: the one whose animal is that engine."""
    own = [other for other in SPECIES if other['animal'] == row['engine'] and 'breed' not in other]
    assert len(own) == 1, row
    return own[0]


class SpeciesTableTests(unittest.TestCase):
    def test_rows_are_whole_and_distinct(self):
        for row in SPECIES:
            self.assertLessEqual({'key', 'folder', 'extension', 'animal', 'engine'}, set(row))
            self.assertLessEqual(set(row), {'key', 'folder', 'extension', 'animal', 'engine', 'breed', 'port'})
            self.assertIn(row['engine'], ENGINE_TYPES)
            self.assertTrue(row['extension'].startswith('.') and row['extension'] == row['extension'].lower())
            self.assertEqual(row['key'], row['folder'].lower())  # the Local Files folder is named after the run-time one
            self.assertEqual('breed' in row or bool(row.get('port')), row['animal'] != row['engine'])
            engine_species(row)
        for field in ('key', 'folder', 'extension', 'animal'):
            self.assertEqual(len({row[field].lower() for row in SPECIES}), len(SPECIES), field)

    def test_asset_tree_table_has_the_same_species(self):
        self.assertEqual(list(TREE), [row['key'] for row in SPECIES])  # the same species in the same order
        for row in SPECIES:
            tree, engine = TREE[row['key']], engine_species(row)
            self.assertEqual(tree['install'], 'Resource/' + engine['folder'], row['key'])  # where the installation keeps it
            self.assertEqual(tree['suffix'], engine['extension'], row['key'])
            self.assertEqual(tree.get('breeds'), (row['breed'],) if 'breed' in row else None, row['key'])

    def test_what_the_game_reads_from_the_table_is_what_it_listed_by_name(self):
        self.assertEqual(FOLDERS, {'Catz': ('cat', 0), 'Dogz': ('dog', 1), 'Pigz': ('pig', None), 'Bunnyz': ('bunny', None), 'Horsez': ('horse', None)})
        self.assertEqual(list(FOLDERS), ['Catz', 'Dogz', 'Pigz', 'Bunnyz', 'Horsez'])
        self.assertEqual(ENGINE_TYPES, {'cat': 0, 'dog': 1})

    @unittest.skipUnless(NODE, 'Node.js required')
    def test_browser_table_is_the_server_table(self):
        result = subprocess.run([NODE, '--input-type=module', '-e', SCRIPT], cwd=ROOT, capture_output=True, text=True, timeout=60)
        self.assertEqual(result.returncode, 0, result.stderr)
        browser = json.loads(result.stdout)
        self.assertEqual(browser['species'], list(SPECIES))
        self.assertEqual(browser['engines'], ENGINE_TYPES)
        # The rows with a breed of their own, with where the original program keeps it and where the port does.
        self.assertEqual([{key: row[key] for key in ('key', 'host', 'type', 'original', 'originalPath', 'path')}
                          for row in browser['hosted']], [
            {'key': 'pigz', 'host': 'dogz', 'type': 1, 'original': 'Pig.dog',
             'originalPath': 'C:\\Petz\\Resource\\Dogz\\Pig.dog', 'path': 'C:\\Petz\\Resource\\Pigz\\Pig.pig'},
            {'key': 'bunnyz', 'host': 'catz', 'type': 0, 'original': 'Bunny.cat',
             'originalPath': 'C:\\Petz\\Resource\\Catz\\Bunny.cat', 'path': 'C:\\Petz\\Resource\\Bunnyz\\Bunny.bunny'}])
        for row, server in zip(browser['hosted'], (row for row in SPECIES if 'breed' in row)):
            self.assertEqual({key: row[key] for key in server}, server)
        self.assertEqual([row['key'] for row in browser['port']], ['horsez'])
        for row, server in zip(browser['port'], (row for row in SPECIES if row.get('port'))):
            self.assertEqual({key: row[key] for key in server}, server)


if __name__ == '__main__':
    unittest.main()
