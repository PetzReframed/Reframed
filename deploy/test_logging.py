"""Asset-free production log rotation and HTTP privacy checks."""
import io
import contextlib
import logging
from pathlib import Path
import socket
import tempfile
import threading
import unittest
from unittest.mock import patch
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from types import SimpleNamespace

import os
os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the tests (server/shared/runtime_config.py)
from deploy.server import configure_logging, close_logging, production_handler, GameServer
from server.shared.server import handler_for
from server.shared.crash_reports import CrashReportConfig


class LoggingTests(unittest.TestCase):
    def test_only_successful_health_probes_are_silent(self):
        stream = io.StringIO()
        state = configure_logging({'PETZ_LOG_CONSOLE_REQUESTS': 'true'}, stream)
        handler = production_handler(object)
        try:
            for code in (200, '200'):
                handler.log_request(SimpleNamespace(command='GET', path='/api/health?probe=1'), code)
            self.assertEqual(stream.getvalue(), '')
            for code in (400, 404, 429, 500, 503):
                handler.log_request(SimpleNamespace(command='GET', path='/api/health'), code)
                self.assertIn(f'HTTP GET /api/health {code}', stream.getvalue())
            handler.log_request(SimpleNamespace(command='GET', path='/petz/app.js'), 200)
            handler.log_request(SimpleNamespace(command='POST', path='/api/health'), 404)
            self.assertIn('HTTP GET /petz/app.js 200', stream.getvalue())
            self.assertIn('HTTP POST /api/health 404', stream.getvalue())
        finally:
            close_logging(state)

    def test_console_omits_successful_requests_and_404s_unless_enabled(self):
        for setting, routine_on_console in ((None, False), ('false', False), ('TRUE', True)):
            with self.subTest(setting=setting), tempfile.TemporaryDirectory() as folder:
                env = {'PETZ_LOG_DIR': folder}
                if setting is not None:
                    env['PETZ_LOG_CONSOLE_REQUESTS'] = setting
                stream = io.StringIO()
                state = configure_logging(env, stream)
                handler = production_handler(object)
                try:
                    logging.info('startup-marker')
                    logging.warning('warning-marker')
                    for path, code in (('/ok', 200), ('/empty', 204), ('/moved', '304'),
                                       ('/missing', 404), ('/wp-admin', '404'),
                                       ('/wp-admin/install.php', 404), ('/broken', 500)):
                        handler.log_request(SimpleNamespace(command='GET', path=path), code)
                finally:
                    close_logging(state)
                console, text = stream.getvalue(), (Path(folder)/'server.log').read_text()
                for line in ['INFO startup-marker', 'WARNING warning-marker',
                             'HTTP GET /broken 500 -']:
                    self.assertIn(line, console)
                    self.assertIn(line, text)
                for line in ['HTTP GET /ok 200 -', 'HTTP GET /empty 204 -', 'HTTP GET /moved 304 -',
                             'HTTP GET /missing 404 -', 'HTTP GET /wp-admin 404 -',
                             'HTTP GET /wp-admin/install.php 404 -']:
                    self.assertIn(line, text)
                    self.assertEqual(line in console, routine_on_console)

    def test_disabled_and_console(self):
        stream = io.StringIO()
        state = configure_logging({}, stream)
        try:
            self.assertEqual(len(state[0]), 1)
            logging.info('console only')
            self.assertRegex(stream.getvalue(), r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ INFO console only')
        finally:
            close_logging(state)
        self.assertNotIn(state[0][0], logging.getLogger().handlers)

    def test_rotation_bounds_and_reopen(self):
        with tempfile.TemporaryDirectory() as folder:
            env = {'PETZ_LOG_DIR': folder, 'PETZ_LOG_MAX_BYTES': '65536', 'PETZ_LOG_BACKUP_COUNT': '2'}
            stream = io.StringIO()
            state = configure_logging(env, stream)
            try:
                for i in range(90):
                    logging.info('%s %s', i, ('x' if i % 2 else '\u263a') * 6000)
                logging.info('recent-marker')
            finally:
                close_logging(state)
            files = sorted(Path(folder).iterdir())
            self.assertEqual([p.name for p in files], ['server.log', 'server.log.1', 'server.log.2'])
            self.assertTrue(all(p.stat().st_size <= 65536 for p in files))
            self.assertIn('recent-marker', stream.getvalue())
            self.assertTrue(all(len(line.encode()) <= 4096 for p in files for line in p.read_text().splitlines()))
            state = configure_logging(env, io.StringIO())
            try:
                logging.info('reopened-marker')
            finally:
                close_logging(state)
            text = (Path(folder) / 'server.log').read_text()
            self.assertIn('recent-marker', text)
            self.assertIn('reopened-marker', text)

    def test_invalid_configuration_and_paths(self):
        for key, values in [('PETZ_LOG_MAX_BYTES', ['0', '65535', '104857601', '-1', '1.5', 'true']),
                            ('PETZ_LOG_BACKUP_COUNT', ['0', '21', '-1', 'abc']),
                            ('PETZ_LOG_CONSOLE_REQUESTS', ['', '1', 'yes', ' true'])]:
            for value in values:
                with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                    configure_logging({key: value}, io.StringIO())
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'file'; path.write_text('existing')
            with self.assertRaises(OSError):
                configure_logging({'PETZ_LOG_DIR': str(path)}, io.StringIO())
            before = list(logging.getLogger().handlers)
            with patch('deploy.server.RotatingFileHandler', side_effect=PermissionError('read only')):
                with self.assertRaises(PermissionError):
                    configure_logging({'PETZ_LOG_DIR': folder}, io.StringIO())
            self.assertEqual(logging.getLogger().handlers, before)

    def test_startup_failure_is_logged_before_handlers_close(self):
        from deploy.server import main
        with tempfile.TemporaryDirectory() as folder:
            previous = list(logging.getLogger().handlers)
            level = logging.getLogger().level
            stream = io.StringIO()
            with patch.dict('os.environ', {'PETZ_LOG_DIR': folder}, clear=True), \
                 patch('sys.argv', ['deploy.server']), \
                 patch('deploy.server.load_project_assets', side_effect=ValueError('startup-sentinel')), \
                 patch('deploy.server.GameServer') as listener, \
                 contextlib.redirect_stdout(stream), contextlib.redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as result:
                    main()
                self.assertEqual(result.exception.code, 1)
                listener.assert_not_called()
            self.assertIn('ERROR Cannot start game backend: startup-sentinel', (Path(folder)/'server.log').read_text())
            self.assertIn('startup-sentinel', stream.getvalue())
            self.assertEqual(logging.getLogger().handlers, previous)
            self.assertEqual(logging.getLogger().level, level)
            # On Windows, successful deletion also proves the file handler closed.
            (Path(folder)/'server.log').unlink()

    def test_http_privacy_and_bounded_exception(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            stream = io.StringIO()
            state = configure_logging({'PETZ_LOG_DIR': str(root/'logs')}, stream)
            store = SimpleNamespace(breeds={}, scenes={}, resource_root=root)
            base = handler_for(store, root/'audio', root/'textures', font_packet_path=root/'fonts.json',
                runtime_config={'hidden': [], 'disabled': []}, voice_root=root/'voice',
                crash_report_config=CrashReportConfig(enabled=False, directory=root/'reports'))
            server = GameServer(('127.0.0.1', 0), production_handler(base))
            thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
            try:
                url = f'http://127.0.0.1:{server.server_port}'
                with urlopen(Request(url+'/api/runtime-config?query-secret', headers={'X-Secret': 'header-secret'}), timeout=5) as response:
                    self.assertEqual(response.status, 200); response.read()
                with urlopen(url+'/api/health', timeout=5) as response:
                    self.assertEqual(response.status, 200); response.read()
                try:
                    urlopen(Request(url+'/api/crash-reports', data=b'body-secret', headers={'Content-Type':'application/json'}), timeout=5)
                except HTTPError as error:
                    self.assertEqual(error.code, 404); error.close()
                with socket.create_connection(server.server_address, timeout=5) as client:
                    client.sendall(b'BAD\x1bsecret-malformed\r\n\r\n')
                    client.recv(8192)
                try:
                    raise ValueError('bad\n\x1b' + 'z' * 8000)
                except ValueError:
                    logging.exception('bounded exception')
            finally:
                server.shutdown(); server.server_close(); thread.join(5); close_logging(state)
            self.assertFalse(thread.is_alive())
            text = (root/'logs/server.log').read_text()
            for secret in ['query-secret', 'header-secret', 'body-secret', 'secret-malformed', '\x1b']:
                self.assertNotIn(secret, text)
            self.assertNotIn('HTTP GET /api/health 200', text)
            self.assertNotIn('HTTP GET /api/health 200', stream.getvalue())
            self.assertIn('HTTP GET /api/runtime-config 200', text)
            self.assertNotIn('HTTP GET /api/runtime-config 200', stream.getvalue())
            self.assertIn('HTTP POST /api/crash-reports 404', text)
            self.assertNotIn('HTTP POST /api/crash-reports 404', stream.getvalue())
            self.assertTrue(all(len(line.encode()) <= 4096 for line in text.splitlines()))


if __name__ == '__main__':
    unittest.main()
