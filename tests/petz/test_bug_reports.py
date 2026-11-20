"""Bug reports (Help > Report a Bug...) go to the crash report endpoint and store: same schema checks, size limits,
quotas, duplicate rule and per-peer allowance. Their code is BUG-, which names the stored file, and their first line
is "Petz 5 Reframed bug report"."""
import base64
import dataclasses
import json
from pathlib import Path
import tempfile
import unittest

from server.shared.crash_reports import CrashReportConfig, CrashReportStore, ReportRejected
from tests.petz.test_crash_report_attachments import archive, png
from tests.petz.test_crash_report_security import exchange, headers, server_fixture


def bug(code='BUG-1A2B3C4D', words='The cat walked through the wall.'):
    return {'code': code, 'report': f'Petz 5 Reframed bug report\nCode: {code}\nTime: 2026-11-12T10:00:00.000Z\n'
            f'Kind: bug report written by the player; the game did not stop\nRoom: Family Room\n\nWhat happened:\n  {words}\n\nPhase: playing\n'}


def crash(code='RF-711BCC07', title='Petz 5 Reframed error report'):
    return {'code': code, 'report': f'{title}\nCode: {code}\nError: test\n'}


class BugReportStoreTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name) / 'reports'
        self.now = 1000
        self.config = CrashReportConfig(enabled=True, directory=self.directory)

    def store(self, **overrides):
        return CrashReportStore(dataclasses.replace(self.config, **overrides), clock=lambda: self.now, build_id='test-build')

    def reject(self, status, store, payload):
        with self.assertRaises(ReportRejected) as caught:
            store.save(payload)
        self.assertEqual(caught.exception.status, status)

    def test_stored_as_a_crash_report_is_with_its_kind_in_the_name_and_first_line(self):
        store, payload = self.store(), bug()
        receipt = store.save(payload)
        self.assertRegex(receipt, r'^\d{8}T\d{6}\.\d{6}Z-BUG-1A2B3C4D-[0-9a-f]{24}$')
        stored = (self.directory / (receipt + '.log')).read_text(encoding='utf-8')
        self.assertEqual(stored, payload['report'] + f'\n\nServer receipt: {receipt}\nServer build: test-build\n')
        # With attachments the report is a directory named by its receipt; the quota scan that follows knows it.
        shot = {'screenshot': base64.b64encode(png()).decode(), 'savedData': base64.b64encode(archive()).decode()}
        bundle = store.save({**bug('BUG-00000001'), 'attachments': shot})
        self.assertEqual({p.name for p in (self.directory / bundle).iterdir()}, {bundle + '.log', bundle + '.png', bundle + '.zip'})
        self.assertRegex(store.save(crash()), r'-RF-711BCC07-')
        self.assertEqual(store.save(payload), receipt, 'the same report within ten minutes keeps its receipt')

    def test_code_prefix_and_first_line_must_agree(self):
        store = self.store()
        for payload in (bug('BUG-1a2b3c4d'), bug('BUG-1A2B3C4'), bug('BUG-1A2B3C4D0'), bug('bug-1A2B3C4D'), bug('RB-1A2B3C4D'),
                        {'code': 'BUG-1A2B3C4D', 'report': 'Petz 5 Reframed error report\nCode: BUG-1A2B3C4D\n'},
                        {'code': 'RF-1A2B3C4D', 'report': 'Petz 5 Reframed bug report\nCode: RF-1A2B3C4D\n'},
                        {'code': 'BUG-1A2B3C4D', 'report': 'Petz5Reframed bug report\nCode: BUG-1A2B3C4D\n'},
                        {'code': 'BUG-1A2B3C4D', 'report': 'Petz 5 Reframed bug report\nCode: BUG-00000000\n'},
                        {**bug(), 'kind': 'bug'}, bug(words='\x1b[31mred'), bug(words='\x00')):
            with self.subTest(payload=payload):
                self.reject(400, store, payload)
        self.assertFalse(self.directory.exists())

    def test_size_and_quota_limits_are_the_crash_reports(self):
        self.reject(413, self.store(max_bytes=8192), bug(words='x' * 9000))
        self.reject(404, self.store(enabled=False), bug())
        store = self.store(max_files=1)
        store.save(bug())
        self.reject(507, store, bug('BUG-00000002'))
        self.reject(507, store, crash())


class BugReportHttpTests(unittest.TestCase):
    def post(self, server, payload):
        data = json.dumps(payload).encode()
        answer = exchange(server, headers(server, length=len(data)) + data)
        head, _, body = answer.partition(b'\r\n\r\n')
        return int(head.split(b' ', 2)[1]), json.loads(body or b'{}')

    def test_endpoint_takes_bug_reports_and_counts_them_with_crash_reports(self):
        with server_fixture(per_ip=3) as (server, config):
            sent = [self.post(server, bug('BUG-00000001')), self.post(server, crash(title='Petz5Reframed error report')),
                    self.post(server, bug('BUG-00000002'))]
            self.assertEqual([status for status, _ in sent], [201, 201, 201], sent)
            self.assertRegex(sent[0][1]['id'], r'^\d{8}T\d{6}\.\d{6}Z-BUG-00000001-[0-9a-f]{24}$')
            self.assertEqual(self.post(server, bug('BUG-00000003')), (429, {'error': 'Crash report rate limit reached; try later'}))
            names = sorted(p.name for p in config.directory.glob('*.log'))
            self.assertEqual([name.split('-')[1] for name in names].count('BUG'), 2, names)
            self.assertEqual((config.directory / (sent[0][1]['id'] + '.log')).read_text(encoding='utf-8').splitlines()[0], 'Petz 5 Reframed bug report')

    def test_oversized_bug_report_is_refused(self):
        with server_fixture(max_bytes=8192) as (server, config):
            self.assertEqual(self.post(server, bug(words='x' * 9000))[0], 413)
            self.assertEqual(list(config.directory.glob('*.log')), [])


if __name__ == '__main__':
    unittest.main()
