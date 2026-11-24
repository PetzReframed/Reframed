"""The name check of shared pets (server/petz/name_filter.py, web/petz/browser-rehoming-name-filter.js) on the production page.

Its own server on a free port with rehoming enabled on a temporary private directory and the name check at its
default (on). Player A adopts three pets through Pick A Pet, Adopt Now, the naming dialog and the pledge: two under
names the check blocks (one written with a digit for a letter, one of two words) and a third that keeps the second
put away. Then:
- with the page's copy of the rules withheld (the request fails), A ticks "Let another player adopt this pet" for the
  first pet and confirms: the server refuses the upload ('name-blocked'), the dialog says why and what to do, the
  pet is still A's (roster and stored file) and the server lists nothing;
- with the rules there, ticking the box for that pet shows the reason in the Return dialog at once and disables
  "Return Pet...", with no upload; unticking the box clears it;
- A renames the first pet in its Petz Profile (Rename); the Return dialog then lets it be shared, and still says
  no for the second pet, whose name is blocked too;
- the second pet is returned without sharing (its file is gone, nothing is listed);
- the renamed pet is returned with sharing: the server lists it under its new name, and its stored file has that
  name in its header and its own family record, no owner name, no comments, and "unknown" as every adopter;
- "Your Name" in Adopt Now's naming dialog is the adopting player's own, whatever the file holds. Players C and B are
  each handed the pet with an owner name and an adopter put back into the file (as a pet stored by an earlier
  version, or by another server, would arrive). C, who never entered a name, meets it: the stored file loads in the
  game, the pet comes out of the Door under its name, and its naming dialog offers "unknown", the name the game
  keeps until one is entered, in an editable field beside the greyed pet name; C cancels and leaves. B first
  adopts a pet of their own as "Owner Beta", then meets the shared pet: the dialog offers "Owner Beta". B adopts it:
  the Petz Profile says Owner Beta, the saved file has Owner Beta as owner and adopter and nothing of the name
  that was put into the file, and the remembered name is still Owner Beta.
Evidence (screenshots, result.json) goes to --out (default local/profanity/browser-<runtime>). --runtime main|worker."""
import argparse, base64, json, struct, tempfile, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.petz.pet_file import read_pet, shared_texts
from server.petz.rehoming import RehomingConfig
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import BUTTON, press as press_native
from tests.petz.check_browser_rehoming import (CASE_SLOT, FILES, PROFILE, ROSTER, adopt, adopt_visitor, hold, meet, open_rehome, return_pet, server_pets, start,
                                          to_adoption_center, wait_listed)
from tests.petz.built_pets import names

# The names this check puts to the name check: two it blocks and the allowed name the first pet is renamed to (the
# other pets take names of tests/petz/test-pets.js ADOPTION_NAMES); and the owner's name.
BLOCKED_ONE, BLOCKED_TWO, RENAMED, OWNER = 'Sh1thead', 'Fluffy Ass', 'Sherbet', 'Owner Alpha'
WHY = 'Another player cannot adopt {name}: the name contains a word that is not allowed in the name of a shared pet. Rename the pet first (Petz Profile > Rename), or clear the check box to return {name} without sharing.'
REFUSED = "This pet's name contains a word that is not allowed in the name of a shared pet, so it was not offered to other players. Nothing was changed. Rename the pet first (Petz Profile > Rename), or return it without sharing."
FOREIGN = b'Previous Owner'
# The name the game remembers for the player (Shell +240, "Last User Name Entered").
REMEMBERED = "R=>{const b=R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x240,50);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));}"
STATUS = "()=>{const o=document.querySelector('[data-rehoming=rehome]'),s=o.querySelector('[role=alert]'),b=[...o.querySelectorAll('button')].find(x=>x.textContent==='Return Pet...');return{text:s.textContent,blocked:s.dataset.rehomingNameBlocked??null,next:b.disabled,share:o.querySelector('[data-rehoming-share]').checked};}"


def pick(page, name, share):
    """A row of the Return dialog and the state of the check box; the dialog's answer once the page has read both."""
    page.locator(f'[data-rehoming=rehome] [role=option]:has-text("{name}")').click()
    page.locator('[data-rehoming-share]').set_checked(share)
    page.wait_for_timeout(300)
    return page.evaluate(STATUS)


def stored_names(page):
    return sorted(Path(row['path'].replace('\\', '/')).name for row in page.evaluate(FILES) if row['path'].lower().endswith('.pet'))


def with_owner(data, owner):
    """The pet file with an owner name, and the same name as the pet's own adopter, put back (both checksums redone)."""
    pet = read_pet(data); out, at, value = bytearray(), 0, struct.pack('<i', len(owner)) + owner
    assert not pet['facts']['pregnant']  # then the first family record read is the pet's own
    for start, length in sorted([pet['adopters'][0], pet['owner']]):
        out += data[at:start] + value; at = start + 4 + length
    end = pet['payloadEnd'] + len(out) - at; out += data[at:]
    struct.pack_into('<H', out, 0x31e, sum(out[0x330:end]) & 0xffff); struct.pack_into('<H', out, 0x31c, 0); struct.pack_into('<H', out, 0x31c, sum(out[:0x330]) & 0xffff)
    read_pet(bytes(out)); return bytes(out)


def hand_over_with_owner(page):
    """From now on a claim hands this page the pet with FOREIGN as its owner and adopter. Returns the list of the files handed over."""
    files = []
    def answer(route):
        response = route.fetch(); body = response.json()
        if isinstance(body, dict) and 'pet' in body:
            files.append(with_owner(base64.b64decode(body['pet']), FOREIGN)); body['pet'] = base64.b64encode(files[-1]).decode()
        route.fulfill(status=response.status, content_type='application/json', body=json.dumps(body))
    page.route('**/api/rehoming/pets/*/claim', answer)
    return files


def profile_text(page, poll, tick, name, shot):
    """The Petz Info text of a pet's Petz Profile (opened on the pet that is out, then its Pick A Pet)."""
    slot = native(page, CASE_SLOT); assert slot >= 0, 'no pet in a Case slot'
    press_native(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * slot)
    profile = page.locator(PROFILE); profile.wait_for(state='visible', timeout=60000)
    profile.locator('[data-native-control-id="1186"]').click()
    popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
    popup.locator('[data-command-id]', has_text=f'{name} the ').click(); popup.wait_for(state='detached', timeout=60000)
    title = profile.locator('[data-native-control-id="1183"]'); until = time.monotonic() + 30
    while not title.evaluate("e=>e.value??e.textContent").startswith(name):
        assert time.monotonic() < until, title.evaluate("e=>e.value??e.textContent")
        page.wait_for_timeout(100)
    page.wait_for_timeout(500); page.screenshot(path=str(shot))
    text = profile.locator('[data-native-control-id="1185"]').evaluate("e=>e.value??e.textContent")
    profile.locator('[data-native-control-id="1"]').click(); profile.wait_for(state='detached', timeout=60000)
    return text


def rename(page, poll, tick, old, new, shot):
    """Petz Profile > Rename (dialog 160) for a pet in the Case: opened on the pet that is out, then its Pick A Pet."""
    slot = native(page, CASE_SLOT); assert slot >= 0, 'no pet in a Case slot'
    press_native(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * slot)
    profile = page.locator(PROFILE); profile.wait_for(state='visible', timeout=60000)
    profile.locator('[data-native-control-id="1186"]').click()
    popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
    popup.locator('[data-command-id]', has_text=f'{old} the ').click(); popup.wait_for(state='detached', timeout=60000)
    title = profile.locator('[data-native-control-id="1183"]'); until = time.monotonic() + 30
    while not title.evaluate("e=>e.value??e.textContent").startswith(old):
        assert time.monotonic() < until, title.evaluate("e=>e.value??e.textContent")
        page.wait_for_timeout(100)
    profile.locator('[data-native-control-id="1315"]').click()
    dialog = page.locator('[data-native-dialog-id="160"]'); dialog.wait_for(state='visible', timeout=60000)
    box = dialog.locator('[data-native-control-id="1102"]'); assert box.input_value() == old, box.input_value()
    box.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(new)
    page.screenshot(path=str(shot))
    dialog.locator('[data-native-control-id="1"]').click(); dialog.wait_for(state='detached', timeout=60000)
    until = time.monotonic() + 60
    while not (new in native(page, ROSTER) and f'{new}.pet' in stored_names(page) and f'{old}.pet' not in stored_names(page)):
        assert time.monotonic() < until, (native(page, ROSTER), stored_names(page))
        page.wait_for_timeout(250)
    profile.locator('[data-native-control-id="1"]').click(); profile.wait_for(state='detached', timeout=60000)


def run(browser, runtime, out):
    out.mkdir(parents=True, exist_ok=True)
    directory = Path(tempfile.mkdtemp(prefix='petz-rehoming-names-'))
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'fps': 20},
                       rehoming_config=RehomingConfig(enabled=True, directory=directory, uploads_per_ip=20))
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    result = {'runtime': runtime}
    a_context = browser.new_context(viewport={'width': 1200, 'height': 900})
    b_context = browser.new_context(viewport={'width': 1200, 'height': 900})
    c_context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        a, a_errors, a_poll, a_tick = start(a_context, origin, runtime)
        requests = []
        a.on('request', lambda request: requests.append((request.method, request.url.removeprefix(origin))) if '/api/rehoming/' in request.url else None)
        uploads = lambda: sum(1 for method, path in requests if (method, path) == ('POST', '/api/rehoming/pets'))
        config = a.evaluate("async()=>(await (await fetch('/api/runtime-config')).json()).rehoming")
        assert config.get('nameFilter') is True, config

        # Two pets under blocked names; the first is put away when the second is adopted.
        adopt(a, a_poll, a_tick, 'Calico', BLOCKED_ONE, OWNER); to_adoption_center(a, a_poll, a_tick)
        adopt(a, a_poll, a_tick, 'Calico', BLOCKED_TWO, OWNER); to_adoption_center(a, a_poll, a_tick)
        assert f'{BLOCKED_ONE}.pet' in stored_names(a), stored_names(a)

        # 1. The server decides: without the page's copy of the rules the upload is made, and refused.
        a.route('**/api/rehoming/name-rules', lambda route: route.abort())
        open_rehome(a, a_poll, a_tick)
        state = pick(a, BLOCKED_ONE, True); assert state == {'text': '', 'blocked': 'false', 'next': False, 'share': True}, state
        a.get_by_role('button', name='Return Pet...').click()
        confirm = a.locator('[data-rehoming=confirm-return]'); confirm.locator('[role=dialog]').wait_for()
        a.get_by_role('button', name=f'Yes, return {BLOCKED_ONE}').click()
        alert = confirm.locator('[role=alert]'); until = time.monotonic() + 60
        while alert.text_content() in ('', 'Please wait...'):
            assert time.monotonic() < until, 'no answer'
            a.wait_for_timeout(100)
        result['refused'] = alert.text_content(); a.screenshot(path=str(out / 'server-refused.png'))
        assert result['refused'] == REFUSED, result['refused']
        assert uploads() == 1 and server_pets(origin) == [] and list(directory.rglob('*.pet')) == [], (requests, server_pets(origin))
        assert BLOCKED_ONE in native(a, ROSTER) and f'{BLOCKED_ONE}.pet' in stored_names(a), 'the refused pet is still the player\'s'
        a.unroute('**/api/rehoming/name-rules')

        # 2. The page says so before any upload once it has the rules ("No, keep" goes back to the Return dialog, which asks again).
        a.get_by_role('button', name=f'No, keep {BLOCKED_ONE}').click()
        a.locator('[data-rehoming=rehome] [role=option]').first.wait_for()
        until = time.monotonic() + 30
        while True:
            state = pick(a, BLOCKED_ONE, True)
            if state['blocked'] == 'true': break
            assert time.monotonic() < until, state
        assert state == {'text': WHY.format(name=BLOCKED_ONE), 'blocked': 'true', 'next': True, 'share': True}, state
        a.screenshot(path=str(out / 'dialog-blocked.png')); result['blocked'] = state['text']
        assert a.locator('[data-rehoming=rehome] [role=alert]').is_visible()
        a.get_by_role('button', name='Return Pet...').click(force=True); a.wait_for_timeout(300)
        assert a.locator('[data-rehoming=confirm-return]').count() == 0 and uploads() == 1, 'a disabled Return Pet... does nothing'
        state = pick(a, BLOCKED_ONE, False); assert state == {'text': '', 'blocked': 'false', 'next': False, 'share': False}, state  # private: not affected
        a.get_by_role('button', name='Cancel').click(); a.locator('[data-rehoming]').wait_for(state='detached')
        assert sum(1 for method, path in requests if path == '/api/rehoming/name-rules') == 2, requests  # the failed one, then one that is kept

        # 3. A third pet (the second is put away), and the first renamed in its Petz Profile.
        adopt(a, a_poll, a_tick, 'Calico', names()['adopted'], OWNER)
        rename(a, a_poll, a_tick, BLOCKED_ONE, RENAMED, out / 'rename.png')
        to_adoption_center(a, a_poll, a_tick)
        open_rehome(a, a_poll, a_tick)
        state = pick(a, BLOCKED_TWO, True); assert state == {'text': WHY.format(name=BLOCKED_TWO), 'blocked': 'true', 'next': True, 'share': True}, state
        state = pick(a, RENAMED, True); assert state == {'text': '', 'blocked': 'false', 'next': False, 'share': True}, state
        a.screenshot(path=str(out / 'dialog-renamed.png'))
        a.get_by_role('button', name='Cancel').click(); a.locator('[data-rehoming]').wait_for(state='detached')

        # 4. The pet with the blocked name goes back without sharing, as before.
        done = return_pet(a, a_poll, a_tick, BLOCKED_TWO, False)
        assert done[0] == f'{BLOCKED_TWO} went back to the Adoption Center.', done
        assert BLOCKED_TWO not in native(a, ROSTER) and f'{BLOCKED_TWO}.pet' not in stored_names(a) and server_pets(origin) == [] and uploads() == 1

        # 5. The renamed pet is shared.
        done = return_pet(a, a_poll, a_tick, RENAMED, True)
        assert done[0] == f'{RENAMED} went back to the Adoption Center. Another player can now adopt {RENAMED}.', done
        listed = server_pets(origin); assert [(pet['name'], pet['breed']) for pet in listed] == [(RENAMED, 'Calico')], listed
        assert RENAMED not in native(a, ROSTER) and uploads() == 2
        files = list((directory / 'available').glob('*.pet')); assert len(files) == 1, files
        stored = files[0].read_bytes(); pet = read_pet(stored); texts = shared_texts(stored, pet)
        # What travels: the name the pet has now (header and own family record) and nothing its owner typed about themselves.
        assert texts[:2] == [RENAMED, RENAMED] and BLOCKED_ONE.encode() not in stored and OWNER.encode() not in stored, texts
        assert (pet['owner'][1], pet['comment'][1]) == (0, 0) and {stored[s + 4:s + 4 + n] for s, n in pet['adopters']} == {b'unknown'}
        result['stored'] = {'texts': texts, 'bytes': len(stored)}
        handed = with_owner(stored, FOREIGN); held = read_pet(handed)
        assert handed[held['owner'][0] + 4:held['owner'][0] + 4 + held['owner'][1]] == FOREIGN and handed.count(FOREIGN) == 2

        # 6. A player who never entered a name meets it (the file handed over carries an owner name): the stored file loads
        #    in the game, and "Your Name" is what any adoption offers that player, not text from the file.
        c, c_errors, c_poll, c_tick = start(c_context, origin, runtime)
        c_files = hand_over_with_owner(c)
        assert native(c, REMEMBERED) == 'unknown', native(c, REMEMBERED)
        visitor = meet(c, c_poll, c_tick, RENAMED); c.screenshot(path=str(out / 'visitor.png'))
        assert visitor['name'] == RENAMED and len(c_files) == 1 and c_files[0].count(FOREIGN) == 2, (visitor, len(c_files))  # the game loaded the file with the owner name in it
        result['visitor'] = visitor['name']
        hold(c, c_poll, c_tick, native(c, BUTTON, ['global66aacc', 0x3c80, None]), False)  # Adopt Now: a naming dialog per slot pet
        naming = c.locator('[role=dialog][data-native-dialog-id="163"]'); naming.last.wait_for(timeout=60000)
        offered = None
        for _ in range(2):  # slot 0 first; a walk-in stray may hold the other slot, and its dialog is cancelled
            naming.last.wait_for(timeout=60000)
            name_box, owner_box = naming.last.locator('[data-native-control-id="1102"]'), naming.last.locator('[data-native-control-id="1103"]')
            if name_box.input_value() == RENAMED:
                offered = {'name': name_box.input_value(), 'nameDisabled': name_box.is_disabled(), 'owner': owner_box.input_value(), 'ownerEditable': owner_box.is_editable()}
                c.screenshot(path=str(out / 'naming-fresh-player.png'))
            handle = naming.last.element_handle(); naming.last.locator('[data-native-control-id="2"]').click()
            c.wait_for_function('e=>!e.isConnected', arg=handle, timeout=30000)
            if offered: break
        assert offered == {'name': RENAMED, 'nameDisabled': True, 'owner': 'unknown', 'ownerEditable': True}, offered
        assert native(c, REMEMBERED) == 'unknown'
        result['freshPlayer'] = offered
        assert not c_errors, c_errors
        c.goto('about:blank'); c_context.close()  # C leaves: the claim is released, or runs out
        wait_listed(origin, RENAMED, True, timeout=200)

        # 7. A player with a remembered name: the dialog offers that name, and adopting records it as an adoption does.
        b, b_errors, b_poll, b_tick = start(b_context, origin, runtime)
        b_files = hand_over_with_owner(b)
        adopt(b, b_poll, b_tick, 'Calico', names()['secondAdopted'], 'Owner Beta'); to_adoption_center(b, b_poll, b_tick)
        assert native(b, REMEMBERED) == 'Owner Beta', native(b, REMEMBERED)
        meet(b, b_poll, b_tick, RENAMED); assert len(b_files) == 1 and b_files[0].count(FOREIGN) == 2, len(b_files)
        shown = adopt_visitor(b, b_poll, b_tick, RENAMED)
        assert shown == {'name': RENAMED, 'disabled': True, 'owner': 'Owner Beta'}, shown
        result['returningPlayer'] = shown
        until = time.monotonic() + 60
        while not (RENAMED in native(b, ROSTER) and f'{RENAMED}.pet' in stored_names(b)):
            assert time.monotonic() < until, (native(b, ROSTER), stored_names(b))
            b.wait_for_timeout(250)
        assert native(b, REMEMBERED) == 'Owner Beta' and server_pets(origin) == []
        info = profile_text(b, b_poll, b_tick, RENAMED, out / 'profile-adopted.png')
        owner_line = info.replace('\r', '').split('\n')[0]
        assert 'Owner Beta' in owner_line and FOREIGN.decode() not in info and 'Adoption Center' not in info and 'unknown' not in owner_line, info
        saved = base64.b64decode(next(row['data'] for row in b.evaluate(FILES) if row['path'].endswith(f'\\{RENAMED}.pet')))
        mine = read_pet(saved); span = lambda s: saved[s[0] + 4:s[0] + 4 + s[1]]
        # The saved pet is this player's as any adopted pet is: owner and adopter Owner Beta, nothing of the name the file came with.
        assert span(mine['owner']) == b'Owner Beta' and [span(s) for s in mine['adopters']] == [b'Owner Beta'] and FOREIGN not in saved and b'Adoption Center' not in saved, (span(mine['owner']), [span(s) for s in mine['adopters']])
        result['adopted'] = {'ownerLine': owner_line, 'owner': span(mine['owner']).decode(), 'adopters': [span(s).decode() for s in mine['adopters']]}
        assert not a_errors and not b_errors, (a_errors, b_errors)
        result['requests'] = requests
        (out / 'result.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
        print(json.dumps({key: result[key] for key in ('runtime', 'refused', 'blocked', 'stored', 'visitor', 'freshPlayer', 'returningPlayer', 'adopted')}, indent=1))
    finally:
        for context in (a_context, b_context, c_context):
            try: context.close()
            except Exception: pass
        server.shutdown(); server.server_close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='msedge', headless=True)
        try:
            run(browser, args.runtime, args.out or Path('local/profanity') / f'browser-{args.runtime}')
        finally:
            browser.close()


if __name__ == '__main__':
    main()
