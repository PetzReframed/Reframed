"""Actual WebKit MAIN boot and touch-tap menus; no physical Safari or drag claim.

Skipped unless --launch-webkit is given (or the launch guard's switches PETZ_CHECK_WEBKIT=1 / PETZ_CHECK_GPU=1 are set;
tests/shared/browser_launch_guard.py refuses a WebKit launch without one). Playwright's Windows WebKit draws WebGL through ANGLE on Direct3D 11, on the
machine's real graphics card: the launcher passes --disable-accelerated-compositing and has no switch that turns WebGL
off or selects a software renderer, and the game asks for a WebGL2 context at every start. On a machine whose GPU must
not be used the browser is therefore not started at all (petz/testing/startup-and-loading.md, "Mobile WebKit check"). What an iPhone's browser
lacks or does differently is covered instead by tests/petz/browser-capabilities.test.mjs and
tests/petz/check_browser_capabilities.py (Chromium with capabilities removed).

With --base-url the check boots the existing production image using the iPhone 13 profile and compares native
cursor allocations against the committed game's cursor assets. Without --base-url it first opens /petz/diagnostics.html:
when that build lacks something the game
requires (the Windows build has no Web Audio) it stops there and names what is missing, instead of failing somewhere
inside the game's start.
"""
import argparse,hashlib,json,re,threading,time,traceback
from pathlib import Path
from server.petz.import_assets import load_project_assets
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]

def observe_game_documents(page, evidence):
    """An init script runs once per new document, including a cached reload.

    The binding records loads outside the page. A same-document hash/history
    change never runs an init script. An iframe gets its own script and frame.
    """
    documents = evidence['gameDocuments'] = []

    def opened(source, url):
        if source['frame'] == page.main_frame and url != 'about:blank':
            documents.append(url)

    page.expose_binding('recordPetzGameDocument', opened)
    page.add_init_script('if (window === window.top) window.petzGameDocumentRecorded = window.recordPetzGameDocument(location.href);')

    def verify():
        # Wait for this document's message to reach Python before checking.
        page.evaluate('() => window.petzGameDocumentRecorded.then(() => true)')
        if len(documents) != 1:
            raise AssertionError(f'Expected one uninterrupted game document, observed {documents!r}')
    return verify

def phone_input_profile(page):
    """The cursor uses pointer media queries. A real tap exercises input separately."""
    profile = page.evaluate("""() => ({
      coarse: matchMedia('(any-pointer: coarse)').matches,
      fine: matchMedia('(any-pointer: fine)').matches, touches: navigator.maxTouchPoints,
      userAgent: navigator.userAgent
    })""")
    assert profile['coarse'] and not profile['fine'], profile
    return profile


def run_hosted(browser, device, origin, out, manifest, *, force_main=False):
    """Exercise the shipped page. Observe browser allocations without substituting game assets."""
    from playwright.sync_api import expect
    from deploy.check_browser import failure_snapshot, request_start, wait_for_licence
    from server.petz.cursor import CURSOR_FRAME_IDS

    frames = manifest['frames']
    assert len(frames) == len(CURSOR_FRAME_IDS) == 98
    original_pngs = {row['pngSha256'] for row in frames}
    context = browser.new_context(**{k: v for k, v in device.items() if k != 'default_browser_type'})
    errors = []
    evidence = {'engine': 'webkit', 'version': browser.version, 'device': 'iPhone 13',
                'requestedRuntime': 'main' if force_main else 'auto', 'errors': errors}
    try:
        # Native startup decodes its embedded cursor PNGs into blob URLs. They
        # never appear as server requests. Match their original bytes so other
        # image/png allocations can continue to use the same platform API.
        context.add_init_script("""(() => {
          const create = URL.createObjectURL, digests = [];
          const hash = async blob => Array.from(new Uint8Array(await crypto.subtle.digest(
            'SHA-256', await blob.arrayBuffer())), x => x.toString(16).padStart(2,'0')).join('');
          URL.createObjectURL = function(blob) {
            const url = create.call(this, blob);
            if (blob.type === 'image/png') {
              digests.push(hash(blob));
            }
            return url;
          };
          window.readPngAllocations = () => Promise.all(digests);
        })();""")
        page = context.new_page()
        verify_document = observe_game_documents(page, evidence)
        notice = page.locator('[data-saved-data-note]')
        page.add_locator_handler(notice, lambda: notice.get_by_role('button', name='OK', exact=True).tap())
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('crash', lambda _: errors.append('WebKit page crashed'))
        config = context.request.get(origin + '/api/runtime-config')
        assert config.ok and config.json().get('buildId'), 'Missing production build ID'
        evidence['buildId'] = config.json()['buildId']
        game_url = origin + '/petz/' + ('?runtime=main' if force_main else '')
        page.goto(game_url, wait_until='domcontentloaded')
        assert page.url == game_url, page.url
        verify_document()
        evidence['input'] = phone_input_profile(page)
        page.evaluate("""async () => {
          const script = document.querySelector('script[type=module][src]');
          window.entryModule = await import(script.src);
        }""")
        state_expr = 'entryModule.applicationSession.snapshot()'
        # A start under phone emulation on a shared runner has taken about two minutes; the time is recorded.
        started = time.monotonic()
        deadline = started + 200
        tapped_start = False
        while time.monotonic() < deadline:
            state = page.evaluate(state_expr)
            assert not errors and not state.get('error') and state['phase'] != 'failed', (state, errors)
            if state['phase'] == 'awaiting-audio' and not tapped_start:
                evidence['startAction'] = request_start(page, touch=True)
                tapped_start = True
            if state['phase'] == 'playing' and state['application']['tick'] >= 20:
                evidence['startupSeconds'] = round(time.monotonic() - started, 1)
                break
            page.wait_for_timeout(100)
        else:
            raise AssertionError(f"WebKit startup timed out after {round(time.monotonic() - started)} s at {state['phase']}")

        runtime = page.evaluate("entryModule.applicationSession.runtime.runtime ?? 'main'")
        expected = 'main' if force_main else page.evaluate("petzBrowserCapabilities.probe(window).runtime")
        evidence['runtime'] = runtime
        assert runtime == expected, (runtime, expected)
        canvas = page.locator('[data-native-window-class]:has(> [role=menubar]) > div > canvas:visible')
        client = canvas.locator('..')
        client.tap()
        expect(client).to_have_attribute('style', re.compile(r'\bcursor:\s*default\b'))
        expect(canvas).to_have_css('cursor', 'default')
        page.locator('[role=menubar] [data-ui-control="menu.help"]:visible').tap()
        page.locator('[role=menubar] [data-ui-command="61311"]:visible').tap()
        licence = page.locator('[data-licence=true]')
        wait_for_licence(licence)
        licence.get_by_role('button', name='OK', exact=True).tap()
        licence.wait_for(state='detached')
        tick = page.evaluate(state_expr)['application']['tick']
        page.wait_for_function('tick => entryModule.applicationSession.snapshot().application.tick >= tick + 10',
                               arg=tick, timeout=20000)
        digests = page.evaluate('readPngAllocations()')
        verify_document()
        evidence.update(originalCursorPageAllocations=sum(h in original_pngs for h in digests),
                        pngAllocations=len(digests), tickAfterTouch=page.evaluate(state_expr)['application']['tick'])
        assert not original_pngs.intersection(digests) and not errors, evidence
        evidence['status'] = 'passed'
        return runtime
    except Exception:
        evidence.update(status='failed', error=traceback.format_exc())
        if 'page' in locals() and not page.is_closed():
            try:
                evidence['failureSnapshot'] = failure_snapshot(page)
                evidence['startControl'] = page.locator('button[data-ui-control="toolbar.start"]').evaluate_all(
                    """buttons => buttons.map(b => ({text: b.textContent, hidden: b.hidden, disabled: b.disabled,
                        visibility: getComputedStyle(b).visibility, hasLayout: b.getClientRects().length > 0}))""")
            except Exception as diagnostic_error:
                evidence['diagnosticError'] = str(diagnostic_error)
        raise
    finally:
        summary = json.dumps(evidence, indent=2)
        path = 'evidence-main.json' if force_main else 'evidence.json'
        (out / path).write_text(summary, encoding='utf-8')
        print(summary, flush=True)
        context.close()

def original_cursor_rows(assets):
    rows = []
    for frame in (20, 21, 22):
        record = assets._frame(frame)
        rgba = b''.join(b'\0\0\0\0' if i is None else b'\xff'*4 if i else b'\0\0\0\xff' for i in record['indices'])
        rows.append(dict(frame=frame, group=1000+frame, hotspot=[record['hotspotX'], record['hotspotY']],
                         rgba=hashlib.sha256(rgba).hexdigest()))
    return rows


def served_cursor_packet(request, origin, original):
    """Read just the cursor entry and, for packed image strings, the verified shared string table."""
    import base64

    base = origin + '/api/native-application/'
    response = request.get(base + 'manifest.json')
    assert response.ok, response.status
    package = response.json()
    assert package['format'] in ('petz-native-application-v1', 'petz-native-application-v2')

    def packet(row):
        digest = row['sha256']
        assert re.fullmatch('[0-9a-f]{64}', digest) and row['file'] == digest + '.json', row
        res = request.get(base + row['file'])
        assert res.ok, (row['file'], res.status)
        data = res.body()
        assert len(data) == row['size'] and hashlib.sha256(data).hexdigest() == digest, row
        return json.loads(data)

    entry, = (row for row in package['entries'] if row['key'] == 'cursor')
    cursor = packet(entry)
    assert cursor['manifest'] == original, 'deployed cursor manifest differs from the original'
    images = cursor['images']
    assert set(images) == {str(row['frame']) for row in original['frames']}
    strings = None
    for row in original['frames']:
        key = str(row['frame'])
        encoded = images[key]
        if isinstance(encoded, dict):
            assert set(encoded) == {'$nativeString'}, encoded
            if strings is None:
                strings = packet(package['strings'])
            encoded = strings[encoded['$nativeString']]
            images[key] = encoded
        assert hashlib.sha256(base64.b64decode(encoded, validate=True)).hexdigest() == row['pngSha256'], key
    return cursor


def original_cursor_animation(browser, origin, out, assets, manifest):
    """Select already materialized frames on the shipped fine-pointer WebKit client."""
    from deploy.check_browser import request_start

    context = browser.new_context()
    try:
        served_cursor_packet(context.request, origin, manifest)
        page = context.new_page()
        notice = page.locator('[data-saved-data-note]')
        page.add_locator_handler(notice, lambda: notice.get_by_role('button', name='OK', exact=True).click())
        game_url = origin + '/petz/?runtime=main'
        page.goto(game_url, wait_until='domcontentloaded')
        assert page.url == game_url, page.url
        page.evaluate("""async () => {
          window.entryModule = await import(document.querySelector('script[type=module][src]').src);
        }""")
        state = 'entryModule.applicationSession.snapshot().phase'
        page.wait_for_function(f"() => ['playing','failed','awaiting-audio'].includes({state})", timeout=120000)
        if page.evaluate(state) == 'awaiting-audio':
            request_start(page)
        page.wait_for_function(f"() => ['playing','failed'].includes({state})", timeout=120000)
        assert page.evaluate(state) == 'playing', page.evaluate('entryModule.applicationSession.snapshot()')
        rows = page.evaluate(r"""async () => {
          if(!matchMedia('(any-pointer: fine)').matches)throw Error('A fine pointer is required');
          const {world,windows}=entryModule.applicationSession.runtime.owners;
          const main=world.getShlGlobals(),target=windows.clientElement(main.field540);
          const canvas=document.createElement('canvas');canvas.width=canvas.height=32;
          const ctx=canvas.getContext('2d'),rows=[];
          for(const frame of [20,21,22]){
            const r=world.loadOriginalCursorResource(null,1000+frame);
            world.setCursorWindowClass(null,main,r);
            const css=getComputedStyle(target).cursor;
            if(!r.image||r.image.naturalWidth!==32||r.image.naturalHeight!==32||
               !css.includes(r.url)||!new RegExp(`\\s+${r.hotspotX}\\s+${r.hotspotY}\\s*,\\s*auto\\s*$`).test(css))throw Error('Missing cursor image or hotspot on frame '+frame);
            ctx.clearRect(0,0,32,32);ctx.drawImage(r.image,0,0);
            const hash=await crypto.subtle.digest('SHA-256',ctx.getImageData(0,0,32,32).data);
            rows.push({frame,group:r.groupId,hotspot:[r.hotspotX,r.hotspotY],
              rgba:Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('')});
          }
          return rows;
        }""")
        expected = original_cursor_rows(assets)
        assert rows == expected and len({row['rgba'] for row in rows}) > 1, rows
        (out / 'original-cursor-animation.json').write_text(json.dumps(rows, indent=2), encoding='utf-8')
    finally:
        context.close()


def run(browser,origin,out):
 from tests.petz.check_browser_native_options import start
 from tests.petz.check_browser_native_goto import AREA,BUTTON
 from tests.petz.native_application_context import native
 from tests.petz.check_browser_native_family_mode_upgrade import close_game
 from tests.petz.native_manual_close import request_close
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=1);result={'engine':'webkit','runtime':'main','scope':'WebKit mobile emulation; taps only, not physical Safari or continuous touch drag'};page=None
 def save():(out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf-8')
 try:
  page,errors,poll,tick=start(context,origin,'main')
  def tap(locator):locator.wait_for(state='visible');locator.scroll_into_view_if_needed();page.wait_for_timeout(80);r=locator.bounding_box();page.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2)
  def menu(top,item):tap(page.get_by_role('menubar').get_by_role('menuitem',name=top,exact=True));tap(page.get_by_role('menuitem',name=item,exact=True))
  result['startArea']=native(page,AREA);result['initial']=page.evaluate('entryModule.applicationSession.snapshot().application');page.screenshot(path=str(out/'boot.png'))
  a=result['startArea'];point=native(page,BUTTON,['global66aacc' if a=='Adoption Center' else 'global66ab54',0x3c90 if a=='Adoption Center' else 0x3ca4,None]);page.touchscreen.tap(point['x'],point['y']);popup=page.locator('[data-native-track-popup=true]');popup.wait_for(state='visible',timeout=15000);tap(popup.get_by_role('menuitem',name='Family Room',exact=True));until=time.monotonic()+120
  while native(page,AREA)!='Family Room':
   assert time.monotonic()<until;page.wait_for_timeout(100)
  poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20);result['area']=native(page,AREA);page.screenshot(path=str(out/'family-room.png'))
  result['panels']=[]
  for kind,label in [('general','General Options...'),('hosts','Hosts Options...')]:
   menu('Options',label);panel=page.locator('[data-native-dialog-id="128"]') if kind=='general' else page.locator('[data-browser-options="hosts"] [role=dialog]');panel.wait_for(state='visible');page.wait_for_timeout(150);result['panels'].append({'kind':kind,'bounds':panel.bounding_box()});page.screenshot(path=str(out/(kind+'.png')));tap(panel.get_by_role('button',name='Cancel' if kind=='general' else 'Close',exact=True));panel.wait_for(state='detached')
  tap(page.get_by_role('menubar').get_by_role('menuitem',name='Help',exact=True));page.get_by_role('menu').last.wait_for(state='visible');page.screenshot(path=str(out/'help.png'));page.keyboard.press('Escape')
  request_close(page,activate=tap);until=time.monotonic()+150
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   assert time.monotonic()<until
   yes=page.get_by_role('alertdialog').get_by_role('button',name='Yes',exact=True)
   if yes.count() and yes.is_visible():tap(yes)
   page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');result['close']=closed
  assert all(v==0 for v in closed['heap'].values()) and all(v==0 for v in closed['watchers'].values()),closed
  assert closed['stack']=={'frames':0,'bytes':0} and closed['audio']=={'interfaces':0,'comInitializations':0} and closed['mixers']==0,closed
  assert closed['windows']=={'classes':0,'windows':0} and closed['display']=={'windows':0,'leases':0},closed
  assert closed['graphics']['ownedBitmaps']==closed['graphics']['ownedBytes']==0 and all(closed['messages'][k]==0 for k in ('windows','timers','queued')) and not closed['messages']['faulted'] and not closed['messages']['scheduled'] and closed['input']['disposed'],closed
  assert not errors,errors;result['status']='passed'
 except Exception:
  result['status']='failed';result['error']=traceback.format_exc()
  if page is None and context.pages:page=context.pages[0]
  if page:
   try:
    page.screenshot(path=str(out/'failure.png'));result['failureState']=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?String(s.error):null,application:s.application}}")
    if result['failureState']['phase'] in ('playing','stopped'):page.keyboard.press('Escape');result['failureClose']=close_game(page,lambda *a,**k:None)
   except Exception:pass
  raise
 finally:save();context.close()
SKIP='Playwright WebKit was not started: on Windows it draws WebGL on the real GPU and has no software-rendering switch. Pass --launch-webkit (or set PETZ_CHECK_WEBKIT=1) only where the GPU may be used.'
def missing(browser,origin):
 """What this WebKit build lacks of the game's required capabilities, read from the diagnostics page."""
 context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 try:
  page=context.new_page();page.goto(origin+'/petz/diagnostics.html');page.wait_for_selector('#diagnostics-verdict')
  return page.evaluate("()=>({runtime:document.getElementById('diagnostics-verdict').dataset.runtime,required:petzBrowserCapabilities.probe(window).missing.required,report:document.getElementById('diagnostics-report').value})")
 finally:context.close()
def main():
 p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter);p.add_argument('--out',type=Path,default=ROOT/'local/mobile-webkit');p.add_argument('--launch-webkit',action='store_true',help='start Playwright WebKit (it may use the real GPU)');p.add_argument('--base-url',help='exercise the production image already running at this URL');args=p.parse_args();out=args.out;out.mkdir(parents=True,exist_ok=True)
 import os
 if args.launch_webkit:os.environ['PETZ_CHECK_WEBKIT']='1'  # the launch guard reads it at the launch
 if os.environ.get('PETZ_CHECK_WEBKIT')!='1' and os.environ.get('PETZ_CHECK_GPU')!='1':
  if args.base_url:raise SystemExit(SKIP)
  (out/'evidence.json').write_text(json.dumps({'engine':'webkit','status':'skipped','reason':SKIP},indent=2),encoding='utf-8');print('SKIPPED: '+SKIP);return
 from playwright.sync_api import sync_playwright
 if args.base_url:
  from server.petz.cursor import CursorAssets
  assets=CursorAssets(load_project_assets())
  manifest=assets.manifest()
  with sync_playwright() as pw:
   browser=pw.webkit.launch(headless=True)
   try:
    device,origin=pw.devices['iPhone 13'],args.base_url.rstrip('/')
    # Worker allocations belong to another JS realm. Exercise the page-owned
    # cursor loader in a fresh context as well when auto selected a worker.
    if run_hosted(browser,device,origin,out,manifest)=='worker':
     run_hosted(browser,device,origin,out,manifest,force_main=True)
    original_cursor_animation(browser,origin,out,assets,manifest)
   finally:browser.close()
  return
 pins={str(f.relative_to(ROOT)):hashlib.sha256(f.read_bytes()).hexdigest() for f in (ROOT/'web').rglob('*.js')};(out/'pins.json').write_text(json.dumps(pins,indent=2),encoding='utf-8')
 from server.shared.server import handler_for,PetzHTTPServer
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   try:browser=p.webkit.launch(headless=True)
   except Exception:(out/'launch-error.txt').write_text(traceback.format_exc(),encoding='utf-8');raise
   try:
    origin=f'http://127.0.0.1:{server.server_port}';lacking=missing(browser,origin)
    if lacking['runtime']=='none':
     (out/'evidence.json').write_text(json.dumps({'engine':'webkit','status':'unsupported','missing':lacking['required'],'diagnostics':lacking['report']},indent=2),encoding='utf-8')
     raise SystemExit('This WebKit build cannot run the game. Missing: '+', '.join(lacking['required']))
    run(browser,origin,out)
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();changed=[f for f,h in pins.items() if hashlib.sha256((ROOT/f).read_bytes()).hexdigest()!=h];(out/'source-changes.json').write_text(json.dumps(changed),encoding='utf-8');assert not changed,changed
if __name__=='__main__':main()
