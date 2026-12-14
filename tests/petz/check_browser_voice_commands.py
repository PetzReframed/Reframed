"""Voice commands end to end in Chromium (Edge) with a fake microphone.

The browser's fake capture device plays a generated fixture
(tests/petz/fixtures/voice, see provenance.json) in a loop. The check covers the off
state (no voice module, no getUserMedia, nothing fetched from /voice/), Options >
Voice Commands..., the pinned engine from resources/petz/voice (python -m
tools.petz.fetch_voice_engine), the word ids reaching the game worker's native voice
hook, Mic Off and Disable, with either speech engine (--engine vosk|moonshine,
chosen in the panel). The goal side is covered with saved pets by
tests/petz/native-voice-recognition-original.test.mjs.

With Vosk it also covers the Voice Commands Engine as the browser keeps it
(web/shared/browser-voice-engine-store.js): from an empty store every listed file is
fetched once, with the download said in the panel; a second session with voice
commands left on fetches nothing and hears the same words; File > File Manager
shows the engine with its size; from the Welcome page's Files button Delete
empties the store and turns voice commands off; a session with voice commands
off fetches nothing; turned on again the engine is downloaded again and Delete
from the game's File menu removes it. Isolated browser profile and an ephemeral
server.
"""
import argparse
import json
import re
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from server.petz.voice_engine import DICTIONARY_TABLE, VOICE_ROOT, kept_files, voice_engine_available, vosk_engine_available
from tests.petz.check_browser_native_options import start, menu
from tests.petz.native_application_context import native

ROOT = Path(__file__).parents[2]
FIXTURE = ROOT / 'tests' / 'petz' / 'fixtures' / 'voice' / 'sit-down.wav'
COUNT_MIC = "(()=>{window.__voiceMic=0;const d=navigator.mediaDevices;if(!d)return;const g=d.getUserMedia.bind(d);d.getUserMedia=c=>{window.__voiceMic++;return g(c);};})()"
# Every text the Voice Commands panel's status line shows, so that a short-lived one (the download) is not missed.
WATCH_STATUS = """(()=>{window.__voiceStatus=[];new MutationObserver(()=>{const e=document.querySelector('[data-browser-options=voice] [role=status]'),t=e?.textContent;if(t&&window.__voiceStatus.at(-1)!==t)window.__voiceStatus.push(t);}).observe(document,{subtree:true,childList:true,characterData:true});})()"""
VOICE = "async R=>({installed:Boolean(R.owners.world.nativeVoiceRecognition),snapshot:await R.voiceOptions.snapshot()})"
KEPT = "async()=>{if(!await caches.has('petz-voice-engine-v1'))return null;const c=await caches.open('petz-voice-engine-v1');return(await c.keys()).map(r=>new URL(r.url).pathname).sort();}"
LOCAL = '[data-browser-options="local-files"]'
ENGINE_ROW = """s=>{const w=document.querySelector(s+' [role=dialog]'),r=w.querySelector('[data-local-files-list] [data-local-files-row]'),b=n=>[...w.querySelectorAll('[data-local-files-toolbar] button')].find(x=>x.textContent===n);
 return{folder:w.querySelector('[data-local-files-folder=voice]')?.textContent??null,chosen:w.querySelector('[data-local-files-folder][aria-selected=true]')?.dataset.localFilesFolder,row:r?[...r.querySelectorAll('[data-column]')].map(c=>c.textContent):null,status:r?.dataset.status??null,
  usage:w.querySelector('[data-local-files-usage]').textContent,note:w.querySelector('[data-local-files-note]')?.textContent??null,canDelete:!b('Delete').disabled,canRename:!b('Rename').disabled,canDownload:!b('Download').disabled,message:w.querySelector('[data-local-files-status]').textContent};}"""


# Paths the ephemeral server answered: the recognizer worker fetches the engine's
# files itself, so the page's resource timing does not list them.
REQUESTS = []
DICTIONARY = '/voice/dictionary/' + DICTIONARY_TABLE
LISTED = sorted('/voice/' + name for name in kept_files())
SIZE = f"{sum(size for size, _ in kept_files().values()) / 1048576:.1f} MB"


ENGINE_LABELS = {'vosk': 'Vosk (Game Words Only)', 'moonshine': 'Moonshine (Any Speech)'}


def voice_requests(since=0):
    return sorted(path for path in REQUESTS[since:] if path.startswith('/voice/'))


def open_voice(page):
    menu(page, '^Voice Commands')
    panel = page.locator('[data-browser-options="voice"]')
    panel.wait_for(state='visible', timeout=60000)
    return panel


def ready(poll):
    poll("()=>[...document.querySelectorAll('[data-browser-options=voice] button')].find(b=>b.textContent==='Mic On')?.disabled===false", timeout=180)


def hear(page, panel, poll, state, expect, result=None):
    """Mic On until the looped clip reached the game as the expected word; the microphone is left on."""
    panel.get_by_role('button', name='Mic On', exact=True).click()
    poll("()=>/Heard /.test(document.querySelector('[data-browser-options=voice]').textContent)", timeout=120)
    sit = -2 if expect == 'general' else next(w['id'] for w in state['snapshot']['words'] if w['text'] == expect)
    if result is not None:
        result['heard'] = panel.locator('p').filter(has_text='Heard').inner_text()
        # Transcription time of each looped utterance, as the panel reports it.
        latencies, seen = [], ''
        for _ in range(600):
            if len(latencies) >= 5:
                break
            text = panel.locator('p').filter(has_text='Heard').inner_text()
            if text != seen:
                seen = text
                match = re.search(r'\((\d+\.\d+) s\)$', text)
                if match:
                    latencies.append(float(match.group(1)))
            page.wait_for_timeout(100)
        result['latencySeconds'] = latencies
    # The looped clip reaches the game worker as base-list word ids, one per update.
    for _ in range(600):
        voice = native(page, VOICE)['snapshot']
        if voice['lastWord'] == sit and voice['pending'] == 0:
            return voice['lastWord']
        page.wait_for_timeout(100)
    raise AssertionError(f'sit down never reached the game: {voice}')


def mic_off(panel, poll):
    panel.get_by_role('button', name='Mic Off', exact=True).click()
    poll("()=>/Microphone off/.test(document.querySelector('[data-browser-options=voice]').textContent)")


def engine_row(page, opener):
    """Opens File Manager with opener and chooses the Voice Commands Engine; answers what the window says of it."""
    opener()
    window = page.locator(LOCAL)
    window.wait_for(state='visible', timeout=60000)
    page.wait_for_function("s=>document.querySelector(s+' [data-local-files-folder=voice]')&&!document.querySelector(s+' [data-local-files-list]').textContent.includes('Reading')", arg=LOCAL, timeout=60000)
    window.locator('[data-local-files-folder=voice]').click()
    page.wait_for_function("s=>document.querySelector(s+' [data-local-files-list] [data-local-files-row]')", arg=LOCAL, timeout=30000)
    return window, page.evaluate(ENGINE_ROW, LOCAL)


def file_menu(page):
    page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
    page.get_by_role('menuitem', name='File Manager...', exact=True).click()


def delete_engine(page, window, on):
    """Delete with the window's question; the engine is gone from the row, the store and the usage line."""
    window.get_by_role('button', name='Delete', exact=True).click()
    question = window.locator('[data-local-files-confirm]')
    question.wait_for(state='visible', timeout=10000)
    text = question.inner_text()
    assert f'Delete the Voice Commands Engine ({SIZE})?' in text and ('it will be turned off' in text) == on, text
    question.get_by_role('button', name='Delete', exact=True).click()
    page.wait_for_function("s=>/was deleted/.test(document.querySelector(s+' [data-local-files-status]').textContent)", arg=LOCAL, timeout=60000)
    after = page.evaluate(ENGINE_ROW, LOCAL)
    assert after['message'] == f'The Voice Commands Engine was deleted: {SIZE} freed.', after
    assert after['row'][1:] == ['Voice Commands Engine', 'Engine', '', 'Not downloaded'] and after['status'] == 'voice.none' and not after['canDelete'], after
    assert after['folder'] == 'Voice Commands Engine' and 'Voice Commands Engine' not in after['usage'], after
    assert page.evaluate(KEPT) is None, 'the cache is gone'
    assert json.loads(page.evaluate("localStorage.getItem('petz-port.voice')"))['enabled'] is False, 'voice commands are off'
    return question, text


def run(browser, origin, runtime, expect='sit down', engine='vosk', out=None, pregame=None):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, permissions=['microphone'])
    context.add_init_script(COUNT_MIC)
    context.add_init_script(WATCH_STATUS)
    result = {'runtime': runtime, 'engine': engine}
    shot = lambda page, name: page.screenshot(path=str(out / f'voice-commands-{runtime}-{engine}-{name}.png')) if out else None
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        loaded = page.evaluate("()=>performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname).filter(p=>p.includes('voice'))")
        assert loaded == [] and page.evaluate('window.__voiceMic') == 0, loaded
        assert native(page, VOICE)['installed'] is False and voice_requests() == [] and page.evaluate(KEPT) is None, REQUESTS
        result['offState'] = 'no voice module, no microphone request, no game hook, nothing fetched from /voice/, no store'
        if engine == 'vosk':
            # File Manager lists the engine as not downloaded, with nothing to delete.
            window, row = engine_row(page, lambda: file_menu(page))
            assert row['folder'] == 'Voice Commands Engine' and row['chosen'] == 'voice', row
            assert row['row'][1:] == ['Voice Commands Engine', 'Engine', '', 'Not downloaded'] and row['status'] == 'voice.none', row
            assert not row['canDelete'] and not row['canRename'] and not row['canDownload'] and 'downloaded the first time' in row['note'], row
            assert 'Voice Commands Engine' not in row['usage'] and voice_requests() == [], (row, REQUESTS)
            shot(page, 'local-files-empty')
            window.get_by_role('button', name='Close window', exact=True).click()
            window.wait_for(state='hidden', timeout=30000)
        panel = open_voice(page)
        assert page.evaluate('window.__voiceMic') == 0, 'opening the panel must not open the microphone'
        assert voice_requests() == [], 'opening the panel fetches no engine file'
        panel.get_by_label(ENGINE_LABELS[engine]).check()
        panel.get_by_label('Enable Voice Commands').check()
        panel.get_by_role('button', name='Mic On', exact=True).wait_for(timeout=10000)
        ready(poll)
        assert page.evaluate('window.__voiceMic') == 0, 'enabling must not open the microphone'
        state = native(page, VOICE)
        assert state['installed'] and len(state['snapshot']['words']) == 130, state
        assert panel.get_by_label(ENGINE_LABELS[engine]).is_checked()
        result['dictionary'] = DICTIONARY in REQUESTS
        assert result['dictionary'] == (VOICE_ROOT / 'dictionary' / DICTIONARY_TABLE).is_file(), REQUESTS
        if engine == 'vosk':
            # From an empty store: every listed file fetched once, kept, and the download said in the panel.
            assert voice_requests() == LISTED, voice_requests()
            assert page.evaluate(KEPT) == sorted([*LISTED, '/voice/.complete']), page.evaluate(KEPT)
            statuses = page.evaluate('window.__voiceStatus')
            assert any(s.startswith('Downloading the speech engine (') for s in statuses) and any(s.startswith('Loading the speech engine (') for s in statuses), statuses
            result['firstSession'] = {'fetched': len(LISTED), 'kept': len(LISTED)}
        result['lastWord'] = hear(page, panel, poll, state, expect, result)
        assert page.evaluate('window.__voiceMic') == 1
        if out:
            shot(page, 'heard')
        mic_off(panel, poll)
        if engine != 'vosk':
            panel.get_by_label('Enable Voice Commands').uncheck()
            poll("()=>/Voice commands are off/.test(document.querySelector('[data-browser-options=voice]').textContent)")
            assert native(page, VOICE)['installed'] is False
            assert json.loads(page.evaluate("localStorage.getItem('petz-port.voice')")) == {'version': 1, 'enabled': False, 'engine': engine}
            # Moonshine's own loader fetches its files; of the kept files only the dictionary is in the store.
            assert page.evaluate(KEPT) == (sorted([DICTIONARY, '/voice/.complete']) if result['dictionary'] else None), page.evaluate(KEPT)
            assert not errors, errors
            print(json.dumps({'stage': 'voice-commands-accepted', 'result': result}), flush=True)
            return result
        assert json.loads(page.evaluate("localStorage.getItem('petz-port.voice')")) == {'version': 1, 'enabled': True, 'engine': 'vosk'}
        assert not errors, errors
        page.close()

        # A second session, voice commands left on: the engine starts from the store and nothing is fetched.
        before = len(REQUESTS)
        page, errors, poll, tick = start(context, origin, runtime)
        panel = open_voice(page)
        ready(poll)
        state = native(page, VOICE)
        assert state['installed'] and voice_requests(before) == [], voice_requests(before)
        assert not any(s.startswith('Downloading') for s in page.evaluate('window.__voiceStatus')), page.evaluate('window.__voiceStatus')
        assert hear(page, panel, poll, state, expect) == result['lastWord']
        mic_off(panel, poll)
        panel.get_by_role('button', name='Close window', exact=True).click()
        result['secondSession'] = {'fetched': 0, 'lastWord': result['lastWord']}
        # File Manager shows the engine with its size, in the usage line too; only Delete applies to it.
        window, row = engine_row(page, lambda: file_menu(page))
        assert row['folder'] == 'Voice Commands Engine' and row['row'][1:] == ['Voice Commands Engine', 'Engine', SIZE, 'Downloaded'], row
        assert row['status'] == 'voice.kept' and row['canDelete'] and not row['canRename'] and not row['canDownload'], row
        assert row['usage'].startswith('Yours: 0 files, 0.0 MB of ') and f'Voice Commands Engine: {SIZE}.' in row['usage'], row
        result['localFiles'] = {'folder': row['folder'], 'row': row['row'][1:], 'usage': row['usage']}
        shot(page, 'local-files-downloaded')
        assert not errors, errors
        page.close()

        # The Welcome page's Files button (before Play): Delete empties the store and turns voice commands off.
        before = len(REQUESTS)
        pregame(True)
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        page.wait_for_function("()=>entryModule.applicationSession?.snapshot().phase==='idle'", timeout=60000)
        page.get_by_role('button', name='Run', exact=True).click()
        dialog = page.locator('[role=dialog][data-native-dialog-id="2006"]')
        dialog.wait_for(timeout=300000)
        page.wait_for_timeout(500)
        window, row = engine_row(page, lambda: dialog.locator('button[data-intro-files]').click())
        assert row['row'][1:] == ['Voice Commands Engine', 'Engine', SIZE, 'Downloaded'] and row['canDelete'], row
        question, text = delete_engine(page, window, on=True)
        shot(page, 'welcome-deleted')
        assert voice_requests(before) == [], voice_requests(before)
        window.get_by_role('button', name='Close window', exact=True).click()
        window.wait_for(state='hidden', timeout=30000)
        assert dialog.is_visible() and dialog.get_by_role('button', name='Play', exact=True).is_enabled(), 'the Welcome page is back'
        result['welcomeDelete'] = {'question': text, 'store': None, 'voice': 'off'}
        assert not errors, errors
        page.close()
        pregame(False)

        # Voice commands off: a session fetches nothing and keeps nothing.
        before = len(REQUESTS)
        page, errors, poll, tick = start(context, origin, runtime)
        page.wait_for_timeout(3000)
        assert native(page, VOICE)['installed'] is False and voice_requests(before) == [] and page.evaluate(KEPT) is None, voice_requests(before)
        result['offAfterDelete'] = 'nothing fetched, no store'
        # Turned on again: downloaded again. Delete from the game's File menu, with voice commands on, turns them off.
        panel = open_voice(page)
        panel.get_by_label('Enable Voice Commands').check()
        ready(poll)
        assert voice_requests(before) == LISTED and native(page, VOICE)['installed'] is True, voice_requests(before)
        panel.get_by_role('button', name='Close window', exact=True).click()
        window, row = engine_row(page, lambda: file_menu(page))
        assert row['row'][1:] == ['Voice Commands Engine', 'Engine', SIZE, 'Downloaded'], row
        delete_engine(page, window, on=True)
        assert native(page, VOICE)['installed'] is False, 'the game no longer listens'
        window.get_by_role('button', name='Close window', exact=True).click()
        window.wait_for(state='hidden', timeout=30000)
        panel = open_voice(page)
        poll("()=>/Voice commands are off/.test(document.querySelector('[data-browser-options=voice]').textContent)")
        assert not panel.get_by_label('Enable Voice Commands').is_checked()
        result['gameDelete'] = {'fetchedAgain': len(LISTED), 'store': None, 'voice': 'off'}
        assert not errors, errors
        print(json.dumps({'stage': 'voice-commands-accepted', 'result': result}), flush=True)
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--fixture', type=Path, default=FIXTURE)
    parser.add_argument('--expect', default='sit down', help="vocabulary text the clip should reach the game as, or 'general' for -2")
    parser.add_argument('--engine', choices=['vosk', 'moonshine'], default='vosk')
    parser.add_argument('--out', type=Path, default=ROOT / 'local' / 'voice-accuracy')
    args = parser.parse_args()
    if not (vosk_engine_available() if args.engine == 'vosk' else voice_engine_available()):
        raise SystemExit(f'Voice engine {args.engine} not installed: run python -m tools.petz.fetch_voice_engine')
    args.out.mkdir(parents=True, exist_ok=True)
    store = load_project_assets()
    # One origin (the store belongs to it), two settings: straight into the game, and with the Welcome page first.
    handlers = []
    for skip in (True, False):
        base = handler_for(store, runtime_config={'hidden': [], 'disabled': [], 'skipPregame': skip, 'introAlways': not skip})

        class Handler(base):
            def log_message(self, format, *args):
                REQUESTS.append(self.path)
        handlers.append(Handler)
    server = PetzHTTPServer(('127.0.0.1', 0), handlers[0])

    def pregame(on):
        server.RequestHandlerClass = handlers[1 if on else 0]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=[
                '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
                f'--use-file-for-fake-audio-capture={args.fixture.resolve()}', '--autoplay-policy=no-user-gesture-required'])
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.expect, args.engine, args.out, pregame)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
