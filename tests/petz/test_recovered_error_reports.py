"""Reports of an error the game recovered from (the crash window's calm form) go to the crash report endpoint and store
as crash and bug reports do: same schema checks, size limits, quotas and per-peer allowance. Their code is ERR-, which
names the stored file, and their first line is "Petz Reframed recovered error report"."""
import base64
import dataclasses
import json
from pathlib import Path
import tempfile
import unittest

from server.shared.crash_reports import REPORT_TITLES, CrashReportConfig, CrashReportStore, ReportRejected
from tests.petz.test_crash_report_attachments import archive, png
from tests.petz.test_crash_report_security import exchange, headers, server_fixture

TITLE = 'Petz Reframed recovered error report'


def recovered(code='ERR-1A2B3C4D', title=TITLE, message='something was undefined'):
    return {'code': code, 'report': f'{title}\nCode: {code}\nTime: 2000-01-01T00:00:00.000Z\n'
            'Kind: error the game recovered from; the game did not stop\nCaught: File Manager window\n'
            f'Error: TypeError: {message}\nPhase: playing\n'}


class RecoveredErrorReportStoreTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name) / 'reports'
        self.config = CrashReportConfig(enabled=True, directory=self.directory)

    def store(self, **overrides):
        return CrashReportStore(dataclasses.replace(self.config, **overrides), clock=lambda: 1000, build_id='test-build')

    def reject(self, status, store, payload):
        with self.assertRaises(ReportRejected) as caught:
            store.save(payload)
        self.assertEqual(caught.exception.status, status)

    def test_the_kind_has_its_own_first_line(self):
        self.assertEqual(REPORT_TITLES['ERR'], (TITLE, 'Petz 5 Reframed recovered error report'))

    def test_stored_with_its_kind_in_the_name_and_first_line(self):
        store, payload = self.store(), recovered()
        receipt = store.save(payload)
        self.assertRegex(receipt, r'^\d{8}T\d{6}\.\d{6}Z-ERR-1A2B3C4D-[0-9a-f]{24}$')
        stored = (self.directory / (receipt + '.log')).read_text(encoding='utf-8')
        self.assertEqual(stored, payload['report'] + f'\n\nServer receipt: {receipt}\nServer build: test-build\n')
        # With attachments the report is a folder named by its receipt, and the quota scan of the next report knows it.
        shot = {'screenshot': base64.b64encode(png()).decode(), 'savedData': base64.b64encode(archive()).decode()}
        bundle = store.save({**recovered('ERR-00000001'), 'attachments': shot})
        self.assertEqual({p.name for p in (self.directory / bundle).iterdir()}, {bundle + '.log', bundle + '.png', bundle + '.zip'})
        self.assertRegex(store.save(recovered('ERR-00000002', message='another failure')), r'-ERR-00000002-')
        self.assertEqual(store.save(payload), receipt, 'the same report within ten minutes keeps its receipt')

    def test_code_prefix_and_first_line_must_agree(self):
        store = self.store()
        for payload in (recovered('ERR-1a2b3c4d'), recovered('ERR-1A2B3C4'), recovered('err-1A2B3C4D'), recovered('ERR-1A2B3C4D0'),
                        recovered(title='Petz Reframed error report'), recovered(title='Petz Reframed bug report'),
                        recovered('RF-1A2B3C4D'), recovered('BUG-1A2B3C4D'),
                        {'code': 'ERR-1A2B3C4D', 'report': TITLE + '\nCode: ERR-00000000\n'},
                        {**recovered(), 'kind': 'recovered'}, recovered(message='\x1b[31mred')):
            with self.subTest(payload=payload):
                self.reject(400, store, payload)
        self.assertFalse(self.directory.exists())

    def test_size_and_quota_limits_are_the_crash_reports(self):
        self.reject(413, self.store(max_bytes=8192), recovered(message='x' * 9000))
        self.reject(404, self.store(enabled=False), recovered())
        store = self.store(max_files=1)
        store.save(recovered())
        self.reject(507, store, recovered('ERR-00000002'))


class RecoveredErrorReportHttpTests(unittest.TestCase):
    def post(self, server, payload):
        data = json.dumps(payload).encode()
        answer = exchange(server, headers(server, length=len(data)) + data)
        head, _, body = answer.partition(b'\r\n\r\n')
        return int(head.split(b' ', 2)[1]), json.loads(body or b'{}')

    def test_endpoint_takes_them_and_counts_them_with_the_other_reports(self):
        with server_fixture(per_ip=2) as (server, config):
            status, answer = self.post(server, recovered('ERR-00000001'))
            self.assertEqual(status, 201, answer)
            self.assertRegex(answer['id'], r'^\d{8}T\d{6}\.\d{6}Z-ERR-00000001-[0-9a-f]{24}$')
            self.assertEqual((config.directory / (answer['id'] + '.log')).read_text(encoding='utf-8').splitlines()[0], TITLE)
            self.assertEqual(self.post(server, recovered('ERR-00000002'))[0], 201)
            self.assertEqual(self.post(server, recovered('ERR-00000003')), (429, {'error': 'Crash report rate limit reached; try later'}))


if __name__ == '__main__':
    unittest.main()
