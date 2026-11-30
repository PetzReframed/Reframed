"""The Playpen the size of the page (docs petz/world/playpen.md#a-playpen-the-size-of-the-page), with real input.

PETZ_SKIP_PREGAME starts the production page in a 1280 by 720 browser window. The check imports two pets built through
the port's code (a female cat and a male dog, tests/petz/built_pets.py) and reloads. In the Family Room it reads the
room as the game and the page have it: the screen, the work area and the client (Shell +288, +29c, +2ac), the sizes of
the stage's two drawing surfaces, the game window and its client on the page, the game area's styles and box, and the
game's cursor position for one page point. Then it goes to the Playpen with Go To, lets both pets out of the Case
there, unlocks the toys (Cheat Options) and drags the Chicken Treat Box out of the Case search to the lower right of
the stage. It resizes the browser window and reads the stage, the page's game area, the toy and the pets:
- 1280 by 720: the stage is the page at one game pixel per CSS pixel, 1280 by 746 with a 1276 by 696 client, and the
  menu bar is the window's whole width;
- 800 by 600: within a few updates the client is 796 by 576, and the Playpen's pull-back (a port deviation) has put
  the toy and both pets wholly inside it; otherwise the check fails with each pet's rectangle at the pull-back, and
  each pet's state, action and whether the hand holds it, read then;
- the same shrink eight more times, from 1280 by 720 with both pets carried by the hand near each corner and edge:
  both pets wholly inside at the pull-back each time. Afterwards a pet may walk past the edge again, as in the
  original, so nothing requires the pets to stay in view;
- 1920 by 1080: a 1916 by 1056 client on a 1920 by 1106 screen;
- 480 by 360, smaller than Petz 4's smallest Playpen window: the stage stays 560 by 440 (a 556 by 390 client) and the
  page shows it scaled down to 480/560;
- eight quick resizes 30 ms apart, across the 1024 by 768 screen both ways, then 1280 by 720: the game keeps running,
  the stage is the page's, the toy is in view and both pets were wholly inside at the last pull-back.
Back at 1280 by 720, Go To leaves for the Family Room, which must be the room read before the Playpen in every part
read, the cursor's place for the page point included. Twice more, each time from the Playpen and back to the Family
Room, and each entry into the Playpen, which brings both pets along, must leave them wholly inside its client (the
entry's hold):
- with the menu bar hidden in the Playpen (M), where the stage is 22 rows taller: the room has the same window and
  stage, its game area 48 rows up, and with the bar shown again it is the room read first;
- after a native Close in the Playpen and a reload, which starts the game there with the stage applied at the start
  and no room placement before it: the toy is where it was before the Close, and the room is the room read first.
After every resize the page's layout is checked as a fact, not only as numbers: the menu bar shown (or hidden where the
step hides it) with its box, the game window's client from the bar's bottom edge (the page's top with the bar hidden)
down to the window's bottom less its 2-pixel border, and the window down to the page's bottom, as wide as the stage. A
stage that stays wrong for more than a second fails with the bar's box and state and the page's sizes. The carries
press only where the game's picture is under the pointer, never on a page control over it such as the Case's gear,
and the menu bar must still be shown after them.
The pets are read by the game itself, at the moment of the pull-back, since they may walk off again at once: the check
wraps world.applyNativeStage, which the shell timer calls at the start of each update before the world update (404310,
browser-native-stage.js). The wrapper records the pets' rectangles (+140) when that call has applied a new stage, that
is right after the resize's WM_SIZE and its pull-back and before any pet takes its next step, and at the first update
after a scene change, before which no pet has moved since the entry: the update that changes the scene does nothing
else (the world update returns after transitionOrPause). The check then reads the records instead of the pets' places.
The page runs in its default worker runtime; --runtime main pins the main-thread runtime instead."""
import re
import argparse, json, threading, time
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.built_pets import names, pet_files, pet_id
from tests.petz.check_browser_native_goto import AREA, press, travel, unlock_desktop_test_toys
from tests.petz.check_browser_native_options import start
from tests.petz.native_case_admission_browser import admit_native_case_pet_out
from tests.petz.check_browser_case_search import STATE as CASE_SEARCH
from tests.petz.check_browser_native_carpet_ground_hole import filtered_case_point
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_treat_box_press import STATE as TREAT_BOXES
from tests.petz.check_browser_native_family_mode_upgrade import close_game

ROLES = ('femaleCat', 'maleDog')
# A room as the game has it: the screen, the work area, the client rectangle (+2ac) and the sizes of the stage's buffer
# and screen surfaces (renderer +8 and +c, made by 48dd40).
ROOM = """R=>{const {world,heap}=R.owners,s=world.getShlGlobals(),c=s.field2ac,stage=world.global668e30;
 const size=p=>{if(!p)return null;const b=heap.bytes(p,0x14,8),d=new DataView(b.buffer,b.byteOffset,8);return[d.getInt32(0,true),d.getInt32(4,true)];};
 return{screen:[s.field290-s.field288,s.field294-s.field28c],work:[s.field2a4-s.field29c,s.field2a8-s.field2a0],client:[c.left,c.top,c.right,c.bottom],
  buffer:size(heap.readPointer(stage,8)),surface:size(heap.readPointer(stage,0xc))};}"""
# The same room on the page: the game window's place and size, its client, and the game area's styles and box.
WINDOW = """()=>{const w=document.querySelector('[data-petz-main-window]'),c=w.querySelector('[data-desktop-client]'),k=document.querySelector('[data-game-view]').firstElementChild;
 const box=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.width,r.height];};
 return{window:[w.style.left,w.style.top,w.style.width,w.style.height],client:[c.clientWidth,c.clientHeight],clientBox:box(c),
  workspace:[k.style.width,k.style.height,k.style.marginTop,k.style.marginLeft||'',k.style.transform||''],workspaceBox:box(k)};}"""
# Where the game has its cursor (desktop coordinates) for the pointer's place on the page.
CURSOR = "R=>R.owners.input.cursorPosition()"
MENU_HIDDEN = "hidden=>(document.querySelector('[data-room-menu-hidden=\"true\"]')!==null)===hidden"
# The pets of the current room: each one's rectangle (+140), its state machine's state and action, and whether the hand
# holds it (the readings of tests/petz/check_browser_native_carrying.py).
PETS = """async R=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {world,manager}=R.owners;
 return manager.actors.slice(0,manager.actorCount).filter(a=>{try{const e=a.execution;return isNativeBreedVtable(e.field0)&&e.field3b64===world.global66a820;}catch{return false;}})
  .map(a=>{const s=a.execution;return{rect:[s.field140,s.field144,s.field148,s.field14c],state:a.stateMachine?.field4??null,action:s.field4b30,held:s.field3c38===world.global66a338,holder:s.field3c38!==null};});}"""
# The pets as the game leaves them at a pull-back: world.applyNativeStage, which the shell timer calls before each world
# update, wrapped once to record the current room's pets (their rectangles +140), its name and its client (+2ac) when
# the call has applied a new stage (applied) and at the first call after the room changed (entered). Answers how many
# records there are, so a step reads only its own.
RECORD = """async R=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {world,manager}=R.owners;
 if(!world.playpenCheckRecords){const apply=world.applyNativeStage,records=[];let area=world.global66a820;
  const name=b=>b?String.fromCharCode(...b.slice(0,b.indexOf(0))):null;
  const pets=()=>manager.actors.slice(0,manager.actorCount).filter(a=>{try{const e=a.execution;return isNativeBreedVtable(e.field0)&&e.field3b64===world.global66a820;}catch{return false;}}).map(a=>{const s=a.execution;return[s.field140,s.field144,s.field148,s.field14c];});
  world.applyNativeStage=function(){const applied=apply.call(this)===true,entered=world.global66a820!==area;area=world.global66a820;
   if(applied||entered){const c=world.getShlGlobals().field2ac;records.push({applied,entered,area:name(area?.field32a),client:[c.right-c.left,c.bottom-c.top],pets:pets()});}
   return applied;};
  world.playpenCheckRecords=records;}
 return world.playpenCheckRecords.length;}"""
RECORDS = "R=>R.owners.world.playpenCheckRecords"
# The page's layout of the Playpen: the page's size, the menu bar (its switch's state, box, height and display), the
# game window and its client, and the game area's box and styles.
LAYOUT = """()=>{const box=e=>{if(!e)return null;const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];};
 const w=document.querySelector('[data-petz-main-window]'),bar=w?.querySelector('[data-desktop-menu]'),c=w?.querySelector('[data-desktop-client]'),k=document.querySelector('[data-game-view]')?.firstElementChild;
 return{page:[innerWidth,innerHeight],visual:[visualViewport?.width??null,visualViewport?.height??null],barHidden:document.querySelector('[data-room-menu-hidden="true"]')!==null,
  bar:box(bar),barHeight:bar?.offsetHeight??null,barDisplay:bar?getComputedStyle(bar).display:null,window:box(w),client:box(c),workspace:box(k),
  workspaceStyle:k?[k.style.width,k.style.height,k.style.marginTop,k.style.marginLeft||'',k.style.transform||'']:null};}"""
# Whether a press at this page point reaches the game's picture: the topmost element there is the game window's canvas,
# not a page control over it (the Case's gear, which shows or hides the menu bar, its magnifier or its camera zone).
ON_GAME = "([x,y])=>{const e=document.elementFromPoint(x,y);return e?.tagName==='CANVAS'&&Boolean(e.closest('[data-desktop-client]'));}"
# Where the pets are put before a shrink of the Playpen (client coordinates of the 1276 by 696 client): near each corner
# and edge. The second pet goes 160 pixels towards the middle of the first's row.
PLACES = [('top left', (90, 90)), ('top', (560, 90)), ('top right', (1186, 90)), ('right', (1186, 348)),
          ('bottom right', (1186, 600)), ('bottom', (560, 600)), ('bottom left', (90, 600)), ('left', (90, 348))]


def inside(rect, client):
    """The whole rectangle is inside the client."""
    return rect[0] >= 0 and rect[1] >= 0 and rect[2] <= client[0] and rect[3] <= client[1]
# The logical desktop's sizes: the screen (+288..+294), the work area (+29c..+2a8) and the main window's client (+2ac).
STAGE = """R=>{const s=R.owners.world.getShlGlobals(),c=s.field2ac;
 return{screen:[s.field290-s.field288,s.field294-s.field28c],work:[s.field2a4-s.field29c,s.field2a8-s.field2a0],client:[c.right-c.left,c.bottom-c.top]};}"""
# The page's game area (the workspace, the game view's first child) and the main window's menu bar on the page.
PAGE = """()=>{const w=document.querySelector('[data-game-view]').firstElementChild,r=w.getBoundingClientRect(),
 bar=document.querySelector('[data-petz-main-window] [role=menubar]').getBoundingClientRect();
 return{width:w.style.width,height:w.style.height,transform:w.style.transform||'',left:r.left,barLeft:bar.left,barRight:bar.right,page:innerWidth};}"""


def in_view(rect, client):
    """The middle of the rectangle is inside the client."""
    x, y = (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2
    return 0 <= x <= client[0] and 0 <= y <= client[1]


def run(browser, origin, runtime):
    context = browser.new_context(viewport={'width': 1280, 'height': 720})
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        files = pet_files(*ROLES)
        for role in ROLES:
            page.locator('input[type=file]').set_input_files({'name': names()[role] + '.pet', 'mimeType': 'application/octet-stream', 'buffer': files[role].read_bytes()})
            page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
            page.evaluate("()=>{for(const n of document.querySelectorAll('[role=status]'))n.textContent='';}")
        page.close(); page, errors, poll, tick = start(context, origin, runtime)
        wait = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        records = lambda: native(page, RECORD)  # installs the recorder once; answers the count of records
        records()
        out = {}
        if native(page, AREA) == 'Adoption Center': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        assert native(page, AREA) == 'Family Room', native(page, AREA)
        page.evaluate("()=>window.scrollTo(0,0)"); box = page.evaluate(WINDOW)['clientBox']; point = (box[0] + 300, box[1] + 200)

        def room(cursor=True):
            """The room as the game and the page have it, and where the page point lands in the game. A room's page is
            taller than this window and a click on a menu row can scroll it, so it is read scrolled to the top."""
            page.evaluate("()=>window.scrollTo(0,0)"); page.wait_for_timeout(100)
            state = {'area': native(page, AREA), 'stage': native(page, ROOM), 'page': page.evaluate(WINDOW)}
            if cursor:
                page.mouse.move(*point, steps=4); wait(2); state['cursor'] = native(page, CURSOR)
            return state

        def leave(cursor=True):
            """Go To the Family Room from the Playpen, and the room then."""
            travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room'); wait(4)
            return room(cursor)

        def menu_bar(shown):
            """M on the game window's client, as a player shows or hides the menu bar."""
            page.locator('[data-petz-main-window] [data-desktop-client]').focus(); page.keyboard.press('m')
            poll(MENU_HIDDEN, not shown); wait(4)

        out['roomBefore'] = room()
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Playpen')
        assert native(page, AREA) == 'Playpen', native(page, AREA)
        for role in ROLES: admit_native_case_pet_out(page, poll, pet_id(files[role]))
        unlock_desktop_test_toys(page, poll)
        token = drop_treat_box(page, poll, tick, wait, (0.9, 0.85))

        def settle(client, menu_shown=True, scaled=False):
            """The stage the game has applied once its client is `client` (an update after the page asked), and the page
            laid out for it (layout_facts; a stage shown scaled down is checked for the bar only). A stage that stays the
            same and is not that one for more than a second fails, with the menu bar's box and state and the page's sizes."""
            same_since, last = None, None
            for _ in range(200):
                stage = native(page, STAGE)
                if stage['client'] == client:
                    layout_facts(stage, menu_shown, scaled); return stage
                if stage != last: same_since, last = time.monotonic(), stage
                elif time.monotonic() - same_since > 1:
                    raise AssertionError({'stage': stage, 'client': client, 'layout': page.evaluate(LAYOUT)})
                page.wait_for_timeout(50)
            raise AssertionError({'stage': stage, 'client': client, 'layout': page.evaluate(LAYOUT)})

        def layout_facts(stage, menu_shown, scaled=False):
            """The Playpen as the page lays it out: the game window's client from the menu bar's bottom edge (from the
            page's top with the bar hidden) to the window's bottom less the window's 2-pixel border, the window down to
            the page's bottom and as wide as the stage, and the bar shown or hidden as the step has it."""
            for _ in range(20):
                shown = page.evaluate(LAYOUT)
                top = shown['bar'][3] if menu_shown else 0
                facts = {'bar': shown['barHidden'] == (not menu_shown) and (shown['barHeight'] > 0) == menu_shown}
                if not scaled:
                    facts.update({'clientTop': abs(shown['client'][1] - top) < 0.5,
                                  'clientBottom': abs(shown['client'][3] - (shown['page'][1] - 2)) < 0.5,
                                  'windowBottom': abs(shown['window'][3] - shown['page'][1]) < 0.5,
                                  'windowWidth': abs(shown['window'][2] - shown['window'][0] - stage['work'][0]) < 0.5})
                if all(facts.values()): return
                page.wait_for_timeout(50)
            raise AssertionError({'layoutFacts': facts, 'stage': stage, 'layout': shown})

        def resize(width, height, client, scaled=False):
            """The browser window is resized; the game applies the stage at an update soon after."""
            page.set_viewport_size({'width': width, 'height': height})
            return settle(client, scaled=scaled)

        def toy():
            return next(b['rect'] for b in native(page, TREAT_BOXES)['boxes'] if b['token'] == token)

        def pulled_in(since, client=None):
            """Both pets wholly inside the client at the pull-back, read from the records made since record `since`:
            the last stage applied with `client`, or with no client given the first update after the Playpen was entered
            (inside the client it had then). Else the check fails with that record and each pet's state and action now,
            and whether the hand holds it."""
            made = native(page, RECORDS)[since:]
            if client is None:
                found = [r for r in made if r['entered'] and r['area'] == 'Playpen'][:1]
            else:
                found = [r for r in made if r['applied'] and r['client'] == client][-1:]
            assert found, {'noPullBackRecord': {'client': client}, 'records': made}
            record = found[0]
            if len(record['pets']) != 2 or not all(inside(rect, record['client']) for rect in record['pets']):
                raise AssertionError({'petsOutOfView': record, 'petsNow': native(page, PETS)})
            return record

        to_page = lambda x, y: page.locator('[data-petz-main-window] canvas').first.evaluate("(c,[x,y])=>{const r=c.getBoundingClientRect();return [r.left+x*r.width/c.width,r.top+y*r.height/c.height];}", [x, y])

        def place_pets(at):
            """Each pet picked up by the hand and put down near `at`, with real input: a press on the pet (its middle,
            then higher and lower), and when the hand holds it, a drag and a release. A point where a page control lies
            over the game's picture (the Case's gear, which shows or hides the menu bar) is not pressed. Answers which
            pets were carried; the menu bar must still be shown afterwards."""
            carried = []
            for index in range(2):
                target = (at[0] + (160 if at[0] < 638 else -160) * index, at[1])
                for share in (0.5, 0.35, 0.65):
                    r = native(page, PETS)[index]['rect']
                    point = to_page((r[0] + r[2]) // 2, int(r[1] + (r[3] - r[1]) * share))
                    if not page.evaluate(ON_GAME, point): continue
                    page.mouse.move(*point, steps=4); page.mouse.down(); wait(3)
                    if native(page, PETS)[index]['held']:
                        page.mouse.move(*to_page(*target), steps=10); wait(3); page.mouse.up(); wait(5); carried.append(True); break
                    page.mouse.up(); wait(3)
                else:
                    carried.append(False)
            shown = page.evaluate(LAYOUT)
            assert not shown['barHidden'] and shown['barHeight'] > 0, ('a press hid the menu bar', at, shown)
            return carried

        out['1280x720'] = {'stage': native(page, STAGE), 'page': page.evaluate(PAGE), 'toy': toy()}
        assert out['1280x720']['stage'] == {'screen': [1280, 768], 'work': [1280, 746], 'client': [1276, 696]}, out
        shown = out['1280x720']['page']
        assert [shown['width'], shown['height'], shown['transform']] == ['1280px', '746px', ''], out
        assert shown['barLeft'] <= 2 and shown['barRight'] >= shown['page'] - 2, ('the menu bar is the window\'s width', out)

        since = records()
        out['800x600'] = {'stage': resize(800, 600, [796, 576])}
        out['800x600']['toy'] = toy()
        assert in_view(out['800x600']['toy'], [796, 576]) and out['800x600']['toy'][2] <= 796 and out['800x600']['toy'][3] <= 576, out
        out['800x600']['pets'] = pulled_in(since, [796, 576])

        # The shrink again from pets put near each corner and edge of the larger Playpen (carried there by the hand).
        out['fromPlaces'] = []
        for name, at in PLACES:
            resize(1280, 720, [1276, 696]); wait(4)
            placed = place_pets(at)
            placed_at = [p['rect'] for p in native(page, PETS)]
            since = records(); resize(800, 600, [796, 576])
            out['fromPlaces'].append({'at': name, 'carried': placed, 'before': placed_at, 'after': pulled_in(since, [796, 576])})

        out['1920x1080'] = {'stage': resize(1920, 1080, [1916, 1056])}
        assert out['1920x1080']['stage'] == {'screen': [1920, 1106], 'work': [1920, 1106], 'client': [1916, 1056]}, out

        out['480x360'] = {'stage': resize(480, 360, [556, 390], scaled=True)}
        wait(4); out['480x360']['page'] = page.evaluate(PAGE)
        assert out['480x360']['stage'] == {'screen': [1024, 768], 'work': [560, 440], 'client': [556, 390]}, out
        # The browser prints the scale with six decimals, so it is compared as a number.
        scaled = re.fullmatch(r'scale\(([0-9.]+)\) translateY\(-26px\)', out['480x360']['page']['transform'])
        assert scaled and abs(float(scaled.group(1)) - 480 / 560) < 1e-5, out

        # Quick resizes across the 1024 by 768 screen both ways, 30 ms apart, faster than the game's 50 ms updates apply
        # them: each crossing makes the stage's surfaces again, and the asks between two updates are applied together.
        since = records()
        for width, height in [(1300, 800), (900, 560), (1500, 900), (820, 600), (1280, 1000), (700, 500), (1600, 760), (1000, 742)]:
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(30)
        out['quickResizes'] = {'stage': resize(1280, 720, [1276, 696])}
        wait(10)  # the game still runs: poll fails on a page error or a failed game
        assert out['quickResizes']['stage'] == {'screen': [1280, 768], 'work': [1280, 746], 'client': [1276, 696]}, out['quickResizes']
        out['quickResizes']['toy'] = toy()
        assert in_view(out['quickResizes']['toy'], [1276, 696]), out['quickResizes']
        out['quickResizes']['pets'] = pulled_in(since, [1276, 696])
        # Leaving: the room read before the Playpen, in every part, the cursor's place for the same page point included.
        out['roomAfter'] = leave()
        assert out['roomAfter'] == out['roomBefore'], {'before': out['roomBefore'], 'after': out['roomAfter']}

        # The menu bar hidden in the Playpen makes the stage 22 rows taller; the room after it has the same window and
        # stage with its game area 48 rows up, and once the bar is shown it is the room read first. Entering, the pets
        # come along from the Family Room and the entry's hold puts them wholly inside the Playpen's client.
        since = records(); travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Playpen')
        out['entered'] = pulled_in(since)
        menu_bar(False)
        out['hiddenMenu'] = {'stage': settle([1276, 718], menu_shown=False)}
        assert out['hiddenMenu']['stage'] == {'screen': [1280, 768], 'work': [1280, 768], 'client': [1276, 718]}, out['hiddenMenu']
        out['roomHiddenMenu'] = leave(cursor=False)
        hidden, before = out['roomHiddenMenu'], out['roomBefore']
        assert hidden['stage'] == before['stage'] and hidden['page']['window'] == before['page']['window'] and hidden['page']['client'] == before['page']['client'], {'before': before, 'hidden': hidden}
        assert hidden['page']['workspace'][2] == '-48px', hidden
        menu_bar(True)
        out['roomShownMenu'] = room()
        assert out['roomShownMenu'] == before, {'before': before, 'shown': out['roomShownMenu']}

        # A start in the Playpen: Close there, reload. The stage is applied at the start, with no room placement before
        # it, and leaving gives the room read first.
        since = records(); travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Playpen')
        out['enteredAgain'] = pulled_in(since)
        boxes = lambda: [b['rect'] for b in native(page, TREAT_BOXES)['boxes'] if b['module'] == 'Chicken Treat Box']
        wait(4); out['toyBeforeClose'] = boxes()
        assert len(out['toyBeforeClose']) == 1, out['toyBeforeClose']
        assert not errors, errors
        close_game(page, poll)
        page.close(); page, errors, poll, tick = start(context, origin, runtime)
        assert native(page, AREA) == 'Playpen', native(page, AREA)
        out['startedInPlaypen'] = settle([1276, 696])
        assert out['startedInPlaypen'] == {'screen': [1280, 768], 'work': [1280, 746], 'client': [1276, 696]}, out['startedInPlaypen']
        # The toy kept in the Playpen comes back where it was: the Close moved nothing.
        out['toyAfterStart'] = boxes()
        assert out['toyAfterStart'] == out['toyBeforeClose'], {'beforeClose': out['toyBeforeClose'], 'afterStart': out['toyAfterStart']}
        out['roomAfterStart'] = leave()
        assert out['roomAfterStart'] == before, {'before': before, 'afterStart': out['roomAfterStart']}
        assert not errors, errors
        return out
    finally:
        context.close()


def drop_treat_box(page, poll, tick, wait, at):
    """The Chicken Treat Box, found with the Case search and dragged out of the Case to `at` (fractions of the main
    window's client), as tests/petz/check_browser_native_goto.py takes it out on the Desktop. Answers its token."""
    canvas = page.locator('[data-petz-main-window] canvas').first

    def move(x, y):
        point = canvas.evaluate("(c,[x,y])=>{const r=c.getBoundingClientRect();return [r.left+x*r.width/c.width,r.top+y*r.height/c.height];}", [x, y])
        page.mouse.move(*point, steps=8); wait(2)

    if native(page, CASE)['size'] != 1:
        press(page, poll, tick, 'global66ab54', 0x3cc4); wait(10)
    field = page.locator('[data-case-search-field=true] input')
    if not field.is_visible(): page.locator('[data-case-search-button=true]').click()
    field.fill('Chicken Treat Box'); wait(5)
    cell = filtered_case_point(native(page, CASE_SEARCH), 'Chicken Treat Box.toy')
    move(cell['x'], cell['y']); page.mouse.down()
    try:
        wait(3); held = native(page, TREAT_BOXES)['held']
        assert held and held['kind'] == 'tbox' and held['module'] == 'Toyz/Chicken Treat Box.toy', held
        width, height = canvas.evaluate('c=>[c.width,c.height]')
        move(int(width * at[0]), int(height * at[1])); wait(4)
    finally:
        page.mouse.up()
    wait(24)
    if field.is_visible(): field.fill(''); wait(5)
    boxes = [b for b in native(page, TREAT_BOXES)['boxes'] if b['token'] == held['token']]
    assert len(boxes) == 1 and not native(page, TREAT_BOXES)['held'], boxes
    return held['token']


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
