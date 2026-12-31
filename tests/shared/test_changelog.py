"""Dated changelog validation, live composition and missing-note checks; no game assets."""
import contextlib
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen

from server.shared import changelog
from tools.shared import check_changelog

ROOT = Path(__file__).resolve().parents[2]


def day(message='The Case closes correctly.'):
    return {'changes': [{'type': 'fix', 'message': message}]}


class ChangelogTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)

    def write(self, name, data):
        path = self.directory / name
        path.write_text(json.dumps(data), encoding='utf-8')
        return path

    def test_combines_dates_newest_first_without_changing_source_files(self):
        first = self.write('2026-11-15.json', day('First.'))
        second = self.write('2026-11-16.json', day('Second.'))
        pr_ten = self.write('2026-11-16-pr-10.json', day('PR ten.'))
        pr_nine = self.write('2026-11-16-pr-9.json', day('PR nine.'))
        pr_only_day = self.write('2026-11-17-pr-12.json', day('PR twelve.'))
        before = {p.name: p.read_bytes() for p in self.directory.iterdir()}
        entries = changelog.read_changelog(self.directory)
        self.assertEqual([e['date'] for e in entries], ['2026-11-17', '2026-11-16', '2026-11-15'])
        self.assertEqual(entries[0]['changes'], day('PR twelve.')['changes'])
        self.assertEqual(
            [c['message'] for c in entries[1]['changes']],
            ['Second.', 'PR nine.', 'PR ten.'],
        )
        self.assertTrue(all(set(e) == {'date', 'changes'} for e in entries))
        self.assertEqual(before, {p.name: p.read_bytes() for p in self.directory.iterdir()})
        pr_only_day.write_text(json.dumps(day('Updated.')), encoding='utf-8')
        self.assertEqual(changelog.read_changelog(self.directory)[0]['changes'], day('Updated.')['changes'])
        self.assertTrue(first.is_file() and second.is_file() and pr_nine.is_file() and pr_ten.is_file())

    def test_invalid_names_and_calendar_dates(self):
        for name in ['notes.json', '2026-2-01.json', '2026-02-30.json', '0000-01-01.json',
                     '2026-13-01.json', '2026-11-16.txt', '../2026-11-16.json',
                     '2026-11-16-pr-0.json', '2026-11-16-pr-01.json', '2026-11-16-pr-.json',
                     '2026-11-16-pr-abc.json', '2026-11-16-PR-12.json', '2026-11-16-12.json',
                     '2026-02-30-pr-12.json']:
            with self.subTest(name=name), self.assertRaises(changelog.ChangelogError):
                changelog.parse_day(name, json.dumps(day()))
        self.assertEqual(changelog.parse_day('2024-02-29.json', json.dumps(day()))['date'], '2024-02-29')
        self.assertEqual(changelog.parse_day('2024-02-29-pr-167.json', json.dumps(day()))['date'], '2024-02-29')
        self.assertEqual(changelog.parse_filename('2024-02-29.json'), ('2024-02-29', None))
        self.assertEqual(changelog.parse_filename('2024-02-29-pr-167.json'), ('2024-02-29', 167))

    def test_duplicate_pr_numbers_or_same_day_changes_across_files_fail(self):
        self.write('2026-11-16-pr-42.json', day('One.'))
        self.write('2026-11-17-pr-42.json', day('Two.'))
        with self.assertRaisesRegex(changelog.ChangelogError, r'duplicate pull request number 42'):
            changelog.read_changelog(self.directory)
        (self.directory / '2026-11-17-pr-42.json').unlink()
        self.write('2026-11-16.json', day('One.'))
        with self.assertRaisesRegex(changelog.ChangelogError, r'duplicate change for 2026-11-16'):
            changelog.read_changelog(self.directory)

    def test_production_route_combines_live_files_and_rejects_invalid_history(self):
        from deploy.server import GameServer, production_handler
        from server.shared.crash_reports import CrashReportConfig
        from server.shared.server import handler_for
        web = self.directory/'web'
        notes = web/'content'/'changelog'
        notes.mkdir(parents=True)
        note = notes/'2026-11-16.json'
        note.write_text(json.dumps(day()), encoding='utf-8')
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=self.directory)
        with patch.dict('os.environ', {}, clear=True):
            base = handler_for(store, self.directory/'audio', self.directory/'textures',
                font_packet_path=self.directory/'fonts.json', voice_root=self.directory/'voice',
                web_root=web, content_images=web/'content'/'images',
                runtime_config={'hidden': [], 'disabled': []},
                crash_report_config=CrashReportConfig(enabled=False, directory=self.directory/'reports'))
        server = GameServer(('127.0.0.1', 0), production_handler(base))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            url = f'http://127.0.0.1:{server.server_port}/content/changelog.json'
            for message in ['First live note.', 'Edited without restarting.']:
                note.write_text(json.dumps(day(message)), encoding='utf-8')
                with urlopen(url, timeout=5) as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.headers['Cache-Control'], 'no-store')
                    self.assertEqual(json.load(response), {'entries': [{'date':'2026-11-16', **day(message)}]})
            (notes/'2026-11-16-pr-167.json').write_text(json.dumps(day('PR note.')), encoding='utf-8')
            with urlopen(url, timeout=5) as response:
                self.assertEqual(response.status, 200)
                self.assertEqual(json.load(response), {'entries': [{'date': '2026-11-16', 'changes': [
                    {'type': 'fix', 'message': 'Edited without restarting.'},
                    {'type': 'fix', 'message': 'PR note.'},
                ]}]})
            note.write_text('{}', encoding='utf-8')
            with self.assertLogs('petz', level='ERROR'), self.assertRaises(HTTPError) as failed:
                urlopen(url, timeout=5)
            self.assertEqual(failed.exception.code, 500)
            failed.exception.close()
            self.assertFalse((web/'content'/'changelog.json').exists())
        finally:
            server.shutdown()
            server.server_close()
            thread.join(timeout=5)
        self.assertFalse(thread.is_alive())

    def test_empty_malformed_duplicate_or_versioned_notes_fail(self):
        bad = ['{', '[]', '{}', '{"changes":[],"changes":[]}', '{"summary":"a","changes":[{"type":"fix","message":"x"}]}',
               json.dumps({**day(), 'version': '1.0.0'}), json.dumps({**day(), 'bump': 'minor'}),
               json.dumps({**day(), 'date': '2026-11-16'}), json.dumps({**day(), 'changes': []}),
               json.dumps({**day(), 'changes': day()['changes'] * 2}),
               json.dumps({**day(), 'changes': [{'type': 'dev', 'message': 'x'}]}),
               json.dumps({**day(), 'changes': [{'type': 'fix', 'message': ' '}]}),
                  json.dumps(day('x' * 1001))]
        for text in bad:
            with self.subTest(text=text[:80]), self.assertRaises(changelog.ChangelogError):
                changelog.parse_day('2026-11-16.json', text)

    def test_missing_folder_empty_folder_and_nested_files_fail(self):
        for path in [self.directory/'absent', self.directory]:
            with self.subTest(path=path), self.assertRaises(changelog.ChangelogError):
                changelog.read_changelog(path)
        (self.directory/'nested').mkdir()
        with self.assertRaises(changelog.ChangelogError):
            changelog.read_changelog(self.directory)

    def test_cli_is_read_only_and_rejects_invalid_data(self):
        note = self.write('2026-11-16.json', day())
        before = note.read_bytes()
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(check_changelog.main(['--directory', str(self.directory)]), 0)
        self.assertEqual(note.read_bytes(), before)
        note.write_text('{}', encoding='utf-8')
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(check_changelog.main(['--directory', str(self.directory)]), 1)

    def test_player_changes_require_a_note_but_internal_changes_do_not(self):
        for path in ['web/native-toy.js', 'web/content/ui-en.json', 'resources/petz/toy.json']:
            with self.subTest(path=path), self.assertRaises(changelog.ChangelogError):
                check_changelog.check_changes([path], 'Fix behavior')
            check_changelog.check_changes([path, 'web/content/changelog/2026-11-16.json'], 'Fix behavior')
            check_changelog.check_changes([path, 'web/content/changelog/2026-11-16-pr-167.json'], 'Fix behavior', pr_number=167)
            with self.assertRaisesRegex(changelog.ChangelogError, r'web/content/changelog/YYYY-MM-DD-pr-167\.json \(Petz 5\)'):
                check_changelog.check_changes([path, 'web/content/changelog/2026-11-16.json'], 'Fix behavior', pr_number=167)
        check_changelog.check_changes(['deploy/server.py', '.github/workflows/game-build.yml', 'tests/test_x.py'], 'CI fix')
        check_changelog.check_changes(['web/native-toy.js'], 'Refactor\n\nChangelog: none - Internal refactor; gameplay is unchanged.')
        for message in ['Changelog: none', 'Changelog: none - no', 'mention Changelog: none - not a trailer']:
            with self.assertRaises(changelog.ChangelogError):
                check_changelog.check_changes(['web/a.js'], message)
        with self.assertRaises(changelog.ChangelogError):
            check_changelog.check_changes(['web/a.js', 'web/content/changelog/2026-11-16.json'], 'Delete a file', [])

    def test_oddballz_changes_do_not_require_new_notes(self):
        check_changelog.check_changes(['web/oddballz/app.js', 'resources/oddballz/eggs/egg.json'], 'Change Oddballz')

    def test_shared_and_petz_changes_need_a_petz_note_whatever_oddballz_notes(self):
        oddballz, odd_note = ['web/oddballz/app.js', 'resources/oddballz/eggs/egg.json'], 'web/oddballz/content/changelog/2026-11-22.json'
        for path in ['web/games/chooser.js', 'web/games/chooser.css', 'web/content/ui-en.json', 'web/shared/browser-game-page.js',
                     'web/native-toy.js', 'resources/petz/toy.json', 'web/oddballz-tools.js',
                     'web/oddballz', 'resources/oddballz-extra/egg.json']:
            with self.subTest(path=path):
                with self.assertRaisesRegex(changelog.ChangelogError, r'web/content/changelog/YYYY-MM-DD-pr-<number>\.json \(Petz 5\)') as missing:
                    check_changelog.check_changes([*oddballz, path, odd_note], 'Mixed player changes')
                self.assertNotIn('(Oddballz)', str(missing.exception))
                with self.assertRaisesRegex(changelog.ChangelogError, r'\(Petz 5\)'):
                    check_changelog.check_changes([*oddballz, path], 'Mixed player changes')
        check_changelog.check_changes([*oddballz, 'web/games/chooser.js'], 'Mixed player changes',
                                      ['web/content/changelog/2026-11-17-pr-167.json'], pr_number=167)

    def test_each_game_has_its_own_folder_route_and_default_validation(self):
        self.assertEqual(changelog.GAME_FOLDERS, {'petz': 'content/changelog', 'oddballz': 'oddballz/content/changelog'})
        self.assertEqual(changelog.GAME_ROUTES, {'petz': '/content/changelog.json', 'oddballz': '/oddballz/content/changelog.json'})
        self.assertEqual(changelog.game_root('petz'), changelog.ROOT)
        self.assertEqual(changelog.game_root('oddballz', self.directory), self.directory/'oddballz/content/changelog')
        self.assertEqual(check_changelog.NOTES, {'petz': 'web/content/changelog/', 'oddballz': 'web/oddballz/content/changelog/'})
        petz, oddballz = (changelog.read_changelog(changelog.game_root(game)) for game in ('petz', 'oddballz'))
        self.assertTrue(petz and oddballz)
        self.assertFalse(changelog.game_root('oddballz').is_relative_to(changelog.ROOT))
        # Without --directory the tool validates both games' folders and counts both.
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            self.assertEqual(check_changelog.main([]), 0)
        total = sum(len(e['changes']) for e in [*petz, *oddballz])
        self.assertIn(f'Valid changelog: {len(petz) + len(oddballz)} dates, {total} player-facing entries.', said.getvalue())
        broken = {'petz': changelog.ROOT, 'oddballz': self.directory/'absent'}
        with patch.object(check_changelog, 'game_root', side_effect=broken.get), contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(check_changelog.main([]), 1)

    def test_oddballz_route_combines_its_own_files_only_with_the_chooser_on(self):
        from deploy.server import GameServer, allowed_get, production_handler
        from server.shared.crash_reports import CrashReportConfig
        from server.shared.server import handler_for
        web = self.directory/'web'
        petz, oddballz = web/'content'/'changelog', web/'oddballz'/'content'/'changelog'
        for folder, message in ((petz, 'A Petz note.'), (oddballz, 'An Oddballz note.')):
            folder.mkdir(parents=True)
            (folder/'2026-11-22.json').write_text(json.dumps(day(message)), encoding='utf-8')
        self.assertTrue(allowed_get('/content/changelog.json') and allowed_get('/oddballz/content/changelog.json'))
        store = SimpleNamespace(breeds={}, scenes={}, resource_root=self.directory)
        for chooser in (True, False):
            with patch.dict('os.environ', {}, clear=True):
                base = handler_for(store, self.directory/'audio', self.directory/'textures',
                    font_packet_path=self.directory/'fonts.json', voice_root=self.directory/'voice',
                    web_root=web, content_images=web/'content'/'images',
                    runtime_config={'hidden': [], 'disabled': []}, game_chooser=chooser,
                    crash_report_config=CrashReportConfig(enabled=False, directory=self.directory/'reports'))
            server = GameServer(('127.0.0.1', 0), production_handler(base))
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                origin = f'http://127.0.0.1:{server.server_port}'
                with urlopen(origin + '/content/changelog.json', timeout=5) as response:
                    self.assertEqual(json.load(response), {'entries': [{'date': '2026-11-22', **day('A Petz note.')}]})
                if chooser:
                    with urlopen(origin + '/oddballz/content/changelog.json', timeout=5) as response:
                        self.assertEqual(response.headers['Cache-Control'], 'no-store')
                        self.assertEqual(json.load(response), {'entries': [{'date': '2026-11-22', **day('An Oddballz note.')}]})
                else:
                    with self.assertRaises(HTTPError) as failed:
                        urlopen(origin + '/oddballz/content/changelog.json', timeout=5)
                    self.assertEqual(failed.exception.code, 404)
                    failed.exception.close()
            finally:
                server.shutdown()
                server.server_close()
                thread.join(timeout=5)
            self.assertFalse(thread.is_alive())

    def test_push_and_pr_events_check_the_actual_changed_commits(self):
        self.write('2026-11-16.json', day())
        commit = 'tree ' + 'c'*40 + '\n\nFix player behavior\n'
        for event in [{'before':'a'*40, 'after':'b'*40},
                      {'pull_request':{'base':{'sha':'a'*40}, 'head':{'sha':'b'*40}}}]:
            event_path = self.directory.parent / (self.directory.name + '-event.json')
            self.addCleanup(event_path.unlink, missing_ok=True)
            event_path.write_text(json.dumps(event), encoding='utf-8')
            # Player files without a note: said in the run's notices, and the check still passes.
            said = io.StringIO()
            with patch.object(check_changelog, 'git', side_effect=['M\0web/a\nvariant.js\0', commit]), contextlib.redirect_stdout(said):
                self.assertEqual(check_changelog.main(['--directory',str(self.directory),'--event',str(event_path)]),0)
            self.assertIn('::notice title=No changelog note::', said.getvalue())
            with patch.object(check_changelog, 'git', side_effect=['M\0web/a.js\0M\0web/content/changelog/2026-11-16.json\0', commit]) as git, contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(check_changelog.main(['--directory',str(self.directory),'--event',str(event_path)]),0)
                self.assertIn('a'*40,git.call_args_list[0].args)
                self.assertIn('b'*40,git.call_args_list[0].args)
                self.assertEqual('--merge-base' in git.call_args_list[0].args, 'pull_request' in event)
                self.assertEqual(git.call_args_list[1].args, ('cat-file', 'commit', 'b'*40))
            with patch.object(check_changelog, 'git', return_value='') as git, contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(check_changelog.main(['--directory',str(self.directory),'--event',str(event_path)]),0)
                self.assertEqual(git.call_count,1)
                self.assertEqual(git.call_args.args[-3:],('--','web','resources'))

    def test_pr_event_enforces_pr_numbered_added_changelog_files(self):
        self.write('2026-11-16-pr-167.json', day())
        commit = 'tree ' + 'c'*40 + '\n\nAdd feature\n'
        event_path = self.directory.parent / (self.directory.name + '-pr-event.json')
        self.addCleanup(event_path.unlink, missing_ok=True)
        event_path.write_text(json.dumps({
            'pull_request': {'number': 167, 'base': {'sha': 'a'*40}, 'head': {'sha': 'b'*40}},
        }), encoding='utf-8')
        # Adding the PR's own numbered file passes without a notice.
        said, err = io.StringIO(), io.StringIO()
        with patch.object(check_changelog, 'git', side_effect=['M\0web/a.js\0A\0web/content/changelog/2026-11-16-pr-167.json\0', commit]), \
             contextlib.redirect_stdout(said), contextlib.redirect_stderr(err):
            self.assertEqual(check_changelog.main(['--directory', str(self.directory), '--event', str(event_path)]), 0, err.getvalue())
        self.assertNotIn('No changelog note', said.getvalue())
        # Adding a plain daily file or another PR's number fails the check.
        for bad_path, pattern in [
            ('web/content/changelog/2026-11-16.json', r'must include the PR number.*YYYY-MM-DD-pr-167\.json'),
            ('web/oddballz/content/changelog/2026-11-16.json', r'must include the PR number.*oddballz/content/changelog/YYYY-MM-DD-pr-167\.json'),
            ('web/content/changelog/2026-11-16-pr-166.json', r'PR number 166 does not match pull request #167'),
        ]:
            err = io.StringIO()
            with self.subTest(bad_path=bad_path), \
                 patch.object(check_changelog, 'git', side_effect=[f'M\0web/a.js\0A\0{bad_path}\0', commit]), \
                 contextlib.redirect_stderr(err):
                self.assertEqual(check_changelog.main(['--directory', str(self.directory), '--event', str(event_path)]), 1)
            self.assertRegex(err.getvalue(), pattern)
        # Editing an older archived daily file alone (e.g. a typo fix) is allowed without a notice.
        said, err = io.StringIO(), io.StringIO()
        with patch.object(check_changelog, 'git', side_effect=['M\0web/content/changelog/2026-11-15.json\0', commit]), \
             contextlib.redirect_stdout(said), contextlib.redirect_stderr(err):
            self.assertEqual(check_changelog.main(['--directory', str(self.directory), '--event', str(event_path)]), 0, err.getvalue())
        self.assertNotIn('No changelog note', said.getvalue())
        # Modifying an existing daily file alongside player changes does not satisfy the PR note check.
        said, err = io.StringIO(), io.StringIO()
        with patch.object(check_changelog, 'git', side_effect=['M\0web/a.js\0M\0web/content/changelog/2026-11-16.json\0', commit]), \
             contextlib.redirect_stdout(said), contextlib.redirect_stderr(err):
            self.assertEqual(check_changelog.main(['--directory', str(self.directory), '--event', str(event_path)]), 0, err.getvalue())
        self.assertIn('::notice title=No changelog note::', said.getvalue())
        self.assertIn('web/content/changelog/YYYY-MM-DD-pr-167.json', said.getvalue())

    def test_gate_reads_commit_message_with_blobs_missing_and_remote_unavailable(self):
        # A tiny real blobless clone, not a mock of Git and not a copy of the game.
        origin, clone, notes = (self.directory/name for name in ('origin', 'clone', 'notes'))
        origin.mkdir()
        notes.mkdir()
        (notes/'2026-11-16.json').write_text(json.dumps(day()), encoding='utf-8')
        env = {**os.environ, 'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_CONFIG_NOSYSTEM': '1',
               'GIT_TERMINAL_PROMPT': '0', 'GIT_AUTHOR_NAME': 'Test', 'GIT_COMMITTER_NAME': 'Test',
               'GIT_AUTHOR_EMAIL': 'test@example.invalid', 'GIT_COMMITTER_EMAIL': 'test@example.invalid'}

        def git(*args, root=origin):
            return subprocess.check_output(['git', *args], cwd=root, env=env, text=True,
                                           encoding='utf-8', stderr=subprocess.PIPE, timeout=15).strip()

        git('init', '-q', '--initial-branch=main', '--object-format=sha1')
        git('config', 'uploadpack.allowFilter', 'true')
        (origin/'web').mkdir()
        (origin/'resources/petz').mkdir(parents=True)
        (origin/'web/game.js').write_text('before\n', encoding='utf-8')
        (origin/'resources/petz/stub.bin').write_bytes(b'fixture asset, not original game data')
        old_note = origin/'old-history.txt'
        old_note.write_text('Old heading\n' + 'Player-visible history.\n'*20, encoding='utf-8')
        git('add', '.')
        git('commit', '-qm', 'Base')
        base = git('rev-parse', 'HEAD')
        asset = git('rev-parse', 'HEAD:resources/petz/stub.bin')
        (origin/'web/game.js').write_text('after\n', encoding='utf-8')
        old_note.unlink()
        (origin/'dated-history.txt').write_text('Dated heading\n' + 'Player-visible history.\n'*20, encoding='utf-8')
        git('add', '.')
        git('commit', '-qm', 'Refactor\n\nChangelog: none - Internal refactor; gameplay is unchanged.')
        head = git('rev-parse', 'HEAD')
        git('checkout', '-qb', 'docs-only', base)
        (origin/'README.md').write_text('Documentation\n', encoding='utf-8')
        git('add', 'README.md')
        git('commit', '-qm', 'Document the game')
        docs_head = git('rev-parse', 'HEAD')
        git('clone', '--filter=blob:none', '--no-checkout', origin.as_uri(), str(clone))
        git('remote', 'set-url', 'origin', str(self.directory/'unavailable'), root=clone)
        missing_before = git('rev-list', '--objects', '--all', '--missing=print', root=clone)
        self.assertIn('?'+asset, missing_before)
        self.assertEqual(git('config', '--get', 'remote.origin.partialclonefilter', root=clone), 'blob:none')
        trace = self.directory/'git-trace.log'
        real_git = check_changelog.git
        for event in [{'before': base, 'after': head},
                      {'pull_request': {'base': {'sha': base}, 'head': {'sha': head}}},
                      {'pull_request': {'base': {'sha': head}, 'head': {'sha': docs_head}}}]:
            event_path = self.directory/'event.json'
            event_path.write_text(json.dumps(event), encoding='utf-8')
            error, output = io.StringIO(), io.StringIO()
            with patch.dict(os.environ, {**env, 'GIT_TRACE': str(trace)}), \
                 patch.object(check_changelog, 'git', side_effect=lambda *args: real_git(*args, root=clone)), \
                 contextlib.redirect_stdout(output), contextlib.redirect_stderr(error):
                self.assertEqual(check_changelog.main(['--directory', str(notes), '--event', str(event_path)]), 0, error.getvalue())
            self.assertNotIn('No changelog note', output.getvalue())
        self.assertNotIn(' fetch ', trace.read_text(encoding='utf-8'))
        self.assertEqual(git('rev-list', '--objects', '--all', '--missing=print', root=clone), missing_before)

    def test_real_history_and_workflow_do_not_use_pending_or_release_commits(self):
        entries = changelog.read_changelog()
        self.assertTrue(entries)
        self.assertFalse((ROOT/'changelog-pending.json').exists())
        self.assertFalse((ROOT/'web/content/changelog.json').exists())
        workflow = (ROOT/'.github/workflows/game-build.yml').read_text()
        self.assertIn('tools/shared/check_changelog.py --event "$GITHUB_EVENT_PATH"', workflow)
        self.assertIn('fetch-depth: 0', workflow)
        self.assertNotIn('release-changelog:', workflow)
        self.assertNotIn('git push', workflow)
        self.assertIn('permissions:\n  contents: read\n', workflow.split('\njobs:', 1)[0])
        self.assertIn('needs: [publish, desktop-release]', workflow)


if __name__ == '__main__':
    unittest.main()
