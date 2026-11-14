"""tools/release_changelog.py: the pending changelog (changelog-pending.json) becomes the next released version of
web/content/changelog.json, and the workflows run it (Petz5Reframed-Docs ci.md, "Changelog release")."""
import contextlib
import io
import json
from pathlib import Path
import re
import tempfile
import unittest

from tools import release_changelog as tool

ROOT = Path(__file__).resolve().parents[1]
RELEASED = ('{"entries":[\n'
            ' {"version":"0.9.0","date":"2026-10-29","summary":"Nine.","changes":[\n'
            '  "A \\"quoted\\" line, café.",\n'
            '  "Another line."\n'
            ' ]},\n'
            ' {"version":"0.8.3","date":"2026-10-28","summary":"","changes":[]}\n'
            ']}\n')


class ReleaseChangelogTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.changelog, self.pending = Path(directory.name) / 'changelog.json', Path(directory.name) / 'changelog-pending.json'
        self.changelog.write_bytes(RELEASED.encode('utf-8'))

    def wait(self, bump='minor', summary='Ten.', changes=('One.',)):
        self.pending.write_text(json.dumps({'bump': bump, 'summary': summary, 'changes': list(changes)}), encoding='utf-8')

    def run_tool(self, *arguments):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = tool.main(['--changelog', str(self.changelog), '--pending', str(self.pending), *arguments])
        return code, out.getvalue().strip(), err.getvalue().strip()

    def entries(self):
        return json.loads(self.changelog.read_text(encoding='utf-8'))['entries']

    def test_nothing_pending_changes_nothing(self):
        for changes in ([], ['', '   ']):
            self.wait(summary='Kept for later.', changes=changes)
            before = self.pending.read_bytes()
            self.assertEqual(self.run_tool('--date', '2026-11-15'), (0, 'nothing pending', ''))
            self.assertEqual(self.changelog.read_bytes(), RELEASED.encode('utf-8'))
            self.assertEqual(self.pending.read_bytes(), before)

    def test_bumps_by_number(self):
        self.assertEqual([tool.bump('0.9.0', kind) for kind in tool.BUMPS], ['1.0.0', '0.10.0', '0.9.1'])
        self.assertEqual([tool.bump('1.9.9', kind) for kind in tool.BUMPS], ['2.0.0', '1.10.0', '1.9.10'])
        for kind, version in (('minor', '0.10.0'), ('patch', '0.9.1'), ('major', '1.0.0')):
            self.changelog.write_bytes(RELEASED.encode('utf-8'))
            self.wait(bump=kind)
            self.assertEqual(self.run_tool('--date', '2026-11-15'), (0, 'released ' + version, ''))
            self.assertEqual(self.entries()[0], {'version': version, 'date': '2026-11-15', 'summary': 'Ten.', 'changes': ['One.']})

    def test_release_keeps_the_layout_and_is_idempotent(self):
        self.wait(summary='  ', changes=['  First "new" line.  ', '', 'Second, café.'])
        self.assertEqual(self.run_tool('--date', '2026-11-15')[:2], (0, 'released 0.10.0'))
        expected = ('{"entries":[\n'
                    ' {"version":"0.10.0","date":"2026-11-15","summary":"Fixes and improvements.","changes":[\n'
                    '  "First \\"new\\" line.",\n'
                    '  "Second, café."\n'
                    ' ]},\n' + RELEASED.split('\n', 1)[1]).encode('utf-8')
        self.assertEqual(self.changelog.read_bytes(), expected)
        self.assertNotIn(b'\r', expected)
        self.assertEqual(self.pending.read_bytes(), b'{"bump":"patch","summary":"","changes":[]}\n')
        self.assertEqual(self.run_tool('--date', '2026-11-16'), (0, 'nothing pending', ''))
        self.assertEqual(self.changelog.read_bytes(), expected)
        # The same files and date give the same bytes; a CRLF working copy is read and written back with LF.
        self.changelog.write_bytes(RELEASED.replace('\n', '\r\n').encode('utf-8'))
        self.wait(summary='', changes=['First "new" line.', 'Second, café.'])
        self.assertEqual(self.run_tool('--date', '2026-11-15')[0], 0)
        self.assertEqual(self.changelog.read_bytes(), expected)

    def test_a_release_is_never_dated_before_the_one_below_it(self):
        self.wait()
        self.assertEqual(self.run_tool('--date', '2026-10-01')[0], 0)
        self.assertEqual(self.entries()[0]['date'], '2026-10-29')
        self.assertEqual(self.run_tool('--check'), (0, 'valid; nothing pending', ''))

    def test_check_validates_and_writes_nothing(self):
        self.wait()
        before = self.pending.read_bytes()
        self.assertEqual(self.run_tool('--check'), (0, 'valid; pending: 0.10.0', ''))
        self.assertEqual((self.changelog.read_bytes(), self.pending.read_bytes()), (RELEASED.encode('utf-8'), before))
        self.pending.write_bytes(tool.EMPTY_PENDING.encode('utf-8'))
        self.assertEqual(self.run_tool('--check'), (0, 'valid; nothing pending', ''))

    def test_a_malformed_file_or_date_fails_and_writes_nothing(self):
        entry = lambda **more: {'version': '0.9.0', 'date': '2026-10-29', 'summary': 'S', 'changes': [], **more}
        text = lambda *entries: json.dumps({'entries': list(entries)})
        pendings = ['', '{', '[]', '{}', '{"bump":"minor","summary":"S"}', '{"bump":"big","summary":"S","changes":["x"]}',
                    '{"bump":"minor","summary":3,"changes":["x"]}', '{"bump":"minor","summary":"S","changes":"x"}',
                    '{"bump":"minor","summary":"S","changes":[1]}', '{"bump":"minor","summary":"S","changes":["x"],"change":["y"]}']
        changelogs = ['', 'not json', '[]', '{}', '{"entries":{}}', text(None), text(entry(version='0.9')), text(entry(version='v0.9.0')),
                      text(entry(version='0.09.0')), text(entry(version=9)), text(entry(date=None)), text(entry(date='29/10/2026')),
                      text(entry(date='2026-02-30')), text(entry(summary=None)), text(entry(changes=[1])), text(entry(notes='x')),
                      text({'version': '0.9.0'}), text(entry(), entry()), text(entry(), entry(version='0.10.0', date='2026-10-01')),
                      text(entry(), entry(version='0.8.0', date='2026-10-30'))]
        good = json.dumps({'bump': 'minor', 'summary': 'S', 'changes': ['x']})
        for name, broken in [('pending', value) for value in pendings] + [('changelog', value) for value in changelogs]:
            for mode in (['--date', '2026-11-15'], ['--check']):
                with self.subTest(file=name, text=broken, mode=mode):
                    self.changelog.write_text(broken if name == 'changelog' else RELEASED, encoding='utf-8')
                    self.pending.write_text(broken if name == 'pending' else good, encoding='utf-8')
                    before = self.changelog.read_bytes(), self.pending.read_bytes()
                    code, out, err = self.run_tool(*mode)
                    self.assertEqual((code, out), (1, ''))
                    self.assertTrue(err.startswith(f'release_changelog: {self.changelog.name if name == "changelog" else self.pending.name}: '), err)
                    self.assertEqual((self.changelog.read_bytes(), self.pending.read_bytes()), before)
        self.changelog.write_bytes(RELEASED.encode('utf-8'))
        self.wait()
        self.pending.unlink()
        self.assertEqual(self.run_tool('--check')[0], 1)
        self.wait()
        for date in ([], ['--date', ''], ['--date', '15/11/2026'], ['--date', '2026-11-31'], ['--date', '2026-11-15T10:00:00Z']):
            code, out, err = self.run_tool(*date)
            self.assertEqual((code, out, err), (1, '', 'release_changelog: --date needs a YYYY-MM-DD date (or use --check).'))
        self.assertEqual(self.changelog.read_bytes(), RELEASED.encode('utf-8'))

    def test_the_real_files_are_valid_and_hold_released_versions_only(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            self.assertEqual(tool.main(['--check']), 0)
        self.assertTrue(out.getvalue().startswith('valid; '), out.getvalue())
        entries = tool.read_changelog(tool.CHANGELOG)
        self.assertTrue(entries and all(entry['date'] for entry in entries))
        self.assertEqual((tool.CHANGELOG, tool.PENDING), (ROOT / 'web/content/changelog.json', ROOT / 'changelog-pending.json'))

    def test_the_workflows_release_before_they_build_and_only_the_main_branch_job_pushes(self):
        run = 'python3 tools/release_changelog.py --date "$(git log -1 --format=%cs)"'
        build = (ROOT / '.github/workflows/game-build.yml').read_text(encoding='utf-8')
        jobs = dict(zip(*[iter(re.split(r'^  ([a-z-]+):\n', build.split('\njobs:\n', 1)[1], flags=re.M)[1:])] * 2))
        self.assertEqual(list(jobs), ['source', 'release-changelog', 'publish'])
        # Every checkout that builds or tests releases first, in place; the top-level token stays read-only.
        self.assertRegex(build.split('\njobs:\n', 1)[0], r'\npermissions:\n  contents: read\n')
        self.assertLess(jobs['source'].index(run), jobs['source'].index('actions/setup-node'))
        self.assertNotIn('contents: write', jobs['source'] + jobs['publish'])
        self.assertNotIn('git push', jobs['source'] + jobs['publish'])
        # The one job that pushes: a push to main of this repository, its own write scope, a plain push, not awaited.
        release = jobs['release-changelog']
        self.assertRegex(release, r"if: >-\n\s+github\.event_name == 'push' && github\.ref == 'refs/heads/main' &&\n\s+github\.repository == 'PetzReframed/Petz5Reframed'\n")
        self.assertRegex(release, r'\n    permissions:\n      contents: write\n    steps:')
        self.assertNotIn('needs:', release)
        self.assertIn(run, release)
        self.assertEqual(re.findall(r'git push[^\n]*', release), ['git push origin HEAD:refs/heads/main; then'])
        self.assertNotRegex(release, r'--force|-f\b|\+HEAD')
        # No skip marker in the message: it would also skip the run of a version tag put on that commit.
        self.assertIn('git commit --quiet -m "Release changelog $version"\n', release)
        self.assertRegex(jobs['publish'], r'needs:\s*source\b')
        container = (ROOT / '.github/workflows/game-container.yml').read_text(encoding='utf-8')
        self.assertLess(container.index(run), container.index('actions/setup-node'))
        self.assertNotIn('contents: write', container)
        self.assertNotIn('git push', container)


if __name__ == '__main__':
    unittest.main()
