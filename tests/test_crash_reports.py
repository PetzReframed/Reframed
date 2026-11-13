import dataclasses
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from petz.crash_reports import CrashReportConfig, CrashReportStore, ReportRejected, load_crash_report_config


class CrashReportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.directory = Path(self.temp.name) / 'reports'
        self.now = 1000
        self.config = CrashReportConfig(enabled=True, directory=self.directory)
        self.store = self.make_store()

    def make_store(self, **overrides):
        return CrashReportStore(dataclasses.replace(self.config, **overrides), clock=lambda: self.now, build_id='test-build')

    def report(self, detail='example'):
        return {'code': 'RF-711BCC07', 'report': f'Petz 5 Reframed error report\nCode: RF-711BCC07\nError: {detail}\n'}

    def reject(self, status, fn, *args):
        with self.assertRaises(ReportRejected) as caught:
            fn(*args)
        self.assertEqual(caught.exception.status, status)

    def test_config_defaults_overrides_and_private_path(self):
        path = Path(self.temp.name) / '.env'
        self.assertFalse(load_crash_report_config(path, {}).enabled)
        path.write_text('PETZ_CRASH_REPORTS_ENABLED=true\nPETZ_CRASH_REPORTS_DIR="local/private reports"\nPETZ_CRASH_REPORT_MAX_FILES=7\n', encoding='utf-8')
        config = load_crash_report_config(path, {'PETZ_CRASH_REPORT_MAX_FILES': '8'})
        self.assertTrue(config.enabled)
        self.assertTrue(config.directory.is_absolute())
        self.assertEqual(config.directory.name, 'private reports')
        self.assertEqual(config.max_files, 8)
        for key, value in [('PETZ_CRASH_REPORTS_ENABLED', 'yes'), ('PETZ_CRASH_REPORT_MAX_BYTES', '9999999999'), ('PETZ_CRASH_REPORT_MAX_FILES', '0'), ('PETZ_CRASH_REPORTS_PER_MINUTE', '-1')]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                load_crash_report_config(path, {key: value})
        with self.assertRaises(ValueError):
            CrashReportStore(self.config, served_roots=[self.directory.parent])
        self.assertFalse(self.directory.exists())

    def test_disabled_never_creates_directory(self):
        self.reject(404, self.make_store(enabled=False).save, self.report())
        self.assertFalse(self.directory.exists())

    def test_generated_log_deduplication_and_expiry(self):
        payload = self.report('snow \u2603')
        receipt = self.store.save(payload)
        self.assertRegex(receipt, r'^\d{8}T\d{6}\.\d{6}Z-RF-711BCC07-[0-9a-f]{24}$')
        contents = (self.directory / (receipt + '.log')).read_text(encoding='utf-8')
        self.assertTrue(contents.startswith(payload['report']))
        self.assertIn('Server build: test-build', contents)
        self.assertEqual(self.store.save(payload), receipt)
        self.assertEqual(len(list(self.directory.glob('*.log'))), 1)
        self.now += 600
        self.assertNotEqual(self.store.save(payload), receipt)

    def test_schema_control_characters_and_utf8_size(self):
        for payload in [None, [], {}, {**self.report(), 'filename': '../bad'}, {**self.report(), 'code': '../bad'}, self.report('\x00'), self.report('\x1b[31m'), self.report('\ud800'), {**self.report(), 'report': 'wrong header'}]:
            with self.subTest(payload=repr(payload)):
                self.reject(400, self.store.save, payload)
        self.reject(413, self.make_store(max_bytes=100).save, self.report('\u2603' * 50))
        self.assertFalse(self.directory.exists())

    def test_old_first_line_from_a_page_before_the_rename_is_still_accepted(self):
        old = {'code': 'RF-711BCC07', 'report': 'Petz5Reframed error report\nCode: RF-711BCC07\nError: from a page loaded before a deploy\n'}
        receipt = self.store.save(old)
        self.assertRegex(receipt, r'-RF-711BCC07-')
        self.assertTrue((self.directory / (receipt + '.log')).read_text(encoding='utf-8').startswith(old['report']))
        for title in ('Petz5Reframed bug report', 'Petz 5 Reframed bug report', 'Petz 5 reframed error report', 'Petz5 Reframed error report'):
            with self.subTest(title=title):
                self.reject(400, self.store.save, {'code': 'RF-711BCC07', 'report': f'{title}\nCode: RF-711BCC07\nError: x\n'})

    def test_file_and_byte_quota_survive_new_store(self):
        self.store.save(self.report())
        self.reject(507, self.make_store(max_files=1).save, self.report('distinct'))
        size = sum(p.stat().st_size for p in self.directory.glob('*.log'))
        self.reject(507, self.make_store(max_total_bytes=size+1).save, self.report('distinct'))
        self.assertEqual(len(list(self.directory.glob('*.log'))), 1)

    def test_no_overwrite_on_generated_name_collision(self):
        with patch('petz.crash_reports.secrets.token_hex', return_value='a'*24), patch('petz.crash_reports.datetime') as date:
            date.now.return_value.strftime.return_value = '20261107T212154.000000Z'
            receipt = self.store.save(self.report())
            before = (self.directory / (receipt + '.log')).read_bytes()
            with self.assertRaises(FileExistsError):
                self.store.save(self.report('different'))
        self.assertEqual((self.directory / (receipt + '.log')).read_bytes(), before)

    def test_write_failure_removes_only_new_file_and_releases_lock(self):
        first = self.store.save(self.report())
        with patch('petz.crash_reports.os.fdopen', side_effect=OSError('disk failure')):
            with self.assertRaises(OSError):
                self.store.save(self.report('different'))
        self.assertEqual([p.stem for p in self.directory.glob('*.log')], [first])
        self.store.save(self.report('after failure'))
        self.assertEqual(len(list(self.directory.glob('*.log'))), 2)

    def test_unexpected_storage_entries_fail_closed(self):
        self.directory.mkdir()
        (self.directory / 'unexpected-folder').mkdir()
        self.reject(503, self.store.save, self.report())
        self.assertEqual(list(self.directory.glob('*.log')), [])

    def test_rate_limit_failed_attempts_expiry_and_reader_release(self):
        for _ in range(3):
            with self.store.admission('peer'):
                self.reject(400, self.store.save, {})
        def admit(store, address):
            with store.admission(address):
                pass
        self.reject(429, admit, self.store, 'peer')
        self.now += 600
        admit(self.store, 'peer')
        with self.store.admission('other'), self.store.admission('third'):
            self.reject(503, admit, self.store, 'fourth')
        admit(self.store, 'fourth')
        store = self.make_store(per_minute=1)
        admit(store, 'a')
        self.reject(429, admit, store, 'b')
        self.now += 60
        admit(store, 'b')

    def test_identity_map_has_bound_without_evicting_active_clients(self):
        store = self.make_store()
        store.MAX_CLIENTS = 2
        for address in ['a', 'b']:
            with store.admission(address):
                pass
        with self.assertRaises(ReportRejected) as caught:
            with store.admission('c'):
                self.fail('full identity map admitted another peer')
        self.assertEqual(caught.exception.status, 503)
        self.assertEqual(set(store._clients), {'a', 'b'})
        self.now += 600
        with store.admission('c'):
            pass
        self.assertEqual(set(store._clients), {'c'})
