"""Real manual crash-report UI/HTTP/storage acceptance, isolated from player data.

Run: .venv\\Scripts\\python.exe -m tests.petz.check_browser_crash_report_upload
Uses the production page, formatter, runtime-config and HTTP upload/store. Only
AudioContext construction is replaced to trigger a controlled startup failure;
no game assets, native actors, user profile, or existing server are used.
"""
import sys
import subprocess
import time
import argparse
from dataclasses import replace
import hashlib
import json
from pathlib import Path
import tempfile
import threading
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.shared.crash_reports import CrashReportConfig
from server.shared.server import PetzHTTPServer, handler_for

ROOT = Path(__file__).resolve().parents[2]
SOURCES = ['web/shared/browser-error-report.js', 'web/petz/native-application-page.js',
           'web/content/ui-en.json', 'server/shared/crash_reports.py', 'server/shared/server.py',
           'server/shared/runtime_config.py', 'tests/petz/check_browser_crash_report_upload.py']


def pins():
    paths=list((ROOT/'web').rglob('*.js'))+list((ROOT/'web/content').rglob('*.json'))+list((ROOT/'server').rglob('*.py'))+list((ROOT/'tests').rglob('*.py'))
    return {str(path.relative_to(ROOT)):hashlib.sha256(path.read_bytes()).hexdigest() for path in sorted(set(paths))}


def assert_crash_modal(page,out):
 panel=page.locator('dialog.petz-crash-dialog');assert panel.is_visible();assert panel.evaluate("e=>e.matches(':modal')")
 rows=[]
 for width,height in [(390,844),(844,390),(1200,900)]:
  page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(100)
  # The popup places itself again at the window's resize event, which a browser can deliver some time after the resize.
  try:page.wait_for_function("([w,h])=>{const r=document.querySelector('dialog.petz-crash-dialog').getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=w+1&&r.bottom<=h+1;}",arg=[width,height],timeout=5000)
  except Exception:pass  # the assertion below reports where it is
  row=panel.evaluate("e=>{const r=e.getBoundingClientRect();return{rect:[r.left,r.top,r.right,r.bottom],font:getComputedStyle(e).fontSize,overflow:[e.scrollWidth,e.clientWidth],buttons:[...e.querySelectorAll('button')].filter(b=>!b.hidden).map(b=>({text:b.textContent,height:b.getBoundingClientRect().height}))};}")
  left,top,right,bottom=row['rect'];assert left>=0 and top>=0 and right<=width+1 and bottom<=height+1,row
  if width<=1055:
   assert float(row['font'][:-2])>=16 and all(b['height']>=44 for b in row['buttons']),row
   row['captionPaddingRight']=panel.locator('.nd-caption').evaluate("e=>parseFloat(getComputedStyle(e).paddingRight)")
   assert row['captionPaddingRight']<48,row
   row['hoveredActions']=[]
   for button in panel.locator('.petz-crash-actions button').all():
    if not button.is_visible():continue
    button.hover()
    hovered=button.evaluate("e=>({text:e.textContent,height:e.getBoundingClientRect().height,hover:e.matches(':hover')})")
    row['hoveredActions'].append(hovered)
    assert hovered['hover'] and hovered['height']>=44,row
  else:assert float(row['font'][:-2])==11,row
  assert panel.evaluate("e=>e.classList.contains('nd-window')&&e.classList.contains('nd-frame3')&&e.querySelector('.nd-caption')!==null&&e.querySelector('.nd-close')===null&&[...e.querySelectorAll('.petz-crash-actions button')].every(b=>b.classList.contains('nd-push'))"),row
  assert row['overflow'][0]<=row['overflow'][1]+1,row
  page.screenshot(path=str(out/f'modal-{width}x{height}.png'));rows.append(row)
 inputs=panel.locator('input[type=checkbox]');assert all(not item.is_checked() for item in inputs.all()),'attachments must default off'
 assert panel.get_by_role('button',name='Close report',exact=True).count()==0
 assert panel.locator('.nd-close').count()==0
 assert page.get_by_role('button',name='View error report',exact=True).count()==0
 assert page.get_by_role('button',name='Close game',exact=True).count()==0
 assert panel.get_by_role('button',name='Reload game',exact=True).is_enabled()
 page.keyboard.press('Escape');assert panel.is_visible(),'fatal report must retain recovery controls'
 return rows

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
              const {mountNativeApplicationPage}=await import('/petz/native-application-page.js');
              window.AudioContext=class{constructor(){throw Object.assign(Error('Controlled crash acceptance'),{nativeCode:5,cause:Error('Controlled cause')});}};
              window.crashTestPage=mountNativeApplicationPage(document.body,{uiConfiguration:configuration});
              return {configuration,isolated:crossOriginIsolated};
            }''')
            assert result['isolated'] is True
            page.get_by_role('button', name='Run', exact=True).click()
            page.get_by_role('button', name='Copy error report', exact=True).wait_for(state='visible')
            assert page.evaluate('window.crashTestPage.snapshot().phase') == 'failed'
            layout=assert_crash_modal(page,output)
            page.get_by_text('Error details', exact=True).click()
            report = page.get_by_role('textbox', name='Error report', exact=True).input_value()
            assert report.startswith('Petz 5 Reframed error report\nCode: RF-')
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
                folder = 'shared' if (ROOT / 'web' / 'shared' / source).is_file() else 'petz'
                served = context.request.get(f'{origin}/{folder}/{source}')
                assert served.status == 200
                assert hashlib.sha256(served.body()).hexdigest() == hashlib.sha256((ROOT / 'web' / folder / source).read_bytes()).hexdigest()
            page.screenshot(path=str(output / 'failure-panel.png'), full_page=True)
            evidence = {'status': 'passed', 'layout':layout, 'bodyRoot':True, 'enabled': enabled, 'controlledFailure': 'AudioContext constructor before game loading',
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
    parser.add_argument('--child',action='store_true',help=argparse.SUPPRESS)
    args = parser.parse_args()
    output = args.out.resolve()
    if not args.child:
        # Watchdog: the check itself runs as a child process, killed with its browsers if it hangs.
        assert not output.exists(),'Fresh output required; preserve previous evidence'
        output.mkdir(parents=True)
        (output/'checker.py').write_bytes(Path(__file__).read_bytes())
        begun=time.monotonic();timed=False
        with (output/'run.log').open('w',encoding='utf8') as log:
            child=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),*sys.argv[1:],'--child'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT)
            print(json.dumps({'pid':child.pid,'out':str(output)}),flush=True)
            try:code=child.wait(timeout=300)
            except subprocess.TimeoutExpired:
                timed=True;subprocess.run(['taskkill','/PID',str(child.pid),'/T','/F'],capture_output=True);code=child.wait(timeout=30)
        terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-begun}
        (output/'terminal.json').write_text(json.dumps(terminal,indent=2),encoding='utf8');print(json.dumps(terminal));raise SystemExit(code or int(timed))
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
