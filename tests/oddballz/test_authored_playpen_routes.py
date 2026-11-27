"""Verify the install-free browser fixture through the development HTTP handler."""
import hashlib
import json
import os
import subprocess
import unittest
from urllib.request import urlopen

from tests.oddballz.authored_playpen_server import ROOT, authored_playpen_server


class AuthoredPlaypenRouteTests(unittest.TestCase):
    def test_egg_aging_bundle_and_profile_modules_are_served(self):
        with authored_playpen_server(egg_aging=True) as (origin, folder):
            base = origin + '/api/oddballz/bundle/'
            with urlopen(base + 'manifest.json', timeout=5) as response:
                manifest = json.load(response)
            self.assertEqual(manifest, json.loads((folder / 'manifest.json').read_bytes()))
            parent = manifest['hatchable'][0]
            self.assertEqual(parent['code'], 'AA')
            self.assertEqual(parent['littleOne'], {
                'name': 'AA_SMALL.lnz', 'file': 'creatures/AA/little_one',
            })
            packet = manifest['packets']['start']
            with urlopen(base + packet['file'], timeout=5) as response:
                content = response.read()
            self.assertEqual(len(content), packet['size'])
            self.assertEqual(hashlib.sha256(content).hexdigest(), packet['sha256'])
            for key in ('creatures/AA/lnz', parent['littleOne']['file']):
                with self.subTest(key=key):
                    record = manifest['files'][key]
                    self.assertEqual(record['packet'], 'start')
                    source = content[record['offset']:record['offset'] + record['size']]
                    self.assertEqual(len(source), record['resource']['size'])
                    self.assertEqual(hashlib.sha256(source).hexdigest(), record['resource']['sha256'])

            modules = (
                'oddballz/local-files-page.js', 'oddballz/egg-profile-page.js',
                'oddballz/egg-profile-import.js', 'oddballz/storage.js',
                'shared/browser-local-files-window.js', 'shared/browser-local-files-core.js',
                'shared/browser-local-files-store-core.js', 'shared/browser-classic-dialog-style.js',
                'shared/browser-game-page.js', 'shared/browser-i18n.js',
            )
            for path in modules:
                with self.subTest(path=path), urlopen(origin + '/' + path, timeout=5) as response:
                    self.assertEqual(response.headers.get_content_type(), 'text/javascript')
                    self.assertTrue(response.read(1))
            with urlopen(origin + '/content/ui-en.json', timeout=5) as response:
                english = json.load(response)
            for label in ('localFiles.action.replace', 'oddballz.localFiles.result.profile'):
                self.assertTrue(english[label])

    def test_game_page_and_verified_bundle_are_served(self):
        with authored_playpen_server() as (origin, folder):
            with urlopen(origin + '/oddballz/', timeout=5) as response:
                self.assertIn(b'id="oddballz-playpen"', response.read())
            base = origin + '/api/oddballz/bundle/'
            with urlopen(base + 'manifest.json', timeout=5) as response:
                manifest = json.load(response)
            self.assertEqual(manifest, json.loads((folder / 'manifest.json').read_bytes()))
            self.assertEqual([(egg['code'], egg['tray'], egg['slot']) for egg in manifest['eggs']],
                             [('AA', 1, 1), ('BB', 1, 2)])
            self.assertIn('start', manifest['packets'])
            for packet in manifest['packets'].values():
                with urlopen(base + packet['file'], timeout=5) as response:
                    content = response.read()
                self.assertEqual(len(content), packet['size'])
                self.assertEqual(hashlib.sha256(content).hexdigest(), packet['sha256'])

            # The source fixture gate runs the full file. Repeat only the replays that fetch from this server.
            command = ['node', '--test', '--test-only', '--test-reporter=tap', '--test-reporter-destination=stdout',
                       '--test-reporter=./tools/shared/required-node-test.mjs', '--test-reporter-destination=stderr',
                       'tests/oddballz/oddballz-authored-hatching.test.mjs']
            env = {**os.environ, 'ODDBALLZ_FIXTURE_ORIGIN': origin, 'REQUIRED_NODE_TEST': '.+',
                   'REQUIRED_NODE_TEST_COUNT': '10'}
            probe = subprocess.run(command, cwd=ROOT, env=env, capture_output=True, text=True, timeout=25)
            self.assertEqual(probe.returncode, 0, probe.stdout + probe.stderr)
