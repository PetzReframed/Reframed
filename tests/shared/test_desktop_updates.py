import base64
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tools.shared import desktop_updates as updates
from tools.shared.check_desktop_installer import verify

ROOT = Path(__file__).resolve().parents[2]


def encode(data):
    return base64.b64encode(data).decode('ascii')


def signing_fields(version, key_id=b'12345678'):
    public = encode(('untrusted comment: test\n' + encode(b'Ed' + key_id + bytes(32))).encode())
    signature = encode(('untrusted comment: test\n' + encode(b'ED' + key_id + bytes(64))
                        + '\ntrusted comment: timestamp:0\tversion:' + version + '\nplaceholder').encode())
    return {'publicKey': public, 'signature': signature}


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
        fields = signing_fields(self.version)
        public, signature = fields['publicKey'], fields['signature']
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

    def test_workflow_keeps_temporary_signers_separate_from_the_installed_trust_key(self):
        config = json.loads((ROOT / 'desktop/tauri.conf.json').read_text())
        self.assertEqual(config['plugins']['updater']['windows']['installMode'], 'quiet')
        self.assertEqual(config['plugins']['updater']['pubkey'], '')
        workflow = (ROOT / '.github/workflows/desktop-release.yml').read_text(encoding='utf-8')
        prepare = workflow.split('  package:\n', 1)[0]
        self.assertIn('fetch-depth: 0', prepare)
        self.assertIn('package_version(os.environ["GITHUB_REF_TYPE"], os.environ["GITHUB_REF_NAME"])', prepare)
        self.assertNotIn('GITHUB_RUN_NUMBER', workflow)
        self.assertIn("REFRAMED_UPDATER_PUBLIC_KEY: ${{ inputs.publish_release && vars.DESKTOP_UPDATER_PUBLIC_KEY || '' }}", workflow)
        self.assertIn('tauri signer generate --ci --write-keys "$keydir/update.key"', workflow)
        self.assertIn('PACKAGE_PUBLIC_KEY=$(cat "$keydir/update.key.pub")', workflow)
        self.assertIn('...common.plugins.updater, pubkey: process.env.PACKAGE_PUBLIC_KEY.trim()', workflow)
        self.assertIn('config.bundle.createUpdaterArtifacts = true;', workflow)
        self.assertIn('bundle: app,dmg', workflow)

    def test_signed_feeds_bind_every_target_to_its_game_and_tag(self):
        public, signature = self.collect(True)
        extras = updates.write_feeds(self.inputs, self.assets, 'v1.2.3')
        self.assertEqual(extras, {p.name for p in self.assets.iterdir()})
        petz = json.loads((self.assets / 'petz-update.json').read_text())
        for target, suffix in [('windows-x86_64', 'windows-x64.exe'), ('linux-x86_64', 'linux-x64.deb'),
                               ('darwin-aarch64', 'macos-universal.app.tar.gz')]:
            self.assertTrue(petz['platforms'][target]['url'].endswith('/Petz-Reframed-' + suffix))
        babyz = json.loads((self.assets / 'babyz-update.json').read_text())
        for target, suffix in [('windows-x86_64', 'windows-x64.exe'), ('linux-x86_64', 'linux-x64.deb'),
                               ('darwin-aarch64', 'macos-universal.app.tar.gz')]:
            self.assertTrue(babyz['platforms'][target]['url'].endswith('/Babyz-Reframed-' + suffix))
        image_maker = json.loads((self.assets / 'image-maker-update.json').read_text())
        for target, suffix in [('windows-x86_64', 'windows-x64.exe'), ('linux-x86_64', 'linux-x64.deb'),
                               ('darwin-aarch64', 'macos-universal.app.tar.gz')]:
            self.assertTrue(image_maker['platforms'][target]['url'].endswith('/Image-Maker-Reframed-' + suffix))
        for game in updates.LABELS:
            feed = json.loads((self.assets / f'{game}-update.json').read_text())
            self.assertEqual((feed['version'], feed['game'], feed['tag']), (self.version, game, 'v1.2.3'))
            self.assertEqual(len(feed['platforms']), 4)
            for platform, (_, _, keys) in updates.TARGETS.items():
                name = updates.asset_name(game, platform)
                for key in keys:
                    self.assertEqual(feed['platforms'][key], {'publicKey': public, 'signature': signature,
                                     'url': f'{updates.RELEASES}/download/v1.2.3/{name}'})
            self.assertEqual((self.assets / updates.asset_name(game, 'macos-universal')).read_bytes(), game.encode())

    def test_each_platform_can_use_its_own_signer_and_unsigned_packages_are_rejected(self):
        with self.assertRaisesRegex(ValueError, 'signed'):
            self.collect(False)
        self.collect(True)
        windows = signing_fields(self.version, b'win-sign')
        (self.inputs / 'petz-windows-x64.json').write_text(json.dumps({'version': self.version, **windows}))
        updates.write_feeds(self.inputs, self.assets, 'desktop-' + 'f' * 40)
        feed = json.loads((self.assets / 'petz-update.json').read_text())
        self.assertEqual(feed['platforms']['windows-x86_64']['publicKey'], windows['publicKey'])
        self.assertNotEqual(feed['platforms']['linux-x86_64']['publicKey'], windows['publicKey'])

    def test_main_versions_increase_across_rollover_and_tags_preserve_prereleases(self):
        self.assertEqual(updates.package_version('branch', 'main', '1'), '0.1.1')
        self.assertEqual(updates.package_version('branch', 'main', '65534'), '0.1.65534')
        self.assertEqual(updates.package_version('branch', 'main', '65535'), '0.2.0')
        self.assertEqual(updates.package_version('branch', 'main', str(65534 * 65535 + 65534)), '0.65535.65534')
        self.assertGreater(tuple(map(int, updates.package_version('branch', 'main', '1').split('.'))), (0, 0, 1467))
        for invalid in ('0', '01', '-1', '', str(65535 * 65535), 1, True):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                updates.package_version('branch', 'main', invalid)
        self.assertEqual(updates.package_version('tag', 'v1.2.3-rc.7'), '1.2.3-rc.7')
        for tag in ('v01.2.3', 'v1.2.3-rc.01', 'v1.2.3-rc..7', 'v1.2.3-', 'v1.2.3-rc_', '1.2.3'):
            with self.subTest(tag=tag), self.assertRaises(ValueError):
                updates.package_version('tag', tag)

    @unittest.skipUnless(shutil.which('git'), 'Git is required to verify commit-counted versions')
    def test_commit_count_version_matches_across_workflows_and_rejects_shallow_history(self):
        repo = self.root / 'repo'
        repo.mkdir()
        git = lambda *args, cwd=repo: subprocess.run(
            ['git', *args], cwd=cwd, check=True, text=True,
            stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        ).stdout.strip()
        git('init', '-b', 'main')
        git('config', 'user.name', 'Test')
        git('config', 'user.email', 'test@example.invalid')
        git('config', 'commit.gpgsign', 'false')
        (repo / 'file.txt').write_text('one\n', encoding='utf-8')
        git('add', 'file.txt')
        git('commit', '-m', 'Initial')
        first = updates.package_version('branch', 'main', root=repo)
        self.assertEqual(first, '0.1.1')

        git('checkout', '-b', 'feature')
        (repo / 'file.txt').write_text('two\n', encoding='utf-8')
        git('commit', '-am', 'Feature')
        git('checkout', 'main')
        (repo / 'other.txt').write_text('main\n', encoding='utf-8')
        git('add', 'other.txt')
        git('commit', '-m', 'Main advance')
        second = updates.package_version('branch', 'main', root=repo)
        self.assertEqual(second, '0.1.2')

        git('merge', '--no-ff', 'feature', '-m', 'Merge feature')
        merged = updates.package_version('branch', 'main', root=repo)
        self.assertEqual(merged, '0.1.4')
        self.assertLess(tuple(map(int, first.split('.'))), tuple(map(int, second.split('.'))))
        self.assertLess(tuple(map(int, second.split('.'))), tuple(map(int, merged.split('.'))))

        shallow = self.root / 'shallow'
        git('clone', '--depth=1', repo.as_uri(), str(shallow), cwd=self.root)
        with self.assertRaisesRegex(ValueError, 'full Git history'):
            updates.package_version('branch', 'main', root=shallow)
        self.assertEqual(updates.package_version('tag', 'v1.2.3', root=shallow), '1.2.3')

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
        with self.assertRaisesRegex(ValueError, 'Missing updater key or signature'):
            updates.write_feeds(self.inputs, self.assets, 'v1.2.3')

    def test_debian_installed_app_verifies_its_signed_package_during_smoke(self):
        target = self.target / 'release/bundle/deb'
        target.mkdir(parents=True)
        package = target / 'game.deb'
        package.write_bytes(b'deb')
        config = self.root / 'config.json'
        config.write_text(json.dumps({'bundle': {'createUpdaterArtifacts': True}, 'plugins': {'updater': {'pubkey': 'smoke public key'}}}))
        for game, binary in (('petz', 'petz-reframed'), ('babyz', 'babyz-reframed'), ('image-maker', 'image-maker-reframed')):
            with self.subTest(game=game), patch('tools.shared.check_desktop_installer.run') as run:
                verify(game, 'linux-x64', self.target, self.assets, config)
                self.assertEqual(run.call_args_list[-1].args, ('xvfb-run', '-a', Path('/usr/bin') / binary,
                                 '--smoke-test', '--verify-update-package', str(package.resolve()),
                                 '--verify-update-public-key', 'smoke public key'))
