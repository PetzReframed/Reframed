import dataclasses
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from server.shared.crash_reports import (CrashReportConfig, CrashReportStore, ReportRejected, crash_report_storage_problem,
                                load_crash_report_config, warn_crash_report_storage)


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
        return {'code': 'RF-711BCC07', 'report': f'Petz Reframed error report\nCode: RF-711BCC07\nError: {detail}\n'}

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

    def test_other_game_origins_are_exact_http_origins_and_none_by_default(self):
        # PETZ_CRASH_REPORTS_ALLOWED_ORIGINS: game pages of other sites that may send reports here, read as Rehome's list is.
        missing = Path(self.temp.name) / 'missing.env'
        def origins(value):
            return load_crash_report_config(missing, {'PETZ_CRASH_REPORTS_ALLOWED_ORIGINS': value}).allowed_origins
        self.assertEqual(load_crash_report_config(missing, {}).allowed_origins, ())
        self.assertEqual(origins(''), ())
        self.assertEqual(origins('https://Game.Example:443, http://[::1]:8080, https://game.example'), ('https://game.example', 'http://[::1]:8080'))
        for value in ('*', 'null', 'https://user@host', 'https://example/path', 'https://example?x', 'https://*.example', 'https://example:0', 'ftp://example'):
            with self.subTest(value=value), self.assertRaises(ValueError):
                origins(value)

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

    def test_all_report_kinds_from_clients_with_the_previous_name(self):
        for prefix, kind in [('RF', 'error'), ('BUG', 'bug'), ('ERR', 'recovered error')]:
            code = prefix + '-12345678'
            report = f'Petz 5 Reframed {kind} report\nCode: {code}\nDetails: old client\n'
            receipt = self.store.save({'code': code, 'report': report})
            self.assertIn(code, receipt)

    def test_old_first_line_from_a_page_before_the_rename_is_still_accepted(self):
        old = {'code': 'RF-711BCC07', 'report': 'Petz5Reframed error report\nCode: RF-711BCC07\nError: from a page loaded before a deploy\n'}
        receipt = self.store.save(old)
        self.assertRegex(receipt, r'-RF-711BCC07-')
        self.assertTrue((self.directory / (receipt + '.log')).read_text(encoding='utf-8').startswith(old['report']))
        for title in ('Petz5Reframed bug report', 'Petz Reframed bug report', 'Petz 5 reframed error report', 'Petz5 Reframed error report'):
            with self.subTest(title=title):
                self.reject(400, self.store.save, {'code': 'RF-711BCC07', 'report': f'{title}\nCode: RF-711BCC07\nError: x\n'})

    def test_file_and_byte_quota_survive_new_store(self):
        self.store.save(self.report())
        self.reject(507, self.make_store(max_files=1).save, self.report('distinct'))
        size = sum(p.stat().st_size for p in self.directory.glob('*.log'))
        self.reject(507, self.make_store(max_total_bytes=size+1).save, self.report('distinct'))
        self.assertEqual(len(list(self.directory.glob('*.log'))), 1)

    def test_no_overwrite_on_generated_name_collision(self):
        with patch('server.shared.crash_reports.secrets.token_hex', return_value='a'*24), patch('server.shared.crash_reports.datetime') as date:
            date.now.return_value.strftime.return_value = '20261107T212154.000000Z'
            receipt = self.store.save(self.report())
            before = (self.directory / (receipt + '.log')).read_bytes()
            with self.assertLogs('petz', 'WARNING'), self.assertRaises(FileExistsError):
                self.store.save(self.report('different'))
        self.assertEqual((self.directory / (receipt + '.log')).read_bytes(), before)

    def test_write_failure_removes_only_new_file_and_releases_lock(self):
        first = self.store.save(self.report())
        with patch('server.shared.crash_reports.os.fdopen', side_effect=OSError('disk failure')):
            with self.assertLogs('petz', 'WARNING'), self.assertRaises(OSError):
                self.store.save(self.report('different'))
        self.assertEqual([p.stem for p in self.directory.glob('*.log')], [first])
        self.store.save(self.report('after failure'))
        self.assertEqual(len(list(self.directory.glob('*.log'))), 2)

    def test_unexpected_storage_entries_fail_closed(self):
        self.directory.mkdir()
        (self.directory / 'unexpected-folder').mkdir()
        with self.assertLogs('petz', 'WARNING') as logged:
            self.reject(503, self.store.save, self.report())
        self.assertEqual(list(self.directory.glob('*.log')), [])
        self.assertEqual(logged.output, [f"WARNING:petz:Crash report not stored in {self.store.directory}: unexpected entry 'unexpected-folder'"])

    def test_a_report_the_folder_refuses_leaves_one_warning_without_its_content(self):
        # The folder's name is taken by a file; a write the system refuses; a stray entry inside a report's own folder.
        def one(reason, fn):
            with self.assertLogs('petz', 'WARNING') as logged:
                fn()
            self.assertEqual(logged.output, [f'WARNING:petz:Crash report not stored in {self.store.directory}: {reason}'])
            self.assertNotIn('secret words', logged.output[0])
            self.assertNotIn('711BCC07', logged.output[0])
        self.directory.write_text('taken')
        one('not a directory', lambda: self.assertRaises(OSError, self.store.save, self.report('secret words')))
        self.directory.unlink()
        self.directory.mkdir()
        with patch('server.shared.crash_reports.os.fdopen', side_effect=PermissionError(13, 'Permission denied')):
            one('Permission denied', lambda: self.assertRaises(PermissionError, self.store.save, self.report('secret words')))
        bundle = self.directory / ('20261107T212154.000000Z-RF-00000000-' + 'a' * 24)  # an earlier report's folder
        (bundle / 'stray').mkdir(parents=True)
        one(f"unexpected entry '{bundle.name}'/'stray'", lambda: self.reject(503, self.store.save, self.report('secret words')))

    def test_refusals_that_are_not_the_folders_log_nothing(self):
        with self.assertNoLogs('petz', 'WARNING'):
            self.reject(400, self.store.save, {})
            self.store.save(self.report())
            self.reject(507, self.make_store(max_files=1).save, self.report('distinct'))
            self.reject(404, self.make_store(enabled=False).save, self.report())

    def test_start_warns_once_about_a_folder_that_cannot_be_used_and_changes_nothing(self):
        with self.assertNoLogs('petz', 'WARNING'):
            self.assertIsNone(warn_crash_report_storage(dataclasses.replace(self.config, enabled=False)))
        with self.assertLogs('petz', 'WARNING') as logged:
            self.assertIn('does not exist', warn_crash_report_storage(self.config))
        self.assertEqual(len(logged.output), 1)
        self.assertTrue(logged.output[0].startswith(f'WARNING:petz:Crash report folder {self.directory}: it does not exist'))
        self.assertFalse(self.directory.exists())
        self.directory.write_text('taken')
        self.assertEqual(crash_report_storage_problem(self.config), 'it is not a directory')
        self.directory.unlink()
        self.directory.mkdir()
        with patch('server.shared.crash_reports.os.access', return_value=False):
            self.assertEqual(crash_report_storage_problem(self.config), 'this process may not write to it')
        with self.assertNoLogs('petz', 'WARNING'):
            self.assertIsNone(warn_crash_report_storage(self.config))
        self.assertEqual(list(self.directory.iterdir()), [])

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
