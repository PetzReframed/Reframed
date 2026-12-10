"""Bunny coats in the browser (web/petz/native-bunny-coats.js): pictures to look at, and three facts.

One part for each run, each in a fresh browser profile, each with pets it makes itself:

  --part pure      Pick A Pet > Bunny once for each plain colour below and once for the classic white bunny.
  --part patterns  The same for Himalayan, Dutch (two colours), Broken (two), Tricolour and Harlequin (two pairs).
                   The picked bunny's LnZ seed is the only thing set (a coat code). Each must keep that seed and
                   have the coat's fur; its picture is saved young (age 12, as it is offered) and adult (age 100)
                   as <n>-<coat>-young.png / -adult.png, and for a patterned coat also the adult from the side and
                   from behind: -side.png / -rear.png.
  --part litter    Two bunnies with different coats in the two Adoption Center slots, then six kits made of them by
                   the game's own genome and appearance routines (nothing is saved, and what was made is given up
                   again before the game closes). Every body area of every kit must be one parent's. Saves the
                   parents' pictures and, for each kit, those of a bunny picked with the kit's own LnZ text:
                   kit-<n>-...-young.png / -adult.png / -side.png / -rear.png.
  --part save      A Dutch bunny picked, adopted through Adopt Now, saved with Save Petz, the game closed and
                   started again, the bunny taken out of the Case: its look is the one it was adopted with.

A slot that holds a pet cannot be picked into (the game answers "Name Tag In Use"), so a slot is freed the way a
player frees it: the pet is carried by its scruff (right mouse button) to the Door and let go, and it goes back in
(State 13), as tests/petz/check_browser_rehoming.py does with its visitor.

The side and rear pictures are the game's own pet picture (Pet +474) with the rotation of the pet's portrait pose
(the [Head Shot] rotation word) moved by a quarter turn, or a little less than a half, for that one picture.

Measured on 2026-11-23 with one coat part per four to six coats: 42 to 54 seconds a part, the litter 59, the save 45.
Expected now: pure about 1 minute, patterns about 1.5, litter about 1.5, save about 1 (each has a 5 minute
watchdog). Everything goes to --out/<part>/: the PNGs, evidence.json, run.log, terminal.json.
"""
import argparse
import json
import subprocess
import sys
import threading
import time
import traceback
from pathlib import Path
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

FIXTURE = '/tests/petz/bunny-coats-browser-fixture.mjs'
# The page's fixture and the two test modules it imports, served with their web imports as the page has them.
SERVED = (FIXTURE, '/tests/petz/native-pig-bunny-appearance-fixture.mjs', '/tests/petz/bunny-coat-areas.mjs')
# [label, pattern, colour A, colour B, variant]: names of web/petz/native-bunny-coats.js; the page makes the codes.
# 'classic' is not a coat: LnZ seed 5 is the white look of the merged classic looks, for comparison.
COATS = {
    'pure': [['pure-black', 'solid', 'black', None, 0], ['pure-fawn', 'solid', 'fawn', None, 0], ['pure-agouti', 'solid', 'agouti', None, 0],
             ['pure-red', 'solid', 'red', None, 0], ['pure-blue', 'solid', 'blue', None, 0], ['classic-white', 'classic', None, None, 5]],
    'patterns': [['himalayan-black', 'himalayan', 'black', None, 0], ['dutch-blue', 'dutch', 'blue', None, 0], ['dutch-orange', 'dutch', 'orange', None, 0],
                 ['broken-orange', 'broken', 'orange', None, 0x0f0f], ['broken-black', 'broken', 'black', None, 0x1555],
                 ['tricolour-black-orange', 'tricolour', 'black', 'orange', 0x0155],
                 ['harlequin-black-orange', 'harlequin', 'black', 'orange', 0], ['harlequin-blue-fawn', 'harlequin', 'blue', 'fawn', 1]],
}
# The picture numbers go on through the two parts, so the files of both sort as one list.
FIRST = {'pure': 1, 'patterns': 7}
LITTER = (['dutch-blue', 'dutch', 'blue', None, 0], ['pure-orange', 'solid', 'orange', None, 0])
KITS_MADE = 6
# The adult from the side and from behind: how far the portrait pose's rotation is moved (256 is a full turn).
TURNS = (('side', 64), ('rear', 104))
SAVED = ['dutch-chocolate', 'dutch', 'chocolate', None, 0]
CODES = "async(R,C,G,coats)=>{const m=await import('/petz/native-bunny-coats.js');return coats.map(([_label,pattern,a,b,variant])=>pattern==='classic'?variant:m.nativeBunnyCoatSeed({pattern,a:m.NATIVE_BUNNY_COAT_COLORS[a],b:b?m.NATIVE_BUNNY_COAT_COLORS[b]:0,variant}));}"
FUR = "async R=>{const m=await import('/petz/native-bunny-coats.js');return m.NATIVE_BUNNY_COAT_FUR.path.split('\\\\').at(-1);}"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--part', choices=[*COATS, 'litter', 'save'], required=True)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--child', action='store_true', help=argparse.SUPPRESS)
    args = parser.parse_args()
    out = args.out / args.part
    if not args.child:
        assert not (out / 'evidence.json').exists(), 'Fresh output required; keep the previous evidence elsewhere'
        out.mkdir(parents=True, exist_ok=True)
        begun = time.monotonic(); timed = False
        with (out / 'run.log').open('w', encoding='utf8') as log:
            child = subprocess.Popen([sys.executable, '-X', 'utf8', '-u', str(Path(__file__).resolve()), *sys.argv[1:], '--child'], cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
            print(json.dumps({'pid': child.pid, 'out': str(out)}), flush=True)
            try:
                code = child.wait(timeout=300)
            except subprocess.TimeoutExpired:
                timed = True
                subprocess.run(['taskkill', '/PID', str(child.pid), '/T', '/F'], capture_output=True)
                code = child.wait(timeout=30)
        terminal = {'exitCode': code, 'watchdog': timed, 'elapsedSeconds': time.monotonic() - begun}
        (out / 'terminal.json').write_text(json.dumps(terminal, indent=2), encoding='utf8')
        print(json.dumps(terminal)); raise SystemExit(code if code else int(timed))
    run(args, out)


def run(args, out):
    from playwright.sync_api import sync_playwright
    from server.petz.import_assets import load_project_assets
    from server.shared.server import handler_for, PetzHTTPServer
    from tests.petz.check_browser_native_pig_bunny_appearance import start, adopt, assert_appearance_equal, ROSTER
    from tests.petz.check_browser_native_pigs_bunnies import press_adoption
    from tests.petz.check_browser_native_goto import AREA
    from tests.petz.check_browser_native_pet_portrait import save_png
    from tests.petz.built_pets import names
    from tests.petz.check_browser_native_snow_decoration import close_observed
    from tests.petz.check_browser_native_scene_soak import CASE_SLOT
    from tests.petz.native_application_context import native
    from tests.petz.native_manual_save import save_petz

    evidence = {'part': args.part, 'runtime': args.runtime, 'putBack': []}

    def record(stage, **values):
        evidence.update(values)
        (out / 'evidence.json').write_text(json.dumps(evidence, indent=2), encoding='utf8')
        print(json.dumps({'stage': stage}), flush=True)

    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'pigsBunnies': True})

    class Handler(base):
        def log_message(self, *args): pass

        def do_GET(self):
            if self.path in SERVED:
                payload = (ROOT / self.path.lstrip('/')).read_text(encoding='utf8').replace("'../../web/", "'/").encode('utf8')
                self.send_response(200)
                self.send_header('Content-Type', 'text/javascript; charset=utf-8')
                self.send_header('Content-Length', str(len(payload)))
                self.end_headers(); self.wfile.write(payload)
                return
            super().do_GET()

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    fixture = lambda page, source, arg=None: native(page, source, arg, fixtures=FIXTURE)
    slots = lambda page: fixture(page, '(R,C)=>C.slots(R)')

    def ticks(poll, tick, count):
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + count)

    def put_back(page, poll, tick, slot):
        """Free a slot as a player does: carry its pet by the scruff (right button) to the Door and let go; it goes
        back in (State 13) and the slot's name tag is free again. A pet still coming out of the Door is waited for."""
        begun = time.monotonic()
        assert not fixture(page, '(R,C)=>C.doorLocked(R)'), 'The Door is locked: a pet dropped at it would be sent back'
        until = time.monotonic() + 60
        while True:
            pet = slots(page)[slot]
            assert pet, ('No pet in the slot to put back', slot)
            if pet['out']: break
            assert time.monotonic() < until, ('The pet did not come out of the Door', slot, pet)
            page.wait_for_timeout(200)
        point = None
        for attempt in range(120):
            point = fixture(page, '(R,C,G,a)=>C.scruff(R,a)', {'slot': slot})
            assert point is not None, ('The pet left before it was carried', slot)
            if not point.get('missing'):
                page.mouse.move(point['x'], point['y']); page.mouse.down(button='right'); ticks(poll, tick, 4)
                state = fixture(page, '(R,C,G,a)=>C.place(R,a)', {'slot': slot})
                if state and state['state'] == 9 and state['held']: break
                page.mouse.up(button='right')
            ticks(poll, tick, 3)
        else:
            raise AssertionError({'grab': fixture(page, '(R,C,G,a)=>C.place(R,a)', {'slot': slot}), 'slot': slot})
        for _ in range(200):
            state = fixture(page, '(R,C,G,a)=>C.place(R,a)', {'slot': slot})
            assert state and state['state'] == 9 and state['held'], ('The pet was let go before the Door', state)
            if state['distance'] < 20: break
            point = {'x': point['x'] + max(-12, min(12, state['door']['x'] - state['pet']['x'])), 'y': point['y'] + max(-12, min(12, state['door']['y'] - state['pet']['y']))}
            page.mouse.move(point['x'], point['y']); ticks(poll, tick, 1)
        ticks(poll, tick, 4)
        page.mouse.up(button='right')
        until = time.monotonic() + 90
        while slots(page)[slot] is not None:
            assert time.monotonic() < until, ('The pet dropped at the Door did not leave its slot', slot, fixture(page, '(R,C,G,a)=>C.place(R,a)', {'slot': slot}))
            page.wait_for_timeout(200)
        evidence['putBack'].append({'slot': slot, 'seconds': round(time.monotonic() - begun, 1)})

    def free_slot(page, poll, tick, prefer=None, keep=()):
        """A free slot, by putting a pet back when both are taken: `prefer` first, never one of `keep`. A stray may walk
        into a slot that was just freed (the Door is not locked), so the slots are looked at again each time."""
        for _ in range(4):
            now = slots(page)
            free = [i for i in (0, 1) if now[i] is None]
            if prefer in free: return prefer
            if free and prefer is None: return free[0]
            taken = [i for i in ((prefer,) if prefer is not None else ()) + (0, 1) if now[i] is not None and i not in keep]
            assert taken, ('No slot may be freed', now, keep)
            put_back(page, poll, tick, taken[0])
        raise AssertionError(('No free slot after four pets were put back', slots(page)))

    def pick(page, poll, tick, slot, arm):
        """Pick A Pet > Bunny in a free slot, with the next bunny's LnZ load answered as `arm` says."""
        assert slots(page)[slot] is None, ('The slot is taken', slot)
        count = fixture(page, '(R,C,G,a)=>C.armPick(R,a)', arm) + 1
        press_adoption(page, poll, tick, slot)
        poll("()=>document.querySelector('[data-native-popup=true]')!==null", timeout=30)
        rows = page.locator('[data-native-popup=true] [data-command-id]')
        next(row for row in rows.all() if row.text_content() == 'Bunny').click()
        until = time.monotonic() + 60
        while not fixture(page, '(R,C,G,a)=>C.picked(R,a)', {'slot': slot, 'count': count}):
            assert time.monotonic() < until, ('The picked bunny did not arrive', arm)
            page.wait_for_timeout(100)
        ticks(poll, tick, 10)

    def pictures(page, slot, name, turned=False):
        for label, age in (('young', 12), ('adult', 100)):
            save_png(fixture(page, '(R,C,G,a)=>C.portrait(R,a)', {'slot': slot, 'age': age}), out / f'{name}-{label}.png')
        for label, turn in (TURNS if turned else ()):
            save_png(fixture(page, '(R,C,G,a)=>C.portrait(R,a)', {'slot': slot, 'age': 100, 'turn': turn}), out / f'{name}-{label}.png')

    def described(page, slot, keep_signature=False):
        row = fixture(page, '(R,C,G,a)=>C.describe(R,a)', {'slot': slot})
        return row if keep_signature else {key: value for key, value in row.items() if key != 'signature'}

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            context = browser.new_context(viewport={'width': 1200, 'height': 900})
            page = None
            try:
                record('starting', origin=origin)
                page, errors, poll, tick = start(context, origin, args.runtime)
                assert native(page, AREA) == 'Adoption Center'
                fur = native(page, FUR)
                record('slots at the start', slotsAtStart=slots(page))
                if args.part in COATS:
                    coats = COATS[args.part]; codes = native(page, CODES, coats); rows = []; slot = None
                    for n, (coat, code) in enumerate(zip(coats, codes), FIRST[args.part]):
                        # The slot of the bunny before is freed and used again; the other slot's stray stays where it is.
                        slot = free_slot(page, poll, tick, prefer=slot)
                        pick(page, poll, tick, slot, {'seed': code})
                        row = described(page, slot)
                        assert row['seed'] == code, (coat, row)
                        if coat[1] == 'classic':
                            assert row['coat'] is None and 'cottonwhite.bmp' in row['textures'], (coat, row)
                        else:
                            assert row['coat'] and row['coat']['pattern'] == coat[1] and set(row['textures']) == {fur}, (coat, row)
                        pictures(page, slot, f'{n:02d}-{coat[0]}', turned=args.part == 'patterns')
                        rows.append({'label': coat[0], **row}); record('coat ' + coat[0], coats=rows)
                elif args.part == 'litter':
                    codes = native(page, CODES, list(LITTER))
                    slot = free_slot(page, poll, tick)
                    pick(page, poll, tick, slot, {'seed': codes[0]})
                    other = free_slot(page, poll, tick, prefer=1 - slot, keep=(slot,))
                    assert other == 1 - slot
                    pick(page, poll, tick, other, {'seed': codes[1]})
                    parents = {'dam': {'label': LITTER[0][0], **described(page, slot)}, 'sire': {'label': LITTER[1][0], **described(page, other)}}
                    assert parents['dam']['seed'] == codes[0] and parents['sire']['seed'] == codes[1], parents
                    record('parents', parents=parents)
                    before = fixture(page, '(R,C)=>C.memory(R)')
                    made = fixture(page, '(R,C,G,a)=>C.makeLitter(R,a)', {'mother': slot, 'father': other, 'count': KITS_MADE})
                    kits = made['kits']
                    # probe: the native memory before and after one more kit that was made and given up at once.
                    record('litter', kits=kits, areaOrder=list(kits[0]['areas']), memoryBeforeLitter=before, kitMemoryProbe=made['probe'],
                           kitLeavesNothing=made['probe']['before'] == made['probe']['after'])
                    for kit in kits:
                        assert 'neither' not in kit['areas'].values() and 'neither' not in kit['young'].values(), kit
                        assert all(kit['young'][area] == source for area, source in kit['areas'].items()), ('the young LnZ agrees with the adult one', kit)
                        assert not kit['whole'] or len(set(kit['areas'].values())) == 1, ('a whole coat is one parent\'s', kit)
                    assert {source for kit in kits for source in kit['areas'].values()} == {'dam', 'sire'}, ('both parents show in the kits', kits)
                    # The pictures change a pet's age, so the parents' are taken after the kits were made.
                    pictures(page, slot, 'parent-dam-' + LITTER[0][0], turned=True); pictures(page, other, 'parent-sire-' + LITTER[1][0])
                    try:
                        # Each kit is shown in the sire's slot, which is freed for it.
                        for kit in kits:
                            assert free_slot(page, poll, tick, prefer=other, keep=(slot,)) == other
                            pick(page, poll, tick, other, {'kit': kit['kit']})
                            row = described(page, other)
                            assert row['seed'] == kit['seed'], (kit, row)
                            sources = ''.join(source[0] for source in kit['areas'].values())
                            pictures(page, other, f"kit-{kit['kit']}-{'whole' if kit['whole'] else 'areas'}-{sources}", turned=True)
                            record(f"kit {kit['kit']} shown")
                    finally:
                        # The kits this check made are given up the way Mate gives up a kit (4c7200 and its allocation):
                        # kept, they are what the first run's close counted as native memory still in use.
                        record('kits released', memoryAfterRelease=fixture(page, '(R,C)=>C.releaseLitter(R)'))
                    assert made['probe']['before'] == made['probe']['after'], ('a kit made and given up left native memory in use', made['probe'])
                else:
                    code = native(page, CODES, [SAVED])[0]; name = names()['adopted']
                    slot = free_slot(page, poll, tick)
                    pick(page, poll, tick, slot, {'seed': code})
                    preview = described(page, slot, keep_signature=True)
                    assert preview['seed'] == code, preview
                    save_png(native(page, "async(R,C,G,slot)=>{const {world,heap}=R.owners,a=world.global66aacc.execution['field'+(0x3cf0+slot*16).toString(16)];const {createNativePetPicture}=await import('/petz/native-pet-picture.js');createNativePetPicture(world).capture(a);const x=heap.readPointer(a.execution.field4b64,0x1404),h=heap.readPointer(x,4),b=Array.from(world.globalLock(h));world.globalUnlock(h);return b;}", slot), out / 'picked.png')
                    adopt(page, poll, tick, 'Bunny', name)
                    initial = native(page, ROSTER, name)
                    assert initial == preview['signature'], 'the adopted bunny is the picked one'
                    save_petz(page)
                    poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved \\d+ pets? in this browser\\.$/.test(e.textContent))", timeout=90)
                    files = page.evaluate("async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),s=await openBrowserNativePetStorage();try{return(await s.loadFiles()).map(f=>({name:f.name,bytes:Array.from(f.bytes)}));}finally{s.close();}}")
                    saved = next(f for f in files if f['name'] == name + '.pet')
                    (out / (name + '.pet')).write_bytes(bytes(saved['bytes']))
                    record('saved', seed=code, bytes=len(saved['bytes']))
                    close_observed(page, poll, lambda value: record('closed-before-reload', closed=value))
                    page.close()
                    page, errors, poll, tick = start(context, origin, args.runtime)
                    # Saved LnZ text is parsed when the pet is taken out; a pet still in the Case has empty arrays.
                    if not native(page, ROSTER, name)['adult']['balls']:
                        target = native(page, CASE_SLOT); assert target
                        page.mouse.move(target['x'], target['y']); page.mouse.down()
                        ticks(poll, tick, 2)
                        page.mouse.up()
                        poll("()=>document.querySelector('[data-native-popup=true]')!==null", timeout=30)
                        pet_id = native(page, "(R,C,G,name)=>{const w=R.owners.world,t=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));return w.getNativePetRegistry().descriptorRows().slice(0,w.global66aa04).find(r=>t(r.field2)===name).field0;}", name)
                        page.locator(f'[data-native-popup=true] [data-command-id="{pet_id}"]').click()
                        until = time.monotonic() + 60
                        while time.monotonic() < until:
                            restored = native(page, ROSTER, name)
                            if restored and restored['adult']['balls']: break
                            page.wait_for_timeout(100)
                    restored = native(page, ROSTER, name)
                    assert_appearance_equal(initial, restored)
                    assert {path.split('\\')[-1] for path in restored['adult']['textures']} == {fur}, restored['adult']['textures']
                    page.screenshot(path=str(out / 'reloaded-family-room.png'))
                    record('reloaded', kept=True)
                assert not errors, errors
                close_observed(page, poll, lambda value: record('closed', finalClosed=value))
                record('passed', status='passed')
            except BaseException as error:
                record('failed', status='failed', error=repr(error), traceback=traceback.format_exc())
                if page:
                    try:
                        page.screenshot(path=str(out / 'failure.png'), timeout=5000)
                        record('failure-state', slotsAtFailure=slots(page))
                    except BaseException as close_error:
                        record('failure-screenshot-error', closeError=repr(close_error))
                raise
            finally:
                context.close(); browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
