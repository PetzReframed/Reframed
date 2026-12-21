"""Many pets out (port addition: PETZ_MAX_PETS, the default, and PETZ_MAX_PETS_CAP, the most a player may choose).

Production page in headless Edge, empty browser storage, PETZ_SKIP_PREGAME. The server's runtime config is read through
server.shared.runtime_config from a temporary .env (PETZ_MAX_PETS=2, PETZ_MAX_PETS_CAP=--cap). The check makes its own pets in
the Adoption Center: each round goes there (the scene request a Go To row makes; noted), puts a new pet of a listed cat
or dog breed in both preview slots through 4ddfe0 (the call the Adoption Center's Pick A Pet command 3000+row makes),
presses Adopt Now and answers the naming dialogs and the Petz Care Alert. With --pets N (default 20; real input except
where noted):
- General Options lists 2..cap for Maximum Pets Out and saves N; the running game keeps the original two slots;
- N pets are adopted; Save Petz, close the game (a clean native Close) and reload: the limit applies;
- pets come out until N are out: all but the last through the WM_COMMAND a Pick A Pet row posts (pet IDs 3000..3999 to
  the main window, with the Case's selected slot +3dc0 at the ready slot, as Pick A Pet 4e3420 sets it; noted), the
  last one with real input: the arrows to the ready slot, its slot button, and its row in Pick A Pet (scrolled into
  view with the mouse wheel when the list is taller than the game area); the game keeps running;
- the arrows page through every slot to the ready one and back, one slot a press, disabled at the ends. Pets that came
  out crowd the Case, and a pet standing in front of a Case button takes the press as a player's: each press waits for
  the Case to be at rest, and a press that was not taken while a pet's bounds covered the button first drags the Case
  by its handle clear of the pets, as a player does (check_browser_native_case_camera_bar's method; both recorded);
- Go To the Kitchen and back with every pet, then Go To the Adoption Center (the pets stay out of it) and back;
- Save Petz, close and reload: the same roster, every pet file loads and every pet comes out again;
- General Options lowers the limit to 4; after Save Petz, close and reload all adopted pets are kept (roster and files)
  and the Case has four slots.
--measure 2,10,20,50,80 is a separate mode: it adopts the largest count (the server default and cap are then that count,
at most 100). Each runtime and --fps choice (20, 40 or 60) starts from the same saved household in fresh storage.
For each requested count the check records update time, synchronous frame publication, time outside publication,
update intervals, elapsed page time, ticks, new-content frames, native frame publications presented or skipped,
memory and machine CPU load. With
--out it also captures the visible page after each measurement. Rates are measured on live trajectories after the
same startup and input sequence. Family Room is the default. --workload back-yard-rain selects Back Yard,
forces day and rain, and counts active rain particles before and after each sample. --release verifies the
runtime's generated field and Fudger accessors over HTTP. The last Pick A Pet row is reached with the wheel after the first count and
each lane ends with a clean native Close. Results go to --out as JSON, with
every fifth pet out logged and the count reached when a run stops. Either mode fails at once when the game stops: the
page crashes, or its worker closes while the game runs (out of memory, for one)."""
from deploy.check_browser import request_start
from tests.petz.many_pets_frame_delivery import OBSERVE_PAINTS, frame_delivery, paired_frame_delivery, visible_frame_pacing, update_budget
from tests.petz.room_performance_server import room_server, runtime_evidence
from tests.petz.native_manual_save import save_petz
import argparse, json, os, subprocess, sys, tempfile, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.shared.runtime_config import load_runtime_config
from tests.petz.native_application_context import application_worker, native
from tests.petz.built_pets import names as test_pet_names
from tests.petz.check_browser_native_goto import AREA, BUTTON, PETS_AT, SNAPSHOT, travel
from tests.petz.check_browser_native_max_pets import STATE
from tests.petz.check_browser_native_options import DIALOG, close_general, open_general, set_pet_limit
from tests.petz.check_browser_native_family_mode_upgrade import close_game

PLAYING = "()=>{const s=entryModule.applicationSession?.snapshot();return s?.phase==='playing'&&s.application.tick>=20;}"
BREEDS = """R=>{const {world:w,heap:h}=R.owners,out=[];for(let i=0;i<w.global66a59c;i++){const b=h.bytes(w.global66a598,i*0x430+0x202,0x100),t=String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 if(/\\\\Resource\\\\(Catz|Dogz)\\\\/i.test(t))out.push(i);}return out;}"""
# The Adoption Center's Pick A Pet command 3000+row runs 4ddfe0 for the slot its button press selected (+3d04).
INSERT = """(R,C,G,[slot,row])=>{const w=R.owners.world,a=w.global66aacc,s=a.execution;if(s['field'+(0x3cf0+slot*16).toString(16)]!==null)return false;s.field3d04=slot;return w.insertNativeAdoptionPet4ddfe0(a,3000+row,1,1);}"""
# Pick A Pet (4e3420) stores the logical slot in +3dc0; its row posts WM_COMMAND(pet ID) to the main window (4ce4b0 -> +2dc).
ADMIT = """(R,C,G,id)=>{const {world:w,messages}=R.owners,s=w.global66ab54.execution,k=w.nativeCaseSlots.firstEmpty(s);if(k<0)return -1;
 s.field3dc0=k;if(!messages.hostServices.postMessageA(w.getShlGlobals().field540,273,id,0))throw Error('WM_COMMAND not posted');return k;}"""
GOTO = """async(R,C,G,name)=>{const {createNativeOberonInitialization}=await import('/petz/native-oberon-initialization.js'),w=R.owners.world;
 createNativeOberonInitialization(w).request(w.global66a810,Uint8Array.from([...name+'\\0'].map(c=>c.charCodeAt(0))));return true;}"""
# What blocks the Case's input (4e17a0): a held sprite (66a094) or another selected one (66a0a4).
HELD = """R=>{const w=R.owners.world,d=x=>{if(x===null||x===0||x===undefined)return null;try{const e=x.execution??x;return{id:e.field3694&65535,table:e.field0?.address??null,module:e.field0?.module?.container??null};}catch{return 'unreadable';}};
 return{held:d(w.global66a094),selected:d(w.global66a0a4)};}"""
# The Case's rectangle (+140), drag handle (+3bb0) and whether the cursor holds it (+3c38 is the cursor 66a338).
CASE = """R=>{const {world:w}=R.owners,s=w.global66ab54.execution;return{rect:[s.field140,s.field144,s.field148,s.field14c],handle:[s.field3bb0,s.field3bb4,s.field3bb8,s.field3bbc],held:s.field3c38===w.global66a338};}"""
# The bounds (+140..+14c) of every pet in the current room.
PETS_RECTS = """async(R,C,G)=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {world,manager}=R.owners;
 return manager.actors.slice(0,manager.actorCount).filter(a=>{try{const e=a.execution;return isNativeBreedVtable(e.field0)&&e.field3b64===world.global66a820;}catch{return false;}}).map(a=>{const e=a.execution;return[e.field140,e.field144,e.field148,e.field14c];});}"""
FILES = """async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).map(f=>f.name).sort();}finally{store.close();}}"""
# Update timing: 402f30 runs through world.updateNativeApplication402f30Task when it is defined (native-shell-timer.js).
TIMING = """async(R,C,G)=>{const w=R.owners.world;if(!G.__manyPets){
 const m=await import('/petz/native-application-update.js'),u=m.createNativeApplicationUpdate(w);
 const sample=G.__manyPets={d:[],s:[],frames:[],drawCalls:0,workerDraws:0};
 const helpers=w.nativeBallzDraws;
 if(helpers){
  const draw=helpers.draw;
  helpers.draw=function(...args){
   const used=draw.apply(this,args);
   sample.drawCalls++;
   if(used)sample.workerDraws++;
   return used;
  };
 }
 const {createNativeWorldFramePublication}=await import('/petz/native-world-frame-publication.js');
 const publish=w.publishWorldFrameOutput??(output=>createNativeWorldFramePublication(w).hostServices.publishWorldFrameOutput(output));
 let frameMs=0;
 w.publishWorldFrameOutput=function(output){
  const start=performance.now(),result=publish.call(this,output);
  frameMs+=performance.now()-start;
  return result;
 };
 w.updateNativeApplication402f30Task=function*(app){
  const t=performance.now();sample.s.push(t);frameMs=0;
  yield* u.updateNativeApplication402f30Task(app);
  sample.d.push(performance.now()-t);sample.frames.push(frameMs);
 };}
 G.__manyPets.d.length=0;G.__manyPets.s.length=0;G.__manyPets.frames.length=0;
 G.__manyPets.drawCalls=G.__manyPets.workerDraws=0;return true;}"""
MEMORY = """async()=>{let timer;
 try{const r=await Promise.race([performance.measureUserAgentSpecificMemory(),
  new Promise(resolve=>{timer=setTimeout(()=>resolve(null),5000);})]);
 if(!r)return null;const parts={};
 for(const b of r.breakdown){const k=(b.attribution[0]?.scope??'shared')+':'+(b.types.join('+')||'other');parts[k]=(parts[k]??0)+b.bytes;}return{bytes:r.bytes,parts};}finally{clearTimeout(timer);}}"""
TIMES = """(R,C,G)=>{const q=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s.length?Math.round(s[Math.min(s.length-1,Math.floor(p*s.length))]*10)/10:null;};
 const d=G.__manyPets.d,s=G.__manyPets.s,iv=s.slice(1).map((x,i)=>x-s[i]),h=R.owners.heap.diagnostics();
 return{durations:d,publication:G.__manyPets.frames,updates:d.length,overBudgetUpdates:d.filter(ms=>ms>50).length,updateMin:q(d,0),updateMedian:q(d,0.5),updateP95:q(d,0.95),updateMax:q(d,1),intervalMedian:q(iv,0.5),intervalP95:q(iv,0.95),
  drawCalls:G.__manyPets.drawCalls,workerDraws:G.__manyPets.workerDraws,cores:navigator.hardwareConcurrency,
  nativeHeapMB:Math.round(h.allocatedBytes/1048576*10)/10,nativeAllocations:h.heapAllocations,actors:R.owners.manager.actorCount};}"""


def runtime_config(cap, default=2):
    """The server's config read from a .env, as a deployment's (server.shared.runtime_config)."""
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / '.env'
        path.write_text(f'PETZ_SKIP_PREGAME=true\nPETZ_MAX_PETS={default}\nPETZ_MAX_PETS_CAP={cap}\n', encoding='utf-8')
        return load_runtime_config(path, {})


def linux_cpu_ticks():
    # Guest time is already included in user and nice. Count iowait as idle.
    ticks = list(map(int, Path('/proc/stat').read_text().splitlines()[0].split()[1:9]))
    return sum(ticks), ticks[3] + ticks[4]


def machine_load():
    try:
        if sys.platform == 'linux':
            total, idle = linux_cpu_ticks()
            time.sleep(0.25)
            end, idle_end = linux_cpu_ticks()
            return round(100 * (1 - (idle_end - idle) / (end - total)), 1) if end > total else None
        out = subprocess.run(['powershell', '-NoProfile', '-Command', '(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average'], capture_output=True, text=True, timeout=60)
        return float(out.stdout.strip())
    except Exception:
        return None


def edge_private_mb(browser):
    """Private bytes of this browser's processes (CDP SystemInfo.getProcessInfo gives their IDs)."""
    try:
        cdp = browser.new_browser_cdp_session()
        ids = [p['id'] for p in cdp.send('SystemInfo.getProcessInfo')['processInfo']]
        cdp.detach()
        if sys.platform == 'linux':
            # Private resident pages only. Do not count shared renderer pages twice.
            kib = 0
            for pid in set(ids):
                lines = Path(f'/proc/{int(pid)}/smaps_rollup').read_text().splitlines()
                kib += sum(int(line.split()[1]) for line in lines if line.startswith(('Private_Clean:', 'Private_Dirty:')))
            return round(kib / 1024) if kib else None
        out = subprocess.run(['powershell', '-NoProfile', '-Command', f'(Get-Process -Id {",".join(map(str, ids))} -ErrorAction SilentlyContinue | Measure-Object -Property PrivateMemorySize64 -Sum).Sum'], capture_output=True, text=True, timeout=60)
        return round(float(out.stdout.strip()) / 1048576)
    except Exception:
        return None


class Game:
    def __init__(self, browser, context, origin, runtime, log):
        self.browser, self.context, self.origin, self.runtime, self.log = browser, context, origin, runtime, log
        self.page = context.new_page(); self.errors = []; self.taken = []; self.moved = []
        self.page.on('pageerror', lambda e: self.errors.append(getattr(e, 'stack', None) or str(e)))
        # A game that runs out of memory stops: on the main thread the renderer crashes with the page; the worker's
        # Application worker closes while the page stays. Either fails the run at once instead of waiting on it.
        self.page.on('crash', lambda *_: self.errors.append('The page crashed: its renderer process died.'))
        self.reloading = True
        def worker(w):
            if w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js'):
                w.on('close', lambda *_: self.reloading or self.errors.append('The game worker closed while the game ran.'))
        self.page.on('worker', worker)
        self.open(runtime)

    def open(self, runtime):
        self.runtime = runtime; self.reloading = True
        self.page.goto(self.origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        self.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        self.wait_for_start()

    def wait_for_start(self):
        self.poll("()=>['awaiting-audio','playing'].includes(entryModule.applicationSession?.snapshot().phase)", timeout=300)
        if self.check()['phase'] == 'awaiting-audio':
            request_start(self.page)
        self.poll(PLAYING, timeout=300); self.reloading = False

    def check(self):
        if self.errors: raise RuntimeError('\n'.join(self.errors))
        st = self.page.evaluate(SNAPSHOT)
        if st['error'] or self.errors: raise RuntimeError(st['error'] or '\n'.join(self.errors))
        return st

    def poll(self, expression, arg=None, timeout=240):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            self.check()
            if self.page.evaluate(expression, arg): return
            self.page.wait_for_timeout(50)
        raise AssertionError({'timedOut': expression, 'tick': self.tick(), 'dialogs': [t[:200] for t in self.page.locator('[role=dialog],[role=alertdialog]').all_inner_texts()[:3]]})

    def tick(self): return self.page.evaluate(SNAPSHOT)['tick']
    def wait(self, n, timeout=600): self.poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", self.tick() + n, timeout)
    def native(self, source, arg=None):
        if self.errors: raise RuntimeError('\n'.join(self.errors))  # without its worker the page would wait forever
        return native(self.page, source, arg)
    def area(self): return self.native(AREA)
    def state(self): return self.native(STATE)

    def help_boxes(self):
        # A scene's first-visit help (a message box) holds the input; answer it.
        while self.page.locator('[role=alertdialog] button').count():
            self.page.locator('[role=alertdialog] button').first.click(); self.page.wait_for_timeout(200)

    def stable(self):
        """The Case state once the Case is at rest and not held: its rectangle, handle and buttons unchanged over three
        reads (as check_browser_native_case_camera_bar's stable_case)."""
        last, equal = None, 0
        for _ in range(200):
            c, s = self.native(CASE), self.state()
            key = (c['rect'], c['handle'], s['buttons'], s['arrows'])
            equal = equal + 1 if key == last else 0; last = key
            if equal >= 3 and not c['held']: return s
            self.check(); self.page.wait_for_timeout(100)
        raise AssertionError({'unstableCase': c})

    def move_case(self):
        """What a player does when pets stand in front of the Case: drag the Case by its handle (+3bb0) to the
        nearest place inside the room and clear of every pet (as check_browser_native_case_camera_bar's move_case)."""
        c = self.native(CASE); k, h = c['rect'], c['handle']; hx, hy = (h[0] + h[2]) / 2, (h[1] + h[3]) / 2
        busy = self.native(PETS_RECTS)
        overlap = lambda a, b: a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
        def free(dx, dy):
            r = [k[0] + dx - 20, k[1] + dy - 20, k[2] + dx + 20, k[3] + dy + 20]
            return r[0] >= 0 and r[1] >= 0 and r[2] <= 1024 and r[3] <= 768 and not any(overlap(r, b) for b in busy)
        places = [(dx, dy) for dy in range(-768, 768, 40) for dx in range(-1024, 1024, 40) if (dx, dy) != (0, 0) and free(dx, dy)]
        if not places: self.moved.append({'noFreePlace': True}); self.wait(20); return
        dx, dy = min(places, key=lambda d: abs(d[0]) + abs(d[1])); t = self.state()['transform']
        at = lambda x, y: (t['left'] + x * t['sx'], t['top'] + y * t['sy'])
        self.page.mouse.move(*at(hx, hy)); self.page.mouse.down(); self.wait(2); held = self.native(CASE)['held']
        if held: self.page.mouse.move(*at(hx + dx, hy + dy), steps=8); self.wait(2)
        self.page.mouse.up(); self.wait(20); self.moved.append({'by': [dx, dy], 'held': held})

    def click(self, rect):
        """Press and release the middle of a Case button."""
        self.help_boxes(); t = self.state()['transform']
        self.page.mouse.move(t['left'] + (rect[0] + rect[2]) / 2 * t['sx'], t['top'] + (rect[1] + rect[3]) / 2 * t['sy'])
        self.page.mouse.down(); self.wait(2); self.page.mouse.up(); self.wait(3)

    def press(self, get, taken):
        """Press a Case button (`get` reads its rectangle from a stable Case state; `taken` says whether the press did
        what it should). A pet in front of a Case button takes the press, as a player's; with many pets out they crowd
        the Case they came out of. A press that was not taken while a pet's bounds covered the button moves the Case
        clear of the pets first (six presses at most); one no pet could have taken fails at once."""
        for attempt in range(6):
            s = self.stable(); rect = get(s); at = [(rect[0] + rect[2]) // 2, (rect[1] + rect[3]) // 2]
            over = self.native(PETS_AT, at); self.click(rect)
            if taken(s): return
            over = over or self.native(PETS_AT, at)
            self.taken.append({'rect': rect, 'petsOver': over, **self.native(HELD)})
            assert over, ('a press no pet could have taken was not taken', rect, self.taken[-1])
            self.move_case()
        raise AssertionError(('the press was not taken in six presses', self.taken[-6:], self.moved[-6:]))

    def go(self, name):
        """Go To through the Case's button 3 (in the Adoption Center, the Adoption sprite's)."""
        sprite, offset = ('global66aacc', 0x3c60 + 3 * 16) if self.area() == 'Adoption Center' else ('global66ab54', 0x3ca4)
        self.help_boxes()
        for _ in range(3):
            if sprite != 'global66ab54': break
            r = self.native(BUTTON, [sprite, offset, None])['rect']
            if not self.native(PETS_AT, [(r[0] + r[2]) // 2, (r[1] + r[3]) // 2]): break
            self.move_case()
        try: moved = travel(self.page, self.poll, self.tick, sprite, offset, name)
        except AssertionError as error:
            raise AssertionError({'goTo': name, 'from': self.area(), **self.native(HELD), 'dialogs': [t[:200] for t in self.page.locator('[role=dialog],[role=alertdialog]').all_inner_texts()[:3]]}) from error
        self.wait(10); self.help_boxes(); return moved['area']

    def request(self, name):
        """The scene change a Go To row requests (native-oberon-initialization.js request, a native call as in
        check_browser_native_max_pets's rounds): setup only; the trips with the pets out use real Go To."""
        self.native(GOTO, name); until = time.monotonic() + 180
        while self.area() != name:
            assert time.monotonic() < until, self.area()
            self.check(); self.page.wait_for_timeout(100)
        self.wait(5); self.help_boxes()

    def adopt(self, count, breeds, named=0, insert=INSERT):
        """Rounds of up to two Adoption Center pets until `count` more pets are adopted; returns the names used.
        `insert` puts a preview pet in a slot (INSERT, or a caller's variant of it with the same arguments)."""
        names = []
        while len(names) < count:
            if self.area() != 'Adoption Center': self.request('Adoption Center')
            self.help_boxes()
            # If just one preview was adopted in an earlier round, the
            # last round needs one slot to reach the exact household size.
            for slot in range(min(2, count - len(names))):
                self.native(insert, [slot, breeds[(named + len(names) + slot) % len(breeds)]])
            self.wait(10); self.help_boxes()
            # Adopt Now (Sprite_Adpt button 2). A preview pet or a walk-in stray standing in front of the button takes
            # the press, as a player's: a press that brings no dialog within 20 seconds is made again (six at most).
            pressed, started, begun = 0, None, False
            until = time.monotonic() + 300
            while self.area() != 'Family Room':
                assert time.monotonic() < until, self.area()
                if started is None or (not begun and time.monotonic() - started > 20):
                    assert pressed < 6, ('Adopt Now was not taken in six presses', self.area())
                    point = self.native(BUTTON, ['global66aacc', 0x3c60 + 2 * 16, None])
                    self.page.mouse.move(point['x'], point['y']); self.page.mouse.down(); self.wait(2); self.page.mouse.up()
                    pressed += 1; started = time.monotonic()
                self.check(); self.help_boxes()
                dialog = self.page.locator('[role=dialog][data-native-dialog-id]')
                identity = dialog.last.get_attribute('data-native-dialog-id') if dialog.count() else None
                begun = begun or identity in ('163', '164', '177')
                if identity == '163':
                    name = f"{test_pet_names()['adopted']}{named + len(names):03d}"  # the role's name, numbered
                    field = self.page.locator('[role=dialog] [data-native-control-id="1102"]').last
                    field.click(); self.page.keyboard.press('Control+A'); self.page.keyboard.press('Delete'); self.page.keyboard.type(name)
                    self.page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                    self.page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=60000)
                    self.page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click(); names.append(name)
                elif identity == '177':  # the Petz Care Alert (more than two adopted pets): Proceed
                    self.page.locator('[role=dialog][data-native-dialog-id="177"] [data-native-control-id="1"]').click()
                elif identity not in (None, '164'):
                    raise AssertionError('Unexpected dialog ' + identity)
                self.page.wait_for_timeout(100)
            self.wait(5)
            self.log('adopted', named + len(names), 'roster', len(self.state()['roster']))
        return names

    def admit(self, pet):
        """The WM_COMMAND a Pick A Pet row posts, with the Case's selected slot at the first empty one."""
        slot = self.native(ADMIT, pet); assert slot >= 0, ('no empty slot', pet, self.state())
        until = time.monotonic() + 300
        while pet not in self.out():
            assert time.monotonic() < until, ('admission', pet, self.state())
            self.check(); self.help_boxes(); self.page.wait_for_timeout(100)

    def out(self): return [p['id'] for p in self.state()['pets']]

    def arrow(self, step):
        """Press and release the up (-1) or down (+1) arrow: the page moves one slot. Returns the new state."""
        which = 0 if step < 0 else 1; before = self.stable()['page']
        self.press(lambda s: s['arrows'][which]['rect'], lambda _s: self.state()['page'] != before)
        s = self.state(); assert s['page'] == before + step, (before, step, s['page'])
        self.log('page', s['page'], 'repeated', len(self.taken), 'case moves', len(self.moved)); return s

    def soon(self, expression, seconds=5):
        until = time.monotonic() + seconds
        while time.monotonic() < until:
            if self.page.evaluate(expression): return True
            self.page.wait_for_timeout(100)
        return False

    def to_ready_slot(self):
        """The arrows until a slot button shows the first empty slot; returns that button's rectangle."""
        s = self.state(); empty = s['slots'].index(None)
        while empty not in (s['page'], s['page'] + 1): s = self.arrow(1 if empty > s['page'] else -1)
        return s['buttons'][empty - s['page']], empty

    def pick(self, pet):
        """Real input: the slot button showing the ready slot, then the pet's row in Pick A Pet. A list taller than
        the game area scrolls (the browser's stand-in for the custom menu's timer scrolling): the mouse wheel over
        the list brings the row into view, and it must then lie inside the list and the game area."""
        _rect, empty = self.to_ready_slot(); opened = "()=>document.querySelector('[data-native-popup=true]')!==null"
        self.press(lambda s: s['buttons'][empty - s['page']], lambda _s: self.soon(opened))
        panel = self.page.locator('[data-native-popup="true"]'); row = panel.locator(f'[data-command-id="{pet}"]')
        # The visible game area: the popup's container, inside the window.
        area = panel.evaluate("e=>{const r=e.parentElement.getBoundingClientRect();return{left:Math.max(0,r.left),top:Math.max(0,r.top),right:Math.min(innerWidth,r.right),bottom:Math.min(innerHeight,r.bottom)};}")
        inside = lambda b, r: b and r and b['y'] >= r['y'] and b['y'] + b['height'] <= r['y'] + r['height']
        wheel = 0
        while not inside(row.bounding_box(), panel.bounding_box()) and wheel < 400:
            p = panel.bounding_box(); self.page.mouse.move(p['x'] + p['width'] / 2, p['y'] + p['height'] / 2)
            self.page.mouse.wheel(0, 60); wheel += 1; self.page.wait_for_timeout(30)
        box, rows = row.bounding_box(), panel.locator('[data-command-id]').count()
        reach = {'pet': pet, 'rows': rows, 'row': box, 'area': area, 'list': panel.bounding_box(), 'wheel': wheel}
        assert inside(box, panel.bounding_box()) and box['y'] >= area['top'] and box['y'] + box['height'] <= area['bottom'] and box['x'] >= area['left'] and box['x'] + box['width'] <= area['right'], reach
        self.page.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
        until = time.monotonic() + 300
        while pet not in self.out():
            assert time.monotonic() < until, ('Pick A Pet admission', pet, self.state())
            self.check(); self.help_boxes(); self.page.wait_for_timeout(100)
        return {**reach, 'slot': empty}

    def save_close_reload(self):
        save_petz(self.page); self.page.get_by_role('status').filter(has_text='saved').first.wait_for(timeout=600000)
        self.reloading = True; closed = close_game(self.page, self.poll)  # a native Close ends the worker
        self.page.reload(); self.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        self.wait_for_start(); self.wait(20); self.help_boxes()
        return {'heap': closed['heap'], 'stack': closed['stack'], 'outAfterReload': len(self.out())}

    def measure(self, settle, updates, seconds):
        self.native(TIMING); self.wait(settle, timeout=max(600, settle * 10)); self.help_boxes()
        load0 = machine_load()
        from tests.petz.check_browser_native_application_persistence import cleanup_preserving_error

        self.native(TIMING)
        paints = self.page.evaluate_handle(OBSERVE_PAINTS)
        try:
            until = time.monotonic() + seconds
            while time.monotonic() < until and self.native("(R,C,G)=>G.__manyPets.d.length") < updates:
                self.check(); self.page.wait_for_timeout(250)
        finally:
            try:
                paint_sample = cleanup_preserving_error(lambda: paints.evaluate("finish=>finish()"), 'Visible frame observer')
            finally:
                cleanup_preserving_error(paints.dispose, 'Visible frame handle')
        m = self.native(TIMES); m.update(frame_delivery(paint_sample['before'], paint_sample['after']))
        m['updateBudget'] = update_budget(m.pop('durations'), m.pop('publication'))
        m['visibleFramePacing'] = visible_frame_pacing(paint_sample)
        m.update({'machineLoad': [load0, machine_load()], 'edgePrivateMB': edge_private_mb(self.browser)})
        try:  # the page's measured memory, and its parts by scope (the page, the worker) and kind
            r = self.page.evaluate(MEMORY)
            if r is None:
                m['pageMeasuredMB'] = None
                return m
            m['pageMeasuredMB'] = round(r['bytes'] / 1048576); m['pageMeasuredPartsMB'] = {k: round(v / 1048576) for k, v in r['parts'].items()}
        except Exception:
            m['pageMeasuredMB'] = None
        return m


def crashed(game):
    """Whether the game's page crashed (its context is then left to the browser's close)."""
    return game is not None and any(e.startswith('The page crashed') for e in game.errors)


def check(browser, origin, runtime, pets, cap, log):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime, 'pets': pets, 'cap': cap}
    g = None
    try:
        g = Game(browser, context, origin, runtime, log)
        assert g.area() == 'Adoption Center', g.area()
        # The deployment default (2) applies; General Options offers 2..cap and keeps the choice for the next game.
        assert g.page.evaluate("()=>entryModule.applicationSession.snapshot().petLimit") == {'current': 2, 'next': 2, 'pending': False}
        out['limitSaved'] = set_pet_limit(g.page, pets, cap); assert g.state()['arrows'] is None
        breeds = g.native(BREEDS); t = time.monotonic()
        names = g.adopt(pets, breeds); out['adopted'] = {'names': len(names), 'seconds': round(time.monotonic() - t)}
        roster = sorted(g.state()['roster']); assert len(roster) == pets, roster
        out['firstReload'] = g.save_close_reload(); s = g.state(); log('reloaded', out['firstReload'])
        assert sorted(s['roster']) == roster and len(s['slots']) == pets, s
        assert g.page.evaluate("()=>entryModule.applicationSession.snapshot().petLimit")['current'] == pets
        if g.area() != 'Family Room': g.go('Family Room')
        # All but the last roster pet through the posted WM_COMMAND, the last with real Pick A Pet input.
        t = time.monotonic()
        for pet in roster[:-1]:
            if pet not in g.out(): g.admit(pet)
        log('out', len(g.out())); g.wait(60)  # the pets just out stand around the Case; give them time to wander off
        out['pickAPet'] = g.pick(roster[-1]); out['broughtOut'] = round(time.monotonic() - t)
        s = g.state(); assert sorted(x for x in s['slots'] if x) == roster and s['length'] == pets, s
        log('all out', len(g.out()))
        g.wait(40); out['running'] = {'tick': g.tick(), 'out': len(g.out())}
        # Page through every slot and back: one slot a press, disabled at the ends. Pick A Pet left the Case at the last
        # page (the ready slot was the last), so the sweep runs back to the first page and then on to the last.
        while s['arrows'][1]['enabled']: s = g.arrow(1)
        back = [s['page']]
        while s['arrows'][0]['enabled']: s = g.arrow(-1); back.append(s['page'])
        assert back == list(range(pets - 2, -1, -1)) and not s['arrows'][0]['enabled'] and s['arrows'][1]['enabled'], (back, s)
        pages = [s['page']]
        while s['arrows'][1]['enabled']: s = g.arrow(1); pages.append(s['page'])
        assert pages == list(range(pets - 1)) and not s['arrows'][1]['enabled'] and s['arrows'][0]['enabled'], (pages, s)
        assert [s['slots'][s['page']], s['slots'][s['page'] + 1]] == s['slots'][-2:], s
        out['pages'] = len(pages); out['pressesRepeated'] = g.taken; out['caseMoves'] = g.moved; log('paged', len(pages), 'repeated', len(g.taken), 'case moves', len(g.moved))
        # Go To with every pet: the Kitchen and back; the Adoption Center (the pets stay out of it) and back.
        trips = []
        for name in ('Kitchen', 'Family Room', 'Adoption Center', 'Family Room'):
            assert g.go(name) == name
            s = g.state(); trips.append({'area': name, 'out': len(g.out()), 'slotted': len([x for x in s['slots'] if x]), 'roster': len(s['roster'])})
            log('trip', trips[-1])
            if name == 'Kitchen': assert trips[-1]['out'] == pets, trips
        out['trips'] = trips
        # Save, close and reload: the same roster, and every pet comes out again.
        files = g.page.evaluate(FILES); assert len([f for f in files if f.startswith(test_pet_names()['adopted'])]) == pets, files
        out['secondReload'] = g.save_close_reload(); s = g.state()
        assert sorted(s['roster']) == roster and g.page.evaluate(FILES) == files, (s, files)
        if g.area() != 'Family Room': g.go('Family Room')
        for pet in roster:
            if pet not in g.out(): g.admit(pet)
        assert sorted(g.out()) == roster; g.wait(20); out['outAgain'] = len(g.out())
        # A lower limit keeps every adopted pet.
        out['lowered'] = set_pet_limit(g.page, 4, cap)
        out['thirdReload'] = g.save_close_reload(); s = g.state()
        assert len(s['slots']) == 4 and sorted(s['roster']) == roster and g.page.evaluate(FILES) == files, (s, files)
        assert not g.errors, g.errors
        out['status'] = 'passed'; return out
    finally:
        if not crashed(g): context.close()


# The native library verifies each saved file's SHA-256 on read. Transfer the
# adopted PET bytes separately from the browser's cookies and local settings.
HOUSEHOLD = """async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js');
 const store=await openBrowserNativePetStorage();
 try{const result=[];for(const {name,stat,id,bytes,directory} of await store.loadFiles()){
  if(directory!=='Adopted Petz')throw Error('Expected an adopted household');
  let encoded='';for(let i=0;i<bytes.length;i+=0x6000)encoded+=btoa(String.fromCharCode(...bytes.subarray(i,i+0x6000)));
  result.push({name,stat,id,encoded});}return result;
 }finally{store.close();}}"""
RESTORE = """async({household,fps,roomSet})=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js');
 const store=await openBrowserNativePetStorage();
 try{for(const {name,stat,id,encoded} of household){
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),saved=await store.commit({name,stat,bytes,expectedId:null});
  if(saved.id!==id)throw Error('Restored pet differs from its saved baseline');}
  localStorage.setItem('petz-port.frame-rate',String(fps));
  if(roomSet)localStorage.setItem('petz-port.room-set',roomSet);
  return (await store.loadFiles()).map(f=>f.id);
 }finally{store.close();}}"""


def measure_pointer_response(game, interval_ms):
    """Time real browser moves to the worker's first input sample, outside the throughput and CPU samples."""
    game.page.mouse.move(180, 150)
    game.wait(2)
    game.native("""(R,C,G)=>{
      const w=R.owners.world,read=w.getCursorPos,initial={};
      if(!read.call(w,initial))throw Error('No initial cursor position');
      const probe=G.__roomPointer={read,x:initial.x,samples:[]};
      w.getCursorPos=function(point){
        const ok=read.call(this,point);
        if(ok&&point.backing&&point.x!==probe.x){
          probe.x=point.x;
          probe.samples.push(performance.timeOrigin+performance.now());
        }
        return ok;
      };
    }""")
    try:
        events = game.page.evaluate_handle("""()=>{
          const times=[],move=e=>times.push(performance.timeOrigin+e.timeStamp);
          window.addEventListener('pointermove',move,true);
          return ()=>{window.removeEventListener('pointermove',move,true);return times;};
        }""")
        try:
            for i in range(12):
                # Spread moves across a typical tick, even when each tick takes over a second.
                game.page.wait_for_timeout(interval_ms * ((5 * i) % 12 + .5) / 12)
                game.page.mouse.move(220 + 40 * i, 150)
                game.wait(2)
        finally:
            starts = events.evaluate("finish=>finish()")
            events.dispose()
    finally:
        ends = game.native("""(R,C,G)=>{
          const probe=G.__roomPointer;
          R.owners.world.getCursorPos=probe.read;
          delete G.__roomPointer;
          return probe.samples;
        }""")
    assert len(starts) == len(ends) == 12, ('unexpected pointer moves', starts, ends)
    delays = [round(end - start, 1) for start, end in zip(starts, ends)]
    assert min(delays) >= 0 and all(end <= start for end, start in zip(ends, starts[1:])), delays
    return {'samplesMs': delays, 'medianMs': sorted(delays)[len(delays) // 2], 'maxMs': max(delays)}


def profile_room(game, path, updates, seconds, *, allocation_lane=None):
    from tests.petz.check_browser_native_application_persistence import cleanup_preserving_error, save_cpu_profile
    from tests.petz.room_allocation_profile import sample_room_allocations

    if game.runtime == 'worker':
        from tests.petz.worker_profile_session import WorkerProfileSession

        worker = application_worker(game.page)
        if worker is None:
            raise RuntimeError('The Application worker closed before profiling.')
        transport = game.browser.new_browser_cdp_session()
        try:
            session = WorkerProfileSession(transport, worker.url, game.page.wait_for_timeout)
        except BaseException:
            cleanup_preserving_error(transport.detach, 'Worker target discovery')
            raise
    else:
        session = game.page.context.new_cdp_session(game.page)
    if allocation_lane is not None:
        return sample_room_allocations(session, game, path, updates, seconds, allocation_lane)
    try:
        session.send('Profiler.enable')
        session.send('Profiler.setSamplingInterval', {'interval': 1000})
        session.send('Profiler.start')
    except BaseException:
        cleanup_preserving_error(session.detach, 'CPU profiler detach')
        raise
    try:
        game.wait(updates, timeout=seconds)
    finally:
        cleanup_preserving_error(lambda: save_cpu_profile(session, path), 'Room CPU profile')


def record_room_allocations(game, directory, row, room, workload, updates, seconds, log):
    artifact = directory / f'{game.runtime}-room-allocations.heapprofile'
    lane = {'room': room, 'pets': row['pets'], 'presentationFps': row['presentationFps'], 'workload': workload}
    try:
        row['allocationProfile'] = profile_room(game, artifact, updates, seconds, allocation_lane=lane)
    except Exception as error:
        row['allocationProfile'] = {'error': str(error)[:600]}
        log('Optional allocation profile failed:', str(error)[:600])


def yard_rain(game):
    from tests.petz.check_browser_room_cheats import OBS

    # Autosave can hold the game between a timed sample and its weather
    # check. Only retry a refused read, outside the measured interval.
    observe = '''async R=>{try{return await (''' + OBS + ''')(R);}
      catch(error){if(error?.said?.message?.key==='cheats.refusal.busy')return null;throw error;}}'''
    for _ in range(50):
        state = game.native(observe)
        if state is not None:
            break
        game.page.wait_for_timeout(100)
    else:
        raise AssertionError('Back Yard weather observation stayed busy.')
    room = state['cheats']['room']
    maker = state['rainMaker']
    if (room['name'] == 'Back Yard' and room['weather']['mode'] == 'rain' and room['time']['mode'] == 'day'
            and state['rain'] == 1 and state['snow'] == 0 and state['night'] == 0 and maker
            and maker['active'] and not maker['suppressed'] and maker['count'] > 0):
        active = game.native("""R=>{const {world,heap}=R.owners;
          const maker=heap.readPointer(world.global66a820.field9b8,4).execution;
          let count=0;for(let i=0;i<maker.field3c78;i++)
            if(heap.readPointer(maker.field3c60,i*4).execution.flag3c74)count++;
          return count;}""")
        if active:
            return {'rain': state['rain'], 'snow': state['snow'], 'night': state['night'],
                    'activeRainParticles': active, 'rainParticleCapacity': maker['count']}
    return None


def motion_volume_census(game, path, room, fps, pets):
    # The native capture object is also held by the producing presenter. Observe
    # its return before the worker transfers the buffers, only after timing and CDP.
    source = Path(__file__).with_name('motion-volume-census.mjs').read_text(encoding='utf-8')
    installer = source.replace('export default function installMotionVolumeCensus', 'function installMotionVolumeCensus', 1)
    game.native('(R,C,G)=>{' + installer + """
        G.__stopRoomMotionCensus=installMotionVolumeCensus(R.owners.world.nativeFrameMotion,24);
        return true;
    }""")
    try:
        game.wait(24, timeout=30)
    finally:
        result = game.native("""(R,C,G)=>{const stop=G.__stopRoomMotionCensus;
          delete G.__stopRoomMotionCensus;return stop();}""")
        result.update(runtime=game.runtime, room=room, fps=fps, pets=pets)
        path.write_text(json.dumps(result, indent=1), encoding='utf-8')
    if result['error']:
        raise RuntimeError(result['error'])
    if not result['calls']:
        raise RuntimeError('Motion capture received no publications in the census window.')


def measure(browser, origin, runtimes, counts, settle, updates, seconds, log, out_dir, rates=(20,), profile_main=False, shared=None, profile_worker=False, release=False, workload='family', census=False, allocation_profile=None):
    viewport = {'width': 1200, 'height': 900}
    context = None
    out = {'counts': counts, 'runtimes': runtimes, 'presentationFps': rates, 'settle': settle, 'updates': updates, 'seconds': seconds, 'rows': [], 'closes': [], 'petsByCount': {}}
    record = lambda: out_dir and (out_dir / 'measure.json').write_text(json.dumps(out, indent=1), encoding='utf-8')
    g = None
    try:
        out['served'] = runtime_evidence(origin, release)
        rain = workload == 'back-yard-rain'
        restored = workload == 'restored-yard'
        room = 'Back Yard' if rain or restored else 'Family Room'
        room_set = 'classic' if rain else 'restored' if restored else None
        out['roomOptions'] = {'room': room, 'weather': 'rain' if rain else 'natural', 'time': 'day' if rain else 'default'}
        if room_set:
            out['roomOptions']['roomSet'] = room_set
        record()
        heap = "R=>Math.round(R.owners.heap.diagnostics().allocatedBytes/1048576*10)/10"
        if shared:
            household, roster = shared['household'], shared['roster']
            # Playwright localStorage belongs to the server origin, including its port.
            settings = {**shared['settings'], 'origins': [
                {**entry, 'origin': origin} for entry in shared['settings']['origins']
            ]}
        else:
            context = browser.new_context(viewport=viewport)
            g = Game(browser, context, origin, runtimes[0], log)
            out['startHeapMB'] = g.native(heap); breeds = g.native(BREEDS); t = time.monotonic()
            g.adopt(max(counts), breeds); out['adoptSeconds'] = round(time.monotonic() - t); roster = sorted(g.state()['roster'])
            out['adoptedHeapMB'] = g.native(heap)
            g.reloading = True; close_game(g.page, g.poll); assert not g.errors, g.errors
            household = g.page.evaluate(HOUSEHOLD); settings = context.storage_state()
            if shared is not None:
                assert all(entry['origin'] == origin for entry in settings['origins']), 'Unexpected browser storage origin'
                shared.update(household=household, roster=roster, settings=settings)
            context.close(); context = None
        out['householdIds'] = [pet['id'] for pet in household]
        assert len(household) == len(roster) == max(counts), 'Unexpected baseline household size'
        record()
        for runtime in runtimes:
            for fps in rates:
                out['reached'] = {'runtime': runtime, 'presentationFps': fps, 'out': 0}; record()
                context = browser.new_context(viewport=viewport, storage_state=settings); g = None
                seed = context.new_page(); seed.goto(origin + '/content/ui-en.json')
                assert seed.evaluate(RESTORE, {'household': household, 'fps': fps, 'roomSet': room_set}) == out['householdIds']
                seed.close(); g = Game(browser, context, origin, runtime, log)
                assert ('worker' if application_worker(g.page) else 'main') == runtime
                assert sorted(g.state()['roster']) == roster
                g.help_boxes(); open_general(g.page)
                assert int(g.page.get_by_label('Presentation FPS', exact=True).input_value()) == fps
                close_general(g.page); g.page.locator(DIALOG).wait_for(state='detached')
                if g.area() != room: g.go(room)
                assert g.area() == room
                g.help_boxes()
                if room_set:
                    assert g.page.evaluate("()=>entryModule.applicationSession.snapshot().roomSet") == room_set
                if restored:
                    assert g.native("R=>Boolean(R.owners.world.restoredRoomSet?.['Back Yard'])"), 'Petz 4 Back Yard failed to load.'
                if rain:
                    g.native("""async R=>{const room=(await R.cheatOptions.snapshot()).room,roomId=room.id;
                      if(!room.time.supported||!room.weather.supported)throw Error('Rain benchmark room capabilities: '+JSON.stringify(room));
                      await R.cheatOptions.apply({action:'set-room-time',roomId,mode:'day'});
                      await R.cheatOptions.apply({action:'set-room-weather',roomId,mode:'rain'});}""")
                    deadline = time.monotonic() + 30
                    while not yard_rain(g):
                        if time.monotonic() >= deadline: raise AssertionError('Back Yard rain did not start.')
                        g.page.wait_for_timeout(100)
                for n in counts:
                    current = set(g.out())
                    for pet in roster:
                        if len(current) >= n: break
                        if pet not in current:
                            g.admit(pet); current.add(pet); out['reached']['out'] = len(current)
                            if len(current) % 5 == 0: log('out', len(current), 'native heap MB', g.native(heap)); record()
                    pets = sorted(g.out())
                    assert len(pets) == n, ('unexpected number of pets out', n, pets)
                    assert pets == out['petsByCount'].setdefault(str(n), pets), ('different workload', n, pets)
                    out['reached']['out'] = n
                    row = {'runtime': runtime, 'presentationFps': fps, 'pets': n}
                    if rain:
                        row['weatherBefore'] = yard_rain(g)
                        assert row['weatherBefore'], 'Back Yard rain stopped before measurement.'
                    row.update(g.measure(settle, updates, seconds))
                    if rain:
                        row['weatherAfter'] = yard_rain(g)
                        assert row['weatherAfter'], 'Back Yard rain stopped during measurement.'
                    if out_dir:
                        row['screenshot'] = f'{runtime}-{fps}fps-{n}pets.png'
                        g.page.screenshot(path=str(out_dir / row['screenshot']))
                    out['rows'].append(row); record(); log(json.dumps(row))
                    assert row['ticks'] and row['frames'] and row['updates'], ('no measured updates or visible frames', row)
                    assert sorted(g.out()) == pets, ('household changed during measurement', n)
                    profiling = profile_main if runtime == 'main' else profile_worker
                    if profiling and n == counts[-1] and fps == rates[-1]:
                        artifact = f'{runtime}-room.cpuprofile'
                        profile_room(g, out_dir / artifact, updates, seconds)
                        row['cpuProfile'] = artifact
                        record()
                    if allocation_profile == runtime and n == counts[-1] and fps == max(rates):
                        record_room_allocations(g, out_dir, row, room, workload, updates, seconds, log)
                        record()
                    if profile_worker and runtime == 'worker' and n == counts[-1] and n >= 50 and fps == rates[-1]:
                        row['pointerResponse'] = measure_pointer_response(g, row['intervalMedian'] or 50)
                        record()
                    if workload == 'family' and n >= 50:
                        row['holderChecks'] = g.native("""async R => {
                          const {world:w,heap,manager}=R.owners;
                          const areas=await import('/petz/native-pet-area-exit.js');
                          if(!areas.canShortenHolderQuery)return null;
                          const {canBorrowNativeSnapshot,nativeRuntimeMemoryFor}=await import('/shared/native-runtime-memory.js');
                          const {hasNativeAttachmentAlias}=await import('/petz/native-alpo-construction.js');
                          const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
                          const {isNativeFamilyRoomAreaTable}=await import('/petz/native-family-room-construction.js');
                          const pets=manager.actors.slice(0,manager.actorCount).filter(p=>p&&isNativeBreedVtable(p.execution.field0));
                          const count=f=>pets.filter(f).length;
                          return {pets:pets.length,eligible:count(p=>areas.canShortenHolderQuery(w,p)),
                            heaps:count(p=>nativeRuntimeMemoryFor(p)===heap),alias:count(p=>hasNativeAttachmentAlias(p.execution)),
                            current:count(p=>p.execution.field3b64===w.global66a820),
                            family:isNativeFamilyRoomAreaTable(w.global66a820.field0),
                            ordinary:canBorrowNativeSnapshot(heap,w),sameAllocator:w.allocateNativePetConstruction===heap.hostServices.allocateNativePetConstruction,
                            sameRelease:w.freeNativePetConstruction===heap.hostServices.freeNativePetConstruction,
                            managers:count(p=>p.execution.field3d50?.field10===p),
                            hooks:['invokeNativePetTargetRemovalVirtual','getNativeSpriteHolderQueryStackBytes',
                              'invokeNativeGoalCandidateOwnerVirtual','invokeNativeSceneCandidateActorVirtual',
                              'invokeNativePetAreaExitVirtual','invokeUnknownNativeSpriteHolderVirtual'].filter(k=>k in w)};
                        }""")
                        record()
                    if n == counts[0] and n < len(roster):
                        out['pickAPet'] = g.pick(next(p for p in reversed(roster) if p not in g.out())); record()
                if census and fps == max(rates):
                    motion_volume_census(g, out_dir / f'{runtime}-motion-volume.json', room, fps, counts[-1])
                g.reloading = True; closed = close_game(g.page, g.poll)
                saved = g.page.evaluate(FILES)  # loadFiles reads and verifies every saved PET blob
                assert saved == sorted(pet['name'] for pet in household), 'Saved household changed'
                out['closes'].append({'runtime': runtime, 'presentationFps': fps, 'heap': closed['heap'], 'stack': closed['stack'], 'verifiedPetFiles': len(saved)})
                assert not g.errors, g.errors
                context.close(); context = None; record()
        out['status'] = 'passed'; record(); return out
    except BaseException as error:
        out['stopped'] = {'error': str(error)[:600], **out.get('reached', {})}; record(); raise
    finally:
        if context is not None and not crashed(g): context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', default='worker', help='main or worker; --measure also takes main,worker')
    parser.add_argument('--pets', type=int, default=20, help='the limit chosen and the pets taken out (at least 5)')
    parser.add_argument('--cap', type=int, default=40, help='PETZ_MAX_PETS_CAP for the check')
    parser.add_argument('--measure', default=None, help='counts to measure, e.g. 2,10,20,50,80 (separate mode)')
    parser.add_argument('--fps', nargs='+', type=int, choices=(20, 40, 60), help='measure mode: independently boot each listed presentation FPS (default 20)')
    parser.add_argument('--channel', choices=('msedge', 'chromium'), default='msedge', help='browser channel (default msedge)')
    parser.add_argument('--settle', type=int, default=60, help='measure mode: updates before each measurement')
    parser.add_argument('--updates', type=int, default=200, help='measure mode: updates measured at most')
    parser.add_argument('--seconds', type=int, default=90, help='measure mode: seconds measured at most')
    parser.add_argument('--profile-main', action='store_true', help='record a separate CPU sample after the largest main-thread room measurement')
    parser.add_argument('--profile-worker', action='store_true', help='sample the simulation worker after its largest room measurement')
    parser.add_argument('--allocation-profile', choices=('main','worker'), help='sample V8 allocations after this runtime’s largest, highest-FPS room measurement')
    parser.add_argument('--motion-census', action='store_true', help='sample motion bytes separately after the largest high-rate room lane')
    parser.add_argument('--baseline-origin', help='compare a second loopback game server using one newly adopted household')
    parser.add_argument('--repeat-worker-20', action='store_true', help='compare two and ten pets on the worker in A1/B1/B2/A2 order')
    parser.add_argument('--repeat-main-20', action='store_true', help='measure eight pets at 20 FPS in release main in A1/B1/B2/A2 order, profiling B2 and A2 after timing')
    parser.add_argument('--release', action='store_true', help='serve and verify the release-transformed game modules')
    parser.add_argument('--workload', choices=['family', 'back-yard-rain', 'restored-yard'], default='family', help='room measurement workload')
    parser.add_argument('--out', default=None, help='a new folder for the JSON result')
    a = parser.parse_args()
    runtimes = a.runtime.split(',')
    assert all(r in ('main', 'worker') for r in runtimes) and (a.measure or len(runtimes) == 1), a.runtime
    counts = sorted(int(x) for x in a.measure.split(',')) if a.measure else None
    if a.profile_main and not (a.out and counts and 'main' in runtimes):
        parser.error('--profile-main requires --measure, --out and the main runtime')
    if a.profile_worker and not (a.out and counts and 'worker' in runtimes):
        parser.error('--profile-worker requires --measure, --out and the worker runtime')
    if a.allocation_profile and not (a.out and counts and a.allocation_profile in runtimes):
        parser.error('--allocation-profile requires --measure, --out and the selected runtime')
    if a.fps and not counts: parser.error('--fps requires --measure')
    if a.workload != 'family' and not counts: parser.error('--workload requires --measure')
    if a.motion_census and not (a.out and counts and a.fps and max(a.fps) > 20):
        parser.error('--motion-census requires --measure, --out and a presentation FPS above 20')
    if a.baseline_origin:
        from urllib.parse import urlsplit
        url = urlsplit(a.baseline_origin)
        if not counts or not a.out or url.scheme != 'http' or url.hostname != '127.0.0.1' or not url.port or url.username or url.password or url.path or url.query or url.fragment:
            parser.error('--baseline-origin requires --measure, --out and an http://127.0.0.1:PORT origin')
    if a.repeat_worker_20 and not (a.baseline_origin and a.workload == 'family' and runtimes == ['worker']
                                   and counts == [2, 10] and (a.fps or [20]) == [20] and not a.profile_worker and not a.allocation_profile):
        parser.error('--repeat-worker-20 requires a baseline and unprofiled worker runs with 2,10 pets at 20 FPS in Family Room')
    repeat = a.repeat_main_20 or a.repeat_worker_20
    if a.repeat_main_20 and not (a.baseline_origin and a.release and a.workload == 'family' and runtimes == ['main']
                                 and counts == [8] and (a.fps or [20]) == [20] and not a.profile_worker):
        parser.error('--repeat-main-20 requires --baseline-origin, --release, --measure 8, --runtime main and 20 FPS in Family Room')
    if counts and (min(counts) < 2 or max(counts) > 100 or len(counts) != len(set(counts))):
        parser.error('--measure requires distinct counts between 2 and 100')
    if counts and (a.settle < 0 or a.updates <= 0 or a.seconds <= 0):
        parser.error('measurement requires nonnegative settling and positive update/time limits')
    if len(set(runtimes)) != len(runtimes) or a.fps and len(set(a.fps)) != len(a.fps):
        parser.error('runtime and FPS lanes must be distinct')
    if counts: config = runtime_config(max(counts), max(counts))
    else:
        assert 5 <= a.pets <= a.cap, (a.pets, a.cap); config = runtime_config(a.cap)
    out_dir = Path(a.out) if a.out else None
    if out_dir: out_dir.mkdir(parents=True, exist_ok=False)
    log = lambda *x: print(time.strftime('%X'), *x, flush=True)
    server = room_server(0, a.release, config)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel=None if a.channel == 'chromium' else a.channel, headless=True)
            try:
                if counts:
                    args = (runtimes, counts, a.settle, a.updates, a.seconds, log)
                    options = {'rates': a.fps or [20], 'profile_main': a.profile_main, 'profile_worker': a.profile_worker,
                               'release': a.release, 'workload': a.workload, 'census': a.motion_census,
                               'allocation_profile': a.allocation_profile}
                    if a.baseline_origin:
                        shared, results = {}, {}
                        lanes = [('before', a.baseline_origin), ('after', origin)]
                        if repeat:
                            lanes = [('A1', a.baseline_origin), ('B1', origin), ('B2', origin), ('A2', a.baseline_origin)]
                        frozen = None
                        for label, server_origin in lanes:
                            directory = out_dir / label
                            directory.mkdir()
                            lane_options = options
                            if a.repeat_main_20:
                                lane_options = {**options, 'profile_main': label in ('A2', 'B2'),
                                                'allocation_profile': a.allocation_profile if label in ('A2','B2') else None}
                            results[label] = measure(browser, server_origin, *args, directory, **lane_options,
                                                     shared=json.loads(frozen) if frozen is not None else shared)
                            if repeat and frozen is None:
                                frozen = json.dumps(shared)
                        if repeat:
                            result = paired_frame_delivery(results['A1'], results['B1'])
                            for label in ('B2', 'A2'):
                                paired_frame_delivery(results['A1'], results[label])
                                if results[label]['served'] != results[label[0] + '1']['served']:
                                    raise ValueError(f'{label} served different modules from the first measurement.')
                            if a.repeat_worker_20:
                                result['workerRepeats'] = {label: run['rows'] for label, run in results.items()}
                            else:
                                result['repeats'] = {label: run['rows'][0] for label, run in results.items()}
                        else:
                            result = paired_frame_delivery(results['before'], results['after'])
                    else:
                        result = measure(browser, origin, *args, out_dir, **options)
                else:
                    result = check(browser, origin, runtimes[0], a.pets, a.cap, log)
            finally:
                # A browser left with a crashed page may not close: end the check after three minutes.
                closing = threading.Timer(180, lambda: os._exit(3)); closing.daemon = True; closing.start()
                browser.close(); closing.cancel()
    finally:
        server.shutdown(); server.server_close()
    if out_dir: (out_dir / 'result.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
    print(json.dumps(result), flush=True)


if __name__ == '__main__':
    main()
