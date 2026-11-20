"""Original packed RT_STRING blocks used by the TextTips sprite."""
from hashlib import sha256
import json
import unittest

from tests.oddballz import test_oddballz_food_bundle as food
from tools.oddballz.assets.tree import TreeError


class TextTipsBundleTests(unittest.TestCase):
    def test_exports_the_seven_original_tip_blocks_and_refuses_changed_or_missing_input(self):
        helper = food.FoodBundleTests()
        fixture = helper.fixture()
        tree, out, contents, written, modules = fixture
        program = tree / 'program'
        entries = modules['program']
        for block in range(564, 571):
            raw = bytes(6) + b'\x03\x80OK' + bytes(9) if block == 565 else bytes(16)
            entries.append(dict(type=6, kind='strings', name=block, file='strings.json',
                                size=len(raw), sha256=sha256(raw).hexdigest()))
        contents[program / 'module.json'] = json.dumps(dict(entries=entries)).encode()
        contents[program / 'strings.json'] = json.dumps({'9030': '€OK'}).encode()
        manifest = helper.export(fixture)
        for block in range(564, 571):
            row = manifest['files'][f'tips/{block}']
            self.assertEqual(row['source'], dict(module='program', path='strings.json', type=6, name=block))
            expected = bytes(6) + b'\x03\x80OK' + bytes(9) if block == 565 else bytes(16)
            self.assertEqual(written[out / row['file']], expected)
        contents[program / 'strings.json'] = b'{"9030":"changed"}'
        with self.assertRaisesRegex(TreeError, '565'):
            helper.export(fixture)
        contents[program / 'module.json'] = json.dumps(dict(entries=entries[:-1])).encode()
        with self.assertRaisesRegex(TreeError, '570'):
            helper.export(fixture)
