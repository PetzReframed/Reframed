"""Oddballz's reports at the server both games share (server/shared/crash_reports.py, POST /api/crash-reports): the three
kinds with Oddballz's first lines and the line after the code that names the game, stored under the same receipts as
Petz 5's reports, with the same bounds and the same allowance per peer. The receipt and the closing lines are what the
report bot reads: <UTC time>-<code>-<24 hex digits>, the code's prefix RF, BUG or ERR, and the text's last two lines
"Server receipt: <receipt>" and "Server build: <id>"; its post shows a report from the third line on, the game's line.
Real HTTP sockets; no game files."""
import base64
import dataclasses
import json
from pathlib import Path
import re
import tempfile
import unittest

from server.shared.crash_reports import (ODDBALLZ_REPORT_LINE, ODDBALLZ_REPORT_TITLES, REPORT_TITLES, CrashReportConfig,
                                         CrashReportStore, ReportRejected)
from tests.petz.test_crash_report_attachments import archive, png
from tests.petz.test_crash_report_security import exchange, headers, server_fixture

# A stored report's name as the report bot reads it.
RECEIPT = re.compile(r'(\d{8}T\d{6}\.\d{6}Z)-((RF|BUG|ERR)-[0-9A-F]{8})-[0-9a-f]{24}')
TITLES = {'RF': 'Oddballz Reframed error report', 'BUG': 'Oddballz Reframed bug report', 'ERR': 'Oddballz Reframed recovered error report'}


def oddballz(code='BUG-1A2B3C4D', title=None, line=ODDBALLZ_REPORT_LINE, words='The egg rolled off the shelf.'):
    title = title or TITLES[code.split('-')[0]]
    return {'code': code, 'report': f'{title}\nCode: {code}\n' + (f'{line}\n' if line is not None else '')
            + f'Time: 2000-01-01T00:00:00.000Z\n\nWhat happened:\n  {words}\n\nPhase: playing\nRuntime: main\nTick: 120\n'}


class OddballzReportStoreTests(unittest.TestCase):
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

    def test_oddballz_has_the_three_kinds_with_first_lines_of_its_own_and_petz_5_keeps_its_own(self):
        self.assertEqual(ODDBALLZ_REPORT_TITLES, {kind: (title,) for kind, title in TITLES.items()})
        self.assertEqual(ODDBALLZ_REPORT_LINE, 'Game: Oddballz')
        self.assertEqual(REPORT_TITLES['BUG'], ('Petz Reframed bug report', 'Petz 5 Reframed bug report'))
        self.assertEqual(REPORT_TITLES['ERR'], ('Petz Reframed recovered error report', 'Petz 5 Reframed recovered error report'))

    def test_each_kind_is_stored_under_the_receipt_the_report_bot_reads_with_the_game_on_its_third_line(self):
        store = self.store()
        for code in ('RF-1A2B3C4D', 'BUG-1A2B3C4D', 'ERR-1A2B3C4D'):
            with self.subTest(code=code):
                payload = oddballz(code)
                receipt = store.save(payload)
                match = RECEIPT.fullmatch(receipt)
                self.assertIsNotNone(match, receipt)
                self.assertEqual(match.group(2), code)
                stored = (self.directory / (receipt + '.log')).read_text(encoding='utf-8')
                self.assertEqual(stored, payload['report'] + f'\n\nServer receipt: {receipt}\nServer build: test-build\n')
                lines = stored.rstrip('\n').split('\n')
                self.assertEqual(lines[:3], [TITLES[code.split('-')[0]], 'Code: ' + code, 'Game: Oddballz'])
                self.assertEqual(lines[-2], 'Server receipt: ' + receipt)
                self.assertTrue(lines[-1].startswith('Server build: '))
        # With attachments the report is a folder named by its receipt, and the quota scan of the next report knows it.
        shot = {'screenshot': base64.b64encode(png()).decode(), 'savedData': base64.b64encode(archive()).decode()}
        bundle = store.save({**oddballz('BUG-00000001'), 'attachments': shot})
        self.assertIsNotNone(RECEIPT.fullmatch(bundle))
        self.assertEqual({p.name for p in (self.directory / bundle).iterdir()}, {bundle + '.log', bundle + '.png', bundle + '.zip'})
        self.assertRegex(store.save(oddballz('ERR-00000002')), r'-ERR-00000002-')

    def test_the_first_line_the_code_and_the_game_line_must_agree(self):
        store = self.store()
        for payload in (oddballz(line=None), oddballz(line='Game: Petz 5'), oddballz(line='Game: oddballz'),
                        oddballz('RF-1A2B3C4D', title=TITLES['BUG']), oddballz('BUG-1A2B3C4D', title=TITLES['ERR']),
                        oddballz(title='Oddballz bug report'), oddballz(title='oddballz reframed bug report'),
                        {'code': 'BUG-1A2B3C4D', 'report': TITLES['BUG'] + '\nCode: BUG-1A2B3C4D\nTime: 2000-01-01T00:00:00.000Z\nGame: Oddballz\n'},
                        {'code': 'ODD-1A2B3C4D', 'report': TITLES['BUG'] + '\nCode: ODD-1A2B3C4D\nGame: Oddballz\n'},
                        oddballz(words='\x1b[31mred')):
            with self.subTest(payload=payload):
                self.reject(400, store, payload)
        self.assertFalse(self.directory.exists())

    def test_the_bounds_are_the_crash_reports(self):
        self.reject(413, self.store(max_bytes=8192), oddballz(words='x' * 9000))
        self.reject(404, self.store(enabled=False), oddballz())
        store = self.store(max_files=1)
        store.save(oddballz())
        self.reject(507, store, oddballz('RF-00000002'))


class OddballzReportHttpTests(unittest.TestCase):
    def post(self, server, payload):
        data = json.dumps(payload).encode()
        answer = exchange(server, headers(server, length=len(data)) + data)
        head, _, body = answer.partition(b'\r\n\r\n')
        return int(head.split(b' ', 2)[1]), json.loads(body or b'{}')

    def test_the_endpoint_takes_oddballz_reports_with_their_attachments_and_counts_them_with_petz_5s(self):
        petz = {'code': 'RF-711BCC07', 'report': 'Petz Reframed error report\nCode: RF-711BCC07\nError: test\n'}
        zipped = archive()  # made once: a ZIP holds the time it was written
        shot = {'screenshot': base64.b64encode(png()).decode(), 'savedData': base64.b64encode(zipped).decode()}
        with server_fixture(per_ip=3) as (server, config):
            sent = [self.post(server, {**oddballz('BUG-00000001'), 'attachments': shot}), self.post(server, petz),
                    self.post(server, oddballz('ERR-00000002'))]
            self.assertEqual([status for status, _ in sent], [201, 201, 201], sent)
            receipt = sent[0][1]['id']
            self.assertEqual(RECEIPT.fullmatch(receipt).group(2), 'BUG-00000001')
            folder = config.directory / receipt
            self.assertEqual({p.name for p in folder.iterdir()}, {receipt + '.log', receipt + '.png', receipt + '.zip'})
            self.assertEqual((folder / (receipt + '.log')).read_text(encoding='utf-8').splitlines()[:3],
                             ['Oddballz Reframed bug report', 'Code: BUG-00000001', 'Game: Oddballz'])
            self.assertEqual((folder / (receipt + '.zip')).read_bytes(), zipped)
            # The allowance of a peer counts both games' reports together.
            self.assertEqual(self.post(server, oddballz('RF-00000003')), (429, {'error': 'Crash report rate limit reached; try later'}))

    def test_an_oversized_oddballz_report_is_refused(self):
        with server_fixture(max_bytes=8192) as (server, config):
            self.assertEqual(self.post(server, oddballz(words='x' * 9000))[0], 413)
            self.assertEqual(list(config.directory.glob('*')), [])


if __name__ == '__main__':
    unittest.main()
