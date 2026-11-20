from http.client import HTTPConnection
from pathlib import Path
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import os
os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the tests (server/shared/runtime_config.py)
from deploy.server import GameServer, production_handler
from deploy.test_web_releases import make_image
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import handler_for

from deploy import web_releases as module


def sequence(root):
    archive = root / 'archive'; archive.mkdir()
    reports = archive / 'reports'; reports.mkdir(); (reports / 'keep.log').write_bytes(b'unchanged report')
    images = {}; ids = {}; bodies = {}
    for label in 'ABCD':
        image = root / label
        identifier, _, payload = make_image(image, label)
        images[label], ids[label], bodies[label] = image, identifier, payload
    with patch.object(module.time, 'time_ns', return_value=0):
        for label in 'ABC': module.WebReleases(images[label], archive)
        before = {name: (archive / ids['A'] / name).read_bytes() for name in [*bodies['A'], 'manifest.json']}
        previous_max = max((archive / ids[label]).stat().st_mtime_ns for label in 'ABC')
        module.WebReleases(images['A'], archive)
        if (archive / ids['A']).stat().st_mtime_ns <= previous_max:
            raise AssertionError('Rollback activation did not advance archive ordering')
        releases = module.WebReleases(images['D'], archive)
    return releases, archive, ids, bodies, before


class ActivationTests(unittest.TestCase):
    def test_rollback_counts_as_recent_activation_without_changing_release_bytes(self):
        with tempfile.TemporaryDirectory() as temp:
            releases, archive, ids, bodies, before = sequence(Path(temp))
            self.assertEqual(set(releases.releases), {ids[label] for label in 'DAC'})
            self.assertFalse((archive / ids['B']).exists())
            for name, raw in before.items(): self.assertEqual((archive / ids['A'] / name).read_bytes(), raw)
            self.assertEqual((archive / 'reports/keep.log').read_bytes(), b'unchanged report')

    def test_old_page_can_fetch_rollback_module_after_next_deployment(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); releases, archive, ids, bodies, _ = sequence(root)
            base = handler_for(SimpleNamespace(breeds={}, scenes={}, resource_root=root), root/'audio', root/'textures',
                    font_packet_path=root/'fonts.json', runtime_config={},
                    crash_report_config=CrashReportConfig(enabled=False, directory=root/'reports'))
            server = GameServer(('127.0.0.1', 0), production_handler(base, releases=releases))
            thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval':.01}, daemon=True); thread.start()
            try:
                for label, expected in [('A', 200), ('B', 404), ('C', 200), ('D', 200)]:
                    connection = HTTPConnection('127.0.0.1', server.server_port, timeout=5)
                    try:
                        connection.request('GET', f'/releases/{ids[label]}/worker.js')
                        response = connection.getresponse(); raw = response.read()
                        self.assertEqual(response.status, expected)
                        if expected == 200:
                            self.assertEqual(raw, bodies[label]['worker.js'])
                            self.assertEqual(response.getheader('Cache-Control'), 'public, max-age=31536000, immutable')
                    finally: connection.close()
            finally: server.shutdown(); server.server_close(); thread.join(2)


if __name__ == '__main__': unittest.main()
