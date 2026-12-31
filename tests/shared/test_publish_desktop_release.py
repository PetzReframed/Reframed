import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tools.shared import publish_desktop_release as publisher
from tests.shared.test_desktop_updates import signing_fields


SHA = 'b' * 40
TAG = 'desktop-' + SHA
PUBLISHED_INSTALLERS = publisher.ASSETS


class DesktopReleaseTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)
        for name in publisher.ASSETS:
            (self.directory / name).write_bytes(name.encode())
        self.release = None
        self.assets = {}
        self.uploads = []
        self.upload_batches = []
        self.ref = None
        self.fail_on = None
        self.enterContext(patch.object(publisher, 'gh', self.gh))

    def gh(self, command, path, *args):
        if command == 'release':
            self.assertEqual((path, args[0]), ('upload', TAG))
            names = [Path(arg) for arg in args[1:args.index('--repo')]]
            self.upload_batches.append(([file.name for file in names], '--clobber' in args))
            for file in names:
                if file.name == self.fail_on:
                    raise RuntimeError('upload interrupted')
                self.assertEqual('--clobber' in args, file.name in self.assets)
                self.uploads.append(file.name)
                self.assets[file.name] = {'name': file.name, 'state': 'uploaded',
                                          'digest': 'sha256:' + hashlib.sha256(file.read_bytes()).hexdigest()}
            return ''
        self.assertEqual(command, 'api')
        endpoint = path.removeprefix('repos/' + publisher.REPOSITORY + '/')
        if endpoint.startswith('git/matching-refs/'):
            result = [{'ref': 'refs/tags/' + TAG, 'object': self.ref}] if self.ref else []
        elif endpoint == 'releases?per_page=100':
            result = [[self.release] if self.release else []]
        elif endpoint == 'releases':
            self.assertIn('draft=true', args)
            self.assertIn('target_commitish=' + SHA, args)
            self.release = {'id': 1, 'draft': True, 'tag_name': TAG, 'target_commitish': SHA}
            result = self.release
        elif endpoint == 'releases/1/assets?per_page=100':
            result = [list(self.assets.values())]
        elif endpoint == 'releases/1':
            self.assertIn('draft=false', args)
            self.assertTrue(set(PUBLISHED_INSTALLERS) <= self.assets.keys())
            self.release['draft'] = False
            self.ref = {'type': 'commit', 'sha': SHA}
            result = self.release
        else:
            self.fail(endpoint)
        return json.dumps(result)

    def test_interrupted_draft_resumes_and_published_rerun_preserves_every_asset(self):
        self.fail_on = publisher.ASSETS[2]
        with self.assertRaisesRegex(RuntimeError, 'interrupted'):
            publisher.publish(self.directory, TAG, SHA)
        self.assertTrue(self.release['draft'])
        self.assertEqual(self.uploads, list(publisher.ASSETS[:2]))
        self.assets['manual.pdf'] = {'name': 'manual.pdf', 'state': 'uploaded', 'digest': 'another digest'}
        self.fail_on = None
        publisher.publish(self.directory, TAG, SHA)
        self.assertFalse(self.release['draft'])
        publisher.publish(self.directory, TAG, SHA)
        self.assertEqual(self.uploads, list(PUBLISHED_INSTALLERS))
        self.assertIn('manual.pdf', self.assets)

    def test_only_current_game_names_are_published(self):
        publisher.publish(self.directory, TAG, SHA)
        self.assertEqual(set(self.assets), {
            f'{game}-Reframed-{suffix}' for game in ('Petz', 'Oddballz', 'Babyz')
            for suffix in ('windows-x64.exe', 'macos-universal.dmg', 'linux-x64.deb')} | {'Petz-Reframed-Online-windows-x64.exe'})
        self.assertEqual({path.name for path in self.directory.iterdir()}, set(self.assets))

    def test_online_launcher_is_required_before_any_release_upload(self):
        (self.directory / 'Petz-Reframed-Online-windows-x64.exe').unlink()
        with self.assertRaisesRegex(ValueError, 'Online launcher'):
            publisher.publish(self.directory, TAG, SHA)
        self.assertFalse(self.uploads)

    def test_legacy_named_extra_installer_blocks_publication(self):
        (self.directory / 'Petz-5-Reframed-windows-x64.exe').write_bytes(b'old installer')
        with self.assertRaisesRegex(ValueError, 'exactly nine'):
            publisher.publish(self.directory, TAG, SHA)
        self.assertFalse(self.uploads)

    def test_signed_feeds_and_both_universal_archives_finish_on_the_same_draft(self):
        from tools.shared.desktop_updates import LABELS, TARGETS, asset_name
        with TemporaryDirectory() as temp:
            inputs = Path(temp)
            expected = set(PUBLISHED_INSTALLERS)
            for game in LABELS:
                for platform in TARGETS:
                    (inputs / f'{game}-{platform}.json').write_text(json.dumps({'version': '1.2.3', **signing_fields('1.2.3')}))
                archive = asset_name(game, 'macos-universal')
                (self.directory / archive).write_bytes(game.encode())
                expected.update({archive, f'{game}-update.json'})
            self.fail_on = 'petz-update.json'
            with self.assertRaisesRegex(RuntimeError, 'interrupted'):
                publisher.publish(self.directory, TAG, SHA, inputs)
            self.assertTrue(self.release['draft'])
            self.fail_on = None
            publisher.publish(self.directory, TAG, SHA, inputs)
            self.assertFalse(self.release['draft'])
            self.assertEqual(set(self.assets), expected)
            self.assertEqual(len(self.uploads), len(expected))
            self.assertFalse(any(name.startswith('Petz-5-') for name in self.assets))

    def test_missing_installers_share_one_upload_and_only_draft_replacements_use_clobber(self):
        publisher.publish(self.directory, TAG, SHA)
        self.assertEqual(self.upload_batches, [(list(PUBLISHED_INSTALLERS), False)])
        self.release['draft'] = True
        missing, damaged = publisher.ASSETS[:2]
        del self.assets[missing]
        self.assets[damaged]['state'] = 'starter'
        self.upload_batches.clear()
        publisher.publish(self.directory, TAG, SHA)
        self.assertEqual(self.upload_batches, [([missing], False), ([damaged], True)])

    def test_another_commit_or_an_extra_file_blocks_upload(self):
        self.ref = {'type': 'commit', 'sha': '0' * 40}
        with self.assertRaisesRegex(ValueError, 'another commit'):
            publisher.publish(self.directory, TAG, SHA)
        self.assertIsNone(self.release)
        (self.directory / 'debug.log').touch()
        with self.assertRaisesRegex(ValueError, 'exactly nine'):
            publisher.publish(self.directory, TAG, SHA)
        self.assertFalse(self.uploads)

    def test_existing_published_release_preflights_conflicts_before_adding_missing_assets(self):
        self.ref = {'type': 'commit', 'sha': SHA}
        self.release = {'id': 1, 'draft': False, 'tag_name': TAG, 'target_commitish': 'main'}
        name = publisher.ASSETS[-1]
        self.assets[name] = {'name': name, 'state': 'uploaded', 'digest': 'different'}
        with self.assertRaisesRegex(ValueError, 'Published installer differs'):
            publisher.publish(self.directory, TAG, SHA)
        self.assertFalse(self.uploads)

    def test_rerun_detects_a_published_tag_removed_during_asset_verification(self):
        publisher.publish(self.directory, TAG, SHA)
        original_inventory = publisher.pages

        def inventory(path):
            rows = original_inventory(path)
            if '/assets?' in path:
                self.ref = None
            return rows

        with patch.object(publisher, 'pages', side_effect=inventory):
            with self.assertRaisesRegex(ValueError, 'tag disappeared'):
                publisher.publish(self.directory, TAG, SHA)
        self.assertEqual(self.uploads, list(PUBLISHED_INSTALLERS))

    def test_only_trusted_main_and_version_tags_select_a_release(self):
        event = {'repository': {'full_name': publisher.REPOSITORY, 'default_branch': 'main'}}
        env = {'GITHUB_REPOSITORY': publisher.REPOSITORY, 'GITHUB_EVENT_NAME': 'push',
               'GITHUB_REF': 'refs/heads/main', 'GITHUB_SHA': SHA}
        self.assertEqual(publisher.release_tag(env, event), TAG)
        self.assertEqual(publisher.release_tag({**env, 'GITHUB_EVENT_NAME': 'workflow_dispatch'}, event), TAG)
        self.assertEqual(publisher.release_tag({**env, 'GITHUB_EVENT_NAME': 'schedule'}, {'schedule': '0 */8 * * *'}), TAG)
        self.assertEqual(publisher.release_tag({**env, 'GITHUB_EVENT_NAME': 'schedule'}, event), TAG)
        self.assertEqual(publisher.release_tag({**env, 'GITHUB_REF': 'refs/tags/v1.2.3-beta.1'}, event), 'v1.2.3-beta.1')
        for overrides, payload in [
            ({'GITHUB_EVENT_NAME': 'pull_request'}, event),
            ({'GITHUB_REF': 'refs/heads/test'}, event),
            ({'GITHUB_REPOSITORY': 'fork/Reframed'}, event),
            ({'GITHUB_SHA': 'main'}, event),
            ({'GITHUB_EVENT_NAME': 'push'}, {}),
            ({'GITHUB_EVENT_NAME': 'workflow_dispatch'}, {}),
            ({'GITHUB_EVENT_NAME': 'schedule', 'GITHUB_REF': 'refs/heads/test'}, {'schedule': '0 */8 * * *'}),
            ({'GITHUB_EVENT_NAME': 'schedule', 'GITHUB_REF': 'refs/tags/v1.2.3'}, {'schedule': '0 */8 * * *'}),
            ({'GITHUB_EVENT_NAME': 'schedule', 'GITHUB_REPOSITORY': 'fork/Reframed'}, {'schedule': '0 */8 * * *'}),
            ({'GITHUB_EVENT_NAME': 'schedule'}, {'repository': {'full_name': 'fork/Reframed', 'default_branch': 'main'}}),
        ]:
            with self.subTest(overrides=overrides, payload=payload), self.assertRaises(ValueError):
                publisher.release_tag({**env, **overrides}, payload)
