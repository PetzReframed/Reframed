"""Real manual crash-report UI/HTTP/storage acceptance, isolated from player data.

Run: .venv\\Scripts\\python.exe -m tests.check_browser_crash_report_upload
Uses the production page, formatter, runtime-config and HTTP upload/store. Only
AudioContext construction is replaced to trigger a controlled startup failure;
no game assets, native actors, user profile, or existing server are used.
"""
import argparse
from dataclasses import replace
import hashlib
import json
from pathlib import Path
import tempfile
import threading
from types import SimpleNamespace

from playwright.sync_api import sync_playwright
from petz.crash_reports import CrashReportConfig
from petz.server import PetzHTTPServer, handler_for

ROOT = Path(__file__).parents[1]
SOURCES = ['web/browser-error-report.js', 'web/native-application-page.js',
           'web/content/ui-en.json', 'petz/crash_reports.py', 'petz/server.py',
           'petz/runtime_config.py', 'tests/check_browser_crash_report_upload.py']


def pins():
    return {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in SOURCES}


def scenario(browser, output, enabled):
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='petz-crash-ui-') as temporary:
        directory = Path(temporary) / 'reports'
        config = replace(CrashReportConfig(), enabled=enabled, directory=directory)
        base = handler_for(SimpleNamespace(breeds={}, scenes={}), runtime_config={'fps': 60, 'frameInterpolation': 'off'}, crash_report_config=config)
        received_headers = []
        class Handler(base):
            def log_message(self, *args):
                pass
            def do_POST(self):
                if self.path == '/api/crash-reports':
                    received_headers.append({key.lower(): value for key, value in self.headers.items()})
                super().do_POST()
            def do_GET(self):
                if self.path == '/__crash_report_fixture':
                    self.send_data(200, b'<!doctype html><meta charset="utf-8"><title>Crash report acceptance</title><div id="game"></div>', 'text/html')
                else:
                    super().do_GET()
        server = PetzHTTPServer(('127.0.0.1', 0), Handler)
        thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .02}, daemon=True)
        thread.start()
        origin = f'http://127.0.0.1:{server.server_port}'
        context = browser.new_context(accept_downloads=True, viewport={'width': 1152, 'height': 1000})
        context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=origin)
        page = context.new_page()
        posts, errors = [], []
        page.on('request', lambda request: posts.append({'body': request.post_data, 'headers': request.headers}) if request.method == 'POST' and request.url == origin + '/api/crash-reports' else None)
        page.on('pageerror', lambda error: errors.append(str(error)))
        try:
            page.goto(origin + '/__crash_report_fixture')
            result = page.evaluate('''async()=>{
              const configuration=await (await fetch('/api/runtime-config')).json();
              const {mountNativeApplicationPage}=await import('/native-application-page.js');
              window.AudioContext=class{constructor(){throw Object.assign(Error('Controlled crash acceptance'),{nativeCode:5,cause:Error('Controlled cause')});}};
              window.crashTestPage=mountNativeApplicationPage(document.getElementById('game'),{uiConfiguration:configuration});
              return {configuration,isolated:crossOriginIsolated};
            }''')
            assert result['isolated'] is True
            page.get_by_role('button', name='Run', exact=True).click()
            page.get_by_role('button', name='Copy error report', exact=True).wait_for(state='visible')
            assert page.evaluate('window.crashTestPage.snapshot().phase') == 'failed'
            page.get_by_text('Error details', exact=True).click()
            report = page.get_by_role('textbox', name='Error report', exact=True).input_value()
            assert report.startswith('Petz5Reframed error report\nCode: RF-')
            for text in ('Controlled crash acceptance', 'Native code: 0x00000005', 'Cause: Controlled cause',
                         'Presentation FPS: 60', 'Configured interpolation: off', 'Action: run', 'userAgent:', 'crossOriginIsolated: true',
                         'Build: ' + result['configuration']['buildId']):
                assert text in report, text
            assert len(report.encode('utf-8')) <= 30000
            assert len(posts) == 0, 'failure panel uploaded without a click'
            page.get_by_role('button', name='Copy error report', exact=True).click()
            page.get_by_text('Copied.', exact=True).wait_for(state='visible')
            copied = page.evaluate('navigator.clipboard.readText()')
            assert copied.replace('\r\n', '\n') == report, 'clipboard text differs beyond platform newline conversion'
            with page.expect_download() as pending:
                page.get_by_role('button', name='Download report (.log)', exact=True).click()
            download = pending.value
            assert download.suggested_filename.startswith('petz-error-RF-') and download.suggested_filename.endswith('.log')
            download.save_as(output / 'download.log')
            assert (output / 'download.log').read_text('utf-8') == report
            send = page.get_by_role('button', name='Send report', exact=True, include_hidden=True)
            receipt = None
            if enabled:
                assert result['configuration']['crashReports']['enabled'] is True
                assert send.is_visible()
                with page.expect_response(lambda response: response.url == origin + '/api/crash-reports' and response.request.method == 'POST') as response:
                    send.click()
                actual = response.value
                assert actual.status == 201, actual.text()
                receipt = actual.json()['id']
                page.get_by_text('Report sent. Reference: ' + receipt, exact=True).wait_for(state='visible')
                assert send.is_disabled()
                assert len(posts) == 1
                envelope = json.loads(posts[0]['body'])
                assert set(envelope) == {'code', 'report'} and envelope['report'] == report
                assert len(received_headers) == 1
                assert 'referer' not in received_headers[0] and 'cookie' not in received_headers[0], received_headers[0]
                assert len(posts[0]['body'].encode('utf-8')) <= 65536
                files = list(directory.glob('*.log'))
                assert len(files) == 1 and files[0].name == receipt + '.log'
                stored = files[0].read_text('utf-8')
                assert stored.startswith(report + '\n\nServer receipt: ' + receipt)
                assert 'Server build: ' + result['configuration']['buildId'] in stored
                (output / 'server-report.log').write_text(stored, encoding='utf-8')
                send.evaluate('(button)=>button.click()')
                assert len(posts) == 1
                # A successful upload leaves both local report actions intact.
                page.get_by_role('button', name='Copy error report', exact=True).click()
                page.get_by_text('Copied.', exact=True).wait_for(state='visible')
                assert page.evaluate('navigator.clipboard.readText()').replace('\r\n', '\n') == report
                assert page.get_by_role('button', name='Download report (.log)', exact=True).is_enabled()
            else:
                assert 'crashReports' not in result['configuration']
                assert send.is_hidden()
                send.evaluate('(button)=>button.click()')
                assert len(posts) == 0 and not directory.exists()
            assert not errors, errors
            for source in ('browser-error-report.js', 'native-application-page.js'):
                served = context.request.get(origin + '/' + source)
                assert served.status == 200
                assert hashlib.sha256(served.body()).hexdigest() == hashlib.sha256((ROOT / 'web' / source).read_bytes()).hexdigest()
            page.screenshot(path=str(output / 'failure-panel.png'), full_page=True)
            evidence = {'status': 'passed', 'enabled': enabled, 'controlledFailure': 'AudioContext constructor before game loading',
                        'runtimeConfig': result['configuration'], 'reportBytes': len(report.encode('utf-8')),
                        'postCount': len(posts), 'serverReceivedHeaders': sorted(received_headers[0]) if received_headers else [], 'receipt': receipt, 'storedLogs': 1 if enabled else 0,
                        'copyMatches': True, 'clipboardNewlines': 'CRLF' if '\r\n' in copied else 'LF', 'downloadMatches': True, 'pageErrors': errors}
            (output / 'evidence.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
            return evidence
        finally:
            context.close()
            server.shutdown()
            server.server_close()
            thread.join(2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=ROOT / 'local' / 'crash-report-acceptance')
    args = parser.parse_args()
    output = args.out.resolve()
    output.mkdir(parents=True, exist_ok=True)
    before = pins()
    (output / 'pins.json').write_text(json.dumps(before, indent=2), encoding='utf-8')
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='msedge', headless=True)
        try:
            results = [scenario(browser, output / name, enabled) for name, enabled in [('enabled', True), ('disabled', False)]]
        finally:
            browser.close()
    assert pins() == before, 'production or fixture sources changed during acceptance'
    (output / 'evidence.json').write_text(json.dumps({'status': 'passed', 'sourcePinsUnchanged': True, 'scenarios': results}, indent=2), encoding='utf-8')
    print('PASS: real enabled manual upload/receipt/storage and disabled UI; Copy/Download preserved; source pins unchanged.')


if __name__ == '__main__':
    main()
