"""In-game voice feedback in Chromium (Edge), in both runtimes.

The speech engine is replaced at its HTTP boundary: an ephemeral server serves a
temporary voice root whose transcriber.js returns scripted transcripts, one per
speech segment ("Sit.", "Good boy!", "xylophone", then empty). Everything else
is real: the browser's fake microphone plays tests/petz/fixtures/voice/sit-down.wav,
the capture worklet segments it, the recognizer worker and matcher map each
transcript onto the original Petz 5 vocabulary, and the ids reach the game. The
check requires the overlay text for a recognized word, a word mapped to its
concept and speech that matches no word, and that the overlay fades and is
never part of the native game area. Later segments say "Speak." and "Beg." in
turn. General Options' voice command feedback switch (port setting, on by
default) is then switched off while a line shows: the line goes at once, well
before its own fade, and no line appears while words still reach the game.
After a reload the switch is still off and no line appears; switched on again,
lines return. Isolated browser profile, no real engine.
"""
import argparse
import json
from pathlib import Path
import tempfile
import threading
import time

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from server.petz.voice_engine import ENGINE_FILES, MODEL_FILES, MODEL_NAME, MOONSHINE_LICENSE_FILES
from tests.petz.check_browser_native_options import start, menu, open_general, close_general, control, DIALOG
from tests.petz.native_application_context import native

ROOT = Path(__file__).parents[2]
FIXTURE = ROOT / 'tests' / 'petz' / 'fixtures' / 'voice' / 'sit-down.wav'
SCRIPT = ['Sit.', 'Good boy!', 'xylophone']
TAIL = ['Speak.', 'Beg.']   # after five empty segments, these alternate for ever
EXPECTED = ['Heard: “Sit.” → Sit', 'Heard: “Good boy!” → Praise', 'Heard: “xylophone” (no command)']
TRANSCRIBER = """// Test stand-in for the Moonshine transcriber: scripted text per segment.
const script=%s,tail=%s;let n=0;
export class Transcriber{static async loadFromUrls(_urls,{onProgress}={}){onProgress?.(1);return new Transcriber();}
 transcribe(){const i=n++;return{lines:[{text:i<script.length?script[i]:i<script.length+5?'':tail[(i-script.length-5)%%tail.length]}]};}}
""" % (json.dumps(SCRIPT), json.dumps(TAIL))
EXTENSION = DIALOG + ' [data-port-general-options]'
SWITCH = 'Show voice command feedback'
# Page-side log of feedback lines: when one is shown (added, or its text replaced) and removed.
WATCH = """()=>{window.feedbackLog=[];const is=n=>n?.dataset?.voiceFeedback==='true';new MutationObserver(records=>{for(const r of records){
 for(const n of r.addedNodes)if(is(n))feedbackLog.push(['shown',performance.now()]);if(is(r.target))feedbackLog.push(['shown',performance.now()]);
 for(const n of r.removedNodes)if(is(n))feedbackLog.push(['removed',performance.now()]);}}).observe(document.body,{subtree:true,childList:true});}"""
FEEDBACK = "()=>{const e=document.querySelector('[data-voice-feedback]');return e?{text:e.textContent,inGame:Boolean(e.closest('[aria-label=\"Petz game\"]')),canvas:e.tagName==='CANVAS',pointer:e.style.pointerEvents}:null;}"
VOICE = "async R=>({installed:Boolean(R.owners.world.nativeVoiceRecognition),snapshot:await R.voiceOptions.snapshot()})"


def fake_voice_root(directory: Path) -> Path:
    engine, model = directory / 'engine', directory / 'model' / MODEL_NAME
    engine.mkdir(parents=True)
    model.mkdir(parents=True)
    for name in ENGINE_FILES:
        (engine / name).write_text('export {};\n', encoding='utf-8')
    (engine / 'transcriber.js').write_text(TRANSCRIBER, encoding='utf-8')
    (engine / 'enums.js').write_text('export const ModelArch={Tiny:0,Base:1};\n', encoding='utf-8')
    for name in MOONSHINE_LICENSE_FILES:  # the engine counts as installed only with its licence files
        (engine / name).write_text('test stand-in\n', encoding='utf-8')
    for name in MODEL_FILES:
        (model / name).write_bytes(b'')
    return directory


def off_window(page, seconds=12):
    """With the switch off, words keep reaching the game but no line is shown."""
    start_at, words, until = len(page.evaluate('feedbackLog')), [], time.monotonic() + seconds
    while time.monotonic() < until:
        word = native(page, VOICE)['snapshot']['lastWord']
        if not words or words[-1] != word:
            words.append(word)
        assert page.evaluate(FEEDBACK) is None
        page.wait_for_timeout(100)
    log = page.evaluate('feedbackLog')
    assert not any(kind == 'shown' for kind, _ in log[start_at:]), log
    assert len(words) >= 3, words   # several new words reached the game meanwhile
    return words


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}, permissions=['microphone'])
    result = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert page.evaluate(FEEDBACK) is None
        assert page.evaluate("()=>performance.getEntriesByType('resource').some(e=>e.name.includes('voice'))") is False
        menu(page, '^Voice Commands')
        panel = page.locator('[data-browser-options="voice"]')
        panel.wait_for(state='visible', timeout=60000)
        panel.get_by_label('Enable voice commands').check()
        poll("()=>[...document.querySelectorAll('[data-browser-options=voice] button')].find(b=>b.textContent==='Mic On')?.disabled===false", timeout=180)
        assert page.evaluate(FEEDBACK) is None, 'no overlay before anything is heard'
        panel.get_by_role('button', name='Mic On', exact=True).click()
        panel.get_by_role('button', name='Close window', exact=True).click()
        seen = []
        for _ in range(1800):
            state = page.evaluate(FEEDBACK)
            if state and state['text'] not in seen:
                assert not state['inGame'] and not state['canvas'] and state['pointer'] == 'none', state
                seen.append(state['text'])
                if len(seen) == 1:
                    page.screenshot(path=str(out / f'voice-feedback-{runtime}.png'))
            if len(seen) >= len(EXPECTED):
                break
            page.wait_for_timeout(50)
        assert seen == EXPECTED, seen
        result['shown'] = seen
        # The words reached the game; the last was speech matching no word (-2).
        for _ in range(600):
            voice = native(page, VOICE)
            if voice['snapshot']['lastWord'] == -2 and voice['snapshot']['pending'] == 0:
                break
            page.wait_for_timeout(100)
        else:
            raise AssertionError(f'the unmatched speech never reached the game: {voice}')
        result['lastWord'] = voice['snapshot']['lastWord']
        # Later segments transcribe to nothing, so the last text fades and the overlay goes.
        poll("()=>!document.querySelector('[data-voice-feedback]')", timeout=30)
        result['faded'] = True

        # Port setting: switching the feedback off in General Options removes a shown line at once.
        page.evaluate(WATCH)
        open_general(page)
        extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        switch = extension.get_by_label(SWITCH, exact=True); assert switch.is_checked()   # on by default
        poll("()=>{const e=document.querySelector('[data-voice-feedback]');return e!==null&&e.style.opacity==='1';}", timeout=120)
        switch.uncheck()
        poll("()=>!document.querySelector('[data-voice-feedback]')", timeout=5)
        poll("()=>localStorage.getItem('petz-port.voice-feedback')==='false'", timeout=10)
        log = page.evaluate('feedbackLog')
        shown = [t for kind, t in log if kind == 'shown'][-1]; removed = [t for kind, t in log if kind == 'removed'][-1]
        result['hiddenAfterMs'] = round(removed - shown)
        assert removed - shown < 1500, log   # its own fade would remove it 2000 ms after it was shown
        # The window's X keeps the change (it has no OK button); Cancel would put back the switch as the dialog opened with it.
        close_general(page); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        result['offWords'] = off_window(page)

        # The choice survives a reload; voice commands stay enabled and the microphone starts off.
        page.close()
        page, errors, poll, tick = start(context, origin, runtime)
        page.evaluate(WATCH)
        open_general(page)
        extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        assert not extension.get_by_label(SWITCH, exact=True).is_checked()
        control(page, 2).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        menu(page, '^Voice Commands')
        panel = page.locator('[data-browser-options="voice"]'); panel.wait_for(state='visible', timeout=60000)
        poll("()=>[...document.querySelectorAll('[data-browser-options=voice] button')].find(b=>b.textContent==='Mic On')?.disabled===false", timeout=180)
        panel.get_by_role('button', name='Mic On', exact=True).click()
        panel.get_by_role('button', name='Close window', exact=True).click()
        result['reloadedOffWords'] = off_window(page)
        open_general(page)
        extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        extension.get_by_label(SWITCH, exact=True).check()
        poll("()=>localStorage.getItem('petz-port.voice-feedback')==='true'", timeout=10)
        close_general(page); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        poll("()=>/^Heard: /.test(document.querySelector('[data-voice-feedback]')?.textContent??'')", timeout=120)
        result['shownAgain'] = page.evaluate("()=>document.querySelector('[data-voice-feedback]').textContent")

        menu(page, '^Voice Commands')
        panel.wait_for(state='visible', timeout=60000)
        panel.get_by_role('button', name='Mic Off', exact=True).click()
        poll("()=>/Microphone off/.test(document.querySelector('[data-browser-options=voice]').textContent)")
        panel.get_by_label('Enable voice commands').uncheck()
        poll("()=>/Voice commands are off/.test(document.querySelector('[data-browser-options=voice]').textContent)")
        assert not errors, errors
        print(json.dumps({'stage': 'voice-feedback-accepted', 'result': result}), flush=True)
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both')
    parser.add_argument('--out', type=Path, default=ROOT / 'local' / 'voice-feedback')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as directory:
        base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True},
                           voice_root=fake_voice_root(Path(directory)))

        class Handler(base):
            def log_message(self, *args):
                pass
        server = PetzHTTPServer(('127.0.0.1', 0), Handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(channel='msedge', headless=True, args=[
                    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
                    f'--use-file-for-fake-audio-capture={FIXTURE.resolve()}', '--autoplay-policy=no-user-gesture-required'])
                try:
                    for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                        run(browser, f'http://127.0.0.1:{server.server_port}', runtime, args.out)
                finally:
                    browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
