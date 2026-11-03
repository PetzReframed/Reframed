"""Voice commands end to end in Chromium (Edge) with a fake microphone.

The browser's fake capture device plays a generated fixture
(tests/fixtures/voice, see provenance.json) in a loop. The check covers the off
state (no voice module, no getUserMedia), Options > Voice Commands..., the
pinned engine from assets/voice (python -m tools.fetch_voice_engine), the word
ids reaching the game worker's native voice hook, Mic Off and Disable, with
either speech engine (--engine vosk|moonshine, chosen in the panel). The goal
side is covered with saved pets by tests/native-voice-recognition-original.test.mjs.
Isolated browser profile and an ephemeral server.
"""
import argparse
import json
import re
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from petz.voice_engine import DICTIONARY_TABLE, VOICE_ROOT, voice_engine_available, vosk_engine_available
from tests.check_browser_native_options import start, menu
from tests.native_application_context import native

ROOT = Path(__file__).parents[1]
FIXTURE = ROOT / 'tests' / 'fixtures' / 'voice' / 'sit-down.wav'
COUNT_MIC = "(()=>{window.__voiceMic=0;const d=navigator.mediaDevices;if(!d)return;const g=d.getUserMedia.bind(d);d.getUserMedia=c=>{window.__voiceMic++;return g(c);};})()"
VOICE = "async R=>({installed:Boolean(R.owners.world.nativeVoiceRecognition),snapshot:await R.voiceOptions.snapshot()})"


# Paths the ephemeral server answered: the recognizer worker fetches the CMU
# dictionary table itself, so the page's resource timing does not list it.
REQUESTS = []
DICTIONARY = '/voice/dictionary/' + DICTIONARY_TABLE


ENGINE_LABELS = {'vosk': 'Vosk (game words only)', 'moonshine': 'Moonshine (any speech)'}


def run(browser, origin, runtime, expect='sit down', engine='vosk'):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, permissions=['microphone'])
    context.add_init_script(COUNT_MIC)
    result = {'runtime': runtime, 'engine': engine}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        loaded = page.evaluate("()=>performance.getEntriesByType('resource').map(e=>new URL(e.name).pathname).filter(p=>p.includes('voice'))")
        assert loaded == [] and page.evaluate('window.__voiceMic') == 0, loaded
        assert native(page, VOICE)['installed'] is False and DICTIONARY not in REQUESTS
        result['offState'] = 'no voice module, no microphone request, no game hook'
        menu(page, '^Voice Commands')
        panel = page.locator('[data-browser-options="voice"]')
        panel.wait_for(state='visible', timeout=60000)
        assert page.evaluate('window.__voiceMic') == 0, 'opening the panel must not open the microphone'
        panel.get_by_label(ENGINE_LABELS[engine]).check()
        panel.get_by_label('Enable voice commands').check()
        panel.get_by_role('button', name='Mic On', exact=True).wait_for(timeout=10000)
        poll("()=>[...document.querySelectorAll('[data-browser-options=voice] button')].find(b=>b.textContent==='Mic On')?.disabled===false", timeout=180)
        assert page.evaluate('window.__voiceMic') == 0, 'enabling must not open the microphone'
        state = native(page, VOICE)
        assert state['installed'] and len(state['snapshot']['words']) == 130, state
        assert panel.get_by_label(ENGINE_LABELS[engine]).is_checked()
        panel.get_by_role('button', name='Mic On', exact=True).click()
        poll("()=>/Heard /.test(document.querySelector('[data-browser-options=voice]').textContent)", timeout=120)
        assert page.evaluate('window.__voiceMic') == 1
        result['heard'] = panel.locator('p').filter(has_text='Heard').inner_text()
        result['dictionary'] = DICTIONARY in REQUESTS
        assert result['dictionary'] == (VOICE_ROOT / 'dictionary' / DICTIONARY_TABLE).is_file(), REQUESTS
        sit = -2 if expect == 'general' else next(w['id'] for w in state['snapshot']['words'] if w['text'] == expect)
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
                break
            page.wait_for_timeout(100)
        else:
            raise AssertionError(f'sit down never reached the game: {voice}')
        result['lastWord'] = voice['lastWord']
        page.screenshot(path=str(ROOT / f'local/voice-accuracy/voice-commands-{runtime}-{engine}.png'))
        panel.get_by_role('button', name='Mic Off', exact=True).click()
        poll("()=>/Microphone off/.test(document.querySelector('[data-browser-options=voice]').textContent)")
        panel.get_by_label('Enable voice commands').uncheck()
        poll("()=>/Voice commands are off/.test(document.querySelector('[data-browser-options=voice]').textContent)")
        assert native(page, VOICE)['installed'] is False
        assert json.loads(page.evaluate("localStorage.getItem('petz-port.voice')")) == {'version': 1, 'enabled': False, 'engine': engine}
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
    args = parser.parse_args()
    if not (vosk_engine_available() if args.engine == 'vosk' else voice_engine_available()):
        raise SystemExit(f'Voice engine {args.engine} not installed: run python -m tools.fetch_voice_engine')
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, format, *args):
            REQUESTS.append(self.path)
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=[
                '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
                f'--use-file-for-fake-audio-capture={args.fixture.resolve()}', '--autoplay-policy=no-user-gesture-required'])
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.expect, args.engine)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
