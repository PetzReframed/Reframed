import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tools.shared import desktop_updates as updates
from tools.shared.check_desktop_installer import verify


def encode(data):
    return base64.b64encode(data).decode('ascii')


class DesktopUpdates(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.target = self.root / 'target'
        self.assets = self.root / 'installers'
        self.assets.mkdir()
        self.inputs = self.root / 'updates'
        self.version = '1.2.3'

    def collect(self, signed):
        key_id = b'12345678'
        public = encode(('untrusted comment: test\n' + encode(b'Ed' + key_id + bytes(32))).encode())
        signature = encode(('untrusted comment: test\n' + encode(b'ED' + key_id + bytes(64))
                            + '\ntrusted comment: timestamp:0\tversion:' + self.version + '\nplaceholder').encode())
        config = self.root / 'config.json'
        config.write_text(json.dumps({'version': self.version, 'bundle': {'createUpdaterArtifacts': signed},
                                      'plugins': {'updater': {'pubkey': public}}}))
        for game in updates.LABELS:
            for platform, (folder, extension, _) in updates.TARGETS.items():
                target = self.target / game
                bundle = target / ('universal-apple-darwin' if platform == 'macos-universal' else '') / 'release/bundle' / folder
                if signed:
                    bundle.mkdir(parents=True)
                    (bundle / ('native' + extension)).write_bytes(game.encode())
                    (bundle / ('native' + extension + '.sig')).write_text(signature)
                updates.collect(game, platform, target, self.root, config)
        return public, signature

    def test_publish_signing_keys_must_both_be_present_or_both_absent(self):
        updates.validate_publish_keys('  public-key\n', True)
        updates.validate_publish_keys('', False)
        for public_key, private_present in [('public-key', False), ('', True), (' \n', True)]:
            with self.subTest(public_key=public_key, private_present=private_present):
                with self.assertRaisesRegex(ValueError, 'Configure both'):
                    updates.validate_publish_keys(public_key, private_present)

    def test_signed_feeds_bind_every_target_to_its_game_and_tag(self):
        _, signature = self.collect(True)
        extras = updates.write_feeds(self.inputs, self.assets, 'v1.2.3')
        self.assertEqual(extras, {p.name for p in self.assets.iterdir()})
        petz = json.loads((self.assets / 'petz-update.json').read_text())
        for target, suffix in [('windows-x86_64', 'windows-x64.exe'), ('linux-x86_64', 'linux-x64.deb'),
                               ('darwin-aarch64', 'macos-universal.app.tar.gz')]:
            self.assertTrue(petz['platforms'][target]['url'].endswith('/Petz-5-Reframed-' + suffix))
        for game in updates.LABELS:
            feed = json.loads((self.assets / f'{game}-update.json').read_text())
            self.assertEqual((feed['version'], feed['game'], feed['tag']), (self.version, game, 'v1.2.3'))
            self.assertEqual(len(feed['platforms']), 4)
            for platform, (_, _, keys) in updates.TARGETS.items():
                name = updates.asset_name(game, platform)
                for key in keys:
                    self.assertEqual(feed['platforms'][key], {'signature': signature,
                                     'url': f'{updates.RELEASES}/download/v1.2.3/{name}'})
            self.assertEqual((self.assets / updates.asset_name(game, 'macos-universal')).read_bytes(), game.encode())

    def test_unsigned_installer_still_discovers_newer_release(self):
        self.collect(False)
        self.assertEqual(updates.write_feeds(self.inputs, self.assets, 'desktop-' + 'f' * 40),
                         {'petz-update.json', 'oddballz-update.json'})
        feed = json.loads((self.assets / 'petz-update.json').read_text())
        self.assertEqual(feed['platforms'], {})
        self.assertEqual(feed['version'], self.version)

    def test_main_versions_increase_across_rollover_and_tags_preserve_prereleases(self):
        self.assertEqual(updates.package_version('branch', 'main', '65534'), '0.0.65534')
        self.assertEqual(updates.package_version('branch', 'main', '65535'), '0.1.0')
        self.assertEqual(updates.package_version('tag', 'v1.2.3-rc.7', '22'), '1.2.3-rc.7')
        for tag in ('v01.2.3', 'v1.2.3-rc.01', 'v1.2.3-rc..7', 'v1.2.3-', 'v1.2.3-rc_', '1.2.3'):
            with self.subTest(tag=tag), self.assertRaises(ValueError):
                updates.package_version('tag', tag, '22')

    def test_tag_release_requires_its_exact_package_version(self):
        self.collect(True)
        with self.assertRaisesRegex(ValueError, 'differs from release tag'):
            updates.write_feeds(self.inputs, self.assets, 'v1.2.3-rc.1')

    def test_release_rejects_partial_signing_and_key_or_version_mismatch(self):
        public, signature = self.collect(True)
        with self.assertRaisesRegex(ValueError, 'embedded key'):
            updates.check_signature(public, signature, '1.2.4')
        other = encode(('test\n' + encode(b'Ed' + b'abcdefgh' + bytes(32))).encode())
        with self.assertRaisesRegex(ValueError, 'embedded key'):
            updates.check_signature(other, signature, self.version)
        (self.inputs / 'petz-linux-x64.json').write_text(json.dumps({'version': self.version}))
        with self.assertRaisesRegex(ValueError, 'Inconsistent'):
            updates.write_feeds(self.inputs, self.assets, 'v1.2.3')

    def test_debian_installed_app_verifies_its_signed_package_during_smoke(self):
        target = self.target / 'release/bundle/deb'
        target.mkdir(parents=True)
        package = target / 'game.deb'
        package.write_bytes(b'deb')
        config = self.root / 'config.json'
        config.write_text(json.dumps({'bundle': {'createUpdaterArtifacts': True}}))
        with patch('tools.shared.check_desktop_installer.run') as run:
            verify('petz', 'linux-x64', self.target, self.assets, config)
        self.assertEqual(run.call_args_list[-1].args, ('xvfb-run', '-a', Path('/usr/bin/petz-reframed'),
                         '--smoke-test', '--verify-update-package', str(package.resolve())))
