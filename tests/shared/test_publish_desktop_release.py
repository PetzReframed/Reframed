import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tools.shared import publish_desktop_release as publisher


SHA = 'b' * 40
TAG = 'desktop-' + SHA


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
        self.ref = None
        self.fail_on = None
        self.enterContext(patch.object(publisher, 'gh', self.gh))

    def gh(self, command, path, *args):
        if command == 'release':
            self.assertEqual((path, args[0]), ('upload', TAG))
            file = Path(args[1])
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
            self.assertTrue(set(publisher.ASSETS) <= self.assets.keys())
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
        self.assertEqual(self.uploads, list(publisher.ASSETS))
        self.assertIn('manual.pdf', self.assets)

    def test_another_commit_or_an_extra_file_blocks_upload(self):
        self.ref = {'type': 'commit', 'sha': '0' * 40}
        with self.assertRaisesRegex(ValueError, 'another commit'):
            publisher.publish(self.directory, TAG, SHA)
        self.assertIsNone(self.release)
        (self.directory / 'debug.log').touch()
        with self.assertRaisesRegex(ValueError, 'exactly six'):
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

    def test_only_trusted_main_and_version_tags_select_a_release(self):
        event = {'repository': {'full_name': publisher.REPOSITORY, 'default_branch': 'main'}}
        env = {'GITHUB_REPOSITORY': publisher.REPOSITORY, 'GITHUB_EVENT_NAME': 'push',
               'GITHUB_REF': 'refs/heads/main', 'GITHUB_SHA': SHA}
        self.assertEqual(publisher.release_tag(env, event), TAG)
        self.assertEqual(publisher.release_tag({**env, 'GITHUB_REF': 'refs/tags/v1.2.3-beta.1'}, event), 'v1.2.3-beta.1')
        for overrides in [{'GITHUB_EVENT_NAME': 'pull_request'}, {'GITHUB_REF': 'refs/heads/test'},
                          {'GITHUB_REPOSITORY': 'fork/Reframed'}, {'GITHUB_SHA': 'main'}]:
            with self.subTest(overrides=overrides), self.assertRaises(ValueError):
                publisher.release_tag({**env, **overrides}, event)
