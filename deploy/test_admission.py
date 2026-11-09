"""Asset-free production HTTP admission tests using owned loopback sockets."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler
import socket
import threading
import time
import unittest
from unittest.mock import patch

from deploy.server import GameServer


@contextmanager
def fixture(wait=2):
    release = threading.Event()
    both = threading.Event()
    third = threading.Event()
    lock = threading.Lock()
    state = {'entered': 0, 'active': 0, 'peak': 0, 'accepted': 0}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args): pass
        def do_GET(self):
            with lock:
                state['entered'] += 1
                state['active'] += 1
                state['peak'] = max(state['peak'], state['active'])
                if state['entered'] == 2: both.set()
            try:
                if self.path == '/hold':
                    if not release.wait(5): raise TimeoutError('test release missing')
                self.send_response(200)
                self.send_header('Content-Length', '2')
                self.end_headers()
                self.wfile.write(b'ok')
            finally:
                with lock: state['active'] -= 1

    class Server(GameServer):
        max_request_threads = 2
        admission_timeout = wait
        def process_request(self, request, address):
            state['accepted'] += 1
            if state['accepted'] == 3: third.set()
            super().process_request(request, address)

    server = Server(('127.0.0.1', 0), Handler)
    thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .02}, daemon=True)
    thread.start()
    sockets = []
    def request(path):
        conn = socket.create_connection(server.server_address, timeout=2)
        sockets.append(conn)
        conn.sendall(f'GET {path} HTTP/1.0\r\nHost: localhost\r\n\r\n'.encode())
        return conn
    try:
        yield server, request, release, both, third, state, thread
    finally:
        release.set()
        server.shutdown()
        for conn in sockets: response(conn)
        deadline = time.monotonic() + 2
        while server._request_slots._value != server.max_request_threads and time.monotonic() < deadline:
            time.sleep(.01)
        if server._request_slots._value != server.max_request_threads:
            raise AssertionError('worker slot leaked')
        server.server_close()
        thread.join(2)
        for conn in sockets: conn.close()
        if thread.is_alive(): raise AssertionError('owned server did not stop')


def response(conn):
    conn.settimeout(2)
    chunks = []
    try:
        while data := conn.recv(4096): chunks.append(data)
    except (ConnectionResetError, ConnectionAbortedError): pass
    return b''.join(chunks)


class AdmissionTests(unittest.TestCase):
    def test_burst_waits_without_extra_worker_then_completes(self):
        with fixture() as (server, request, release, both, third, state, thread):
            first, second = request('/hold'), request('/hold')
            self.assertTrue(both.wait(2))
            queued = request('/ready')
            self.assertTrue(third.wait(2))
            queued.settimeout(.1)
            with self.assertRaises(socket.timeout): queued.recv(1)
            self.assertEqual(state['entered'], 2)
            self.assertEqual(state['peak'], 2)
            release.set()
            for conn in (first, second, queued):
                self.assertIn(b' 200 ', response(conn).split(b'\r\n')[0])
            self.assertEqual(state['entered'], 3)
            self.assertLessEqual(state['peak'], 2)

    def test_admission_deadline_does_not_create_waiting_worker(self):
        with fixture(.2) as (server, request, release, both, third, state, thread):
            request('/hold'); request('/hold')
            self.assertTrue(both.wait(2))
            started = time.monotonic()
            queued = request('/ready')
            self.assertTrue(third.wait(2))
            self.assertEqual(response(queued), b'')
            elapsed = time.monotonic() - started
            self.assertGreaterEqual(elapsed, .15)
            self.assertLess(elapsed, 1.5)
            self.assertEqual(state['entered'], 2)

    def test_shutdown_interrupts_admission_wait(self):
        with fixture(10) as (server, request, release, both, third, state, thread):
            request('/hold'); request('/hold')
            self.assertTrue(both.wait(2))
            queued = request('/ready')
            self.assertTrue(third.wait(2))
            started = time.monotonic()
            stopper = threading.Thread(target=server.shutdown, daemon=True)
            stopper.start(); stopper.join(1)
            self.assertFalse(stopper.is_alive())
            self.assertLess(time.monotonic() - started, 1)
            self.assertEqual(response(queued), b'')
            self.assertEqual(state['entered'], 2)

    def test_dispatch_failure_releases_admitted_slot(self):
        server = GameServer(('127.0.0.1', 0), BaseHTTPRequestHandler)
        class Request:
            def settimeout(self, value): self.timeout = value
        request = Request()
        error = RuntimeError('thread start failed')
        try:
            with patch('deploy.server.ThreadingHTTPServer.process_request', side_effect=error):
                with self.assertRaises(RuntimeError) as caught:
                    server.process_request(request, ('127.0.0.1', 1))
            self.assertIs(caught.exception, error)
            self.assertEqual(request.timeout, 10)
            self.assertEqual(server._request_slots._value, server.max_request_threads)
        finally:
            server.server_close()


if __name__ == '__main__': unittest.main()
