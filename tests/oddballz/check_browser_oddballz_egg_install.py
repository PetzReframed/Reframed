"""Install the two CI-prepared eggs through File > Install Egg on the four-download production base."""
import argparse
import json
from pathlib import Path
import tempfile

from tests.oddballz.check_browser_oddballz_playpen import (
    DATA, DOWNLOAD_SLOTS, LOOK, ROOT, SIZES, one_update, paused, playpen_client_point, serve,
    recall_stock_egg, shelf_frame_middle, shown, verify_installed_eggs,
)


def open_game(context, origin, ui):
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.clock.install(time='2026-11-18T12:05:00Z')
    page.goto(origin + '/games/')
    page.locator('a[data-game="oddballz"][href="/oddballz/"]').click()
    ready(page, ui, errors)
    return page, errors


def ready(page, ui, errors):
    result = page.wait_for_function("""labels=>{
      const c=document.getElementById('oddballz-playpen'),note=document.getElementById('oddballz-playpen-note'),
        status=document.getElementById('oddballz-status');
      if(status?.getAttribute('role')==='alert')return {error:status.textContent};
      if(c?.hidden && note && !note.hidden &&
          (note.getAttribute('role')==='alert' || note.textContent.startsWith(labels.missing)))
        return {error:note.textContent};
      return c && !c.hidden && Number(c.dataset.updates)>=2 && status?.textContent===labels.ready && {ready:true};
    }""", arg={'missing': ui['oddballz.artMissing'], 'ready': ui['oddballz.building']}, timeout=120000).json_value()
    assert result.get('ready'), ('Oddballz startup failed', result, errors)


def install(page, folder, expected_status):
    menu = page.locator('#odd-file-menu')
    if not menu.evaluate('menu=>menu.open'):
        menu.locator('summary').click()
    page.locator('#odd-file-install').click()
    with page.expect_file_chooser() as picker:
        page.locator('#egg-install-files').click()
    picker.value.set_files([str(folder / 'pack.json'), *map(str, sorted(folder.glob('*.bin')))])
    page.locator('#egg-install-ok').click()
    page.wait_for_function("""done=>{const text=document.querySelector('#egg-install-status').textContent;
      return text===done || !document.querySelector('#egg-install-ok').disabled}""", arg=expected_status, timeout=120000)
    assert page.locator('#egg-install-status').inner_text() == expected_status
    page.locator('#egg-install-close').click()


def try_slot(page, base, code, installed, *, recall_name=None):
    paused(page)
    look = page.evaluate(LOOK)
    width, height = shown(look, code)
    assert not look['creature'] and not look['egg'], look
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
        assert page.evaluate(DATA).get('pointer') == f'{x},{y}', ('stage missed pointer', x, y)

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
        assert not picked, (name, picked)
        assert page.locator('#odd-file-install').evaluate('button=>!button.hidden'), 'fresh profile lost Install Egg'
        try:
            control = press_slot(7)  # Stock Walret occupies tray 1 slot 7 in this same crate.
            assert control == 'WA', ('fresh tray did not accept the Walret pickup', control)
        finally:
            page.mouse.up()
            one_update(page)
        return {'code': code, 'slot': slot, 'picked': False, 'controlPicked': control}
    assert picked == code, (name, picked)
    move(500, 360)
    one_update(page)
    one_update(page)
    page.mouse.up()
    one_update(page)
    released = page.evaluate(DATA)
    for _ in range(500):
        state = page.evaluate(DATA)
        assert state.get('egg') == code, state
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


def check(browser_type, fixtures, root):
    base = fixtures / 'base'
    manifest = json.loads((base / 'manifest.json').read_bytes())
    verify_installed_eggs(manifest, ['GZ', 'NV', 'SM', 'DA'])
    ui = json.loads((ROOT / 'web/content/ui-en.json').read_bytes())
    server = serve(root, base, True)
    origin = f'http://127.0.0.1:{server.server_port}'
    options = dict(**SIZES['desktop'], timezone_id='UTC', locale='en-US', headless=True)
    profile = root / 'installed-profile'
    evidence = {}
    try:
        with browser_type.launch_persistent_context(profile, **options) as context:
            page, errors = open_game(context, origin, ui)
            for code in ('PF', 'JE'):
                install(page, fixtures / code, ui['oddballz.install.done'])
            page.reload()
            ready(page, ui, errors)
            evidence['reload'] = try_slot(page, base, 'JE', True, recall_name='Jester Five')
            assert not errors, errors
        with browser_type.launch_persistent_context(profile, **options) as context:
            page, errors = open_game(context, origin, ui)
            evidence['namesAfterRestart'] = check_saved_names(page, 'Jester Five', None)
            evidence['coldProfile'] = try_slot(page, base, 'PF', True, recall_name='Skorch Eleven')
            evidence['namesAfterSkorchReturn'] = check_saved_names(page, 'Jester Five', 'Skorch Eleven')
            assert not errors, errors
        with browser_type.launch_persistent_context(root / 'fresh-profile', **options) as context:
            page, errors = open_game(context, origin, ui)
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
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as root, sync_playwright() as p:
        result = check(p.chromium, args.fixtures, Path(root))
    args.out.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(result), flush=True)


if __name__ == '__main__':
    main()
