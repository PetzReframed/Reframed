"""Plant and water a seed in the Back Yard with real input on the production page.

The page starts in the Adoption Center (skipPregame). The check adopts a cat
of its own through the public UI (Pick A Pet, Adopt Now, the naming dialog and
the pledge), which puts it in the Family Room, and takes it to the Back Yard
through the Case's Go To button. The first visit's RealFillOnce (10002f90) must have placed the
Watering Can (Sprite_WCan). Then, with real mouse input only:

1. the Case's Daisy Seeds row is pressed (Case input 4e17a0); the Sprite_SBox
   arrives on the cursor and is dropped in the yard. InitToyHostStuff
   (4a28b0) has already dispensed a Sprite_Seed into it;
2. the seed is dragged out of the box and dropped inside the yard's
   planting region (Area region 2);
3. the Watering Can is picked up and held so that its pour rectangle covers
   the seed (Sprite_WCan::RunUpdate 4a5ed0: PourA, then SetRush(3) on the
   seed, +2f8); the seed roots (Sprite_Seed::RunAlways 4a1f90, SetLive) once
   its shortened timer runs out;
4. the planted seed is watered again and must grow at least one stage over
   the following updates (BloomA..UsedAF frames, stage 5 -> 4 ...);
5. the can is held over the cat: Event 14 (can, cursor) reaches Pet +7dc
   EventWateringCan (503b40), which for a cat adds goal 92 (sprayed). The cat
   walks about, so the can follows it until the goal is there.
"""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_adoption_menu import choose_adoption
from tests.petz.native_application_context import native
from tests.petz.check_browser_rehoming import start, pick_a_pet, hold
from tests.petz.check_browser_native_goto import AREA, BUTTON, SNAPSHOT, travel
from tests.petz.built_pets import names

# Everything the check follows, in native client coordinates, plus the client->page transform.
STATE = """async(R,C,G,name)=>{const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
 const {world,manager,windows}=R.owners,area=world.global66a820,shell=world.getShlGlobals(),client=windows.clientElement(shell.field540),b=client.getBoundingClientRect();
 const all=manager.actors.slice(0,manager.actorCount).filter(a=>a&&a.execution),rect=a=>[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c];
 const kind=a=>nativeFamilyRoomToyKind(a.execution.field0),cursor=world.global66a338;
 const can=all.find(a=>kind(a)==='wcan'),text=b=>String.fromCharCode(...b.slice(0,b.indexOf(0))),pet=all.find(a=>isNativeBreedVtable(a.execution.field0)&&text(a.execution.field3696)===name);
 const k=world.global66ab54?.execution;
 return{tick:shell.field368,cursor:[shell.field2f8,shell.field2fc],case:k?[k.field140,k.field144,k.field148,k.field14c]:null,transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight},
  can:can?{rect:rect(can),pouring:can.execution.flag3c68&255,held:can.execution.field3c38===cursor,inArea:can.execution.field3b64===area}:null,
  boxes:all.filter(a=>kind(a)==='tbox'&&a.execution.field0.module.container==='Toyz/Daisy Seeds.toy').map(a=>({rect:rect(a),inArea:a.execution.field3b64===area})),
  seeds:all.filter(a=>kind(a)==='seed').map(a=>{const s=a.execution;return{rect:rect(a),seed:s.flag3c68&255,live:s.flag3c70&255,stage:s.field3c78,percent:s.field3c7c,rush:s.field3c80,timer:s.field3c84,inArea:s.field3b64===area,held:s.field3c38===cursor};}),
  pet:pet?{rect:rect(pet),species:pet.execution.field3ac8,goal:pet.execution.field3d50?.field14?.[0]?.field4??null,goals:(pet.execution.field3d50?.field14??[]).map(g=>g.field4).filter(id=>id>0),state:pet.execution.field3d04,inArea:pet.execution.field3b64===area}:null};}"""
# The visible Case cell of a row whose module path ends with the whole file name `name` ('Feeder.toy' does not find
# 'Bird Feeder.toy'; a name that starts with a backslash is used as it is) (Case 4e1952: +3e0c cells, +3dfc*+3de4 first row).
CASE_ROW = """async(R,C,G,name)=>{const {nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');const {world,heap}=R.owners,s=world.global66ab54.execution;
 for(let i=0;i<s.field3e10;i++){const index=s.field3dfc*s.field3de4+i;if(index>=s.field3dcc)break;const row=nativeLoadInfoRows(s.field3dc8)[index].backing,text=String.fromCharCode(...row.subarray(0x202,0x202+260)).split('\\0')[0];
  if(('\\\\'+text).endsWith(name[0]==='\\\\'?name:'\\\\'+name)){const d=new DataView(heap.bytes(s.field3e0c,i*16,16).buffer,heap.bytes(s.field3e0c,i*16,16).byteOffset,16);return{x:(d.getInt32(0,true)+d.getInt32(8,true))>>1,y:(d.getInt32(4,true)+d.getInt32(12,true))>>1,text};}}
 return null;}"""
# The Adoption Center's two pet slots (Sprite_Adpt +3ce4, +3cf4): a pet there, and out of its kennel (+3e0c clear).
SLOTS = "R=>{const s=R.owners.world.global66aacc.execution;return[0,1].map(i=>{const p=s['field'+(0x3ce4+i*16).toString(16)].fieldc;return p?{out:!(Number(p.execution.flag3e0c)&255)}:null;});}"
centre = lambda r: ((r[0] + r[2]) // 2, (r[1] + r[3]) // 2)


def adopt_cat(page, poll, tick, breed, name, owner):
    """Pick A Pet, Adopt Now, the naming dialog and the pledge. Adopt Now (4de7a0) asks a name for every pet that
    is out, slot 0 first, and a walk-in stray can hold the other slot: a name given to the first dialog would
    adopt the stray. Only the pet picked here is named; every other naming dialog is cancelled."""
    slot, menu = pick_a_pet(page, poll, tick)
    command = next(c for c, label, _ in menu if label == breed)
    choose_adoption(page, command)
    until = time.monotonic() + 60
    while not (native(page, SLOTS)[slot] or {}).get('out'):
        assert time.monotonic() < until, 'no adoption pet'
        page.wait_for_timeout(100)
    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
    order = [i for i, pet in enumerate(native(page, SLOTS)) if pet and pet['out']]; assert slot in order, order
    hold(page, poll, tick, native(page, BUTTON, ['global66aacc', 0x3c80, None]), False)
    for index in order:
        naming = page.locator('[role=dialog][data-native-dialog-id="163"]'); naming.last.wait_for(timeout=60000)
        handle = naming.last.element_handle()
        if index == slot:
            for control, value in (('1102', name), ('1103', owner)):
                naming.last.locator(f'[data-native-control-id="{control}"]').click()
                page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(value)
            naming.last.locator('[data-native-control-id="1"]').click()
            pledge = page.locator('[role=dialog][data-native-dialog-id="164"]'); pledge.wait_for(timeout=30000)
            pledge.locator('[data-native-control-id="1"]').click()
        else:
            naming.last.locator('[data-native-control-id="2"]').click()
        page.wait_for_function('e=>!e.isConnected', arg=handle, timeout=30000)
    deadline = time.monotonic() + 120
    while native(page, AREA) != 'Family Room':
        assert time.monotonic() < deadline, 'Adopt Now did not finish'
        page.wait_for_timeout(100)


def run(browser, origin, screenshot=None, runtime='worker'):
    CAT = names()['adopted']  # the cat this check adopts, by role (tests/petz/test-pets.js ADOPTION_NAMES)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, _, _ = start(context, origin, runtime)

        def poll(expression, arg=None, timeout=300):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count(): notice.first.get_by_role('button').first.click(); continue
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        wait = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        state = lambda: native(page, STATE, CAT)

        def to_page(x, y):
            t = state()['transform']
            return t['left'] + x * t['sx'], t['top'] + y * t['sy']

        def move(x, y, steps=8):
            px, py = to_page(x, y); page.mouse.move(px, py, steps=steps); wait(2)

        # Adopt the cat (Adopt Now leaves it in the Family Room), wait until it has come in, go to the Back Yard.
        adopt_cat(page, poll, tick, 'Calico', CAT, 'Owner Alpha')
        until = time.monotonic() + 300
        while True:
            pet = state()['pet']
            if pet and pet['inArea'] and pet['state'] not in (13, 15, 16): break
            if time.monotonic() > until: raise AssertionError({'pet': pet})
            wait(5)
        assert pet['species'] == 0, pet   # adjective 1: a cat
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Back Yard')
        wait(20)
        out = {'arrival': state()}
        assert out['arrival']['can'] and out['arrival']['can']['inArea'], out   # RealFillOnce placed the Watering Can

        # 1. Take the Daisy Seeds box out of the Case and drop it in the yard.
        row = native(page, CASE_ROW, 'Daisy Seeds.toy'); assert row, 'Daisy Seeds row not visible in the Case'
        # Region 2 points, the one farthest from the cat, so the presses that follow reach the toys.
        def clear_point(points):
            p = state()['pet']; px, py = centre(p['rect']) if p else (-1000, -1000)
            c = state()['case'] or [0, 0, 0, 0]
            free = [q for q in points if not (c[0] - 80 <= q[0] < c[2] + 80 and c[1] - 80 <= q[1] < c[3] + 80)] or points
            return max(free, key=lambda q: (q[0] - px) ** 2 + (q[1] - py) ** 2)

        def away_from_cat(x, y):
            # Wait while the cat covers the point a press is about to use.
            for _ in range(60):
                p = state()['pet']
                if not p or not (p['rect'][0] - 10 <= x < p['rect'][2] + 10 and p['rect'][1] - 10 <= y < p['rect'][3] + 10): return
                wait(10)

        bx, by = clear_point([(150, 650), (450, 700), (650, 650), (860, 700)])
        move(row['x'], row['y']); page.mouse.down(); wait(3)
        move(bx, by); wait(3); page.mouse.up(); wait(10)
        boxes = state()['boxes']; assert boxes and boxes[-1]['inArea'], state()
        seeds = state()['seeds']; assert seeds, state()   # InitToyHostStuff dispensed a seed
        out['box'] = boxes[-1]; out['seedInBox'] = seeds[-1]

        # 2. Drag the seed out of the box and drop it in the planting region (region 2).
        sx, sy = centre(seeds[-1]['rect']); away_from_cat(sx, sy); move(sx, sy); page.mouse.down(); wait(3)
        dx, dy = clear_point([(120, 700), (330, 640), (600, 720), (900, 720)])
        move(dx, dy); wait(3); page.mouse.up(); wait(10)
        seed = [s for s in state()['seeds'] if s['inArea']]; assert seed, state()
        out['dropped'] = seed[-1]

        # 3. Water the lying seed: hold the can so its pour rectangle (left quarter of
        # its lower half) covers the seed's centre.
        def water(target_rect, ticks, follow=False):
            # Grab the can: try points across its body until the cursor holds it (transparent pixels miss).
            # The Case and the cat lie above the can, so only points outside them can reach it.
            # The cat can push or carry the can, and a box may lie on it: each try waits until the can rests
            # where the cat is not, and takes the next point of its body that nothing else covers.
            inside = lambda q, k: k[0] <= q[0] < k[2] and k[1] <= q[1] < k[3]
            for attempt in range(16):
                for _ in range(120):
                    s = state(); rect = s['can']['rect']; p = s['pet']['rect'] if s['pet'] else [0, 0, 0, 0]
                    wait(3)
                    if state()['can']['rect'] == rect and not (rect[0] < p[2] + 10 and p[0] - 10 < rect[2] and rect[1] < p[3] + 10 and p[1] - 10 < rect[3]): break
                s = state(); l, tp, r, b = s['can']['rect']
                covers = [s['case'] or [0, 0, 0, 0]] + [x['rect'] for x in s['boxes'] + s['seeds'] if x['inArea']]
                grid = [(int(l + (r - l) * fx / 10), int(tp + (b - tp) * fy / 10)) for fx in range(2, 9) for fy in range(2, 9)]
                grid = [q for q in grid if not any(inside(q, k) for k in covers)]
                grid.sort(key=lambda q: (q[0] - (l + r) / 2) ** 2 + (q[1] - (tp + b) / 2) ** 2)
                if not grid: continue
                cx, cy = grid[attempt % len(grid)]
                move(cx, cy); page.mouse.down(); wait(3)
                if state()['can']['held']: break
                page.mouse.up(); wait(3)
            assert state()['can']['held'], state()

            def aim():
                c = state()['can']; l, t, r, b = c['rect']
                px, py = (l + (r - l) // 8, t + 3 * (b - t) // 4)
                tx, ty = centre(target_rect() if callable(target_rect) else target_rect)
                hx, hy = state()['cursor']
                move(hx + tx - px, hy + ty - py, steps=4)
            for _ in range(4): aim()
            seen = []
            for _ in range(ticks // 5):
                # follow: the target moves, so aim again before each look and stop once the cat has goal 92.
                if follow: aim()
                else: wait(5)
                s = state(); seen.append({'held': s['can']['held'], 'can': s['can']['rect'], 'pouring': s['can']['pouring'], 'seeds': [(x['timer'], x['rush'], x['stage'], x['live']) for x in s['seeds'] if x['inArea']], 'goal': s['pet']['goal'] if s['pet'] else None, 'goals': s['pet']['goals'] if s['pet'] else [], 'pet': [s['pet']['state'], s['pet']['rect']] if s['pet'] else None})
                if follow and 92 in seen[-1]['goals']: break
            # Put the can down on the lawn away from the Case (releasing it over the Case stores it).
            sx, sy = clear_point([(450, 360), (700, 380), (250, 420), (900, 300)]); move(sx, sy)
            page.mouse.up(); wait(5)
            return seen

        def seed_rect():
            # The cat may pick the seed up and carry it off for a while; wait until one lies in the yard.
            for _ in range(120):
                lying = [s for s in state()['seeds'] if s['inArea']]
                if lying: return lying[-1]['rect']
                wait(10)
            raise AssertionError(state())
        out['firstWatering'] = water(seed_rect, 40)
        assert any(w['pouring'] for w in out['firstWatering']), out['firstWatering']
        after = [s for s in state()['seeds'] if s['inArea']][-1]; out['afterFirstWatering'] = after
        assert after['rush'] == 3 or after['live'], after     # SetRush(3) reached the seed

        # The seed roots once its (shortened) timer runs out.
        until = time.monotonic() + 600
        while not [s for s in state()['seeds'] if s['inArea'] and s['live']]:
            if time.monotonic() > until: raise AssertionError(state())
            wait(20)
        planted = [s for s in state()['seeds'] if s['inArea'] and s['live']][-1]; out['rooted'] = planted
        assert planted['stage'] == 5 and planted['seed'] == 0, planted

        # 4. Water the plant and watch it grow over the following updates.
        out['secondWatering'] = water(seed_rect, 30)
        growth, until = [], time.monotonic() + 600
        while True:
            p = [s for s in state()['seeds'] if s['inArea'] and s['live']][-1]; growth.append((tick(), p['stage'], p['percent'], p['rush']))
            if p['stage'] <= 3: break
            if time.monotonic() > until: break
            wait(20)
        out['growth'] = growth
        assert growth[-1][1] < 5, growth   # at least one stage grown

        # 5. Pour over the cat: Event 14 -> Pet +7dc -> goal 92 (sprayed) for a cat.
        pet_rect = lambda: state()['pet']['rect']
        out['petWatering'] = water(pet_rect, 1500, follow=True)
        out['petGoals'] = sorted({g for w in out['petWatering'] for g in w['goals']})
        assert 92 in out['petGoals'], out['petWatering']
        if screenshot: page.screenshot(path=str(screenshot))
        assert not errors, errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--screenshot', type=Path)
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.screenshot, args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
