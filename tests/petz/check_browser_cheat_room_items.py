"""Cheat Options > Rooms > Room items on the production page: the list of each room and Bring, through the public panel.

Its own server on a free port with skipPregame (a fresh profile starts in the Adoption Center); no pet is needed. Every
browser is launched headless with --disable-gpu.
- The Adoption Center brings no items of its own: the group says so, the drop-down holds that one line and is off, and
  Bring is off.
- Each room that has items is entered through the game's own Go To (South Seas, Wild West, Arabia, Beach, Fantasy
  Castle, Snow Scene, Circus, Back Yard). There the drop-down must hold exactly the room's list (ROOMS below) and equal
  what the game side reports. Every item named in ROOMS is chosen and Bring pressed; afterwards the game must hold a
  new live toy of that toy file and selector, not marked for deletion: lying in the room four updates later (hosted by
  the Area, with a rectangle that has an area), or, for a host's gift, hosted by the host that has just come into the
  room's host link.
- Bring replaces (BRANCHES below): after a press, the toy the same entry branch of the room made before (an earlier
  Bring's, and for a themed toy or a Wild West find also the one the room made on entering) is gone or marked for
  deletion when it lay in the room just before the press; one that did not lie there (a host took it) must be left.
  The Tumbleweedz and the Carrot, branches of one item, are brought twice. The counts are recorded per press.
- The Haunted Mansion, whose hourly toys are ordinary Case toys, is entered last and must offer nothing, like the
  Adoption Center.
- Refusals, each worded beside Bring and in the panel's error line with no new toy: a second Desert Tortoise (Wild
  West) and a second Hermit Crab (Beach) while the first is there (the brought one, or one the room made by its own
  draw on this visit, which is recorded); a second gift asked for at once, while the first one's host is coming in (Arabia); a
  butterfly once two are in the Back Yard.
  A host that came by itself before the gift was asked for is sent back first (Hosts Options > Send back), which is recorded.
- Phone sizes, in a touch context (Chromium emulation: is_mobile, has_touch; no physical phone) at 390x844 and 844x390:
  the drop-down and Bring are at least 44 pixels high and lie inside the game frame (the stage below the game's menu
  bar), and a touch on Bring brings the chosen item.
- The policy key menu.options.cheat_options.room_item, on two more servers whose keys come from a .env through
  server.shared.runtime_config: disabled, the group shows with the drop-down and Bring off and "Disabled for this game.";
  hidden, there is no Room items group. The game refuses the request in both.
Evidence (evidence.json, policy-evidence.json) and screenshots go to --out/<runtime> (default
local/room-items-cheat/check). --runtime main|worker (default worker)."""
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
import argparse, hashlib, json, tempfile, threading, time, traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.runtime_config import load_runtime_config
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native, application_worker
PANEL = '[data-browser-options="cheat"]'
KEY = 'menu.options.cheat_options.room_item'
GEMS = ['Ruby', 'Diamond', 'Emerald', 'Sapphire']
# room: (the game side's room id, the drop-down's list in order, the items to bring)
ROOMS = {
    'South Seas': ('southSeas', [g + ' (A Host Brings It)' for g in GEMS + ['DoubloonA', 'DoubloonB', 'DoubloonC']] + ['Purple Feather', 'Red Feather', 'Blue Feather', 'Coconut', 'Pirate Flag', 'Pirate Skull', 'Parrot Plush', 'Treasure Chest', 'Mosquito', 'Beetle', 'Blue Butterfly', 'Red Butterfly', 'Green Message Bottle', 'Clear Message Bottle', 'Brown Message Bottle'],
                   ['DoubloonA', 'Purple Feather', 'Red Feather', 'Blue Feather', 'Coconut', 'Pirate Flag', 'Pirate Skull', 'Parrot Plush', 'Treasure Chest', 'Mosquito', 'Beetle', 'Blue Butterfly', 'Red Butterfly', 'Green Message Bottle', 'Clear Message Bottle', 'Brown Message Bottle']),
    'Wild West': ('wildWest', ['Longhorn Skull', 'Arrowhead', 'Fossil', 'Rattlesnake Tail', 'Desert Tortoise', 'Tumbleweedz'], ['Longhorn Skull', 'Arrowhead', 'Fossil', 'Rattlesnake Tail', 'Desert Tortoise', 'Tumbleweedz']),
    'Arabia': ('arabia', ['Olive Treat Dish', 'Blue Tasselled Pillow', 'Genie Lamp', 'Snake Basket', 'Nest Bed'] + [g + ' (A Host Brings It)' for g in GEMS + ['ScarabA', 'ScarabB']], ['ScarabA', 'Olive Treat Dish', 'Blue Tasselled Pillow', 'Genie Lamp', 'Snake Basket', 'Nest Bed']),
    'Beach': ('beach', ['Beach Ball', 'Fish Bone', 'Stick', 'Green Shell', 'Purple Shell', 'Red Shell', 'White Shell', 'Hermit Crab'], ['Beach Ball', 'Fish Bone', 'Stick', 'Green Shell', 'Purple Shell', 'Red Shell', 'White Shell', 'Hermit Crab']),
    'Fantasy Castle': ('fantasyCastle', ['Cat Night Light', 'Unicorn'], ['Cat Night Light', 'Unicorn']),
    'Snow Scene': ('snowScene', ['Carrot'], ['Carrot Seeds']),
    'Circus': ('circus', ['Striped Circus Ball (A Host Brings It)', 'Red And Yellow Circus Ball (A Host Brings It)'], ['Striped Circus Ball']),
    'Back Yard': ('backYard', ['Butterfly'], []),
}
FINDS = ['Longhorn Skull', 'Arrowhead', 'Fossil', 'Rattlesnake Tail']; SHELLS = ['Green Shell', 'Purple Shell', 'Red Shell', 'White Shell']
# Bring replaces. room: [(the items of one entry branch, the toy files of that branch the room may have made on entering
# when Bring replaces that toy too, else None)]. REPEAT: a branch of one item is brought a second time.
BRANCHES = {
    'South Seas': [(ROOMS['South Seas'][2][1:], ROOMS['South Seas'][2][1:] + ['DoubloonA', 'DoubloonB', 'DoubloonC'])],
    'Wild West': [(FINDS, FINDS), (['Tumbleweedz'], None)],
    'Arabia': [(ROOMS['Arabia'][2][1:], ROOMS['Arabia'][2][1:])],
    'Beach': [(['Beach Ball', 'Fish Bone', 'Stick'], ['Beach Ball', 'Fish Bone', 'Stick']), (SHELLS, None)],
    'Fantasy Castle': [(['Cat Night Light', 'Unicorn'], ['Cat Night Light', 'Unicorn'])],
    'Snow Scene': [(['Carrot Seeds'], None)],
}
REPEAT = {'Wild West': 'Tumbleweedz', 'Snow Scene': 'Carrot Seeds'}
NO_ITEMS = {'options': [['', 'This Room Brings No Items Of Its Own']], 'selectDisabled': True, 'bringDisabled': True, 'why': 'This room brings no items of its own.'}
GIFTS = {'DoubloonA', 'ScarabA', 'ScarabB', 'Striped Circus Ball', *GEMS}
FILES = {'Carrot Seeds': ('Carrot Seeds', 1), 'Butterfly': ('Flowers', 1)}  # item id: its toy file and selector, where they differ
ONE_AT_A_TIME = {'Desert Tortoise', 'Hermit Crab'}
ONE_HOST = 'A host brings this item. One host visits at a time (Most hosts at once is 1 in Hosts Options).'
# Every live sprite with a toy or pet module: what it is and who hosts it.
TOYS = r"""R=>{const {world,manager,heap}=R.owners,area=world.global66a820,host=area.fieldc6c?.fieldc??null,out=[],text=b=>{const e=b.indexOf(0);return String.fromCharCode(...b.slice(0,e<0?b.length:e));};
 const same=(a,b)=>{try{return a!=null&&b!=null&&a!==0&&heap.owner(a)===heap.owner(b);}catch{return false;}}; //a toy a pet holds is hosted by the pet's own Host part
 for(const a of manager.actors.slice(0,manager.actorCount)){if(!a)continue;try{const s=a.execution,m=s.field0?.module?.container??null;if(!m||m.startsWith('Area/'))continue;
  out.push({token:heap.token(a),module:m,name:text(s.field3696),selector:s.field399c,inArea:s.field3b64===area,heldByHost:same(s.field3b64,host),isHost:a===host,deleting:s.flag1c8&255,rect:[s.field140,s.field144,s.field148,s.field14c]});}catch{}}
 return out;}"""
SNAPSHOT = "async R=>{const s=await R.cheatOptions.snapshot();return{room:s.room?.id??null,items:s.room?.items?.items??null,minute:new Date().getMinutes()};}"
FRAME = r"""()=>{const r=e=>{const b=e.getBoundingClientRect();return{left:b.left,top:b.top,right:b.right,bottom:b.bottom};},stage=r(document.querySelector('[data-game-view]')),bar=document.querySelector('[data-native-window-class] > [role=menubar]');
 return{screen:{left:0,top:0,right:innerWidth,bottom:innerHeight},stage,frame:{...stage,top:bar?bar.getBoundingClientRect().bottom:stage.top}};}"""
EDGE = 0.75


def serve(config):
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, **config})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def policy(line):
    """The policy server's keys as a deployment's .env gives them (server.shared.runtime_config)."""
    with tempfile.TemporaryDirectory() as directory:
        env = Path(directory) / '.env'; env.write_text(line + '\n', encoding='utf-8'); config = load_runtime_config(env, {})
    return {'hidden': config['hidden'], 'disabled': config['disabled']}


class Panel:
    """The Cheat Options panel's Rooms tab and its Room items group."""
    def __init__(self, page, poll, tick):
        self.page, self.poll, self.tick = page, poll, tick; self.panel = page.locator(PANEL)
        self.group = self.panel.locator('fieldset').filter(has=page.locator('legend', has_text='Room Items'))
        self.select = self.group.get_by_label('Item', exact=True); self.bring = self.group.get_by_role('button', name='Bring', exact=True)
    def settled(self): self.poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
    def open(self, group=True):
        if not self.panel.count():
            menu(self.page, '^Cheat Options'); self.panel.wait_for(state='visible', timeout=60000)
        self.settled(); tab = self.panel.get_by_role('tab', name='Rooms', exact=True); tab.click(); assert tab.get_attribute('aria-selected') == 'true'
        if group: self.group.wait_for(state='visible')
    def close(self):
        if self.panel.count(): self.panel.get_by_role('button', name='Close window', exact=True).last.click(); self.panel.wait_for(state='detached')
    def options(self): return self.select.evaluate("e=>[...e.options].map(o=>[o.value,o.textContent])")
    def why(self): return self.page.locator('#cheat-room-item-reason').inner_text()
    def alert(self): return self.panel.locator('[role=alert]').inner_text()
    def summary(self): return self.panel.locator('p[role=status]').first.inner_text()
    def state(self): return {'options': self.options(), 'selectDisabled': self.select.is_disabled(), 'bringDisabled': self.bring.is_disabled(), 'why': self.why()}
    def press(self, item, tap=False):
        for notice in self.page.locator('dialog[role=alertdialog][open]').all(): notice.get_by_role('button').first.click()  # a room's help that came late
        self.select.select_option(item); self.settled()
        if tap: self.bring.scroll_into_view_if_needed(); box = self.bring.bounding_box(); self.page.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        else: self.bring.click()
        self.settled(); said = {'alert': self.alert(), 'why': self.why(), 'summary': self.summary()}
        self.poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", self.tick() + 4)  # a new toy takes its first frame's rectangle in its first updates
        return said


def dismiss(page, result, seconds=2.5):
    """A room's first-visit help ("Click on the vase to play the mini-game.") is answered."""
    until = time.monotonic() + seconds
    while time.monotonic() < until:
        notice = page.locator('dialog[role=alertdialog][open]')
        if notice.count(): result.setdefault('notices', []).append(notice.first.inner_text().strip()); notice.first.get_by_role('button').first.click(); notice.first.wait_for(state='detached'); return
        page.wait_for_timeout(100)


def fresh(before, after): seen = {t['token'] for t in before}; return [t for t in after if t['token'] not in seen]
def made(new, item):
    file, selector = FILES.get(item, (item, 0))
    return [t for t in new if t['module'].lower() == f'toyz/{file}.toy'.lower() and t['selector'] == selector and not t['deleting']]


def bring(page, panel, item, record, tap=False, earlier=()):
    """Bring one item of the room's own: no refusal, the summary line, and the new toy lying in the room. earlier: the
    tokens of the toys the same entry branch made before; those lying in the room just before the press must be gone
    or marked for deletion after it, the others (taken by a host) left. Returns the new toy's token."""
    before = native(page, TOYS); said = panel.press(item, tap); after = native(page, TOYS); new = fresh(before, after); toys = made(new, item)
    row = {'item': item, **said, 'new': [{k: t[k] for k in ('module', 'name', 'selector', 'inArea', 'heldByHost', 'isHost', 'rect')} for t in new if t['module'].startswith('Toyz/') or t['isHost']]}
    record.append(row)
    assert said['alert'] == '' and said['why'] == '', row
    assert len(toys) == 1, row
    toy = toys[0]
    assert said['summary'] == f"{toy['name']} is in the room.", row
    assert toy['inArea'] and toy['rect'][2] > toy['rect'][0] and toy['rect'][3] > toy['rect'][1], row
    lying = {t['token'] for t in before if t['token'] in earlier and t['inArea'] and not t['deleting']}; away = {t['token'] for t in before if t['token'] in earlier and not t['inArea'] and not t['deleting']}
    left = {t['token'] for t in after if not t['deleting']}; row['replaced'] = len(lying); row['leftWithItsHolder'] = len(away)
    assert not lying & left, ('the earlier toy of this branch is still in the room', row, [t for t in after if t['token'] in lying])
    assert away <= left, ('a toy that did not lie in the room was taken away', row)
    return toy['token']


def refused(page, panel, item, sentence, record):
    """A press the game refuses: the sentence beside Bring and in the error line, and no such toy made."""
    before = native(page, TOYS); said = panel.press(item); new = made(fresh(before, native(page, TOYS)), item)
    row = {'item': item, 'refused': True, **said, 'new': len(new)}; record.append(row)
    assert said['alert'] == sentence and said['why'] == sentence and not new, row
    return row


def send_host_back(page, panel, result):
    """A host that came by itself is sent back (Hosts Options > Send back, pressed again if the walk stops short) and awaited."""
    panel.close(); menu(page, '^Hosts Options')
    hosts = page.locator('[data-browser-options="hosts"]')
    group = hosts.get_by_role('group', name='Hosts', exact=True)
    line = group.locator('p[role=status]'); send = group.get_by_role('button', name='Send Back', exact=True)
    hosts.locator('[data-host-room-name]').wait_for(state='visible')
    line.wait_for(state='visible')
    presses = 0; until = time.monotonic() + 300
    while line.inner_text() != 'No host is here.':
        assert time.monotonic() < until, ('the host did not leave', line.inner_text())
        if send.is_enabled() and line.inner_text().endswith(' is here.') and presses < 5:
            send.click(); presses += 1
            panel.poll("()=>document.querySelector('[data-browser-options=hosts] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        page.wait_for_timeout(500)
    result.setdefault('hostsSentBack', []).append(presses)
    hosts.get_by_role('button', name='Close', exact=True).click(); hosts.wait_for(state='detached')
    panel.open()


def gift(page, panel, item, record, result):
    """A gift, with a host that came by itself first sent back (three tries)."""
    for attempt in range(3):
        before = native(page, TOYS); said = panel.press(item)
        if said['alert'] == ONE_HOST:
            record.append({'item': item, 'hostCameByItselfFirst': True, **said}); send_host_back(page, panel, result); continue
        after = native(page, TOYS); new = fresh(before, after); toys = made(new, item)
        row = {'item': item, **said, 'new': [{k: t[k] for k in ('module', 'name', 'selector', 'inArea', 'heldByHost', 'isHost', 'rect')} for t in new if t['module'].startswith('Toyz/') or t['isHost']]}; record.append(row)
        assert said['alert'] == '' and said['why'] == '' and len(toys) == 1, row
        assert said['summary'] == f"A host is on the way with {toys[0]['name']}.", row
        assert toys[0]['heldByHost'] and not toys[0]['inArea'] and any(t['isHost'] and t['inArea'] and not t['deleting'] for t in after), row
        return row
    raise AssertionError(('the gift could not be asked for', item, record))


def visit(page, poll, tick, panel, room, out, result):
    key, expected, items = ROOMS[room]; rows = result['rooms'][room] = {'brought': []}; record = rows['brought']
    current = native(page, AREA); panel.close()
    rows['travel'] = travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54', 0x3c90 if current == 'Adoption Center' else 0x3ca4, room)['tick']
    dismiss(page, rows, 4); panel.open()
    listed = panel.options(); game = native(page, SNAPSHOT); rows['list'] = listed; rows['state'] = panel.state()
    assert game['room'] == key and [o[0] for o in listed] == [i['id'] for i in game['items']], (listed, game)
    assert [o[1] for o in listed] == [i['name'] + (' (A Host Brings It)' if i['gift'] else '') for i in game['items']], (listed, game)
    assert [o[1] for o in listed] == expected, listed
    assert not rows['state']['selectDisabled'] and not rows['state']['bringDisabled'] and rows['state']['why'] == '', rows['state']
    # Bring replaces: per entry branch, the tokens of the toys it made before (the room's own of this visit, then each Bring's).
    branches = BRANCHES.get(room, []); here = native(page, TOYS)
    earlier = [{t['token'] for t in here if own is not None and t['inArea'] and not t['deleting'] and t['module'].lower() in {f'toyz/{n}.toy'.lower() for n in own}} for _, own in branches]
    rows['madeOnEntering'] = [len(tokens) for tokens in earlier]
    def branch(item): return next((i for i, (names, _) in enumerate(branches) if item in names), None)
    for item in items + ([REPEAT[room]] if room in REPEAT else []):
        if item in GIFTS:
            gift(page, panel, item, record, result)
            if room == 'Arabia': refused(page, panel, 'ScarabB', ONE_HOST, record)  # at once, while its host is still coming in
        elif item in ONE_AT_A_TIME and made(native(page, TOYS), item): rows['theRoomMadeItsOwn'] = item  # by its own draw on this visit: the refusal below covers it
        else:
            index = branch(item); token = bring(page, panel, item, record, earlier=earlier[index] if index is not None else ())
            if index is not None: earlier[index] = {token}
        print(result['runtime'], room, item, flush=True)
    # The refusals of this room.
    if room == 'Wild West': refused(page, panel, 'Desert Tortoise', 'The room has one Desert Tortoise at a time, and it is here.', record)
    if room == 'Beach': refused(page, panel, 'Hermit Crab', 'The room has one Hermit Crab at a time, and it is here.', record)
    if room == 'Back Yard':  # until two butterflies are here, then no more
        for press in range(4):
            here = [t for t in native(page, TOYS) if t['module'] == 'Toyz/Flowers.toy' and t['selector'] == 1 and not t['deleting']]
            if len(here) >= 2: refused(page, panel, 'Butterfly', 'As many of these as the room lets in are here.', record); break
            before = native(page, TOYS); said = panel.press('Butterfly'); new = made(fresh(before, native(page, TOYS)), 'Butterfly'); row = {'item': 'Butterfly', 'here': len(here), **said, 'new': [{k: t[k] for k in ('module', 'name', 'selector', 'inArea', 'rect')} for t in new]}; record.append(row)
            assert said['alert'] == '' and said['summary'] == 'Butterfly is in the room.' and len(new) == 1 and new[0]['inArea'] and new[0]['name'] == 'Butterfly', row
        else: raise AssertionError(('the butterfly limit was not reached', record))
        assert any(not r.get('refused') for r in record) and record[-1].get('refused'), record
    page.screenshot(path=str(out / f"room-{key}.png")); print(result['runtime'], room, 'done', flush=True)


def visit_without_items(page, poll, tick, panel, room, key, out, result):
    """A room that brings no items of its own (the Haunted Mansion): the list is empty in the game and the panel says so."""
    panel.close(); rows = result['rooms'][room] = {}
    rows['travel'] = travel(page, poll, tick, 'global66ab54', 0x3ca4, room)['tick']; dismiss(page, rows, 4); panel.open()
    game = native(page, SNAPSHOT); rows['state'] = panel.state(); page.screenshot(path=str(out / f"room-{key}.png"))
    assert game['room'] == key and game['items'] == [] and rows['state'] == NO_ITEMS, (game, rows['state'])
    rows['refusal'] = native(page, "async(R,C,G,request)=>{try{await R.cheatOptions.apply(request);return null;}catch(e){return String(e.message);}}", {'action': 'bring-room-item', 'roomId': key, 'itemId': 'Leprechaun'})
    assert rows['refusal'] == 'changed', rows
    print(result['runtime'], room, 'no items', flush=True)


def run(browser, origin, runtime, out):
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); result = {'runtime': runtime, 'rooms': {}}; page = None
    def save(): (out / 'evidence.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        panel = Panel(page, poll, tick)
        # A room without items says so; nothing is offered.
        assert native(page, AREA) == 'Adoption Center'
        panel.open(); result['noItems'] = panel.state(); page.screenshot(path=str(out / 'no-items.png')); save()
        assert result['noItems'] == NO_ITEMS, result['noItems']
        for room in ROOMS:
            visit(page, poll, tick, panel, room, out, result); save()
            if errors: raise RuntimeError('\n'.join(errors))
        visit_without_items(page, poll, tick, panel, 'Haunted Mansion', 'hauntedMansion', out, result); save()
        if errors: raise RuntimeError('\n'.join(errors))
        panel.close()
        result['close'] = close_game(page, poll); assert not errors, errors; result['status'] = 'passed'
    except Exception:
        result['status'] = 'failed'; result['error'] = traceback.format_exc()
        if page:
            try: page.screenshot(path=str(out / 'failure.png'))
            except Exception: result['cleanupError'] = traceback.format_exc()
        raise
    finally: save(); context.close()


def run_phone(browser, origin, runtime, out):
    """A touch context at 390x844 and 844x390: the group's controls are 44 pixels high, inside the game frame, and a
    touch on Bring works. The room is the Wild West when the Go To press reaches the game here, else the Adoption
    Center (recorded)."""
    context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); result = {'runtime': runtime, 'scope': 'Chromium emulation (is_mobile, has_touch); no physical phone', 'sizes': {}}
    try:
        page, errors, poll, tick = start(context, origin, runtime); panel = Panel(page, poll, tick)
        page.touchscreen.tap(3, 841); page.wait_for_timeout(500)  # a touch shows the touch bar: the phone layout the sizes are read in
        try: travel(page, poll, tick, 'global66aacc', 0x3c90, 'Wild West'); dismiss(page, result)
        except Exception as error: result['travel'] = repr(error)[:300]
        result['room'] = native(page, AREA)
        for width, height in ((390, 844), (844, 390)):
            page.set_viewport_size({'width': width, 'height': height}); page.wait_for_timeout(800); panel.open(); boxes = {}
            for name, element in (('Item', panel.select), ('Bring', panel.bring)):
                element.scroll_into_view_if_needed(); page.wait_for_timeout(150); b = element.bounding_box(); boxes[name] = {'left': b['x'], 'top': b['y'], 'right': b['x'] + b['width'], 'bottom': b['y'] + b['height'], 'height': b['height']}
            frame = page.evaluate(FRAME); row = result['sizes'][f'{width}x{height}'] = {'boxes': boxes, **frame, 'touchBar': page.evaluate("()=>{const e=document.querySelector('[data-touch-bar]');return Boolean(e&&e.offsetHeight);}"), 'state': panel.state()}
            page.screenshot(path=str(out / f'phone-{width}x{height}.png'))
            for name, b in boxes.items():
                assert b['height'] >= 43.5, (width, height, name, b)
                assert all(b[side] >= frame['frame'][side] - EDGE for side in ('left', 'top')) and all(b[side] <= frame['frame'][side] + EDGE for side in ('right', 'bottom')), (width, height, name, b, frame)
            if result['room'] == 'Wild West':  # a touch on Bring
                record = row['touch'] = []; bring(page, panel, 'Tumbleweedz' if width == 390 else 'Fossil', record, tap=True)
            panel.close()
        assert not errors, errors; result['status'] = 'passed'
    except Exception:
        result['status'] = 'failed'; result['error'] = traceback.format_exc()
        try: page.screenshot(path=str(out / 'phone-failure.png'))
        except Exception: pass
        raise
    finally: (out / 'phone-evidence.json').write_text(json.dumps(result, indent=2), encoding='utf-8'); context.close()


def run_policy(browser, origin, runtime, out, mode, result):
    """room_item disabled: the group shows with its controls off and the reason; hidden: no group. The game refuses."""
    context = browser.new_context(viewport={'width': 1200, 'height': 900}); row = result[mode] = {}
    try:
        page, errors, poll, tick = start(context, origin, runtime); panel = Panel(page, poll, tick); panel.open(group=False)
        panel.panel.locator('[data-cheat-panel=rooms]').wait_for(state='visible')
        row['group'] = panel.group.count()
        if mode == 'disabled': row['state'] = panel.state()
        page.screenshot(path=str(out / f'policy-{mode}.png'))
        row['refusal'] = native(page, "async(R,C,G,request)=>{try{await R.cheatOptions.apply(request);return null;}catch(e){return String(e.message);}}", {'action': 'bring-room-item', 'roomId': 'adoptionCenter', 'itemId': 'Coconut'})
        assert row['refusal'] == 'This cheat is disabled for this game.', row
        if mode == 'disabled': assert row['group'] == 1 and row['state']['selectDisabled'] and row['state']['bringDisabled'] and row['state']['why'] == 'Disabled for this game.', row
        else: assert row['group'] == 0 and panel.panel.get_by_role('button', name='Bring', exact=True).count() == 0, row
        panel.close(); assert not errors, errors
    finally: context.close()


def main():
    p = argparse.ArgumentParser(description=__doc__); p.add_argument('--runtime', choices=['main', 'worker'], default='worker'); p.add_argument('--out', type=Path, default=ROOT / 'local/room-items-cheat/check')
    p.add_argument('--only', choices=['rooms', 'phone', 'policy'], help='one part of the check'); args = p.parse_args()
    out = args.out / args.runtime; out.mkdir(parents=True, exist_ok=True)
    files = list((ROOT / 'web').rglob('*.js')) + [ROOT / 'web/content/ui-en.json']; pins = {str(f.relative_to(ROOT)): hashlib.sha256(f.read_bytes()).hexdigest() for f in files}
    servers = [serve({}), serve(policy('PETZ_UI_DISABLED=' + KEY)), serve(policy('PETZ_UI_HIDDEN=' + KEY))]; origins = [f'http://127.0.0.1:{s.server_port}' for s in servers]
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                if args.only in (None, 'rooms'): run(browser, origins[0], args.runtime, out)
                if args.only in (None, 'phone'): run_phone(browser, origins[0], args.runtime, out)
                if args.only in (None, 'policy'):
                    result = {'runtime': args.runtime}
                    try:
                        run_policy(browser, origins[1], args.runtime, out, 'disabled', result); run_policy(browser, origins[2], args.runtime, out, 'hidden', result); result['status'] = 'passed'
                    except Exception:
                        result['status'] = 'failed'; result['error'] = traceback.format_exc(); raise
                    finally: (out / 'policy-evidence.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
            finally: browser.close()
    finally:
        for server in servers: server.shutdown(); server.server_close()
        changed = [name for name, digest in pins.items() if hashlib.sha256((ROOT / name).read_bytes()).hexdigest() != digest]
        (out / 'source-changes.json').write_text(json.dumps(changed), encoding='utf-8'); assert not changed, ('source files changed while the check ran; rerun', changed)
    print(json.dumps({'runtime': args.runtime, 'status': 'passed'}), flush=True)


if __name__ == '__main__':
    main()
