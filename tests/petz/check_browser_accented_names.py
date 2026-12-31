"""Accented and other non-ASCII text a player types, from the edit box to the game's own text.

Its own server on a free port with PETZ_SKIP_PREGAME (a fresh profile starts in the Adoption Center). It needs the
Windows-1252 font packets (formats/asset-layout.md, Fonts): PETZ_ASSETS_DIR selects the asset directory.
The pet picked here is named through the naming dialog (163), whose two edits have the original WM_CHAR filter:
- typed, a character becomes the byte an ANSI window receives on an English Windows (web/petz/native-ansi-text.js): an
  accented Latin letter or a Windows-1252 symbol stays, a Latin letter of another code page becomes its best fit
  (C for C with caron), a character with no Windows-1252 byte is the '?' the filter refuses, the same through a
  phone keyboard and a finished IME composition; pasted text is not filtered (as in the original).
- the pet "Zo\u00e9\u00fc\u00f1\u00df\u0152" of the owner "Ren\u00e9e \u0160\u0153" is adopted: the pledge shows both, the roster holds the name's Windows-1252
  bytes, the pet file is "Zo\u00e9\u00fc\u00f1\u00df\u0152.pet", and the game draws the name on the Case with its own fonts (screenshot).
- the Petz Profile (183) shows the name and the owner; a comment with accented letters, a dash and a euro sign is
  kept and shown again; Rename (160) gives the pet a name with a best-fit letter typed and the file follows.
- Save Petz, an abrupt reload: the pet is in the roster under its name and the game draws it again.
Screenshots go to --out (default local/accented-names). --runtime main|worker (default: both)."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_adoption_menu import choose_adoption
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_manual_save import save_petz
from tests.petz.check_browser_rehoming import start, pick_a_pet, hold, ticks, SLOT_PETS, CASE_SLOT, PROFILE
from tests.petz.check_browser_native_goto import AREA, BUTTON, press
from tests.petz.check_browser_native_options import start as restart
from tests.petz.check_browser_naming_typing import PHONE, compose

ROOT = Path(__file__).parents[2]
NAME, OWNER = 'Zo\u00e9\u00fc\u00f1\u00df\u0152', 'Ren\u00e9e \u0160\u0153'
COMMENT = 'Tr\u00e8s gentil \u2014 co\u00fbte 5 \u20ac'
RENAMED_KEYS, RENAMED = '\u010cert \u00c5sa \u0160', 'Cert \u00c5sa \u0160'


def mounted_path(stem):
    # loadFiles exposes a native ANSI path with one JS character per byte.
    return 'C:\\Petz\\Adopted Petz\\' + stem.encode('cp1252').decode('latin1') + '.pet'


# (what is typed, what the edit holds): own bytes, best fits, and characters the filter refuses as '?'.
TYPED = [('Zo\u00e9', 'Zo\u00e9'), ('M\u00fc\u00f1\u00df\u00c5\u00f8', 'M\u00fc\u00f1\u00df\u00c5\u00f8'), ('\u0160\u20ac\u0153\u017d', '\u0160\u20ac\u0153\u017d'), ('\u201cQ\u201d\u2026\u2122', '\u201cQ\u201d\u2026\u2122'),
         ('\u010cert\u0142\u0151', 'Certlo'), ('\uff21\uff42', 'Ab'), ('\u05d0\u05d1x\u0416', 'x'), ('a\U0001F600b', 'ab'), ('Ta/b:c&\u00e9', 'Tabc\u00e9')]
ROSTER_BYTES = "R=>{const w=R.owners.world,h=R.owners.heap;return Array.from({length:w.global66aa04},(_,i)=>{const b=h.bytes(w.global66aa00,i*0x430+2,256);return Array.from(b.subarray(0,b.indexOf(0)));});}"
STORED = "async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),s=await openBrowserNativePetStorage();try{return(await s.loadFiles()).map(f=>f.path).sort();}finally{s.close();}}"
# The Case's rectangle on the page (its sprite bounds scaled to the client element).
CASE_RECT = "R=>{const {world,windows}=R.owners,a=world.global66ab54,r=R.owners.heap.bytes(a,0x140,16),d=new DataView(r.buffer,r.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),b=c.getBoundingClientRect(),k=b.width/c.clientWidth;return{x:b.left+d.getInt32(0,true)*k,y:b.top+d.getInt32(4,true)*k,width:(d.getInt32(8,true)-d.getInt32(0,true))*k,height:(d.getInt32(12,true)-d.getInt32(4,true))*k};}"
TEXT = "e=>e.value??e.textContent"


def serve():
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'fps': 20})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_port}'


def open_naming(page, poll, tick):
    """Pick A Pet, a breed, Adopt Now; the naming dialog of the pet picked here (another pet's is cancelled)."""
    slot, menu = pick_a_pet(page, poll, tick)
    command = next(c for c, label, off in menu if not off and label and 'Looking' not in label)
    choose_adoption(page, command)
    until = time.monotonic() + 60
    while not (native(page, SLOT_PETS, -1)[slot] or {}).get('out'):
        assert time.monotonic() < until, 'no adoption pet'
        page.wait_for_timeout(100)
    ticks(page, poll, tick, 20)
    order = [i for i, pet in enumerate(native(page, SLOT_PETS, slot)) if pet and pet['out']]
    hold(page, poll, tick, native(page, BUTTON, ['global66aacc', 0x3c80, None]), False)
    naming = page.locator('[role=dialog][data-native-dialog-id="163"]')
    for index in order:  # Adopt Now asks a name for every pet that is out, slot 0 first
        naming.last.wait_for(timeout=60000)
        if index == slot: break
        handle = naming.last.element_handle(); naming.last.locator('[data-native-control-id="2"]').click()
        page.wait_for_function('e=>!e.isConnected', arg=handle, timeout=30000)
    return naming.last


def case_shot(page, path):
    box = native(page, CASE_RECT); page.mouse.move(5, 5)
    page.screenshot(path=str(path), clip={key: round(value) for key, value in box.items()})


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=origin)
    result = {'runtime': runtime, 'typed': []}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        naming = open_naming(page, poll, tick)
        pet, owner = naming.locator('[data-native-control-id="1102"]'), naming.locator('[data-native-control-id="1103"]')

        def clear(field): field.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete')
        def entered(field, label, keys, action, expected):
            clear(field); action(); page.wait_for_timeout(300); value = field.input_value()
            result['typed'].append({'case': label, 'keys': keys, 'value': value})
            assert value == expected, (runtime, label, keys, value, expected)

        for field, which in ((pet, 'pet'), (owner, 'owner')):
            for keys, expected in TYPED:
                entered(field, f'{which}: typed', keys, lambda: page.keyboard.type(keys), expected)
        entered(pet, 'phone keyboard', '\u010c\u00e9\u05d0\u0161', lambda: pet.evaluate(PHONE, '\u010c\u00e9\u05d0\u0161'), 'C\u00e9\u0161')
        entered(pet, 'composition', 'Zo\u00e9\u0153', lambda: compose(page, pet, 'Zo\u00e9\u0153'), 'Zo\u00e9\u0153')
        entered(pet, 'composition with a best fit and a refused character', '\u0141\u00f3d\u017a\u4e2d', lambda: compose(page, pet, '\u0141\u00f3d\u017a\u4e2d'), 'L\u00f3dz')
        page.evaluate("t=>navigator.clipboard.writeText(t)", '\u05d0\u00e9')
        entered(pet, 'paste is not filtered', '\u05d0\u00e9', lambda: page.keyboard.press('Control+V'), '\u05d0\u00e9')

        clear(pet); page.keyboard.type(NAME); clear(owner); page.keyboard.type(OWNER); page.wait_for_timeout(300)
        assert (pet.input_value(), owner.input_value()) == (NAME, OWNER)
        page.screenshot(path=str(out / f'{runtime}-1-naming.png'))
        naming.locator('[data-native-control-id="1"]').click()
        pledge = page.locator('[role=dialog][data-native-dialog-id="164"]'); pledge.wait_for(timeout=30000)
        page.wait_for_timeout(500); page.screenshot(path=str(out / f'{runtime}-2-pledge.png'))
        pledge.locator('[data-native-control-id="1"]').click()
        deadline = time.monotonic() + 120
        while native(page, AREA) != 'Family Room':
            assert time.monotonic() < deadline, 'Adopt Now did not finish'
            later = page.locator('[role=dialog][data-native-dialog-id="163"]')
            if later.count(): later.last.locator('[data-native-control-id="2"]').click()  # the other pet stays
            page.wait_for_timeout(200)
        ticks(page, poll, tick, 60)
        result['rosterBytes'] = native(page, ROSTER_BYTES)
        assert result['rosterBytes'] == [list(NAME.encode('cp1252'))], result['rosterBytes']
        for _ in range(240):  # the save commit reaches the durable store a little later
            result['stored'] = page.evaluate(STORED)
            if result['stored'] == [mounted_path(NAME)]: break
            page.wait_for_timeout(250)
        assert result['stored'] == [mounted_path(NAME)], result['stored']
        page.screenshot(path=str(out / f'{runtime}-3-family-room.png')); case_shot(page, out / f'{runtime}-3-case.png')

        def open_profile():
            slot = native(page, CASE_SLOT); assert slot >= 0, 'no pet in a Case slot'
            press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * slot)
            profile = page.locator(PROFILE); profile.wait_for(state='visible', timeout=60000); page.wait_for_timeout(500)
            return profile

        profile = open_profile()
        result['profile'] = {'name': profile.locator('[data-native-control-id="1183"]').evaluate(TEXT), 'info': profile.locator('[data-native-control-id="1185"]').evaluate(TEXT)}
        assert result['profile']['name'].startswith(NAME + ' the '), result['profile']
        assert any(line.split('\t')[0].strip() == 'Owner:' and line.split('\t')[-1].strip() == OWNER for line in result['profile']['info'].split('\n')), result['profile']
        profile.locator('[data-native-control-id="1184"]').click(); page.keyboard.type(COMMENT)
        page.mouse.move(5, 5); page.screenshot(path=str(out / f'{runtime}-4-profile.png'))
        profile.locator('[data-native-control-id="1"]').click(); profile.wait_for(state='detached', timeout=60000)
        profile = open_profile()
        result['comment'] = profile.locator('[data-native-control-id="1184"]').input_value()
        assert result['comment'] == COMMENT, result['comment']
        # Rename (dialog 160): the same filtered edit; the typed C with caron is its best fit.
        profile.locator('[data-native-control-id="1315"]').click()
        rename = page.locator('[data-native-dialog-id="160"]'); rename.wait_for(state='visible', timeout=60000)
        box = rename.locator('[data-native-control-id="1102"]')
        result['rename'] = {'name': box.input_value(), 'owner': rename.locator('[data-native-control-id="1103"]').input_value()}
        assert result['rename'] == {'name': NAME, 'owner': OWNER}, result['rename']
        box.click(); page.keyboard.press('Control+A'); page.keyboard.type(RENAMED_KEYS); page.wait_for_timeout(300)
        assert box.input_value() == RENAMED, box.input_value()
        rename.locator('[data-native-control-id="1"]').click(); rename.wait_for(state='detached', timeout=60000)
        for _ in range(240):
            result['renamedStore'] = page.evaluate(STORED)
            if result['renamedStore'] == [mounted_path(RENAMED)]: break
            page.wait_for_timeout(250)
        assert result['renamedStore'] == [mounted_path(RENAMED)], result['renamedStore']
        profile.locator('[data-native-control-id="2"]').click(); profile.wait_for(state='detached', timeout=60000)
        ticks(page, poll, tick, 20)
        assert native(page, ROSTER_BYTES) == [list(RENAMED.encode('cp1252'))]
        page.screenshot(path=str(out / f'{runtime}-5-renamed.png')); case_shot(page, out / f'{runtime}-5-case.png')

        save_petz(page)
        poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved 1 pet in this browser\\.$/.test(e.textContent))")
        assert not errors, errors
        page.close(); page, errors, poll, tick = restart(context, origin, runtime)  # abrupt reload; the game starts where the pet is
        ticks(page, poll, tick, 60)
        result['reloadedRosterBytes'] = native(page, ROSTER_BYTES)
        assert result['reloadedRosterBytes'] == [list(RENAMED.encode('cp1252'))], result['reloadedRosterBytes']
        save_petz(page)
        poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>e.textContent==='Saved 1 pet in this browser.')")
        assert page.evaluate(STORED) == [mounted_path(RENAMED)]
        page.mouse.move(5, 5); page.screenshot(path=str(out / f'{runtime}-6-reloaded.png'))
        assert not errors, errors
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(); parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both')
    parser.add_argument('--out', type=Path, default=ROOT / 'local' / 'accented-names'); args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    server, origin = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                    print(json.dumps(run(browser, origin, runtime, args.out)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()


if __name__ == '__main__':
    main()
