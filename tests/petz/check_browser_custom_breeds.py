"""Players' breed files end to end on the production page: add, see, adopt, keep, lose.

The breed is built at run time from the shipped Calico (tests/petz/custom-breed-fixture.mjs): the same program, the name
"Hexcat", breed ID 21001 and an adult definition whose every ball is blue (palette 145), a colour no Calico has.
One browser profile is carried through the stages:

 1. no breed files: the game starts without fetching one breed-file module, Pick A Pet lists the 30 shipped breeds,
    and a picked Calico shows no blue;
 2. the file is refused under a wrong name, then stored in the Local Files store (browser-local-files-store.js, the
    store File > Local Files... keeps breed and palette files in); after a restart the game holds it, Pick A Pet lists Hexcat, and the picked Hexcat is blue;
 3. the Hexcat is adopted through the original naming and pledge dialogs; its saved file names the breed and its file;
 4. after a reload the pet is there, built from the player's file;
 5. the breed file is removed: the game still starts and keeps the pet's file; the pet is not in the Case, and
    choosing it in the Case's list shows the original's message naming the missing breed file;
 6. a file named Calico.cat with Calico's ID takes the shipped breed's place; removing it brings the game's back;
 7. the breed is added again, naming a palette: the pet is back; the breed is blue without the player's palette file, the file's magentas with it, and a shipped
    Calico picked beside it keeps the game's colours (both are in one frame).

Run once per runtime:
  .venv\\Scripts\\python.exe -X utf8 tests/petz/check_browser_custom_breeds.py --runtime worker --out local/breeds/check-worker
"""
import argparse
import base64
import json
import subprocess
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from tests.petz.native_application_context import application_worker
from tests.petz.built_pets import names


def native(page, source, arg=None):
    worker = application_worker(page)
    if worker:
        return worker.evaluate(f"arg=>({source})(self.nativeApplicationRuntime,null,self,arg)", arg)
    return page.evaluate(f"arg=>({source})(entryModule.applicationSession.runtime,null,window,arg)", arg)


AREA = "R=>{const b=R.owners.world.global66a820.field32a;return String.fromCharCode(...b.slice(0,b.indexOf(0)));}"

WORLD = 'R.owners.world'
MODULES = ('/petz/native-custom-breeds.js', '/petz/custom-breed-file.js', '/petz/native-breed-code-evidence.js', '/petz/native-pet-palettes.js')
FIRST_STORE = '/petz/browser-custom-breed-store.js'  # where the files were kept before Local Files kept them: never fetched now
OWNER = 'Tester'  # the pet adopted from the breed takes the name of the role 'adopted' (tests/petz/test-pets.js)
BOXES = '[role=dialog],[role=alertdialog]'  # the original's dialogs and its message boxes
# The files are the Local Files store's (folders catz, dogz and palettes): put() checks a file exactly as the window's
# upload does once the file has its breed's own name. The answer keeps the breed loader's own codes and descriptions.
ADD = """async({name,encoded})=>{const store=await import('/petz/browser-local-files-store.js'),types=await import('/petz/browser-local-files-types.js'),tools=await types.loadLocalBreedTools(),bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),s=await store.openBrowserLocalFilesStore();
 try{let refused=null;const folder=/\\.bmp$/i.test(name)?'palettes':/\\.cat$/i.test(name)?'catz':'dogz',now=Math.trunc(Date.now()/1000);
  try{await s.put({folder,name,bytes,stat:{mtime:now,ctime:now},replace:true});}catch(error){refused={code:String(error.code).replace(/^breed:/,''),detail:error.detail};}
  const rows=await s.list(),stored=[];store.setBrowserLocalFilesActive(localStorage,rows.length);store.setBrowserLocalBreedsActive(localStorage,rows);
  for(const row of rows){const file=await s.read(row.key);stored.push(row.folder==='palettes'?{kind:'palette',fileName:row.name}:tools.inspect(file.name,file.bytes));}
  return{refused,stored};}finally{s.close();}}"""
REMOVE = """async name=>{const store=await import('/petz/browser-local-files-store.js'),s=await store.openBrowserLocalFilesStore();try{const folder=/\\.bmp$/i.test(name)?'palettes':/\\.cat$/i.test(name)?'catz':'dogz';await s.remove(store.localFileKey(folder,name));const rows=await s.list();store.setBrowserLocalFilesActive(localStorage,rows.length);store.setBrowserLocalBreedsActive(localStorage,rows);return rows.length;}finally{s.close();}}"""
# The pixels of the pet's rectangle that changed since the picture taken before the pet came (so the Adoption
# Center's own blue buttons do not count, but for the slot button's new label), and how many of them have one of the ramp's colours or one of the magentas.
COUNT = """async({before,picture,rect,colours,magentas,warm})=>{const load=async b=>{const image=await createImageBitmap(new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],{type:'image/png'})),c=document.createElement('canvas');c.width=image.width;c.height=image.height;const x=c.getContext('2d');x.drawImage(image,0,0);return{x,width:image.width,height:image.height};};
 const a=await load(before),b=await load(picture),scale=b.width/innerWidth,left=Math.max(0,Math.floor(rect.left*scale)),top=Math.max(0,Math.floor(rect.top*scale)),width=Math.max(0,Math.min(b.width-left,Math.ceil(rect.right*scale)-left)),height=Math.max(0,Math.min(b.height-top,Math.ceil(rect.bottom*scale)-top));
 if(!width||!height)return{pixels:0,changed:0,ramp:0,magenta:0,warm:0};
 const old=a.x.getImageData(left,top,width,height).data,now=b.x.getImageData(left,top,width,height).data,key=v=>v[0]<<16|v[1]<<8|v[2],ramps=new Set(colours.map(key)),others=new Set(magentas.map(key)),warms=new Set(warm.map(key));
 let changed=0,ramp=0,magenta=0,warmed=0;for(let i=0;i<now.length;i+=4){if(old[i]===now[i]&&old[i+1]===now[i+1]&&old[i+2]===now[i+2])continue;changed++;const value=now[i]<<16|now[i+1]<<8|now[i+2];if(ramps.has(value))ramp++;else if(others.has(value))magenta++;else if(warms.has(value))warmed++;}
 return{pixels:width*height,changed,ramp,magenta,warm:warmed};}"""
# The offered pet's live draw RECT (+140, returned by +28) in page coordinates, and from the game palette the ramp 140..149
# (blue) and the ramps 40..69 (tan, brown and orange, which a Calico has and the fixture palette turns grey) as RGB.
RECT = f"""(R,C,G,i)=>{{const {{world,windows}}=R.owners,p=world.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)],q=p.execution,c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect(),x=v=>r.left+v*r.width/c.clientWidth,y=v=>r.top+v*r.height/c.clientHeight,palette=world.getNativeBitmapDibPalette(),bytes=palette instanceof Uint8Array?palette:palette.backing;
 return{{rect:{{left:x(q.field140),top:y(q.field144),right:x(q.field148),bottom:y(q.field14c)}},colours:Array.from({{length:10}},(_,k)=>[bytes[(140+k)*4+2],bytes[(140+k)*4+1],bytes[(140+k)*4]]),warm:Array.from({{length:30}},(_,k)=>[bytes[(40+k)*4+2],bytes[(40+k)*4+1],bytes[(40+k)*4]])}};}}"""
SLOTS = f"""R=>{{const {{world,heap}}=R.owners,s=world.global66aacc.execution,text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));return[s.field3cf0,s.field3d00].map(p=>p?{{breed:text(heap.bytes(p,0x3694+0x330,256)),id:new DataView(heap.bytes(p,0x3692,2).slice().buffer).getInt16(0,true),path:text(heap.bytes(p,0x3694+0x202,260))}}:null);}}"""
PETS = f"""R=>{{const {{world:w,heap}}=R.owners,c=w.global66ab54?.execution,text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),pet=p=>p?{{name:text(heap.bytes(p,0x3694+2,256)),breed:text(heap.bytes(p,0x3694+0x102,256)),path:text(heap.bytes(p,0x3694+0x202,260)),id:new DataView(heap.bytes(p,0x3692,2).slice().buffer).getInt16(0,true)}}:null;
 return{{area:text(Uint8Array.from(w.global66a820.field32a)),rows:w.global66aa04,caseSlots:c?[pet(c.field3d98.fieldc),pet(c.field3da8.fieldc)]:null}};}}"""
FOLDER = r"""(R,C,self,path)=>{const w=R.owners.world,out=new Uint8Array(320),names=[];if(!R.owners.filesystem.directoryExists(path))return null;const h=w.findFirstFileA(path+'\\*.*',out);if(h===-1)return names;do{if(!(new DataView(out.buffer).getUint32(0,true)&16))names.push(String.fromCharCode(...out.subarray(44,44+out.subarray(44,304).indexOf(0))));}while(w.findNextFileA(h,out));w.findClose(h);return names.sort();}"""
STORED_PETS = "async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).map(f=>({name:f.name,size:f.bytes.length,breed:String.fromCharCode(...f.bytes.subarray(0x102,0x102+f.bytes.subarray(0x102,0x202).indexOf(0))),path:String.fromCharCode(...f.bytes.subarray(0x202,0x202+f.bytes.subarray(0x202,0x306).indexOf(0)))}));}finally{store.close();}}"


NODE = str(ROOT / '.venv/Lib/site-packages/playwright/driver/node.exe')


def build(out, name, number, palette=None):
    """A Calico with every ball blue, under the given breed name and ID (the shipped ones for a replacement);
    palette: the palette its adult definition names."""
    from tools.petz.assets.source import game_file
    parent = out / 'stock' / 'Calico.cat'  # the stock breed as the asset tree makes it; the fixture reads a file
    parent.parent.mkdir(exist_ok=True)
    parent.write_bytes(game_file('Resource/Catz/Calico.cat').read_bytes())
    target = out / (name + '.cat')
    done = subprocess.run([NODE, str(ROOT / 'tests/petz/custom-breed-fixture.mjs'), str(parent), str(target), name, str(number), '145'] + ([palette] if palette else []), capture_output=True, text=True, cwd=ROOT)
    assert done.returncode == 0 and target.exists(), done.stderr
    return target.read_bytes()


def build_palette(out):
    """The fixture's palette file: greys, with the ramp 140..149 in ten magentas (255, 0, 200..245)."""
    target = out / 'HexPal.bmp'
    done = subprocess.run([NODE, str(ROOT / 'tests/petz/custom-breed-fixture.mjs'), '--palette', str(target)], capture_output=True, text=True, cwd=ROOT)
    assert done.returncode == 0 and target.exists(), done.stderr
    return target.read_bytes()


MAGENTA = [[255, 0, 200 + 5 * k] for k in range(10)]


class Game:
    def __init__(self, context, origin, runtime, out):
        self.context, self.origin, self.runtime, self.out = context, origin, runtime, out
        self.requests, self.errors, self.console = [], [], []
        context.on('request', lambda request: self.requests.append(request.url))
        self.page = None

    def start(self, answer=False):
        """A new page of the same profile. answer: the original's own message boxes shown while it starts are
        recorded in self.messages and answered with their first button."""
        if self.page:
            self.page.close()
        self.requests.clear(); self.messages = []
        page = self.page = self.context.new_page()
        page.on('pageerror', lambda e: self.errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('console', lambda m: self.console.append(m.text) if m.type == 'error' else None)
        page.goto(self.origin + '/petz/' + ('?runtime=main' if self.runtime == 'main' else ''))
        return self.ready(answer)

    def ready(self, answer=False):
        page = self.page
        page.evaluate("async()=>{window.entryModule=await import(document.querySelector('script[type=module][src]').src);}")
        until = time.monotonic() + 240
        while True:
            assert time.monotonic() < until, 'The game did not start'
            state = page.evaluate("()=>{const s=entryModule.applicationSession?.snapshot();return s?{phase:s.phase,tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null}:null;}")
            if state and (state['error'] or self.errors):
                raise RuntimeError(state['error'] or '\n'.join(self.errors))
            if state and state['phase'] == 'playing' and (state['tick'] or 0) >= 20 and not page.locator(BOXES).count():
                break
            if answer and page.locator(BOXES).count():
                try:
                    box = page.locator(BOXES).last
                    text = ' '.join(box.inner_text(timeout=2000).split())[:400]
                    if text not in self.messages: self.messages.append(text)
                    box.locator('button:not([disabled])').first.click(timeout=2000)
                except Exception:
                    pass  # the box changed or closed by itself
                page.wait_for_timeout(300)
            page.wait_for_timeout(50)
        assert ('worker' if application_worker(page) else 'main') == self.runtime
        return page

    def state(self):
        return self.page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null};}")

    def poll(self, expression, arg=None, timeout=240, where='page'):
        until = time.monotonic() + timeout
        while time.monotonic() < until:
            state = self.state()
            if state['error'] or self.errors:
                raise RuntimeError(state['error'] or '\n'.join(self.errors))
            if (native(self.page, expression, arg) if where == 'native' else self.page.evaluate(expression, arg)):
                return
            self.page.wait_for_timeout(50)
        raise AssertionError('Timed out waiting for ' + expression)

    def ticks(self, count):
        self.poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", self.state()['tick'] + count)

    def fetched(self):
        assert not any(url.split('?')[0].endswith(FIRST_STORE) for url in self.requests), 'the first breed store is not used'
        return sorted({m for m in MODULES for url in self.requests if url.split('?')[0].endswith(m)})

    def picture(self, name=None):
        data = self.page.locator('[aria-label="Petz game"]').screenshot()
        if name:
            (self.out / name).write_bytes(data)
        return base64.b64encode(data).decode()

    def press(self, index):
        point = native(self.page, f"""(R,C,G,i)=>{{const {{world,heap,windows}}=R.owners,a=world.global66aacc,s=world.getShlGlobals(),b=heap.bytes(a,0x3c60+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(s.field540),r=c.getBoundingClientRect();return{{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight}};}}""", index)
        self.page.mouse.move(point['x'], point['y']); self.page.mouse.down()
        self.ticks(2)
        self.page.mouse.up()

    def menu(self):
        slot = native(self.page, f"R=>{{const s={WORLD}.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}}")
        assert slot >= 0, 'No free Adoption Center slot for Pick A Pet'
        shown = "()=>{const p=document.querySelector('[data-native-popup]');return !!p&&getComputedStyle(p).visibility==='visible';}"
        for attempt in range(10):  # a pet standing on the button takes the press: wait for it to move and press again
            self.press(slot)
            until = time.monotonic() + 5
            while time.monotonic() < until and not self.page.evaluate(shown):
                self.page.wait_for_timeout(100)
            if self.page.evaluate(shown): break
            self.page.mouse.move(5, 5); self.ticks(40)
        self.poll(shown, timeout=30)
        rows = self.page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent])")
        return slot, rows

    def pick(self, breed, name, coloured=False):
        """Picks breed into a free slot; answers the slot, the menu and how many pixels of the pet are in the game
        palette's blue ramp (140..149) and in the fixture palette's magentas. The pet wanders, so it is looked at
        every 15 ticks, up to twelve times, and one look is answered and kept as the picture: for a coloured pet
        the look with the most such pixels (until one has more than 1,000); for a plain one the look with the most
        of the game palette's warm colours (until one has more than 300), the look where the pet is most in view:
        a pet beside it, or the edge of the room, can hide most of it at one look."""
        if native(self.page, AREA) != 'Adoption Center':  # a profile with a pet starts in the Family Room
            from tests.petz.check_browser_native_goto import travel
            travel(self.page, self.poll, lambda: self.state()['tick'], 'global66ab54', 0x3ca4, 'Adoption Center')
        self.page.mouse.move(5, 5); self.ticks(5)
        before = base64.b64encode(self.page.screenshot()).decode()
        slot, rows = self.menu()
        command = next(c for c, label in rows if label == breed)
        self.page.locator(f'[data-native-popup] [data-command-id="{command}"]').click()
        self.poll(f"(R,C,G,i)=>{WORLD}.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]!==null", slot, where='native')
        self.page.mouse.move(5, 5); self.ticks(60)  # it walks in through the door
        best = None
        rank = (lambda s: (s['ramp'] + s['magenta'], s['changed'])) if coloured else (lambda s: (s['warm'], s['changed']))
        for _ in range(12):
            self.ticks(15)
            where = native(self.page, RECT, slot)
            data = self.page.screenshot()
            seen = self.page.evaluate(COUNT, {'before': before, 'picture': base64.b64encode(data).decode(), 'magentas': MAGENTA, **where})
            if best is None or rank(seen) > rank(best):
                best = {**seen, 'rect': where['rect']}; (self.out / name).write_bytes(data)
            if (best['ramp'] + best['magenta'] if coloured else best['warm']) > (1000 if coloured else 300): break
        return slot, rows, best

    def adopt(self, breed, pet_name=None):
        pet_name = pet_name or names()['adopted']
        self.press(2)
        adopted, deadline = None, time.monotonic() + 120
        while time.monotonic() < deadline:
            state = self.state()
            if state['error'] or self.errors:
                raise RuntimeError(state['error'] or '\n'.join(self.errors))
            if native(self.page, f"R=>String.fromCharCode(...{WORLD}.global66a820.field32a.slice(0,11))") == 'Family Room':
                break
            dialog = self.page.locator('[role=dialog][data-native-dialog-id]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                heading = self.page.locator('[role=dialog] [data-native-control-id="1108"]').last.text_content() if identity == '163' else ''
                if identity == '163' and adopted is None and heading.endswith(' ' + breed):
                    for control, value in (('1102', pet_name), ('1103', OWNER)):
                        field = self.page.locator(f'[role=dialog] [data-native-control-id="{control}"]').last
                        field.click(); self.page.keyboard.press('Control+A'); self.page.keyboard.press('Delete'); self.page.keyboard.type(value)
                    self.page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                    self.page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                    pledge = self.page.evaluate("()=>[...document.querySelectorAll('[role=dialog][data-native-dialog-id=\"164\"] [data-native-control-id]')].map(e=>e.textContent)")
                    self.page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
                    adopted = {'heading': heading, 'pledge': [line for line in pledge if pet_name in line]}
                elif identity == '163':
                    self.page.locator('[role=dialog] [data-native-control-id="2"]').last.click()
            self.page.wait_for_timeout(100)
        assert adopted is not None, 'The naming dialog was not shown for ' + breed
        self.ticks(20)
        return adopted


def run(browser, origin, runtime, out, last):
    PET = names()['adopted']
    hexed = build(out, 'Hexcat', 21001)
    encoded = base64.b64encode(hexed).decode()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    evidence = {'runtime': runtime, 'breedBytes': len(hexed)}
    try:
        game = Game(context, origin, runtime, out)
        # 1. No breed files.
        page = game.start()
        assert game.fetched() == [], game.fetched()
        assert native(page, "async R=>(await R.localFiles.snapshot()).breeds") is None
        slot, rows, blue = game.pick('Calico', 'calico.png')
        labels = [label for _, label in rows]
        assert len(rows) == 31 and 'Hexcat' not in labels and 'Calico' in labels, labels
        assert blue['changed'] > 500 and blue['ramp'] < 400, blue
        evidence['stock'] = {'menuRows': len(rows), 'calico': blue, 'slot': native(page, SLOTS)[slot]}
        print(json.dumps({'stage': 1, **evidence['stock']}), flush=True)
        if last == 1: return evidence
        # 2. Refused under a name that is not the breed's, then stored; a restart mounts it.
        wrong = page.evaluate(ADD, {'name': 'Greeny.cat', 'encoded': encoded})
        assert wrong['refused'] == {'code': 'name-mismatch', 'detail': 'Hexcat'} and wrong['stored'] == [], wrong
        added = page.evaluate(ADD, {'name': 'Hexcat.cat', 'encoded': encoded})
        assert added['refused'] is None and [d['fileName'] for d in added['stored']] == ['Hexcat.cat'], added
        description = added['stored'][0]
        assert description['parent'] == 'Calico.cat' and description['id'] == 21001 and description['breedName'] == 'Hexcat' and description['replaces'] is None, description
        assert page.evaluate("()=>localStorage.getItem('petz-custom-breeds.active')") == '1'
        page = game.start()
        assert set(game.fetched()) == set(MODULES), game.fetched()
        held = native(page, "async R=>(await R.localFiles.snapshot()).breeds")
        assert [d['fileName'] for d in held['mounted']] == ['Hexcat.cat'] and held['failed'] == [], held
        assert 'Hexcat.cat' in native(page, FOLDER, 'C:\\Petz\\Resource\\Catz')
        slot, rows, blue = game.pick('Hexcat', 'hexcat.png', True)
        labels = [label for _, label in rows]
        assert len(rows) == 32 and labels.index('Hexcat') == labels.index('Egyptian Mau') + 1, labels
        picked = native(page, SLOTS)[slot]
        assert picked == {'breed': 'Hexcat', 'id': 21001, 'path': '\\Resource\\Catz\\Hexcat.cat'}, picked
        assert blue['ramp'] > 800, blue
        evidence['custom'] = {'description': description, 'menuRows': len(rows), 'hexcat': blue, 'slot': picked}
        print(json.dumps({'stage': 2, 'menuRows': len(rows), 'hexcat': blue, 'slot': picked}), flush=True)
        if last == 2: return evidence
        # 3. Adoption through the original dialogs.
        adopted = game.adopt('Hexcat')
        pets = native(page, PETS)
        assert pets['area'].startswith('Family Room') and pets['rows'] == 1, pets
        mine = next(p for p in pets['caseSlots'] if p and p['name'] == PET)
        assert mine['breed'] == 'Hexcat' and mine['id'] == 21001, pets
        stored = page.evaluate(STORED_PETS)
        assert [(p['name'], p['breed'], p['path']) for p in stored] == [(PET + '.pet', 'Hexcat', '\\Resource\\Catz\\Hexcat.cat')], stored
        game.picture('adopted.png')
        evidence['adopted'] = {'dialog': adopted, 'pets': pets, 'stored': stored}
        print(json.dumps({'stage': 3, **evidence['adopted']}), flush=True)
        if last == 3: return evidence
        # 4. A reload keeps the pet.
        page = game.start()
        game.ticks(40)
        pets = native(page, PETS)
        assert pets['rows'] == 1 and any(p and p['name'] == PET and p['breed'] == 'Hexcat' and p['id'] == 21001 for p in pets['caseSlots'] or []), pets
        game.picture('reloaded.png')
        evidence['reloaded'] = pets
        print(json.dumps({'stage': 4, 'pets': pets}), flush=True)
        if last == 4: return evidence
        # 5. The breed file is removed: the game starts, the pet's file is kept, and taking the pet out says why it cannot come.
        assert page.evaluate(REMOVE, 'Hexcat.cat') == 0 and page.evaluate("()=>localStorage.getItem('petz-custom-breeds.active')") is None
        page = game.start(answer=True)
        game.ticks(40)
        assert game.fetched() == [], game.fetched()
        before = {'pets': native(page, PETS), 'adopted': native(page, FOLDER, 'C:\\Petz\\Adopted Petz')}
        point = native(page, """R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,b=heap.bytes(actor,0x3c74,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""")
        page.mouse.move(point['x'], point['y']); page.mouse.down(); game.ticks(2); page.mouse.up()
        game.poll("()=>{const p=document.querySelector('[data-native-popup]');return !!p&&getComputedStyle(p).visibility==='visible';}")
        listed = page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent,e.disabled])")
        game.picture('removed-menu.png')
        row = next((r for r in listed if PET in r[1]), None)
        messages = []
        if row and not row[2]:
            page.locator(f'[data-native-popup] [data-command-id="{row[0]}"]').click()
            until = time.monotonic() + 40
            while time.monotonic() < until and not (messages and not page.locator(BOXES).count()):
                state = game.state()
                assert not state['error'] and not game.errors, (state, game.errors)
                box = page.locator(BOXES)
                if box.count():
                    try:
                        text = ' '.join(box.last.inner_text(timeout=2000).split())[:500]
                        if text and text not in messages: messages.append(text); game.picture('removed-message.png')
                        box.last.locator('button:not([disabled])').first.click(timeout=2000)
                    except Exception:
                        pass
                page.wait_for_timeout(200)
        else:
            page.keyboard.press('Escape')
        game.ticks(20)
        pets = native(page, PETS)
        folders = {name: native(page, FOLDER, 'C:\\Petz\\' + name) for name in ('Adopted Petz', 'Petz Missing Breedz')}
        game.picture('removed.png')
        evidence['removed'] = {'before': before, 'caseMenu': listed, 'messages': messages, 'pets': pets, 'folders': folders, 'stored': page.evaluate(STORED_PETS), 'state': game.state()}
        print(json.dumps({'stage': 5, **evidence['removed']}), flush=True)
        assert game.state()['phase'] == 'playing' and not game.errors, game.state()
        assert before['pets']['rows'] == 1 and before['pets']['caseSlots'] == [None, None] and [r[1] for r in listed] == [PET + ' the Hexcat'], (before, listed)
        assert len(messages) == 1 and 'C:\\Petz\\Resource\\Catz\\Hexcat.cat' in messages[0] and PET in messages[0] and 'missing' in messages[0], messages
        assert pets['caseSlots'] == [None, None] and folders['Adopted Petz'] == [PET + '.pet'] and [p['name'] for p in evidence['removed']['stored']] == [PET + '.pet'], (pets, folders)
        if last == 5: return evidence
        # 6. A file named like a shipped breed, with its ID, takes that breed's place; removing it brings the game's back.
        replaced = page.evaluate(ADD, {'name': 'Calico.cat', 'encoded': base64.b64encode(build(out, 'Calico', 1001)).decode()})
        assert replaced['refused'] is None and replaced['stored'][0]['replaces'] == 'Calico.cat', replaced
        page = game.start(answer=True)
        held = native(page, "async R=>(await R.localFiles.snapshot()).breeds")
        assert [(d['fileName'], d['replaces']) for d in held['mounted']] == [('Calico.cat', 'Calico.cat')] and held['failed'] == [], held
        slot, rows, blue = game.pick('Calico', 'calico-replaced.png', True)
        assert len(rows) == 31 and blue['ramp'] > 800, (len(rows), blue)
        assert page.evaluate(REMOVE, 'Calico.cat') == 0
        page = game.start(answer=True)
        slot, rows, plain = game.pick('Calico', 'calico-back.png')
        assert len(rows) == 31 and plain['changed'] > 500 and plain['ramp'] < 400 and game.fetched() == [], (len(rows), plain, game.fetched())
        evidence['replaced'] = {'description': replaced['stored'][0], 'blue': blue, 'back': plain}
        print(json.dumps({'stage': 6, 'blue': blue, 'back': plain}), flush=True)
        if last == 6: return evidence
        # 7. A breed that names a palette: without the player's palette file it has the game's colours (blue); with the
        #    file its ramp 140..149 is the file's magentas, and the shipped Calico beside it is unchanged.
        named = page.evaluate(ADD, {'name': 'Hexcat.cat', 'encoded': base64.b64encode(build(out, 'Hexcat', 21001, 'HexPal')).decode()})
        assert named['refused'] is None and named['stored'][0]['palette'] == 'HexPal', named
        page = game.start(answer=True)
        held = native(page, "async R=>(await R.localFiles.snapshot()).breeds")
        assert [(d['fileName'], d['palette'], d['paletteFound']) for d in held['mounted']] == [('Hexcat.cat', 'HexPal', False)] and held['palettes'] == [], held
        assert native(page, "R=>R.owners.world.nativePetPalettes===undefined")
        back = native(page, PETS)
        assert back['rows'] == 1 and any(p and p['name'] == PET and p['breed'] == 'Hexcat' for p in back['caseSlots'] or []), back
        slot, rows, without = game.pick('Hexcat', 'palette-missing.png', True)
        assert without['ramp'] > 800 and without['magenta'] == 0, without
        bad = page.evaluate(ADD, {'name': 'broken.bmp', 'encoded': base64.b64encode(build_palette(out)[:900]).decode()})
        assert bad['refused'] == {'code': 'palette-size', 'detail': '900'}, bad
        palette = page.evaluate(ADD, {'name': 'HexPal.bmp', 'encoded': base64.b64encode(build_palette(out)).decode()})
        assert palette['refused'] is None and sorted(d['fileName'] for d in palette['stored']) == ['HexPal.bmp', 'Hexcat.cat'], palette
        page = game.start(answer=True)
        held = native(page, "async R=>(await R.localFiles.snapshot()).breeds")
        assert [(d['fileName'], d['paletteFound']) for d in held['mounted']] == [('Hexcat.cat', True)] and held['palettes'] == ['HexPal'] and held['failed'] == [], held
        slot, rows, coloured = game.pick('Hexcat', 'palette.png', True)
        assert coloured['magenta'] > 800 and coloured['ramp'] < 400, coloured
        slot, rows, calico = game.pick('Calico', 'palette-calico.png')
        # The two play together, so the Calico's rectangle may hold some of the Hexcat: the Calico is known by the
        # game palette's own warm colours, which the fixture palette does not have.
        assert calico['changed'] > 500 and calico['warm'] > 300 and calico['ramp'] < 400, calico
        assert native(page, "R=>{const w=R.owners.world,a=w.global662cd8,b=w.getNativeBitmapDibPalette();return a.length===1024&&a.every((v,i)=>v===b[i])&&!(a[140*4]===200&&a[140*4+2]===255);}")
        evidence['palette'] = {'missing': without, 'present': coloured, 'calicoBeside': calico, 'held': held}
        print(json.dumps({'stage': 7, 'missing': without, 'present': coloured, 'calicoBeside': calico}), flush=True)
        return evidence
    finally:
        evidence['consoleErrors'] = game.console[-20:] if 'game' in locals() else []
        (out / 'evidence.json').write_text(json.dumps(evidence, indent=1))
        context.close()


def main():
    from server.petz.import_assets import load_project_assets
    from server.shared.server import handler_for, PetzHTTPServer
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--out', required=True)
    parser.add_argument('--last', type=int, default=7, help='stop after this stage')
    args = parser.parse_args()
    out = Path(args.out); out.mkdir(parents=True, exist_ok=True)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                evidence = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, args.last)
                print(json.dumps({'ok': True, 'runtime': args.runtime, 'stages': [k for k in ('stock', 'custom', 'adopted', 'reloaded', 'removed', 'replaced', 'palette') if k in evidence]}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
