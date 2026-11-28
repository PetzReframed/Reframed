"""Scene soak: a pet pair plays in every built scene for many updates, on the production page.

Opt-in long-run robustness check. It imports the built test cat pair (male and
female) or the built test dog pair (tests/petz/built_pets.py, made for the run;
fresh browser storage), starts through the original Intro and admits both pets
from the Case into the Family Room. Then, for each scene in turn, it travels
there through the Case's Go To button (Sprite_Case 4e17a0 button 3), lets the
world run --updates world updates (default 2,000) with the pets playing on
their own, and at fixed points in that window acts as a player would, with the
page mouse only:

- strokes each pet in the scene with the left button held (HandlePetting);
- takes a ball out of the Case (Case input 4e17a0 -> +2d8, +220 cursor) and
  throws it with a fast release;
- picks up a toy lying in the scene, carries it and drops it;
- presses each of the scene's props (cabinets, windows, taps, vase lids, the
  monkey, the spell book, the knight, the Haunted Box, the closet ...).

It then returns to the Family Room through the Case and readmits any pet that
left. The Family Room itself is soaked first (the pets at home). Every native
fault (unrouted slot, boundary error, any thrown error) is recorded with the
stack from where the Application runs (Error.stackTraceLimit is raised in the
worker and on the page); after a fault the check starts a fresh session at
the next scene. The report lists, per scene, the updates run, the actions
done, the pets' states, top goals and held objects seen, and any fault.

--species cats|dogs|mixed (the male cat with the female dog)|both|all, --scenes (comma-separated, default every built
scene), --runtime worker|main (default worker), --updates N, --report PATH
(JSON written after every scene)."""
import argparse, json, re, threading, time, traceback
from collections import Counter
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker, goto_row
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, ROWS, press, arrive
from tests.petz.check_browser_native_scene_travel import MINI_GAME
from tests.petz.check_browser_native_dressing import CLOSET
from tests.petz.built_pets import build_pets

ROOT = Path(__file__).resolve().parents[2]
# The folder a Session imports its pet files from. A check builds its pets first (build_session_pets) or names the
# folder of pets it built itself; no saved pet file is read.
ADOPTED = None
# The test pets by pair, by role (tests/petz/test-pets.js): the cat pair, the dog pair, and the male cat with the
# female dog.
PAIRS = {'cats': ['maleCat', 'femaleCat'], 'dogs': ['maleDog', 'femaleDog'], 'mixed': ['maleCat', 'femaleDog']}
SCENES = ['Family Room', 'Kitchen', 'Back Yard', 'Arabia', 'AsianTemple', 'Fantasy Castle', 'Beach', 'Haunted Mansion', 'Salon']
# Scene props pressed by the soak (Area link offsets; each press takes the middle of the prop's
# draw rectangle +140..+14c). Kitchen: the five cabinets, both windows, both tap handles.
# Arabia: the four vase lids. Back Yard: the blinds and the leaves. AsianTemple: the
# Sleeping Monkey (+21c). Fantasy Castle: the spell book and the knight (+21c).
# Haunted Mansion: MrBonez (+21c), the eyes (+c74). Salon: both windows and the
# shower (+c90's first part). The Haunted Box is pressed on its lid.
PROPS = {'Kitchen': [0xc6c, 0xc70, 0xc74, 0xc78, 0xc7c, 0xc84, 0xc88, 0xc8c, 0xc90],
         'Arabia': [0xc88, 0xc8c, 0xc90, 0xc94],
         'Back Yard': [0xc6c, 0xc70, 0xc74, 0xc78],
         'AsianTemple': [0x21c],
         'Fantasy Castle': [0xc6c, 0x21c],
         'Haunted Mansion': [0x21c, 0xc74],
         'Salon': [0xc7c, 0xc80]}
# The pets (breed vtables) with where they are, their state (+3d04), top goal, held object (+32fc)
# and projected rectangle (Pet +328); the toys lying in the current scene; the Case rectangle and
# the client->page transform.
STATE = """async R=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{createNativePetSocialAwareness}=await import('/petz/native-pet-social-awareness.js');
 const {world,manager,windows}=R.owners,area=world.global66a820,shell=world.getShlGlobals(),client=windows.clientElement(shell.field540),b=client.getBoundingClientRect(),cursor=world.global66a338;
 const text=f=>{try{const x=f();return String.fromCharCode(...x.subarray(0,x.indexOf(0)));}catch{return null;}},live=a=>{try{return a.execution&&a.execution.field0?a:null;}catch{return null;}};
 const all=manager.actors.slice(0,manager.actorCount).filter(a=>a&&live(a)),rect=a=>[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c];
 const label=o=>{if(o===null||o===undefined||o===0)return null;try{if(o===cursor)return'cursor';if(isNativeBreedVtable(o.execution?.field0))return'pet '+(o.execution.field3694&65535);return o.execution?.field0?.module?.container?.replace(/^.*\\//,'')??o.execution?.field0?.rva?.toString(16)??'object';}catch{return'freed';}};
 const awareness=createNativePetSocialAwareness(world);
 const pets=all.filter(a=>isNativeBreedVtable(a.execution.field0)).map(a=>{const s=a.execution,h=s.field3b58?.fieldc;let host=null;if(h){host=text(()=>h.field32a)??'actor';}
  let shape=null;try{const r=awareness.invoke(a,s.field0,0x328,{},a);shape=[r.field0,r.field4,r.field8,r.field0c??r.fieldc];}catch{}
  let goal=null;try{goal=s.field3d50?.field14?.[0]?.field4??null;}catch{}
  return{id:s.field3694&65535,flags:s.field39a8,state:s.field3d04,goal,held:label(s.field32fc),host,inCurrentArea:h===area,adopted:!(s.field39a8&0x200),rect:shape};});
 const toys=all.filter(a=>a.execution.field3b64===area&&a.execution.field0?.module?.container?.startsWith('Toyz/')).map(a=>({module:a.execution.field0.module.container,id:a.execution.field3694&65535,rect:rect(a),held:a.execution.field3c38===cursor}));
 const k=world.global66ab54?.execution;
 return{tick:shell.field368,area:text(()=>area.field32a),pets,toys,case:k?[k.field140,k.field144,k.field148,k.field14c]:null,cursor:[shell.field2f8,shell.field2fc],
  transform:{left:b.left,top:b.top,sx:b.width/client.clientWidth,sy:b.height/client.clientHeight,width:client.clientWidth,height:client.clientHeight}};}"""
# One pet's projected rectangle (Pet +328), whether it is in the current scene and its state.
PET_RECT = """async(R,C,G,id)=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{createNativePetSocialAwareness}=await import('/petz/native-pet-social-awareness.js');const {world,manager}=R.owners;
 const a=manager.actors.slice(0,manager.actorCount).find(a=>{try{return a&&isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===id;}catch{return false;}});if(!a)return null;const s=a.execution;
 let rect=null;try{const r=createNativePetSocialAwareness(world).invoke(a,s.field0,0x328,{},a);rect=[r.field0,r.field4,r.field8,r.field0c??r.fieldc];}catch{}return{rect,state:s.field3d04,inCurrentArea:s.field3b58?.fieldc===world.global66a820};}"""
# The garments (Clothes modules) in the current scene: rectangle, held on the cursor.
GARMENTS = """R=>{const {world,manager}=R.owners,area=world.global66a820,cursor=world.global66a338,out=[];
 for(const a of manager.actors.slice(0,manager.actorCount)){try{if(!a||!a.execution.field0?.module?.container?.startsWith('Clothes/'))continue;const g=a.execution;
  out.push({module:g.field0.module.container,inArea:g.field3b64===area,held:g.field3c38===cursor,rect:[g.field140,g.field144,g.field148,g.field14c],deleted:g.flag1c8&255});}catch{}}return out;}"""
# A prop's draw rectangle (Area link offset).
PROP = """(R,C,G,o)=>{const area=R.owners.world.global66a820,a=area['field'+o.toString(16)];if(!a)return null;try{const s=a.execution;return{rect:[s.field140,s.field144,s.field148,s.field14c],host:s.field3b64===area};}catch{return null;}}"""
# The Haunted Box lid (+3c94..+3ca0) in client coordinates.
BOX = """R=>{const {world,manager}=R.owners,hb=manager.actors.slice(0,manager.actorCount).find(a=>{try{return a&&a.execution.field0?.module?.container==='Toyz/Haunted Box.toy'&&a.execution.field0.rva===0x696c&&a.execution.field3b64===world.global66a820;}catch{return false;}});
 if(!hb)return null;const s=hb.execution;return[s.field3c94,s.field3c98,s.field3c9c,s.field3ca0];}"""
# Every Case row (Case +3dc8 LoadInfo rows, +3dcc count) with whether it is visible now and its cell.
CASE_ROWS = """async R=>{const {nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');const {world,heap}=R.owners,s=world.global66ab54.execution,rows=nativeLoadInfoRows(s.field3dc8),out=[];
 for(let index=0;index<s.field3dcc;index++){const row=rows[index].backing,text=String.fromCharCode(...row.subarray(0x202,0x202+260)).split('\\0')[0],i=index-s.field3dfc*s.field3de4;let cell=null;
  if(i>=0&&i<s.field3e10){const d=new DataView(heap.bytes(s.field3e0c,i*16,16).buffer,heap.bytes(s.field3e0c,i*16,16).byteOffset,16);cell=[(d.getInt32(0,true)+d.getInt32(8,true))>>1,(d.getInt32(4,true)+d.getInt32(12,true))>>1];}
  out.push({index,text,cell});}
 return{rows:out,first:s.field3dfc*s.field3de4,visible:s.field3e10};}"""
# Case Go To and slot buttons (Sprite_Case +3c74+i*16; Go To is button 3).
CASE_SLOT = """R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,s=actor.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)return null;const b=heap.bytes(actor,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(world.getShlGlobals().field540),r=client.getBoundingClientRect();
 return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight};}"""
# Where the Application runs in a worker, an uncaught error reaches the page only as a message;
# the listener prints its stack to the worker console, which the check records.
STACK_LIMIT = "(R,C,G)=>{G.Error.stackTraceLimit=Infinity;G.addEventListener('error',e=>console.error('worker uncaught: '+(e.error?.stack??e.message)));return true;}"


class Fault(Exception):
    pass


# Where build_session_pets writes when its caller names no folder; a check's --out option moves it (built_pets_folder).
BUILT = ROOT / 'local' / 'built-pets'


def built_pets_folder(folder):
    """Make folder the place where build_session_pets writes the pets of this run."""
    global BUILT
    BUILT = Path(folder)


def build_session_pets(roles, out=None, reuse=False):
    """Build the test pets of these roles (tests/petz/test-pets.js) and make their folder ADOPTED.

    The pets are built together, in the order given (see built_pets.build_pets for their IDs and for reuse). out
    defaults to a folder of BUILT named after the roles. Returns build_pets' rows (role, name, file, sha256, bytes,
    stat); a Session imports the files by name: [row['file'].name for row in rows]."""
    global ADOPTED
    ADOPTED = Path(out) if out else BUILT / '-'.join(roles)
    return build_pets(ADOPTED, *roles, reuse=reuse)


def centre(r):
    return ((r[0] + r[2]) // 2, (r[1] + r[3]) // 2)


class Session:
    def __init__(self, browser, origin, runtime, pets, log, *, on_imported=None):
        self.context = browser.new_context(viewport={'width': 1200, 'height': 900})
        self.context.add_init_script('Error.stackTraceLimit=Infinity')
        self.page = self.context.new_page(); self.errors = []; self.notices = []; self.dialogs = []; self.log = log
        self.page.on('pageerror', lambda e: self.errors.append(getattr(e, 'stack', None) or str(e)))
        self.page.on('console', lambda m: self.errors.append('console: ' + m.text) if m.type == 'error' and not m.text.startswith('Failed to load resource:') else None)
        self.page.on('worker', lambda w: w.on('console', lambda m: self.errors.append('worker console: ' + m.text) if m.type == 'error' else None))
        self.page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        self.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        self.limited = False
        for name in pets:
            self.page.locator('input[type=file]').set_input_files(str(ADOPTED / name))
            self.page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
            self.page.wait_for_function("async name=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).some(file=>file.name===name);}finally{store.close();}}", arg=name, timeout=30000)
        if on_imported is not None:
            try: on_imported(self)
            except BaseException:
                try: self.context.close()
                except Exception: pass # Preserve the input-validation failure.
                raise
        self.page.get_by_role('button', name='Run', exact=True).click()
        intro, until = [], time.monotonic() + 300
        while time.monotonic() < until:
            state = self.check()
            if state['phase'] == 'playing' and state['tick'] >= 20: break
            dialog = self.page.locator('[role=dialog]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity is not None and identity not in intro:
                    intro.append(identity)
                    for control in ('10001', '10002'):
                        button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled(): button.click(); break
            self.page.wait_for_timeout(100)
        self.poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        self.runtime = 'worker' if application_worker(self.page) else 'main'

    def close(self):
        self.context.close()

    def check(self):
        """Raises Fault with the Application's error stack (or the page's errors)."""
        if not self.limited and application_worker(self.page):
            try: native(self.page, STACK_LIMIT); self.limited = True
            except Exception: pass
        state = self.page.evaluate(SNAPSHOT)
        if state['error'] or self.errors:
            # The worker's own listener prints an uncaught error's stack a moment after the page hears of it.
            self.page.wait_for_timeout(1500)
            raise Fault('\n'.join(([state['error']] if state['error'] else []) + self.errors))
        return state

    def poll(self, expression, arg=None, timeout=300):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            self.check()
            # A scene's first-visit help and the "too many pets" notice are MessageBoxes.
            notice = self.page.locator('dialog[role=alertdialog][open]')
            if notice.count():
                self.notices.append(notice.first.inner_text()); notice.first.get_by_role('button').first.click(); continue
            if self.page.evaluate(expression, arg): return
            self.page.wait_for_timeout(50)
        raise AssertionError('Timed out waiting for ' + expression)

    def tick(self):
        return self.page.evaluate(SNAPSHOT)['tick']

    def wait(self, n):
        self.poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", self.tick() + n)

    def state(self):
        return native(self.page, STATE)

    def to_page(self, x, y, t=None):
        t = t or self.state()['transform']
        return t['left'] + x * t['sx'], t['top'] + y * t['sy']

    def move(self, x, y, steps=4, ticks=1):
        px, py = self.to_page(x, y); self.page.mouse.move(px, py, steps=steps)
        if ticks: self.wait(ticks)

    def rest(self):
        """Parks the cursor in the scene's top middle, clear of the Case."""
        t = self.state()['transform']; self.move(t['width'] // 2, 40, ticks=0)

    def admit_all(self, count):
        """Admits pets from the Case until count of them are in the current scene."""
        until = time.monotonic() + 400
        while True:
            pets = [p for p in self.state()['pets'] if p['adopted']]
            # States 13, 15 and 16 take a pet through the Door; wait a while for them to end.
            settled = time.monotonic() > until - 340
            here = [p for p in pets if p['inCurrentArea'] and (settled or p['state'] not in (13, 15, 16))]
            if len(here) >= count: return pets
            if time.monotonic() > until: raise AssertionError({'pets': self.state()['pets']})
            if len(pets) < count:
                slot = native(self.page, CASE_SLOT)
                if slot:
                    self.page.mouse.move(slot['x'], slot['y']); self.page.mouse.down(); self.wait(2); self.page.mouse.up()
                    self.poll("()=>document.querySelector('[data-native-popup=true]')!==null")
                    commands = self.page.locator('[data-native-popup="true"] [data-command-id]')
                    choice = None
                    for i in range(commands.count()):
                        c = commands.nth(i); cid = int(c.get_attribute('data-command-id') or 0)
                        if 3000 <= cid <= 3999 and c.is_enabled() and cid not in [p['id'] for p in pets]: choice = c; break
                    if choice is None: self.page.keyboard.press('Escape')
                    else: choice.click()
                    self.wait(20)
            self.page.wait_for_timeout(200)

    def go(self, destination, avoid=None):
        press(self.page, self.poll, self.tick, 'global66ab54', 0x3ca4, avoid)
        self.poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        rows = [r['text'] for r in self.page.evaluate(ROWS)]
        self.page.locator(f'[data-native-track-popup="true"] [role=menuitem]:text-is("{goto_row(destination)}")').click()
        self.poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
        arrive(self.page, self.poll, self.tick, destination)
        return rows

    # Player actions -----------------------------------------------------------------------
    def stroke(self, pet, strokes=24):
        """Strokes a pet sideways across its middle with the button already held, one move per tick."""
        states = []
        for i in range(strokes):
            cur = native(self.page, PET_RECT, pet)
            if not cur or not cur['rect'] or not cur['inCurrentArea']: break
            x, y = centre(cur['rect']); self.move(x + (6 if i % 2 else -6), y); states.append(cur['state'])
        return sorted(set(states))

    def pet(self, record):
        """Strokes each pet in the scene with the hand cursor (HandlePetting), button held."""
        for p in [p for p in self.state()['pets'] if p['inCurrentArea'] and p['rect']]:
            self.move(*centre(p['rect']), ticks=3); self.page.mouse.down()
            states = self.stroke(p['id'])
            self.page.mouse.up(); self.rest(); self.wait(5)
            record.append({'action': 'pet', 'pet': p['id'], 'states': states})

    def grab(self, toy):
        """Presses points across a lying toy until the cursor holds it; leaves the button down when it does."""
        l, t, r, b = toy['rect']
        for fx, fy in ((0.5, 0.5), (0.5, 0.7), (0.3, 0.5), (0.7, 0.5), (0.5, 0.3)):
            self.move(int(l + (r - l) * fx), int(t + (b - t) * fy), ticks=1); self.page.mouse.down(); self.wait(3)
            if any(q['held'] for q in self.state()['toys']): return True
            self.page.mouse.up(); self.wait(2)
        return False

    def brush(self, record):
        """Salon: picks up the Wood Cat Brush lying there and strokes each pet with it, then drops it."""
        s = self.state(); brush = next((t for t in s['toys'] if t['module'] == 'Toyz/Wood Cat Brush.toy' and not t['held']), None)
        if not brush:
            record.append({'action': 'brush', 'skipped': 'no Wood Cat Brush lying in the scene', 'toys': [t['module'] for t in s['toys']]}); return
        grabbed = self.grab(brush); states = {}
        if grabbed:
            for p in [p for p in s['pets'] if p['inCurrentArea'] and p['rect']]:
                self.move(*centre(p['rect']), steps=6, ticks=2); states[p['id']] = self.stroke(p['id'], 20)
            w, h = s['transform']['width'], s['transform']['height']; self.move(int(w * 0.45), int(h * 0.7), steps=6, ticks=3)
        self.page.mouse.up(); self.rest(); self.wait(10)
        record.append({'action': 'brush', 'grabbed': grabbed, 'states': states})

    def garments(self, record):
        """Salon: takes the Red Sweater (flat) and a hat or the Pink Bow (More) out of the closet and drops them on the floor."""
        cells = native(self.page, CLOSET)['cells']; dropped = []
        flat = next((c for c in cells if 'Red Sweater' in c['path']), None)
        more = next((c for c in cells if 'Pink Bow' in c['path']), None) or next((c for c in cells if re.search('hat', c['path'], re.I)), None)
        t = self.state()['transform']
        for cell, (fx, fy) in ((flat, (0.35, 0.75)), (more, (0.6, 0.8))):
            if not cell: continue
            self.page.mouse.move(cell['point']['x'], cell['point']['y'], steps=4); self.wait(1); self.page.mouse.down(); self.wait(3)
            held = [g['module'] for g in native(self.page, GARMENTS) if g['held']]
            self.move(int(t['width'] * fx), int(t['height'] * fy), steps=8, ticks=3); self.page.mouse.up(); self.wait(10)
            dropped.append({'cell': cell['path'], 'held': held})
        self.rest(); self.wait(5)
        record.append({'action': 'garments', 'dropped': dropped, 'lying': [g['module'] for g in native(self.page, GARMENTS) if g['inArea'] and not g['held']], 'cells': [c['path'] for c in cells]})

    def throw_ball(self, record):
        """Takes a ball out of the Case (scrolling is not needed for the default rows) and throws it."""
        rows = native(self.page, CASE_ROWS)
        balls = [r for r in rows['rows'] if r['cell'] and 'Ball' in r['text'] and 'Auto' not in r['text']] or [r for r in rows['rows'] if r['cell'] and r['text'].lower().endswith('.toy')]
        if not balls:
            record.append({'action': 'throw', 'skipped': 'no visible toy row', 'rows': [r['text'] for r in rows['rows']]}); return
        row = balls[0]; s = self.state(); before = {(t['module'], t['id']) for t in s['toys']}
        self.move(*row['cell'], ticks=0); self.page.mouse.down(); self.wait(3)
        s = self.state(); held = [t for t in s['toys'] if t['held']]
        w, h = s['transform']['width'], s['transform']['height']
        x, y = w // 2, h // 2 + 60
        self.move(x, y, steps=6, ticks=3)
        for dx, dy in ((30, -25), (40, -30), (50, -35)):
            x += dx; y += dy; self.move(x, y, steps=1)
        self.page.mouse.up(); self.wait(2); self.rest(); self.wait(30)
        after = self.state()
        record.append({'action': 'throw', 'row': row['text'], 'heldOnCursor': [t['module'] for t in held], 'lying': [t['module'] for t in after['toys'] if (t['module'], t['id']) not in before]})

    def carry_toy(self, record):
        """Picks up a toy lying in the scene, carries it to another spot and drops it."""
        s = self.state(); c = s['case'] or [0, 0, 0, 0]
        toys = [t for t in s['toys'] if not t['held'] and t['rect'][2] > t['rect'][0] and not (c[0] <= centre(t['rect'])[0] < c[2] and c[1] <= centre(t['rect'])[1] < c[3])]
        if not toys:
            record.append({'action': 'carry', 'skipped': 'no toy lying in the scene'}); return
        toy = toys[len(record) % len(toys)]; grabbed = self.grab(toy)
        w, h = s['transform']['width'], s['transform']['height']
        if grabbed:
            for i in range(1, 6): self.move(int(w * (0.3 + 0.08 * i)), int(h * 0.6), steps=2)
            self.wait(5)
        self.page.mouse.up(); self.rest(); self.wait(10)
        record.append({'action': 'carry', 'toy': toy['module'], 'grabbed': grabbed})

    def props(self, scene, record):
        """Presses each of the scene's props (mouse down, two ticks, mouse up)."""
        targets = [(hex(o), native(self.page, PROP, o)) for o in PROPS.get(scene, [])]
        if scene == 'Haunted Mansion':
            lid = native(self.page, BOX)
            if lid: targets.append(('Haunted Box lid', {'rect': lid, 'host': True}))
        pressed = []
        for name, prop in targets:
            if not prop or prop['rect'][2] <= prop['rect'][0]: continue
            self.move(*centre(prop['rect']), ticks=1); self.page.mouse.down(); self.wait(2); self.page.mouse.up(); self.wait(15)
            pressed.append(name)
        self.rest(); self.wait(5)
        record.append({'action': 'props', 'pressed': pressed})


def soak_scene(session, scene, updates, log):
    out = {'scene': scene, 'actions': [], 'states': Counter(), 'goals': Counter(), 'held': Counter(), 'hosts': Counter()}
    session.current = out   # a fault reports the actions done so far and the one in progress
    if scene != 'Family Room':
        current = session.state()['area']
        session.rest()
        session.go(scene, MINI_GAME.get(current))
    s = session.state(); out['arrived'] = s['area']; out['petsOnArrival'] = [(p['id'], p['host'], p['inCurrentArea']) for p in s['pets']]
    actions = [(0.1, 'pet'), (0.25, 'throw'), (0.4, 'carry'), (0.55, 'props'), (0.7, 'pet'), (0.85, 'carry')]
    if scene == 'Salon': actions += [(0.3, 'garments'), (0.62, 'brush')]
    start = session.tick(); plan = sorted((int(updates * f), a) for f, a in actions)
    done = 0; last_log = time.monotonic(); began = time.monotonic()
    session.rest()
    while done < updates or plan:
        # An action that ran long leaves the later ones due at once; all of them run before leaving.
        while plan and plan[0][0] <= done:
            action = plan.pop(0)[1]; at = session.tick() - start; out['doing'] = (action, at)
            if action == 'props': session.props(scene, out['actions'])
            else: getattr(session, {'throw': 'throw_ball', 'carry': 'carry_toy'}.get(action, action))(out['actions'])
            out['actions'][-1]['at'] = at
        session.wait(25)
        s = session.state(); done = s['tick'] - start
        for p in s['pets']:
            out['states'][p['state']] += 1; out['goals'][p['goal']] += 1; out['hosts'][p['host']] += 1
            if p['held']: out['held'][p['held']] += 1
        if time.monotonic() - last_log > 60:
            last_log = time.monotonic()
            log(f"  {scene}: {done}/{updates} updates, {round(done / max(1e-3, time.monotonic() - began), 2)}/s, pets {[(p['id'], p['state'], p['goal'], p['held'], p['host']) for p in s['pets']]}")
    out['updates'] = done; out['seconds'] = round(time.monotonic() - began, 1)
    out['toysAtEnd'] = [t['module'] for t in session.state()['toys']]
    if scene != 'Family Room':
        session.go('Family Room', MINI_GAME.get(scene)); session.wait(40)
        s = session.state(); out['petsBack'] = [(p['id'], p['host'], p['inCurrentArea']) for p in s['pets']]
    for key in ('states', 'goals', 'held', 'hosts'): out[key] = {str(k): v for k, v in out[key].most_common()}
    return out


def run_species(browser, origin, runtime, species, scenes, updates, report, log):
    results = []; remaining = list(scenes); files = [row['file'].name for row in build_session_pets(PAIRS[species])]
    while remaining:
        session = None; scene = remaining[0]; started = False
        try:
            log(f'{species} ({runtime}): new session for {remaining}')
            session = Session(browser, origin, runtime, files, log)
            if session.state()['area'] != 'Family Room': session.go('Family Room')
            session.admit_all(len(PAIRS[species])); started = True
            while remaining:
                scene = remaining[0]
                if scene != 'Family Room': session.admit_all(len(PAIRS[species]))
                log(f'{species} ({session.runtime}): {scene}')
                result = soak_scene(session, scene, updates, log)
                result.update(species=species, runtime=session.runtime, fault=None, notices=session.notices[:]); session.notices.clear()
                results.append(result); remaining.pop(0); report(results)
                log(f"  {scene}: clean, {result['updates']} updates in {result['seconds']} s")
        except Fault as fault:
            tick = None
            try: tick = session.tick()
            except Exception: pass
            partial = getattr(session, 'current', None) or {}
            results.append({'scene': scene, 'species': species, 'runtime': runtime, 'fault': str(fault), 'tick': tick, 'notices': session.notices[:] if session else [],
                            'actions': partial.get('actions'), 'doing': partial.get('doing')})
            remaining.pop(0); report(results)
            log(f'  {scene}: FAULT ' + str(fault)[:600])
            if not started: break   # the session never started: later scenes would fail the same way
        except Exception as error:
            results.append({'scene': scene, 'species': species, 'runtime': runtime, 'fault': 'check: ' + ''.join(traceback.format_exception(error))})
            remaining.pop(0); report(results)
            log(f'  {scene}: CHECK ERROR ' + str(error)[:600])
        finally:
            if session: session.close()
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--species', choices=['cats', 'dogs', 'mixed', 'both', 'all'], default='both')
    parser.add_argument('--scenes', default=','.join(SCENES))
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--updates', type=int, default=2000)
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--report', type=Path, help='JSON report, rewritten after every scene')
    parser.add_argument('--out', type=Path, help='folder for the pets built for the run (default local/built-pets)')
    args = parser.parse_args()
    if args.out: built_pets_folder(args.out / 'pets')
    scenes = [s.strip() for s in args.scenes.split(',') if s.strip()]
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    log = lambda line: print(time.strftime('%H:%M:%S ') + line, flush=True)
    everything = []

    def report(results):
        if args.report: args.report.write_text(json.dumps(everything + results, indent=1))
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for species in ({'both': ['cats', 'dogs'], 'all': ['cats', 'dogs', 'mixed']}.get(args.species) or [args.species]):
                    everything += run_species(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, species, scenes, args.updates, report, log)
                    report([])
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()
    summary = [{'scene': r['scene'], 'species': r['species'], 'runtime': r['runtime'], 'updates': r.get('updates'), 'fault': (r['fault'] or '')[:300] or None} for r in everything]
    print(json.dumps(summary, indent=1), flush=True)
    if any(r['fault'] for r in everything): raise SystemExit(1)


if __name__ == '__main__':
    main()
