"""Typing into the adoption naming dialog while the game is busy, on the production page.

Its own server on a free port with PETZ_SKIP_PREGAME (a fresh profile starts in the Adoption
Center). The naming dialog (163) is opened through the public UI: Pick A Pet, a breed, Adopt Now.
Each case clears the pet name edit (1102), keeps the thread that runs the game busy for 1.5 s
(the worker in the worker runtime, the page in the main runtime; longer than the page's 250 ms
bound on waiting for a worker event listener) and then types. Each keystroke must insert exactly
once, through the original WM_CHAR filter:
- key-by-key typing (the name of the role 'adopted', tests/petz/test-pets.js ADOPTION_NAMES), and text inserted in
  one piece (fill-style insertText);
- the filter still drops \\ / : * ? < > | " and & ("Ta/b:c&d" gives "Tabcd");
- typing over a selection replaces it; Backspace deletes one character each;
- phone-keyboard style input: keydown "Unidentified" (keyCode 229) and the text only through
  beforeinput insertText (the page inserts when not cancelled, as the browser would) and input;
- IME composition committed with Input.insertText: no doubling, and the finished composition
  goes through the same filter ("Ta/b:c&d" composed gives "Tabcd"; "x/y" composed after the
  name's third letter gives "xy" there, with the caret after the y; a second composition right after a
  filtered one is not disturbed);
- a 4 s stall (longer than the typing): what the browser itself does to the field after typed letters
  (Backspace, a paste, a caret key, Select All) follows those letters, in the order made. In the worker
  runtime the page holds such an event until the worker has inserted the letters before it.
Then the pet is given that name by key presses under the same load, with owner "Owner Alpha",
and adopted: the roster holds exactly that name.
--runtime main|worker (default: both)."""
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_adoption_menu import choose_adoption
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_rehoming import start, pick_a_pet, hold, ROSTER
from tests.petz.check_browser_native_goto import BUTTON
from tests.petz.built_pets import names

BUSY_MS = 1500
LONG_MS = 4000
BUSY = "ms=>{setTimeout(()=>{const t=performance.now()+ms;while(performance.now()<t);},30);}"
PHONE = """(e,text)=>{e.focus();for(const ch of text){
 e.dispatchEvent(new KeyboardEvent('keydown',{key:'Unidentified',keyCode:229,bubbles:true,cancelable:true}));
 if(e.dispatchEvent(new InputEvent('beforeinput',{inputType:'insertText',data:ch,bubbles:true,cancelable:true}))){e.setRangeText(ch,e.selectionStart,e.selectionEnd,'end');e.dispatchEvent(new InputEvent('input',{inputType:'insertText',data:ch,bubbles:true}));}
 e.dispatchEvent(new KeyboardEvent('keyup',{key:'Unidentified',keyCode:229,bubbles:true,cancelable:true}));}}"""


def serve():
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'fps': 20})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_port}'


def open_naming(page, poll, tick):
    slot, menu = pick_a_pet(page, poll, tick)
    command = next(c for c, label, off in menu if not off and label and 'Looking' not in label)
    choose_adoption(page, command)
    until = time.monotonic() + 60
    while native(page, f"R=>R.owners.world.global66aacc.execution['field'+(0x3cf0+{slot}*16).toString(16)]===null"):
        assert time.monotonic() < until, 'no adoption pet'
        page.wait_for_timeout(100)
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
    hold(page, poll, tick, native(page, BUTTON, ['global66aacc', 0x3c80, None]), False)
    page.locator('[role=dialog][data-native-dialog-id="163"]').wait_for(timeout=60000)


def compose(page, field, text):
    cdp = page.context.new_cdp_session(page)
    try:
        for i in range(1, len(text) + 1):
            cdp.send('Input.imeSetComposition', {'text': text[:i], 'selectionStart': i, 'selectionEnd': i})
        cdp.send('Input.insertText', {'text': text})
    finally:
        cdp.detach()


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=origin)
    result = {'runtime': runtime, 'cases': []}
    NAME = names()['adopted']  # the pet's name, by role (tests/petz/test-pets.js ADOPTION_NAMES)
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        open_naming(page, poll, tick)
        field = page.locator('[role=dialog][data-native-dialog-id="163"] [data-native-control-id="1102"]')
        assert field.get_attribute('data-native-subclassed') == 'true', 'the name edit has the original WM_CHAR filter'

        def busy(ms=BUSY_MS):
            if runtime == 'worker': application_worker(page).evaluate(BUSY, ms)
            else: page.evaluate(BUSY, ms)
            page.wait_for_timeout(60)  # the busy loop has started

        def case(label, before, action, expected, caret=None, stall=BUSY_MS):
            field.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete')
            if before: before()
            busy(stall); action()
            page.wait_for_timeout(stall + 500)
            state = field.evaluate("e=>({value:e.value,start:e.selectionStart,end:e.selectionEnd})")
            result['cases'].append({'case': label, **state})
            assert state['value'] == expected, (runtime, label, state)
            if caret is not None: assert state['start'] == state['end'] == caret, (runtime, label, state)

        def typed(text): return lambda: page.keyboard.type(text)
        case('keys', None, typed(NAME), NAME, len(NAME))
        case('filtered keys', None, typed('Ta/b:c&d'), 'Tabcd', 5)
        case('insertText', None, lambda: page.keyboard.insert_text(NAME), NAME, len(NAME))
        case('selection replaced', lambda: (page.keyboard.type(NAME), field.evaluate('e=>e.setSelectionRange(1,3)')), typed('xy'), NAME[0] + 'xy' + NAME[3:], 3)
        case('backspace', lambda: page.keyboard.type(NAME), lambda: (page.keyboard.press('Backspace'), page.keyboard.press('Backspace')), NAME[:-2], len(NAME) - 2)
        case('phone keyboard', None, lambda: field.evaluate(PHONE, NAME), NAME, len(NAME))
        case('composition', None, lambda: compose(page, field, NAME), NAME, len(NAME))
        case('filtered composition', None, lambda: compose(page, field, 'Ta/b:c&d'), 'Tabcd', 5)
        case('filtered composition inside text', lambda: (page.keyboard.type(NAME), field.evaluate('e=>e.setSelectionRange(3,3)')), lambda: compose(page, field, 'x/y'), NAME[:3] + 'xy' + NAME[3:], 5)
        case('composition after a filtered one', None, lambda: (compose(page, field, 'a?b'), compose(page, field, NAME)), 'ab' + NAME, len(NAME) + 2)
        page.evaluate("()=>navigator.clipboard.writeText('XY')")
        case('Backspace after a letter, long stall', lambda: page.keyboard.type('ab'), lambda: (page.keyboard.type('c'), page.keyboard.press('Backspace')), 'ab', 2, stall=LONG_MS)
        case('paste after a letter, long stall', None, lambda: (page.keyboard.type('a'), page.keyboard.press('Control+V')), 'aXY', 3, stall=LONG_MS)
        case('caret key between letters, long stall', None, lambda: (page.keyboard.type('ab'), page.keyboard.press('ArrowLeft'), page.keyboard.type('c')), 'acb', 2, stall=LONG_MS)
        case('Select All between letters, long stall', lambda: page.keyboard.type('ab'), lambda: (page.keyboard.type('c'), page.keyboard.press('Control+A'), page.keyboard.type('z')), 'z', 1, stall=LONG_MS)

        field.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); busy(); page.keyboard.type(NAME)
        owner = page.locator('[role=dialog][data-native-dialog-id="163"] [data-native-control-id="1103"]')
        owner.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type('Owner Alpha')
        page.wait_for_timeout(BUSY_MS)
        assert (field.input_value(), owner.input_value()) == (NAME, 'Owner Alpha'), (field.input_value(), owner.input_value())
        page.locator('[role=dialog][data-native-dialog-id="163"] [data-native-control-id="1"]').click()
        page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
        page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
        roster = []
        for _ in range(100):  # the worker's roster reaches the page a little later
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
            roster = native(page, ROSTER)
            if roster: break
        assert roster == [NAME], roster
        assert not errors, errors
        result['roster'] = roster
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(); parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both'); args = parser.parse_args()
    server, origin = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                    print(json.dumps(run(browser, origin, runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()


if __name__ == '__main__':
    main()
