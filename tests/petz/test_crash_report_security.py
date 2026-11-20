"""Adversarial HTTP checks for the opt-in crash upload route; no game binary runs."""
from contextlib import contextmanager
from dataclasses import replace
import json
from pathlib import Path
import socket
import sys
import tempfile
import threading
import time
from types import SimpleNamespace
import unittest

from server.shared.crash_reports import CrashReportConfig
from server.shared.server import PetzHTTPServer, handler_for


@contextmanager
def server_fixture(**options):
    with tempfile.TemporaryDirectory() as temporary:
        root = Path(temporary)
        web = root / 'web'
        web.mkdir()
        config = replace(CrashReportConfig(enabled=True, directory=root / 'reports', per_ip=20, per_minute=120), **options)
        handler = handler_for(SimpleNamespace(breeds={}, scenes={}), web_root=web,
                              content_images=web / 'images', runtime_config={}, crash_report_config=config)
        handler.header_timeout = .3
        handler.body_timeout = .3
        handler.log_message = lambda *args: None
        class Server(PetzHTTPServer):
            max_request_threads = 3
            def handle_error(self, request, address):
                self.errors.append(sys.exc_info()[1])
        server = Server(('127.0.0.1', 0), handler)
        server.errors = []
        thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .02}, daemon=True)
        thread.start()
        try:
            yield server, config
        finally:
            server.shutdown()
            server.server_close()
            thread.join(2)


def body():
    return json.dumps({'code': 'RF-1234ABCD', 'report': 'Petz 5 Reframed error report\nCode: RF-1234ABCD\nError: test'}).encode()


def headers(server, extra=b'', length=None):
    host = f'127.0.0.1:{server.server_port}'.encode()
    return (b'POST /api/crash-reports HTTP/1.1\r\nHost: ' + host + b'\r\nOrigin: http://' + host
            + b'\r\nContent-Type: application/json\r\n' + (b'Content-Length: ' + str(len(body()) if length is None else length).encode() + b'\r\n') + extra + b'\r\n')


def receive(connection):
    data = b''
    try:
        while block := connection.recv(65536):
            data += block
    except (ConnectionResetError, ConnectionAbortedError):
        pass
    return data


def exchange(server, request):
    with socket.create_connection(server.server_address, timeout=2) as connection:
        connection.sendall(request)
        connection.shutdown(socket.SHUT_WR)
        return receive(connection)


def wait_for(predicate, timeout=2):
    end = time.monotonic() + timeout
    while not predicate():
        if time.monotonic() >= end:
            raise AssertionError('HTTP worker did not reach the expected bounded state')
        time.sleep(.01)


class CrashReportPreparseIntegrationTests(unittest.TestCase):
    def setUp(self):
        # Build asset services before the decoder spy; only request parsing is
        # under observation, not unrelated server-startup manifest loading.
        self.handler = handler_for(SimpleNamespace(breeds={}, scenes={}), runtime_config={},
                                   crash_report_config=CrashReportConfig(enabled=False))

    def parse(self, raw, *, crash=True):
        import io
        from email.message import Message
        from server.shared.crash_reports import validate_crash_report_json
        fields = Message()
        fields['Content-Length'] = str(len(raw))
        fields['Content-Type'] = 'application/json'
        request = SimpleNamespace(headers=fields, rfile=io.BytesIO(raw), body_timeout=1,
                                  connection=SimpleNamespace(settimeout=lambda _: None),
                                  abort_request=lambda: None)
        options = {'unique_keys': True, 'before_parse': validate_crash_report_json} if crash else {}
        return self.handler.json_body(request, 4096, 'Crash report' if crash else 'Frame request', **options)

    def test_crash_structure_is_rejected_before_real_handler_decodes_json(self):
        from unittest.mock import patch
        from server.shared.server import RequestError
        with patch('server.shared.server.json.loads') as decoder:
            for raw in (b'{"report":[{},{},{}]}', b'{"report":{"a":{}}}',
                        b'{"a":0,"b":0,"c":0,"d":0,"e":0,"f":0}'):
                with self.subTest(raw=raw), self.assertRaises(RequestError):
                    self.parse(raw)
            decoder.assert_not_called()

    def test_valid_crash_and_default_frame_decoder_contracts(self):
        original = {'code': 'RF-1234ABCD', 'report': 'Unicode חתול [] {} : \\"'}
        for value in (original, {**original, 'attachments': {'screenshot': 'aA==', 'savedData': 'UEs='}}):
            self.assertEqual(self.parse(json.dumps(value, ensure_ascii=False).encode()), value)
        frames = {'frameIds': [0, 1, 2]}
        self.assertEqual(self.parse(json.dumps(frames).encode(), crash=False), frames)


class CrashReportSecurityTests(unittest.TestCase):
    def test_malformed_lengths_and_transfer_encoding_release_admission(self):
        with server_fixture() as (server, config):
            requests = [headers(server, length=-1), headers(server, length=999999999999999999999),
                        headers(server, extra=b'Content-Length: 1\r\n'),
                        headers(server, extra=b'Transfer-Encoding: chunked\r\n')]
            for request in requests:
                result = exchange(server, request)
                self.assertIn(b' 400 ', result.split(b'\r\n')[0])
            result = exchange(server, headers(server) + body())
            self.assertIn(b' 201 ', result.split(b'\r\n')[0])
            wait_for(lambda: server._request_slots._value == server.max_request_threads)
            self.assertEqual(server.errors, [])
            self.assertEqual(len(list(config.directory.glob('*.log'))), 1)

    def test_oversized_request_is_rejected_without_reading_body(self):
        with server_fixture() as (server, config):
            result = exchange(server, headers(server, length=config.max_request_bytes + 1))
            self.assertIn(b' 413 ', result.split(b'\r\n')[0])
            self.assertIn(b' 201 ', exchange(server, headers(server) + body()).split(b'\r\n')[0])

    def test_slow_header_and_body_are_absolute_bounded_and_release_workers(self):
        with server_fixture() as (server, _):
            with socket.create_connection(server.server_address, timeout=2) as connection:
                started = time.monotonic()
                connection.sendall(b'POST /api/crash-reports HTTP/1.1\r\nHost: ')
                receive(connection)
                self.assertLess(time.monotonic() - started, 1.5)
            with socket.create_connection(server.server_address, timeout=2) as connection:
                started = time.monotonic()
                connection.sendall(headers(server) + body()[:1])
                receive(connection)
                self.assertLess(time.monotonic() - started, 1.5)
            wait_for(lambda: server._request_slots._value == server.max_request_threads)
            self.assertIn(b' 201 ', exchange(server, headers(server) + body()).split(b'\r\n')[0])

    def test_body_reader_cap_rejects_third_and_returns_capacity_after_timeout(self):
        with server_fixture() as (server, _):
            connections = [socket.create_connection(server.server_address, timeout=2) for _ in range(2)]
            try:
                for connection in connections:
                    connection.sendall(headers(server) + body()[:1])
                time.sleep(.05)
                result = exchange(server, headers(server) + body())
                self.assertIn(b' 503 ', result.split(b'\r\n')[0])
                for connection in connections:
                    receive(connection)
            finally:
                for connection in connections:
                    connection.close()
            wait_for(lambda: server._request_slots._value == server.max_request_threads)
            self.assertIn(b' 201 ', exchange(server, headers(server) + body()).split(b'\r\n')[0])

    def test_header_and_body_trickle_cannot_extend_absolute_deadlines(self):
        with server_fixture() as (server, _):
            for prefix in (b'POST /api/crash-reports HTTP/1.1\r\nHost: ', headers(server) + body()[:1]):
                with socket.create_connection(server.server_address, timeout=2) as connection:
                    connection.sendall(prefix)
                    stopped = threading.Event()
                    def drip():
                        while not stopped.wait(.04):
                            try:
                                connection.sendall(b'x')
                            except OSError:
                                return
                    thread = threading.Thread(target=drip, daemon=True)
                    started = time.monotonic()
                    thread.start()
                    try:
                        receive(connection)
                    finally:
                        stopped.set()
                        thread.join(1)
                    self.assertLess(time.monotonic() - started, 1.2)
            wait_for(lambda: server._request_slots._value == server.max_request_threads)
            self.assertIn(b' 201 ', exchange(server, headers(server) + body()).split(b'\r\n')[0])

    def test_connections_are_capped_before_header_worker_creation(self):
        with server_fixture() as (server, _):
            connections = [socket.create_connection(server.server_address, timeout=2) for _ in range(server.max_request_threads)]
            try:
                wait_for(lambda: server._request_slots._value == 0)
                with socket.create_connection(server.server_address, timeout=2) as rejected:
                    self.assertEqual(receive(rejected), b'')
                for connection in connections:
                    receive(connection)
            finally:
                for connection in connections:
                    connection.close()
            wait_for(lambda: server._request_slots._value == server.max_request_threads)
            self.assertIn(b' 201 ', exchange(server, headers(server) + body()).split(b'\r\n')[0])

    def test_origin_and_fetch_metadata_reject_foreign_or_ambiguous_posts(self):
        with server_fixture() as (server, _):
            for extra in (b'Origin: https://foreign.test\r\n', b'Sec-Fetch-Site: cross-site\r\n', b'Host: foreign.test\r\n'):
                self.assertIn(b' 403 ', exchange(server, headers(server, extra=extra) + body()).split(b'\r\n')[0])
            request = headers(server).replace(f'Origin: http://127.0.0.1:{server.server_port}'.encode(), b'Origin: null')
            self.assertIn(b' 403 ', exchange(server, request + body()).split(b'\r\n')[0])
            self.assertIn(b' 201 ', exchange(server, headers(server) + body()).split(b'\r\n')[0])

    def test_concurrent_distinct_reports_cannot_exceed_file_quota(self):
        with server_fixture(max_files=1) as (server, config):
            barrier = threading.Barrier(3)
            results = []
            def post(index):
                data = body().replace(b'test', f'test{index}'.encode())
                barrier.wait()
                results.append(exchange(server, headers(server, length=len(data)) + data).split(b'\r\n')[0])
            threads = [threading.Thread(target=post, args=(index,)) for index in range(2)]
            for thread in threads:
                thread.start()
            barrier.wait()
            for thread in threads:
                thread.join(2)
                self.assertFalse(thread.is_alive())
            self.assertEqual(sum(b' 201 ' in row for row in results), 1)
            self.assertEqual(sum(b' 507 ' in row for row in results), 1)
            self.assertEqual(len(list(config.directory.glob('*.log'))), 1)

    def test_forwarded_headers_do_not_bypass_direct_peer_rate(self):
        with server_fixture(per_ip=2) as (server, _):
            for index, expected in enumerate((201, 201, 429)):
                extra = f'X-Forwarded-For: 192.0.2.{index}\r\nForwarded: for=192.0.2.{index}\r\n'.encode()
                self.assertIn(f' {expected} '.encode(), exchange(server, headers(server, extra=extra) + body()).split(b'\r\n')[0])

    def test_disabled_endpoint_has_no_storage_or_upload_configuration(self):
        with server_fixture(enabled=False) as (server, config):
            self.assertIn(b' 404 ', exchange(server, headers(server) + body()).split(b'\r\n')[0])
            result = exchange(server, b'GET /api/runtime-config HTTP/1.0\r\n\r\n')
            self.assertNotIn(b'crashReports', result)
            self.assertFalse(config.directory.exists())

    def test_oversized_request_line_does_not_throw_from_logging(self):
        with server_fixture() as (server, _):
            result = exchange(server, b'POST /' + b'x' * 65536 + b' HTTP/1.1\r\n\r\n')
            wait_for(lambda: server._request_slots._value == server.max_request_threads)
            self.assertEqual(server.errors, [])
            self.assertIn(b' 414 ', result.split(b'\r\n')[0])


if __name__ == '__main__':
    unittest.main()
