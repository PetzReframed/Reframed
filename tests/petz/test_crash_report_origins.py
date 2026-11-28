"""Reports from a game elsewhere: the installed desktop game, whose local forwarder (desktop/src/reports.rs) sends with
this server's own origin, and a game page of another origin (PETZ_CRASH_REPORTS_ALLOWED_ORIGINS), both of which first ask
for the server's report settings (GET /api/crash-reports, web/shared/browser-report-server.js). Real HTTP sockets; no game
binary runs."""
import http.client
import json
import unittest

from tests.petz.test_crash_report_security import body, server_fixture


def request(server, method, path, headers=None, data=None):
    connection = http.client.HTTPConnection('127.0.0.1', server.server_port, timeout=5)
    try:
        connection.request(method, path, body=data, headers=headers or {})
        response = connection.getresponse()
        return response.status, response.headers, response.read()
    finally:
        connection.close()


class CrashReportOriginTests(unittest.TestCase):
    def test_settings_are_answered_as_the_runtime_configuration_says_them_and_404_while_off(self):
        with server_fixture() as (server, config):
            status, headers, data = request(server, 'GET', '/api/crash-reports')
            self.assertEqual(status, 200)
            settings = json.loads(data)
            self.assertEqual(settings, json.loads(request(server, 'GET', '/api/runtime-config')[2])['crashReports'])
            self.assertEqual((settings['enabled'], settings['maxBytes'], settings['maxRequestBytes'], settings['screenshotEnabled']),
                             (True, config.max_bytes, config.max_request_bytes, True))
            self.assertEqual(headers['Cache-Control'], 'no-store')
            self.assertNotIn('Access-Control-Allow-Origin', headers)
            self.assertEqual(request(server, 'GET', '/api/crash-reports?x=1')[0], 400)
        with server_fixture(enabled=False) as (server, _):
            self.assertEqual(request(server, 'GET', '/api/crash-reports')[0], 404)

    def test_a_desktop_game_report_names_this_server_as_its_origin_and_keeps_its_own_build(self):
        # As the forwarder sends it: the selected origin, this server's own, without Sec-Fetch-Site or cookies.
        with server_fixture() as (server, config):
            origin = f'http://127.0.0.1:{server.server_port}'
            report = 'Petz 5 Reframed error report\nCode: RF-1234ABCD\nError: Error: desktop\nBuild: desktop-release-build\n'
            status, _, data = request(server, 'POST', '/api/crash-reports', {'Origin': origin, 'Content-Type': 'application/json', 'Accept': 'application/json'},
                                      json.dumps({'code': 'RF-1234ABCD', 'report': report}))
            self.assertEqual(status, 201, data)
            stored = (config.directory / (json.loads(data)['id'] + '.log')).read_text(encoding='utf-8')
            self.assertTrue(stored.startswith(report))
            self.assertRegex(stored, r'\nServer build: [0-9a-f]{20}\n$')

    def test_a_page_of_a_listed_origin_may_read_the_settings_and_send_across_origins(self):
        game = 'https://game.example'
        with server_fixture(allowed_origins=(game,)) as (server, config):
            cross = {'Origin': game, 'Sec-Fetch-Site': 'cross-site'}
            preflight = {**cross, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type'}
            status, headers, _ = request(server, 'OPTIONS', '/api/crash-reports', preflight)
            self.assertEqual((status, headers['Access-Control-Allow-Origin'], headers['Access-Control-Allow-Methods'], headers['Access-Control-Allow-Headers']),
                             (204, game, 'POST', 'Content-Type'))
            self.assertIn('Origin', headers['Vary'])
            self.assertNotIn('Access-Control-Allow-Credentials', headers)
            status, headers, data = request(server, 'GET', '/api/crash-reports', cross)
            self.assertEqual((status, headers['Access-Control-Allow-Origin'], json.loads(data)['enabled']), (200, game, True))
            self.assertIn('Origin', headers['Vary'])
            status, headers, data = request(server, 'POST', '/api/crash-reports', {**cross, 'Content-Type': 'application/json'}, body())
            self.assertEqual((status, headers['Access-Control-Allow-Origin']), (201, game), data)
            # A refusal reaches that page too, so it can say why.
            status, headers, _ = request(server, 'POST', '/api/crash-reports', {**cross, 'Content-Type': 'application/json'}, b'{}')
            self.assertEqual((status, headers['Access-Control-Allow-Origin']), (400, game))
            for method, path, extra, data in [
                    ('POST', '/api/crash-reports', {'Origin': 'https://other.example', 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json'}, body()),
                    ('POST', '/api/crash-reports', {**cross, 'Content-Type': 'application/json', 'Cookie': 'session=fixture'}, body()),
                    ('OPTIONS', '/api/crash-reports', {**preflight, 'Origin': 'https://other.example'}, None),
                    ('OPTIONS', '/api/crash-reports', {**preflight, 'Access-Control-Request-Headers': 'Authorization'}, None),
                    ('OPTIONS', '/api/crash-reports', {**preflight, 'Access-Control-Request-Method': 'DELETE'}, None),
                    ('GET', '/api/crash-reports', {'Origin': 'https://other.example', 'Sec-Fetch-Site': 'cross-site'}, None),
                    ('GET', '/api/runtime-config', cross, None)]:
                with self.subTest(method=method, path=path, extra=extra):
                    status, headers, _ = request(server, method, path, extra, data)
                    self.assertNotIn('Access-Control-Allow-Origin', headers)
                    if method != 'GET':
                        self.assertGreaterEqual(status, 400)
            self.assertEqual(len(list(config.directory.glob('*.log'))), 1)
        # Without listed origins, a page of another origin is refused as before and nothing is stored.
        with server_fixture() as (server, config):
            status, headers, _ = request(server, 'POST', '/api/crash-reports', {'Origin': game, 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json'}, body())
            self.assertEqual(status, 403)
            self.assertNotIn('Access-Control-Allow-Origin', headers)
            self.assertEqual(request(server, 'OPTIONS', '/api/crash-reports', {'Origin': game, 'Access-Control-Request-Method': 'POST'})[0], 403)
            self.assertFalse(config.directory.exists())


if __name__ == '__main__':
    unittest.main()
