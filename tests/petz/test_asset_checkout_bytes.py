"""Asset checksums survive Git add and checkout without original game files."""
import hashlib
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]


@unittest.skipUnless(shutil.which('git'), 'Git is needed to exercise checkout conversion')
class AssetCheckoutBytesTests(unittest.TestCase):
    def test_assets_keep_exact_bytes_while_code_normalizes(self):
        attributes = (ROOT / '.gitattributes').read_bytes()
        resource = b':Title Synthetic help contents\r\n1 Fixture topic\r\n'
        metadata = b'{\r\n  "fixture": "named asset record"\r\n}\r\n'
        # The tracked assets are the named tree under resources/petz/ (the docs' formats/asset-layout.md).
        assets = {
            'resources/petz/help/Petz5.cnt': resource,
            'resources/petz/rooms/Kitchen/module.json': metadata,
            'resources/babyz/rooms/Nursery/module.json': metadata,
            'resources/babyz/adoption/baby.txt': resource,
            'resources/shared/photo/index.json': metadata,  # module files kept outside the tree, with their record
        }
        code = b'export const fixture = true;\r\n'

        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)

            def git(directory, *args):
                return subprocess.check_output(
                    ['git', '-c', 'core.safecrlf=false', '-c', 'core.attributesFile=', *args],
                    cwd=directory, stderr=subprocess.PIPE, timeout=30)

            for add_crlf in ('false', 'true'):
                with self.subTest(add_autocrlf=add_crlf):
                    source = root / ('source-' + add_crlf)
                    source.mkdir()
                    git(source, 'init', '-q')
                    git(source, 'config', 'core.autocrlf', add_crlf)
                    git(source, 'config', 'core.eol', 'lf')
                    for name, data in {'.gitattributes': attributes, 'web/fixture.js': code, **assets}.items():
                        path = source / name
                        path.parent.mkdir(parents=True, exist_ok=True)
                        path.write_bytes(data)
                    git(source, 'add', '.')
                    for name, data in assets.items():
                        self.assertEqual(git(source, 'show', ':' + name), data, name)
                    self.assertEqual(git(source, 'show', ':web/fixture.js'), code.replace(b'\r\n', b'\n'))
                    git(source, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
                        '-c', 'commit.gpgsign=false', 'commit', '-qm', 'Synthetic checkout fixtures')

                    for checkout_crlf in ('false', 'true'):
                        with self.subTest(checkout_autocrlf=checkout_crlf):
                            checkout = root / ('checkout-' + add_crlf + '-' + checkout_crlf)
                            git(root, 'clone', '-q', '--no-checkout', str(source), str(checkout))
                            git(checkout, 'config', 'core.autocrlf', checkout_crlf)
                            git(checkout, 'config', 'core.eol', 'lf')
                            git(checkout, 'checkout', '-q', '--force', 'HEAD')
                            for name, data in assets.items():
                                actual = (checkout / name).read_bytes()
                                self.assertEqual(actual, data, name)
                                self.assertEqual(hashlib.sha256(actual).hexdigest(), hashlib.sha256(data).hexdigest(), name)
                            # Code is LF in every working tree, whatever core.autocrlf says (.gitattributes: eol=lf).
                            self.assertEqual((checkout / 'web/fixture.js').read_bytes(), code.replace(b'\r\n', b'\n'))


if __name__ == '__main__': unittest.main()
