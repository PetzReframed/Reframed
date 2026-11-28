"""Dress and undress the test cat in the Salon on the production page, with real input.

The page starts with fresh browser storage. The check imports the test male cat built for the
run (tests/petz/built_pets.py), starts through the original Intro, admits the cat from
the Case and travels with it to the Salon through the Case's Go To button. Then, with real
mouse input:

1. It presses a sweater's cell in the clothes closet (Sprite_CClo RunClicks 4e5bf0), which
   puts a new Sprite_Clot_Flat on the cursor, drags it onto the cat and releases it there
   (RunClicksDropped 496ef0 -> Clot::DropOnPet 496960 -> Clothing::PutOnNearestEmptySlot
   42a1c0). The sweater must be worn: one flat row bound to the cat's Ballz, its balls masked
   and textured from the garment, and the garment sprite deleted. Then it does the same with a
   Sprite_Clot_More garment (a hat first; 496fa0, its own Clothes model dressed by InitToy
   4971c0): the cat must wear one added row bound to its Ballz.
2. Save pets, reload the page abruptly in the same context, start again and travel back to the
   Salon: the cat must still wear both (the saved descriptor slots, 429e00).
3. It presses a worn ball of the hat, then of the sweater (the pet input phase 4d2860 ->
   Clothing::RemoveItemFromPet 42a650, its added branch 42a80a for the hat): each comes off and
   a new garment is on the cursor. Released over the closet's shelves (GetDropTest 4e6420
   answers 2 -> Host +14 4e6510), the garment is deleted.
4. It takes the sweater again, drops it on the floor and chooses Options > Cleanup: the garment
   must be gone. (It is unsaveable, so CleanUpPlaypen 4e2f70 marks it for deletion before
   NukeClot 4e6c20 runs, and ClotMatch then skips it.)

--bow instead adopts Chinchilla Persians in the Adoption Center (Pick A Pet, through
check_browser_native_adoption_flow.adopt) until one wears the breed's pink bow (an [Add
Clothing] row of its LnZ), admits her from the Case, travels to the Salon and clicks the bow off:
the added row is gone and a Pink Bow garment is on the cursor, which the shelves then delete.

5. It closes the game: no native heap, stack or audio owner may remain.

--candidate serves the private every-garment bundle (tests/petz/prepare_native_garment_candidate.py)
with its module overlays; --flat NAME and --more NAME choose the two garments (module file stems),
the closet scrolling to them with real presses of its buttons; --pet PATH imports another saved pet
(a dog, say) in place of the test cat.

--runtime main pins the main-thread runtime (the default is the worker)."""
from tests.petz.native_manual_save import save_petz
import argparse, json, re, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_cleanup import confirm_cleanup
from tests.petz.native_application_context import native
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_goto import built_cat, PET, AREA, SNAPSHOT, travel, pet_reader

CAT_FILE = None  # the file of the cat built for the run (tests/petz/built_pets.py); main() builds it under --out
# Client point -> page point.
PAGE ="const shell=R.owners.world.getShlGlobals(),client=R.owners.windows.clientElement(shell.field540),box=client.getBoundingClientRect(),page=(x,y)=>({x:box.left+x*box.width/client.clientWidth,y:box.top+y*box.height/client.clientHeight});"
# The closet's visible cells (5 columns of 3; row = 3*scroll + cell) with each row's module path.
CLOSET = """async R=>{const {nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');""" + PAGE + """
 const {world,heap}=R.owners,c=world.global66ab98.execution,text=b=>{const e=b.indexOf(0);return String.fromCharCode(...b.subarray(0,e<0?b.length:e));},rows=nativeLoadInfoRows(c.field3ca4.field0);
 // A press counts only inside the shelves' ToysA rectangle (+3cd0) as well as the cell: the outer
 // columns centre on its edges, so press the part of a cell inside it.
 const inv=[c.field3cd0.field0,c.field3cd0.field4,c.field3cd0.field8,c.field3cd0.fieldc],cells=[];for(let i=0;i<c.field3d00.field4;i++){const row=c.field3cf4*c.field3ccc+i,b=heap.bytes(c.field3d00.field0,i*16,16),d=new DataView(b.buffer,b.byteOffset,16),r=[0,4,8,12].map(o=>d.getInt32(o,true));
  if(row<0||row>=c.field3ca4.field4)continue;cells.push({cell:i,row,path:text(rows[row].field202),rect:r,point:page((Math.max(r[0],inv[0])+Math.min(r[2],inv[2]))/2,(r[1]+r[3])/2)});}
 const button=r=>page((r.field0+r.field8)/2,(r.field4+r.fieldc)/2);
 return{cells,scroll:c.field3ccc,paths:rows.slice(0,c.field3ca4.field4).map(r=>text(r.field202)),buttons:[button(c.field3c60),button(c.field3c70)],inventory:inv,inventoryPoint:page((inv[0]+inv[2])/2,(inv[1]+inv[3])/2),cooldowns:[...Array(15).keys()].map(i=>new DataView(heap.bytes(c.field3d0c.field0).buffer,heap.bytes(c.field3d0c.field0).byteOffset).getInt32(i*4,true))};}"""
# The pet (the one with a registry id in 3000..3999): its rectangle, its worn clothing (flat rows: bound, masked balls
# textured from the garment) and the garments (Clothes modules) the manager holds.
WORN = """async R=>{const {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView,nativeLnzClothingPointerView}=await import('/petz/native-lnz-clothing-construction.js');""" + PAGE + """
 const {world,manager}=R.owners,area=world.global66a820,text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const garments=manager.actors.slice(0,manager.actorCount).filter(a=>a&&a.execution.field0?.module?.container?.startsWith('Clothes/')).map(a=>{let deleted=null;try{deleted=a.execution.flag1c8&255;}catch(e){deleted='freed';}const g=a.execution;return{module:g.field0.module.container,deleted,held:(()=>{try{return g.field3c38===world.global66a338;}catch(e){return null;}})(),rect:(()=>{try{return[g.field140,g.field144,g.field148,g.field14c];}catch(e){return null;}})(),inArea:(()=>{try{return g.field3b64===area;}catch(e){return null;}})(),point:(()=>{try{return page(Math.trunc((g.field140+g.field148)/2),Math.trunc((g.field144+g.field14c)/2));}catch(e){return null;}})()};});
 const suitcase=world.global66ab54.execution,caseRect=[suitcase.field140,suitcase.field144,suitcase.field148,suitcase.field14c];
 const p=manager.actors.slice(0,manager.actorCount).find(a=>a&&(a.execution.field3694&65535)>=3000&&(a.execution.field3694&65535)<4000);if(!p)return{pet:null,garments,caseRect};
 const s=p.execution,ballz=s.field3080,root=ballz.fieldc.field184,c=nativeLnzClothingAllocationView(s.field4b64.field462c),k=createNativeLnzClothingConstruction(world),textures=nativeLnzClothingPointerView(ballz.field10dc),flat=[];
 const pose=world.getFrameGeometryPose(p,ballz,0x31b8);
 for(let i=0;i<c.field4;i++){const r=k.vectorEntry(c,0,'flat',i),balls=[];
  for(let j=0;j<r.fielde4;j++){const ball=k.vectorEntry(r,0xe0,'part',j).field0,t=root.field8dc[ball].field0,q=pose.points[ball];
   balls.push({ball,mask:c.field18[ball],garment:t>=r.fieldcc&&t<r.fieldcc+r.fieldd4,texture:textures[ball]!==null&&textures[ball]!==0,radius:null,point:page(q[0]-pose.bounds.left+s.field140,q[1]-pose.bounds.top+s.field144)});}
  flat.push({bound:r.fieldc8===ballz,category:r.field4,textures:r.fieldd4,file:text(r.field8),balls});}
 // Added rows (a hat or bow, 4286b0): their balls follow the LnZ's own (+8) from +10c, +110 of them.
 const added=[];for(let i=0;i<c.field10;i++){const r=k.vectorEntry(c,0xc,'added',i),balls=[];
  for(let j=0;j<r.field110;j++){const ball=root.field8+r.field10c+j,q=pose.points[ball];if(q)balls.push({ball,color:root.field74[ball],point:page(q[0]-pose.bounds.left+s.field140,q[1]-pose.bounds.top+s.field144)});}
  added.push({bound:r.fieldc8===ballz,category:r.field4,file:text(r.field8),balls});}
 const rect=[s.field140,s.field144,s.field148,s.field14c];
 // The part of the cat outside the Case's rectangle (DropOnPet 496960 needs the cat in front of
 // the Case for a point inside it): the largest of the four bands around the Case, or null.
 const bands=[[rect[0],rect[1],Math.min(rect[2],caseRect[0]),rect[3]],[Math.max(rect[0],caseRect[2]),rect[1],rect[2],rect[3]],[rect[0],rect[1],rect[2],Math.min(rect[3],caseRect[1])],[rect[0],Math.max(rect[1],caseRect[3]),rect[2],rect[3]]]
  .filter(b=>b[2]-b[0]>=16&&b[3]-b[1]>=16).sort((a,c)=>(c[2]-c[0])*(c[3]-c[1])-(a[2]-a[0])*(a[3]-a[1]));
 const free=bands[0]??null,target=free?page((free[0]+free[2])/2,(free[1]+free[3])/2):null,freeCorner=free?page(free[0],free[1]):null,freeFar=free?page(free[2],free[3]):null;
 const corner=page(rect[0],rect[1]),far=page(rect[2],rect[3]);
 return{pet:{inArea:s.field3b64===area,rect,pageRect:[corner.x,corner.y,far.x,far.y],freeRect:free?[freeCorner.x,freeCorner.y,freeFar.x,freeFar.y]:null,centre:page((rect[0]+rect[2])/2,(rect[1]+rect[3])/2),target,flat,added},garments,caseRect};}"""

# The garment the cursor holds: its centre (+34, the rectangle's midpoint) in page coordinates.
HELD = "R=>{" + PAGE + "const {world,manager}=R.owners,g=manager.actors.slice(0,manager.actorCount).find(a=>{try{return a&&a.execution.field0?.module?.container?.startsWith('Clothes/')&&a.execution.field3c38===world.global66a338;}catch(e){return false;}});if(!g)return null;const s=g.execution;return page(Math.trunc((s.field140+s.field148)/2),Math.trunc((s.field144+s.field14c)/2));}"


# The Case's empty pet slot in page coordinates (as native_case_admission_browser reads it).
CASE_SLOT = "R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,s=actor.execution,shell=world.getShlGlobals(),index=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(index===undefined)return null;const b=heap.bytes(actor,0x3c74+index*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight};}"


from tests.petz.native_manual_close import request_close

def admit_any(page, poll):
    """Admit the imported pet, whatever its registry ID: press the Case's empty slot and choose the
    first enabled pet row (3000..3999) of its menu."""
    slot = native(page, CASE_SLOT)
    if not slot: return
    page.mouse.move(slot['x'], slot['y']); page.mouse.down(); page.wait_for_timeout(150); page.mouse.up()
    poll("()=>document.querySelector('[data-native-popup=true]')!==null")
    commands = page.locator('[data-native-popup="true"] [data-command-id]')
    for i in range(commands.count()):
        c = commands.nth(i)
        if 3000 <= int(c.get_attribute('data-command-id') or 0) <= 3999 and c.is_enabled(): c.click(); return
    page.keyboard.press('Escape')


def module_of(path):
    return path.replace('\\', '/').split('Resource/')[-1]


def scroll_to(page, ticks, name):
    """The closet cell of the garment named name (its module file's stem), scrolling the closet with
    real presses of its buttons (ButtA left, ButtB right, every fourth update while held) until its
    column is in view."""
    closet = native(page, CLOSET)
    rows = [module_of(path) for path in closet['paths']]
    assert 'Clothes/' + name + '.clo' in rows, (name, rows)
    row = rows.index('Clothes/' + name + '.clo')
    target = max(-3, min(row // 3 - 2, len(rows) // 3 - 1))
    for _ in range(40):
        closet = native(page, CLOSET)
        cell = next((c for c in closet['cells'] if module_of(c['path']) == 'Clothes/' + name + '.clo'), None)
        if cell: return cell
        button = closet['buttons'][0 if closet['scroll'] > target else 1]
        page.mouse.move(button['x'], button['y']); page.mouse.down()
        for _ in range(400):
            ticks(1)
            now = native(page, CLOSET)['scroll']
            if (now - target) * (closet['scroll'] - target) <= 0: break
        page.mouse.up(); ticks(2)
    raise AssertionError({'closet': native(page, CLOSET), 'name': name})


def run(browser, origin, runtime, screenshot=None, flat_name=None, more_name=None, pet=None):
    """pet: the file to import and dress; the built test male cat (CAT_FILE) when not given."""
    pet = pet or CAT_FILE
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {}
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    notice.first.get_by_role('button').first.click(); continue
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)

        def start(import_pet):
            page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
            page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
            if import_pet:
                page.locator('input[type=file]').set_input_files(pet)
                page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
            page.get_by_role('button', name='Run', exact=True).click()
            intro, until = [], time.monotonic() + 240
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                if state['phase'] == 'playing' and state['tick'] >= 20: break
                dialog = page.locator('[role=dialog]')
                if dialog.count():
                    identity = dialog.last.get_attribute('data-native-dialog-id')
                    if identity is not None and identity not in intro:
                        intro.append(identity)
                        for control in ('10001', '10002'):
                            button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                            if button.count() and button.is_enabled(): button.click(); break
                page.wait_for_timeout(100)
            poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
            if native(page, AREA) != 'Family Room':
                travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            admissions, until = 0, time.monotonic() + 300
            while True:
                pets = native(page, PET if pet == CAT_FILE else pet_reader('(a.execution.field3694&65535)>=3000&&(a.execution.field3694&65535)<4000'))
                if len(pets) == 1 and pets[0]['inCurrentArea'] and pets[0]['state'] not in (13, 15, 16): break
                if time.monotonic() > until: raise AssertionError({'pet': pets, 'area': native(page, AREA)})
                if not pets and admissions < 3: (admit_native_case_pet(page, poll) if pet == CAT_FILE else admit_any(page, poll)); admissions += 1
                # A dog may go out through the Door to another room: follow it there.
                if len(pets) == 1 and isinstance(pets[0]['host'], str) and pets[0]['host'] not in ('actor', native(page, AREA)) and pets[0]['state'] not in (13, 15, 16):
                    travel(page, poll, tick, 'global66ab54', 0x3ca4, pets[0]['host']); until = time.monotonic() + 300
                page.wait_for_timeout(200)
            travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Salon')
            ticks(40)
            return any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)

        page_mouse = [0, 0]

        def drag(source, target, settle=6):
            # target is a point, or a function read again just before the release (the cat moves).
            aim = (target() or source) if callable(target) else target
            page.mouse.move(source['x'], source['y']); ticks(2); page.mouse.down(); ticks(settle)
            for step in range(1, 9):
                page_mouse[:] = [source['x'] + (aim['x'] - source['x']) * step / 8, source['y'] + (aim['y'] - source['y']) * step / 8]
                page.mouse.move(*page_mouse); ticks(1)
            if callable(target):
                # DropOnPet tests the garment's centre (+34), which its hold point keeps away from
                # the cursor, and the cat keeps moving: follow it until the held garment's centre
                # is inside the cat's rectangle, then release.
                for _ in range(300):
                    aim, held = target(), native(page, HELD)
                    if held is None: break
                    if aim is None: ticks(1); continue  # the cat lies inside the Case's rectangle: wait
                    r = aim['rect']
                    if r[0] + 4 < held['x'] < r[2] - 4 and r[1] + 4 < held['y'] < r[3] - 4:
                        out.setdefault('drops', []).append({'aim': aim, 'held': held}); page.mouse.up(); ticks(settle); return
                    x, y = page_mouse[0] + (aim['x'] - held['x']) * 0.6, page_mouse[1] + (aim['y'] - held['y']) * 0.6
                    page.mouse.move(x, y); page_mouse[:] = [x, y]
                out.setdefault('drops', []).append({'aim': target(), 'held': native(page, HELD), 'missed': True})
            ticks(settle); page.mouse.up(); ticks(settle)

        def sweater():
            if flat_name: return scroll_to(page, ticks, flat_name)
            cells = native(page, CLOSET)
            # The closet lists every garment, so the sweater may be on a later page: scroll to Gray Sweater.
            return next((c for c in cells['cells'] if re.search(r'/(Red|Pink|Gray|Orange|Maroon|Plaid) Sweater\.clo$', c['path'].replace('\\', '/'))), None) or scroll_to(page, ticks, 'Gray Sweater')

        def more():
            # A visible Sprite_Clot_More garment, hats first.
            if more_name: return scroll_to(page, ticks, more_name)
            cells = native(page, CLOSET)['cells']
            for name in ('Sphinx Hat ArabHost', 'Pink Bow', 'Sphinx Beard ArabHost', 'Jones Knife ArabHost'):
                cell = next((c for c in cells if c['path'].replace('\\', '/').endswith('/' + name + '.clo')), None)
                if cell: return cell
            return scroll_to(page, ticks, 'Sphinx Hat ArabHost')

        def undress(rows, shelves, which):
            # Press a worn ball (read again before each press: the cat moves) until a garment is on
            # the cursor, then carry it to the shelves and release it there.
            for attempt in range(24):
                worn = native(page, WORN)['pet'][rows]
                if not worn: break
                # The hit test takes the frontmost ball: press a hat at its top, above the body.
                balls = sorted(worn[0]['balls'], key=lambda b: b['point']['y'])[:6] if rows == 'added' else [b for b in worn[0]['balls'] if b['mask'] == 1]
                ball = balls[attempt % len(balls)]['point']
                page.mouse.move(ball['x'], ball['y']); page.mouse.down(); ticks(3)
                if native(page, HELD) is not None: break
                page.mouse.up(); ticks(4)
            out[which + 'Presses'] = attempt + 1
            assert native(page, HELD) is not None, out
            out[which + 'Off'] = native(page, WORN)
            for step in range(1, 9):
                page.mouse.move(ball['x'] + (shelves['x'] - ball['x']) * step / 8, ball['y'] + (shelves['y'] - ball['y']) * step / 8); ticks(1)
            ticks(6); page.mouse.up(); ticks(6)
            return native(page, WORN)

        dress = lambda: (lambda p: p['target'] and {**p['target'], 'rect': p['freeRect']})(native(page, WORN)['pet'])

        def wear(cell, rows):
            # Carry the garment to the cat. The cat keeps moving, so a release can still miss and
            # the garment falls (ToySprite's or ToySprite3D's release): pick it up and try again.
            module = cell['path'].replace('\\', '/').split('Resource/')[-1]
            drag(cell['point'], dress)
            for attempt in range(5):
                state = native(page, WORN)
                if any(r['file'].replace('\\', '/').endswith('/' + module) for r in state['pet'][rows]): return
                fallen = next((g for g in state['garments'] if g['module'] == module and g['deleted'] == 0 and not g['held'] and g['point']), None)
                assert fallen, state
                out.setdefault('redrops', []).append(module)
                drag(fallen['point'], dress)

        out['runtime'] = 'worker' if start(True) else 'main'
        out['closet'] = native(page, CLOSET)
        # 1. Dress.
        chosen = sweater(); out['taken'] = chosen['path']
        wear(chosen, 'flat')
        out['dressed'] = native(page, WORN)
        flat = out['dressed']['pet']['flat']
        assert len(flat) == 1 and flat[0]['bound'] and flat[0]['file'].replace('\\', '/').endswith(chosen['path'].replace('\\', '/').split('/')[-1]), out
        assert all(b['mask'] == 1 for b in flat[0]['balls']) and any(b['garment'] and b['texture'] for b in flat[0]['balls']), out
        assert all(g['deleted'] for g in out['dressed']['garments']), out
        # 1b. A Sprite_Clot_More garment (496fa0, its own Clothes model) on top: an added row.
        hat = more(); out['hatTaken'] = hat['path']
        wear(hat, 'added')
        out['hatted'] = native(page, WORN)
        if screenshot: page.screenshot(path=str(screenshot))
        added = out['hatted']['pet']['added']
        assert len(added) == 1 and added[0]['bound'] and added[0]['balls'] and added[0]['file'].replace('\\', '/').endswith(hat['path'].replace('\\', '/').split('/')[-1]), out
        assert len(out['hatted']['pet']['flat']) == 1 and all(g['deleted'] for g in out['hatted']['garments']), out
        # 2. Save, then refresh the page abruptly (the Application still running) and look again.
        save_petz(page)
        poll("()=>[...document.querySelectorAll('[role=status],[role=alert]')].some(e=>!e.hidden&&/Saved [1-9][0-9]* pets? in this browser\\./.test(e.textContent))")
        start(False)
        out['reloaded'] = native(page, WORN)
        flat = out['reloaded']['pet']['flat']
        assert len(flat) == 1 and flat[0]['bound'] and flat[0]['file'] == out['dressed']['pet']['flat'][0]['file'], out
        added = out['reloaded']['pet']['added']
        assert len(added) == 1 and added[0]['bound'] and added[0]['file'] == out['hatted']['pet']['added'][0]['file'], out
        # 3. Undress: the hat first (RemoveItemFromPet's added branch 42a80a), then the sweater;
        # each comes off onto the cursor and is thrown back on the shelves.
        # The press takes the frontmost ball, which can be a sweater ball in front of the hat: then
        # the sweater comes off first. Either way each press takes off exactly the garment the
        # cursor then holds.
        shelves = native(page, CLOSET)['inventoryPoint']
        worn = lambda state: sorted(r['file'] for k in ('flat', 'added') for r in state['pet'][k])
        before = worn(out['reloaded'])
        out['unhatted'] = undress('added', shelves, 'hat')
        off = [f for f in before if f not in worn(out['hatOff'])]
        held = [g['module'] for g in out['hatOff']['garments'] if g['held']]
        assert len(off) == 1 and len(worn(out['hatOff'])) == 1 and held == [module_of(off[0])], out
        out['undressed'] = undress('added' if out['unhatted']['pet']['added'] else 'flat', shelves, 'sweater')
        off = [f for f in worn(out['unhatted']) if f not in worn(out['sweaterOff'])]
        held = [g['module'] for g in out['sweaterOff']['garments'] if g['held']]
        assert len(off) == 1 and held == [module_of(off[0])], out
        assert out['undressed']['pet']['flat'] == [] and out['undressed']['pet']['added'] == [], out
        assert all(g['deleted'] for g in out['undressed']['garments']), out
        # 4. Take it again, drop it on the floor and run Options > Cleanup.
        # The cat follows a carried toy: release on open floor (below the shelves, right of the
        # Case) where the garment's centre is well away from the cat.
        spots = native(page, "R=>{" + PAGE + "return [[420,740],[600,760],[800,760],[1000,760]].map(([x,y])=>page(x,y));}")
        chosen = sweater()
        page_mouse[:] = [chosen['point']['x'], chosen['point']['y']]
        page.mouse.move(*page_mouse); ticks(2); page.mouse.down(); ticks(6)
        for _ in range(300):
            pet, held = native(page, WORN)['pet'], native(page, HELD)
            r = pet['pageRect']; cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
            far = max(spots, key=lambda p: (p['x'] - cx) ** 2 + (p['y'] - cy) ** 2)
            if held is None: break
            if not (r[0] - 60 < held['x'] < r[2] + 60 and r[1] - 60 < held['y'] < r[3] + 60) and abs(held['x'] - far['x']) < 80 and abs(held['y'] - far['y']) < 80: break
            page_mouse[:] = [page_mouse[0] + (far['x'] - held['x']) * 0.6, page_mouse[1] + (far['y'] - held['y']) * 0.6]
            page.mouse.move(*page_mouse); ticks(1)
        page.mouse.up(); ticks(6)
        out['onFloor'] = native(page, WORN)
        assert [g for g in out['onFloor']['garments'] if not g['deleted']], out
        page.get_by_role('menubar').get_by_role('menuitem', name='Options', exact=True).click()
        page.get_by_role('menuitem', name=re.compile(r'^Clean', re.I)).click()
        confirm_cleanup(page)
        ticks(20)
        out['afterCleanup'] = native(page, WORN)
        assert not [g for g in out['afterCleanup']['garments'] if g['deleted'] == 0], out
        # 5. Close the game: no native owner may remain.
        request_close(page); until = time.monotonic() + 180
        while page.evaluate('entryModule.applicationSession.snapshot().phase') != 'closed':
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
            alert = page.get_by_role('alertdialog')
            if alert.count(): alert.get_by_role('button', name='Yes', exact=True).click()
            assert time.monotonic() < until, 'Close timeout'; page.wait_for_timeout(100)
        closed = page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v == 0 for v in closed['heap'].values()) and closed['stack'] == {'frames': 0, 'bytes': 0} and closed['audio'] == {'interfaces': 0, 'comInitializations': 0}, closed
        out['closed'] = closed
        assert not errors, errors
        return out
    finally:
        context.close()


class Undressed(Exception):
    """The adopted pet came out without the breed's bow (its LnZ variation)."""


def bow(browser, origin, runtime):
    from tests.petz.check_browser_native_adoption_flow import adopt

    def after(page, poll, tick, clothing):
        if not any(r['file'].replace('\\', '/').endswith('/Pink Bow.clo') for r in clothing['added']): raise Undressed(clothing)
        ticks = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        out = {}
        # The adopted pet waits in a Case slot: press its slot and carry it out into the room.
        slot = native(page, "R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,s=actor.execution,shell=world.getShlGlobals(),index=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc!==null);const b=heap.bytes(actor,0x3c74+index*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{index,x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight};}")
        page.mouse.move(slot['x'], slot['y']); page.mouse.down(); ticks(3)
        for step in range(1, 9):
            page.mouse.move(slot['x'] + 40 * step, slot['y'] - 25 * step); ticks(1)
        page.mouse.up(); ticks(20)
        poll("R=>{const {world,manager}=R.owners;return manager.actors.slice(0,manager.actorCount).some(a=>a&&(a.execution.field3694&65535)>=3000&&(a.execution.field3694&65535)<4000&&a.execution.field3b64===world.global66a820);}", where='native')
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Salon'); ticks(40)
        out['worn'] = native(page, WORN)
        shelves = native(page, CLOSET)['inventoryPoint']
        for attempt in range(24):
            worn = native(page, WORN)['pet']['added']
            if not worn: break
            top = sorted(worn[0]['balls'], key=lambda b: b['point']['y'])[:6]
            ball = top[attempt % len(top)]['point']
            page.mouse.move(ball['x'], ball['y']); page.mouse.down(); ticks(3)
            if native(page, HELD) is not None: break
            page.mouse.up(); ticks(4)
        out['presses'] = attempt + 1
        out['off'] = native(page, WORN)
        assert native(page, HELD) is not None and out['off']['pet']['added'] == [], out
        held = [g for g in out['off']['garments'] if g['held']]
        assert len(held) == 1 and held[0]['module'] == 'Clothes/Pink Bow.clo', out
        for step in range(1, 9):
            page.mouse.move(ball['x'] + (shelves['x'] - ball['x']) * step / 8, ball['y'] + (shelves['y'] - ball['y']) * step / 8); ticks(1)
        ticks(6); page.mouse.up(); ticks(6)
        out['thrown'] = native(page, WORN)
        assert all(g['deleted'] for g in out['thrown']['garments']), out
        return out

    for attempt in range(8):
        try:
            return adopt(browser, origin, 'Chinchilla Persian', None, runtime == 'worker', after)
        except Undressed as e:
            print(json.dumps({'undressed': attempt + 1, 'clothing': e.args[0]}), flush=True)
    raise AssertionError('No dressed Chinchilla Persian in eight adoptions')


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--screenshot', type=Path, help='save a page screenshot of the cat in the sweater and the More garment')
    parser.add_argument('--bow', action='store_true', help='click a breed bow off an adopted Chinchilla Persian')
    parser.add_argument('--candidate', action='store_true', help='serve the private every-garment bundle (tests/petz/prepare_native_garment_candidate.py)')
    parser.add_argument('--flat', help='the flat garment to wear (its module file stem; the closet scrolls to it)')
    parser.add_argument('--more', help='the Sprite_Clot_More garment to wear (its module file stem)')
    parser.add_argument('--pet', help='a pet file to import and dress (default: the test male cat, built for the run)')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'dressing', help='folder for the cat built for the run')
    args = parser.parse_args()
    global CAT_FILE
    if not args.bow: CAT_FILE = built_cat(args.out); args.pet = args.pet or CAT_FILE
    overlays, bundle = {}, args.assets_dir / 'native-application'
    if args.candidate:
        from tests.petz.prepare_native_garment_candidate import DEFAULT_DESTINATION, saved_overlays
        from tests.petz.native_candidate_bundle import require_complete
        overlays, bundle = saved_overlays(), require_complete(DEFAULT_DESTINATION, 'python -m tests.petz.prepare_native_garment_candidate')
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=bundle, runtime_config={'hidden': [], 'disabled': [], 'skipPregame': args.bow})

    class Handler(base):
        def log_message(self, *a): pass

        def do_GET(self):
            if self.path in overlays: self.send_data(200, overlays[self.path], 'text/javascript; charset=utf-8'); return
            super().do_GET()

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                origin = f'http://127.0.0.1:{server.server_port}'
                print(json.dumps(bow(browser, origin, args.runtime) if args.bow else run(browser, origin, args.runtime, args.screenshot, args.flat, args.more, args.pet), indent=1))
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
