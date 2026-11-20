"""Oddballz asset files survive Git add and checkout byte for byte, whatever the newline settings (no disk, no tree)."""
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]


@unittest.skipUnless(shutil.which('git'), 'Git is needed to exercise checkout conversion')
class OddballzCheckoutBytesTests(unittest.TestCase):
    def test_tree_files_keep_exact_bytes_while_code_normalizes(self):
        attributes = (ROOT / '.gitattributes').read_bytes()
        assets = {
            'resources/oddballz/eggs/DYNAROO/odd/lnz/DI.lnz': b';dynaroo\r\n[Ballz Info]\r\n1 2 3\r\n',
            'resources/oddballz/eggs/DYNAROO/odd/text/DI.def': b'Favorite Color:\r\nOTHER OBSERVATIONS:',
            'resources/oddballz/eggs/DYNAROO/odd/module.json': b'{\n  "format": "oddballz-module-v1"\n}\n',
            'resources/oddballz/text/README.TXT': b'Mixed\r\nline\nends \t \r\n',
            'resources/oddballz/index.md': b'# Oddballz asset index\n',
        }
        code = b'"""fixture"""\r\n'

        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)

            def git(directory, *args):
                return subprocess.check_output(
                    ['git', '-c', 'core.safecrlf=false', '-c', 'core.attributesFile=', *args],
                    cwd=directory, stderr=subprocess.PIPE, timeout=120)  # a busy machine clones slowly

            for add_crlf in ('false', 'true'):
                with self.subTest(add_autocrlf=add_crlf):
                    source = root / ('source-' + add_crlf)
                    source.mkdir()
                    git(source, 'init', '-q')
                    git(source, 'config', 'core.autocrlf', add_crlf)
                    git(source, 'config', 'core.eol', 'lf')
                    for name, data in {'.gitattributes': attributes, 'server/oddballz/fixture.py': code, **assets}.items():
                        path = source / name
                        path.parent.mkdir(parents=True, exist_ok=True)
                        path.write_bytes(data)
                    git(source, 'add', '.')
                    for name, data in assets.items():
                        self.assertEqual(git(source, 'show', ':' + name), data, name)
                    self.assertEqual(git(source, 'show', ':server/oddballz/fixture.py'), code.replace(b'\r\n', b'\n'))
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
                                self.assertEqual((checkout / name).read_bytes(), data, name)


if __name__ == '__main__': unittest.main()
