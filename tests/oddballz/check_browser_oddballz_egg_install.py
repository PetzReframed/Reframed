"""Install the two CI-prepared eggs through File > Install Egg on the four-download production base."""
import argparse
import json
from pathlib import Path
import tempfile

from tests.oddballz.check_browser_oddballz_playpen import (
    DATA, DOWNLOAD_SLOTS, LOOK, ROOT, SIZES, one_update, page_state, paused, playpen_client_point, serve,
    recall_stock_egg, shelf_frame_middle, shown, verify_installed_eggs,
)


def open_game(context, origin, ui):
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.clock.install(time='2026-11-18T12:05:00Z')
    page.goto(origin + '/games/')
    page.locator('a[data-game="oddballz"][href="/oddballz/"]').click()
    page.locator('button.run-button.run-icon').click()  # the start button, as on Petz 5's page
    ready(page, ui, errors)
    return page, errors


def ready(page, ui, errors):
    result = page.wait_for_function("""labels=>{
      const c=document.getElementById('oddballz-playpen'),note=document.getElementById('oddballz-playpen-note'),
        game=document.getElementById('oddballz-window'),failure=document.querySelector('dialog.petz-crash-dialog[open]');
      if(failure)return {error:failure.textContent};
      if(game?.dataset.storageNotice)return {error:game.dataset.storageNotice};
      if(c?.hidden && note && !note.hidden &&
          (note.getAttribute('role')==='alert' || note.textContent.startsWith(labels.missing)))
        return {error:note.textContent};
      return c && !c.hidden && Number(c.dataset.updates)>=2 && game?.dataset.storage==='ready' && {ready:true};
    }""", arg={'missing': ui['oddballz.artMissing']}, timeout=120000).json_value()
    assert result.get('ready'), ('Oddballz startup failed', result, errors)


def dismiss_new_eggs(page, allowed=()):
    """Answer dialog 615, New Egg (app.js bindOddballzNewEggs). On a run after the first the program shows it at its
    second update, once for each egg registered since the last run (11b0:38a6, 11b8:0068); the dialog is a window over
    the running playpen (no dialog stops it) and the next egg's is shown when one is answered. ready() has waited for that update (the frame that runs it opens
    the dialog before it publishes the count). Returns the breed names."""
    dialog, names = page.locator('#new-egg-dialog'), []
    more = dialog.evaluate('d=>d.open')
    while more:
        assert len(names) < 12, ('New Egg dialog did not close', names)
        names.append(dialog.locator('#new-egg-breed').inner_text())
        # The next egg's dialog is opened by the page's own close listener, in a later task than the click. This
        # listener is added after it, so it reads whether the dialog was opened again.
        page.evaluate("""()=>{const d=document.getElementById('new-egg-dialog');
          window.newEggAnswered=new Promise(done=>d.addEventListener('close',()=>done(d.open),{once:true}));}""")
        dialog.locator('#new-egg-ok').click()
        more = page.evaluate('()=>window.newEggAnswered')
    assert len(set(names)) == len(names) and set(names) <= set(allowed), ('unexpected New Egg dialogs', names, allowed, page_state(page))
    return names


def install(page, folder, expected_status):
    # The shared menu bar (app.js bindOddballzMenubar): File's heading, then the port's Install Egg row (command 61602).
    page.locator('#oddballz-menubar > button[data-ui-control="menu.file"]').click()
    page.locator('#oddballz-menubar [role=menu] [data-ui-command="61602"]').click()
    with page.expect_file_chooser() as picker:
        page.locator('#egg-install-files').click()
    picker.value.set_files([str(folder / 'pack.json'), *map(str, sorted(folder.glob('*.bin')))])
    page.locator('#egg-install-ok').click()
    page.wait_for_function("""done=>{const text=document.querySelector('#egg-install-status').textContent;
      return text===done || !document.querySelector('#egg-install-ok').disabled}""", arg=expected_status, timeout=120000)
    status = page.locator('#egg-install-status').inner_text()
    assert status == expected_status, ('Install Egg did not finish', folder.name, status, page_state(page))
    page.locator('#egg-install-close').click()


def try_slot(page, base, code, installed, *, recall_name=None):
    paused(page)
    look = page.evaluate(LOOK)
    width, height = shown(look, code)
    assert not look['creature'] and not look['egg'], (look, page_state(page))
    name, tray, slot = DOWNLOAD_SLOTS[code]
    assert tray == 1
    sx, sy = map(int, look['shelf'].split(','))
    if recall_name:
        assert installed
        # The shared picker compares the visible coat with this same empty playpen.
        page.evaluate("""()=>{const c=document.getElementById('oddballz-playpen');
          window.profileBackground=c.getContext('2d').getImageData(0,0,c.width,c.height).data;}""")

    def move(x, y):
        page.mouse.move(*playpen_client_point(look, x, y))
        assert page.evaluate(DATA).get('pointer') == f'{x},{y}', ('stage missed pointer', x, y, page_state(page))

    def press_slot(number):
        dx, dy = shelf_frame_middle(base, 'Egg' + 'ABCDEFGHIJKL'[number - 1])
        move(sx + dx, sy + dy)
        one_update(page)
        page.mouse.down()
        one_update(page)
        return page.evaluate(DATA).get('egg')

    picked = press_slot(slot)
    if not installed:
        page.mouse.up()
        one_update(page)
        assert not picked, (name, picked, page_state(page))
        assert page.locator('#odd-file-install').evaluate('button=>!button.hidden'), 'fresh profile lost Install Egg'
        try:
            control = press_slot(7)  # Stock Walret occupies tray 1 slot 7 in this same crate.
            assert control == 'WA', ('fresh tray did not accept the Walret pickup', control)
        finally:
            page.mouse.up()
            one_update(page)
        return {'code': code, 'slot': slot, 'picked': False, 'controlPicked': control}
    assert picked == code, (name, picked, page_state(page))
    move(500, 360)
    one_update(page)
    one_update(page)
    page.mouse.up()
    one_update(page)
    released = page.evaluate(DATA)
    for _ in range(500):
        state = page.evaluate(DATA)
        assert state.get('egg') == code, (state, page_state(page))
        if state.get('creature') and state['states'].split(',')[0] != '28':
            break
        one_update(page)
    else:
        raise AssertionError((name, 'failed to emerge', state))
    x0, y0, x1, y1 = map(int, state['creature'].split(','))
    assert max(x0, 0) < min(x1, width) and max(y0, 0) < min(y1, height), state
    result = {'code': code, 'slot': slot, 'released': int(released['updates']),
              'hatched': int(state['updates']), 'bounds': state['creature'], 'states': state['states']}
    if recall_name:
        one_update(page)
        dx, dy = shelf_frame_middle(base, 'Egg' + 'ABCDEFGHIJKL'[slot - 1])
        result['recall'] = recall_stock_egg(page, move, lambda: one_update(page),
                                           (sx + dx, sy + dy), (sx + 40, sy - 80), code, name, recall_name)
    return result


def check_saved_names(page, jester, skorch):
    # DOWNLOAD_SLOTS numbers the buttons from one. Egg profile rows number slots from zero.
    slots = {code: f'{tray}/{slot - 1}' for code, (_, tray, slot) in DOWNLOAD_SLOTS.items() if code in ('JE', 'PF')}
    names = page.evaluate("""async slots=>{
      const {openOddballzStorage}=await import('/oddballz/storage.js');
      const store=await openOddballzStorage();
      try{
        const {eggNames}=await store.readCreatureProfiles();
        return Object.fromEntries(Object.entries(slots).map(([code,key])=>[code,eggNames?.get(key)??null]));
      }finally{store.close();}
    }""", slots)
    assert names == {'JE': jester, 'PF': skorch}, ('installed egg names by tray slot', names)
    return names


def check(browser_type, fixtures, root, channel=None):
    base = fixtures / 'base'
    manifest = json.loads((base / 'manifest.json').read_bytes())
    verify_installed_eggs(manifest, ['GZ', 'NV', 'SM', 'DA'])
    ui = json.loads((ROOT / 'web/content/ui-en.json').read_bytes())
    server = serve(root, base, True)
    origin = f'http://127.0.0.1:{server.server_port}'
    options = dict(**SIZES['desktop'], timezone_id='UTC', locale='en-US', headless=True)
    if channel:
        options['channel'] = channel  # an installed browser (Microsoft Edge) in place of Playwright's Chromium
    profile = root / 'installed-profile'
    evidence = {}
    try:
        with browser_type.launch_persistent_context(profile, **options) as context:
            page, errors = open_game(context, origin, ui)
            dismiss_new_eggs(page)  # a first run announces nothing
            for code in ('PF', 'JE'):
                install(page, fixtures / code, ui['oddballz.install.done'])
            page.reload(); page.locator('button.run-button.run-icon').click()  # a reloaded page starts again from its start button
            ready(page, ui, errors)
            # The second run: only the two eggs installed since the first may be announced.
            evidence['newEggDialogs'] = dismiss_new_eggs(page, [DOWNLOAD_SLOTS[code][0] for code in ('PF', 'JE')])
            evidence['reload'] = try_slot(page, base, 'JE', True, recall_name='Jester Five')
            assert not errors, errors
        with browser_type.launch_persistent_context(profile, **options) as context:
            page, errors = open_game(context, origin, ui)
            dismiss_new_eggs(page)  # already announced before the restart
            evidence['namesAfterRestart'] = check_saved_names(page, 'Jester Five', None)
            evidence['coldProfile'] = try_slot(page, base, 'PF', True, recall_name='Skorch Eleven')
            evidence['namesAfterSkorchReturn'] = check_saved_names(page, 'Jester Five', 'Skorch Eleven')
            assert not errors, errors
        with browser_type.launch_persistent_context(root / 'fresh-profile', **options) as context:
            page, errors = open_game(context, origin, ui)
            dismiss_new_eggs(page)
            evidence['freshNames'] = check_saved_names(page, None, None)
            evidence['freshProfile'] = try_slot(page, base, 'PF', False)
            assert not errors, errors
        return evidence
    finally:
        server.shutdown()
        server.server_close()


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--fixtures', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--browser', choices=['chromium', 'msedge'], default='chromium',
                        help='use Playwright Chromium (default) or Microsoft Edge')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as root, sync_playwright() as p:
        result = check(p.chromium, args.fixtures, Path(root), None if args.browser == 'chromium' else args.browser)
    args.out.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(result), flush=True)


if __name__ == '__main__':
    main()
