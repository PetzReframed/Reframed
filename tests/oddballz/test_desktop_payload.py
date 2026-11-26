from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from server.shared.changelog import game_root, read_changelog
from tools.oddballz.desktop_payload import write_oddballz_payload


class DesktopPayloadTests(unittest.TestCase):
    def test_local_routes_include_the_verified_bundle_and_help_book(self):
        with TemporaryDirectory() as temporary:
            bundle = Path(temporary) / 'prepared'
            bundle.mkdir()
            root = Path(temporary) / 'site'
            payload = b'bundle item'
            digest = sha256(payload).hexdigest()
            filename = digest + '.bin'
            manifest = {'format': 'oddballz-bundle-v1', 'eggs': [], 'playpens': [],
                        'files': {'item': {'file': filename, 'sha256': digest, 'size': len(payload)}}}
            (bundle / 'manifest.json').write_text(json.dumps(manifest), encoding='utf-8')
            (bundle / filename).write_bytes(payload)
            (bundle / 'build.log').write_text('build output', encoding='utf-8')

            write_oddballz_payload(root, bundle)
            served = root / 'api' / 'oddballz' / 'bundle'
            self.assertEqual({item.name for item in served.iterdir()}, {'manifest.json', filename})
            self.assertEqual((served / filename).read_bytes(), payload)
            self.assertEqual(json.loads((served / 'manifest.json').read_bytes()), manifest)
            content = root / 'oddballz' / 'content'
            self.assertEqual(json.loads((content / 'changelog.json').read_bytes()), {'entries': read_changelog(game_root('oddballz'))})
            book = content / 'help'
            for page in json.loads((book / 'contents.json').read_bytes())['pages']:
                self.assertTrue((book / (page + '.md')).is_file(), page)
