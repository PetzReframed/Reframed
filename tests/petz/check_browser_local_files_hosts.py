"""File > Local Files...: the Hosts folder, in the real game.

The folder lists the hosts that visit the game's rooms; no file is a host. A box switches off the offer of a visit:
the room does not make a host that is unticked. Its own server on a free port with skipPregame; no pet is needed.
The room's own visits are used throughout (Arabia's RunUpdate and MakeHostCharacter) with the scene travel check's
hook, world.acceptNativeHostCharacterRolls: the draws are still made, the two arrival draws are accepted, and the
species draw is the game's own. Stages:

 1. Six room folders contain twelve visitors, each listed by breed with its LnZ resource as the
    tooltip, all ticked, none waiting for a reload; nothing can be downloaded, renamed or deleted; the window is as
    large as with another folder shown and every row is one line.
 2. one host off: Arabia's Siamese is unticked. It applies at once (no restart notice), the choice is the stored list
    and the running game's. Arabia is entered six times: every host its own visits bring is the Mutt.
    Call in Hosts Options offers only the Mutt.
 3. both off: the Mutt is unticked too. Arabia's own visits bring no host, and Call says the room's hosts are
    switched off in Local Files.
 4. on again: both are ticked while the player is in Arabia; a host comes again. A box is not refused while a host is
    here: the Siamese is unticked with a host in the room, and that host stays.
 5. a new start: after the game's own close and a reload the box is still unticked and the starting game has the
    choice before its first visit; ticked again, the stored list is gone.

Run once per runtime:
  .venv\\Scripts\\python.exe -X utf8 tests/petz/check_browser_local_files_hosts.py --runtime worker --out local/local-files/hosts-worker
"""
import argparse
import json
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_local_files import Game
from tests.petz.check_browser_cheat_hosts import HOST, STATUS
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native

NAMES = ['pg-FantCasthost.lnz', 'bn-FantCasthost.lnz', 'bd-southhost.lnz', 'ta-southhost.lnz', 'mt-arabhost.lnz', 'si-arabhost.lnz',
         'dh-circhost.lnz', 'rb-circhost.lnz', 'ch-westhost.lnz', 'ac-westhost.lnz', 'sd-snowhost.lnz', 'rd-snowhost.lnz']
ROOMS = ['Back Yard', 'South Seas', 'Arabia', 'Circus', 'Wild West', 'Snow']
LABELS = ['Pig', 'Bunny', 'Bulldog', 'Tabby', 'Mutt', 'Siamese', 'Dachshund', 'Russian Blue',
          'Chihuahua', 'Alley Cat', 'Sheepdog', 'Chinchilla Persian']
MUTT, SIAMESE = 'Mutt', 'Siamese'
# Whether the running game has Arabia's Mutt and Siamese switched off.
OFF = "R=>['mt-arabhost.lnz','si-arabhost.lnz'].map(name=>R.owners.world.nativeContentSwitch?.has('hostz',name)===true)"
STORED = "()=>JSON.parse(localStorage.getItem('petz-port.local-files-off')??'null')?.off??null"
ACCEPT = "R=>{R.owners.world.acceptNativeHostCharacterRolls=true;return true;}"


def run(browser, origin, runtime, out):
    result = {'runtime': runtime, 'status': 'running', 'stages': []}

    def save(stage, **values):
        result['stages'].append({'stage': stage, **values})
        (out / 'evidence.json').write_text(json.dumps(result, indent=1, default=str), encoding='utf-8')
        print(json.dumps({'stage': stage, 'runtime': runtime}), flush=True)

    g = None
    try:
        g = Game(browser, origin, runtime, out, 'hosts')
        page, panel, poll, tick = g.page, g.panel, g.poll, g.tick
        button = lambda: ('global66aacc', 0x3c90) if native(page, AREA) == 'Adoption Center' else ('global66ab54', 0x3ca4)

        helped = []

        def go(destination):
            if native(page, AREA) != destination:
                travel(page, poll, tick, *button(), destination)
                g.wait(20)
            # Arabia's first-visit help ("Click on the vase to play the mini-game.", once a game) is answered.
            until = time.monotonic() + (15 if destination == 'Arabia' and not helped else 0)
            while time.monotonic() < until:
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    helped.append(notice.first.inner_text())
                    notice.first.get_by_role('button').first.click()
                    notice.first.wait_for(state='detached')
                    break
                page.wait_for_timeout(100)

        def box(label):
            """Changes one box of the Hosts folder; answers the status line and its code."""
            g.row(label).locator('[data-column=check]').click()
            page.wait_for_timeout(150)
            g.settle()
            return g.status(), g.code()

        def hosts(room='Arabia'):
            g.open()
            g.base('hostz')
            assert panel.locator('[data-file-directory] [data-column=name]').all_text_contents() == ROOMS
            g.row(room).dblclick()
            return {r['cells'][0]: r for r in g.rows()}

        def visit(seconds):
            """The breed module of the host Arabia's own visits bring within that time, or None when none comes."""
            assert native(page, AREA) == 'Arabia'
            until = time.monotonic() + seconds
            while time.monotonic() < until:
                assert not g.errors, g.errors
                now = native(page, HOST)['host']
                if now not in (None, 'freed'):
                    return now['breed']
                page.wait_for_timeout(200)
            return None

        # 1. The folder.
        listed = []
        for i, room in enumerate(ROOMS):
            rows = hosts(room)
            assert list(rows) == LABELS[2*i:2*i+2], rows
            listed.extend(rows.values())
        hosts()
        assert [r['name'] for r in listed] == NAMES and [r['cells'][0] for r in listed] == LABELS, listed
        assert all(r['ticked'] == 'true' and r['off'] == 'false' and r['status'] == 'host' and r['waiting'] == 'false' and r['title'] == r['name'] and r['cells'][1:] == ['Host', '', 'Game host'] for r in listed), listed
        note = panel.locator('[data-local-files-note]').inner_text()
        assert note.startswith('Open Base Game to see rooms with hosts.') and note.endswith('Hosts of your own cannot be added yet.'), note
        assert panel.locator('[data-local-files-folder=hostz]').inner_text() == 'Hosts'
        g.row(SIAMESE).locator('[data-column=name]').click()
        page.wait_for_timeout(150)
        assert all(g.button(name).is_disabled() for name in ['Download', 'Rename', 'Delete']) and g.button('Upload...').is_enabled()
        page.keyboard.press('Delete')
        page.wait_for_timeout(150)
        assert g.status() == 'A host is part of its room: it cannot be renamed, deleted or downloaded. Untick it to stop it visiting.', g.status()
        sizes, heights = {}, {}
        for key in ['toyz', 'hostz']:
            if key == 'hostz':
                hosts()
            else:
                g.base(key)
            sizes[key], seen = g.geometry(), g.lines()
            heights[key] = seen['heights']
        assert sizes['hostz'] == sizes['toyz'] and len(heights['hostz']) == 1 and heights['hostz'] == heights['toyz'], (sizes, heights)
        page.screenshot(path=str(out / 'hosts-folder.png'))
        assert g.banner() == '' and page.evaluate(STORED) is None and native(page, OFF) == [False, False]
        save('folder', rows=listed, note=note, sizes=sizes, heights=heights)

        # 2. One host off: the room makes the other in its place.
        said = box(SIAMESE)
        assert said == ('Siamese is off: this host no longer visits. Nothing is deleted.', None), said
        rows = hosts()
        assert rows[SIAMESE]['ticked'] == 'false' and rows[SIAMESE]['off'] == 'true' and rows[SIAMESE]['waiting'] == 'false' and [label for label, r in rows.items() if r['off'] == 'true'] == [SIAMESE], rows
        assert g.banner() == '' and page.evaluate(STORED) == ['hostz\\si-arabhost.lnz'] and native(page, OFF) == [False, True]
        page.screenshot(path=str(out / 'siamese-off.png'))
        g.close()
        native(page, ACCEPT)
        breeds = []
        for _ in range(6):
            go('Arabia')
            breeds.append(visit(180))
            go('Family Room')
        assert breeds == ['Mutt.dog'] * 6, breeds
        go('Arabia')
        choices = native(page, STATUS)['hosts']['choices']
        assert choices == [{'id': 'arabia-dog', 'species': 'dog'}], choices
        save('one-off', said=said, breeds=breeds, choices=choices)

        # 3. Both off: none comes.
        go('Family Room')
        hosts()
        said = box(MUTT)
        assert said == ('Mutt is off: this host no longer visits. Nothing is deleted.', None), said
        assert page.evaluate(STORED) == ['hostz\\mt-arabhost.lnz', 'hostz\\si-arabhost.lnz'] and native(page, OFF) == [True, True]
        g.close()
        go('Arabia')
        before = tick()
        none = visit(45)
        ticks = tick() - before
        status = native(page, STATUS)['hosts']
        assert none is None and ticks >= 300 and status['choices'] == [] and status['call'] == {'allowed': False, 'reason': 'localFiles'} and status['unticked'] == 2, (none, ticks, status)
        save('both-off', ticks=ticks, status=status)

        # 4. On again, in the room; a box is not refused while a host is here, and that host stays.
        hosts()
        again = [box(SIAMESE), box(MUTT)]
        assert again == [('Siamese is on again: this host may visit again.', None), ('Mutt is on again: this host may visit again.', None)], again
        assert page.evaluate(STORED) is None and native(page, OFF) == [False, False] and all(r['ticked'] == 'true' for r in g.rows())
        g.close()
        came = visit(180)
        assert came in ('Mutt.dog', 'Siamese.cat'), came
        hosts()
        said = box(SIAMESE)
        stays = native(page, HOST)['host']
        assert said[1] is None and native(page, OFF) == [False, True] and stays not in (None, 'freed') and stays['breed'] == came, (said, stays)
        g.close()
        save('on-again', again=again, came=came, untickedWithHostHere=said, stays=stays)

        # 5. A new start keeps the choice.
        go('Family Room')
        close_game(page, poll)
        page.reload(wait_until='domcontentloaded')
        g.playing()
        assert native(page, OFF) == [False, True] and page.evaluate(STORED) == ['hostz\\si-arabhost.lnz']
        rows = hosts()
        assert [label for label, r in rows.items() if r['off'] == 'true'] == [SIAMESE] and g.banner() == '', rows
        said = box(SIAMESE)
        assert said == ('Siamese is on again: this host may visit again.', None) and page.evaluate(STORED) is None and native(page, OFF) == [False, False], said
        g.close()
        save('new-start', rows=list(rows.values()))

        assert not g.errors, g.errors
        result['status'] = 'passed'
    except Exception as error:
        result['status'] = 'failed'
        result['error'] = repr(error)
        if g is not None:
            try:
                g.page.screenshot(path=str(out / 'failure.png'))
                result['errors'] = g.errors
            except Exception:
                pass
        raise
    finally:
        (out / 'evidence.json').write_text(json.dumps(result, indent=1, default=str), encoding='utf-8')
        if g is not None:
            g.context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    out = (ROOT / args.out).resolve()
    out.mkdir(parents=True, exist_ok=False)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
    print(json.dumps({'runtime': args.runtime, 'status': 'passed'}), flush=True)


if __name__ == '__main__':
    main()
