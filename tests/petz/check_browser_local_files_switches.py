"""File > Local Files...: the check boxes that switch off what the game OFFERS, in the real game.

A box of the Playscenes folder never removes a file. Unticked, the game stops offering that content where the player
would choose it anew, at once; whatever is already in the game keeps working. Stages:

 1. playscenes: everything starts ticked; a room of the game and a playscene made in the Editor are unticked (box,
    Space) and leave Go To and the Vase sender's room list at once, with no restart notice and nothing deleted; the
    rooms the game cannot do without stay ticked with a sentence; a room is refused while the player is in it and while
    a toy lies in one of the player's; ticked again, the rows are back; the window keeps its size and every row is one line.

 2. toys: a toy of the Case is unticked and leaves the Case's shelves at once (the Case's own rows and saved list are
    untouched); another toy is still taken out of the Case with the view in place; a toy that is out in a room is
    refused; ticked again, the toy is back on the shelves.

 3. clothes: a pet is adopted and dressed in the Salon; the garment it wears is refused; another garment is unticked
    and leaves the closet's shelves at once (the closet's rows are untouched, the pet stays dressed); ticked again,
    the closet has no view again.
 4. breeds: the breed of the adopted pet is refused; another breed is unticked and Pick A Pet has no row for it (the
    other rows keep their command IDs), Random and a stray never are of it, and the catalog is untouched; ticked
    again, the row is back.
 5. everything off: the stored list is written as a restored backup would bring it, with every file of every
    folder in it, and the game is started again: it starts, the pet is there in its clothes, the toy lies in its
    playscene, the rooms the game needs are in Go To and nothing else is; nothing left any folder. With the list
    removed everything is offered again.
 6. breed files of the first store: a breed and its palette are put where breed files were kept before Local Files kept
    them (IndexedDB petz-custom-breeds.v1); the next start moves them into the Local Files store, deletes that
    database, and the game has the breed with its palette at that same start.
 7. pigs and bunnies, each its own box: the one row of Breeds: Pigz (Pig.pig) and of Breeds: Bunnyz (Bunny.bunny) is
    listed with both off. The pig alone ticked: the next start has Pigz\\Pig.pig, keeps Catz\\Bunny.cat, and Pick A Pet
    offers the pig and not the bunny; the bunny alone: the reverse. A bunny is adopted, and the bunny's box then
    refuses to be unticked, with the reason.

Run once per runtime:
  .venv\\Scripts\\python.exe -X utf8 tests/petz/check_browser_local_files_switches.py --runtime worker --out local/local-files/switches-worker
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
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_local_files import Game
from tests.petz.check_browser_local_files_playscenes import MOVE
from tests.petz.check_browser_native_goto import AREA, ROWS, travel, press
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_photo_formats import adopt, FREE, SLOT_TAKEN
from tests.petz.built_pets import names as test_pet_names
from tests.petz.check_browser_native_pigs_bunnies import press_adoption
from tests.petz.check_browser_native_dressing import WORN, HELD
from tests.petz.check_browser_clothes_cabinet_filter import Game as Closet, PETS
from tests.petz.check_browser_custom_breeds import build as build_breed, build_palette
from tests.petz.native_application_context import native, wait_native

OFF_KEY = "()=>localStorage.getItem('petz-port.local-files-off')"
SCENE, TOYS = 'Quiet Corner', 'Toy Corner'
# The Vase sender's room list as the running game would offer it now (native-vase-send.js rooms()).
VASE_ROOMS = r"""async R=>{const{createNativeVaseSend}=await import('/petz/native-vase-send.js');const w=R.owners.world;return createNativeVaseSend(w,{policy:w.nativeUiAvailability}).rooms().map(r=>r.label);}"""
# The Area catalog's rooms and the custom scene files: nothing of them may change when a box does.
CATALOG = r"""async R=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js'),{nativeRuntimeMemoryFor}=await import('/shared/native-runtime-memory.js'),w=R.owners.world,t=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),files=w.global66a360,heap=nativeRuntimeMemoryFor(files),custom=[];
 for(let i=0;i<w.global66a368;i++)custom.push(t(heap.bytes(heap.readPointer(files,4),Math.imul(i,0x208),260)));
 return{rooms:nativeLoadInfoRows(w.global66a578).slice(0,w.global66a57c).map(r=>t(r.field102)),custom,files:(()=>{const out=new Uint8Array(320),names=[],h=w.findFirstFileA('C:\\Petz\\Resource\\Area\\*.*',out);if(h===-1)return names;do{names.push(t(out.subarray(44,304)));}while(w.findNextFileA(h,out));w.findClose(h);return names.sort();})()};}"""

# The Case's toys: every row it holds (+3dc8), the rows it offers now (the view of browser-case-search.js when there is
# one) and where the shelf cell of the toy `name` is, if it is shown.
CASE = r"""async(R,C,G,name)=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');const{world:w,heap}=R.owners,a=w.global66ab54,s=a.execution,view=w.nativeCaseSearch?w.nativeCaseSearch.view(a):null,rows=nativeLoadInfoRows(s.field3dc8),all=[];
 for(let i=0;i<s.field3dcc;i++){const b=rows[i].backing.subarray(0x202,0x202+260);all.push(String.fromCharCode(...b.subarray(0,b.indexOf(0))).split('\\').pop());}
 const count=view?view.count:s.field3dcc,first=s.field3dfc*(view?view.row:s.field3de4);let cell=null;
 for(let i=0;i<s.field3e10&&first+i<count;i++){const real=view?view.rows[first+i]:first+i;if(all[real]!==name)continue;const b=heap.bytes(s.field3e0c,i*16,16),d=new DataView(b.buffer,b.byteOffset,16);cell={x:(d.getInt32(0,true)+d.getInt32(8,true))>>1,y:(d.getInt32(4,true)+d.getInt32(12,true))>>1};}
 return{open:s.field3c60,all,shown:view?view.rows.map(i=>all[i]):all,cell};}"""
# How many sprites of the game were made from the toy file `name` (the path its LoadInfo carries, +3896).
TOYS_OUT = r"""(R,C,G,name)=>{const{manager:m,heap}=R.owners,want=('\\resource\\toyz\\'+name).toLowerCase();let n=0;for(let i=0;i<m.actorCount;i++){const a=m.actors[i];if(!a||!a.execution)continue;const b=heap.bytes(a);if(b.length<0x3896+260)continue;const p=b.subarray(0x3896,0x3896+260),e=p.indexOf(0);if(e===want.length&&String.fromCharCode(...p.subarray(0,e)).toLowerCase()===want)n++;}return n;}"""

# The breed catalog (66a598) in Pick A Pet's order, how many of its rows the Adoption Center may offer, and what the
# running game answers for each of them when a breed is drawn (Random, a stray).
BREEDS = r"""async R=>{const{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js'),{nativeAdoptionEligibleBreedCount}=await import('/petz/native-adoption-pet-menu.js');const w=R.owners.world,t=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),rows=nativeLoadInfoRows(w.global66a598),n=nativeAdoptionEligibleBreedCount(w),sw=w.nativeContentSwitch;
 return{eligible:n,rows:Array.from({length:w.global66a59c},(_,i)=>({path:t(rows[i].field202),name:t(rows[i].field102)})),drawn:Array.from({length:n},(_,i)=>sw?sw.breedOffered(i,n):i)};}"""
# Breed files as the first breed store kept them (browser-custom-breed-store.js), and what the browser holds afterwards.
FIRST_STORE = """async files=>{const m=await import('/petz/browser-custom-breed-store.js'),s=await m.openBrowserCustomBreedStore();try{for(const {name,encoded} of files)await s.put({fileName:name,bytes:Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))});const rows=await s.list();m.setBrowserCustomBreedsActive(localStorage,rows.length);return rows.map(r=>r.key);}finally{s.close();}}"""
MOVED = """async()=>{const m=await import('/petz/browser-local-files-store.js'),s=await m.openBrowserLocalFilesStore();try{return{rows:(await s.list()).map(r=>r.key),first:(await indexedDB.databases()).some(d=>d.name==='petz-custom-breeds.v1'),marker:localStorage.getItem('petz-local-files.breeds-moved'),breeds:localStorage.getItem('petz-custom-breeds.active'),files:localStorage.getItem('petz-local-files.active')};}finally{s.close();}}"""
# The files of a folder of the game, by name.
NAMES = r"""(R,C,G,path)=>{const w=R.owners.world,out=new Uint8Array(320),names=[];if(!R.owners.filesystem.directoryExists(path))return names;const h=w.findFirstFileA(path+'\\*.*',out);if(h===-1)return names;do{if(!(new DataView(out.buffer).getUint32(0,true)&16))names.push(String.fromCharCode(...out.subarray(44,44+out.subarray(44,304).indexOf(0))));}while(w.findNextFileA(h,out));w.findClose(h);return names.sort();}"""
# The adoptable pigs and bunnies choice as kept (the box of Breeds: Pigz and Bunnyz, read when the game starts).
PIGS_KEYS = "()=>[localStorage.getItem('petz-port.pigs'),localStorage.getItem('petz-port.bunnies')]"
# Which of the two animals the running game offers (native-pigs-bunnies.js; true is both).
PIGS_ON = "R=>{const v=R.owners.world.nativePigsBunnies;return{pig:v===true||v?.pig===true,bunny:v===true||v?.bunny===true};}"
# What the game's rule for a box answers, or how it failed.
WHY = r"""(R,C,G,[folder,name])=>{try{return{code:R.owners.world.nativeContentSwitch.refusal({folder,name})};}catch(e){return{error:String(e&&e.stack||e)};}}"""
# How many files a folder of the game holds.
FILES = r"""(R,C,G,path)=>{const w=R.owners.world,out=new Uint8Array(320),names=[],h=w.findFirstFileA(path+'\\*.*',out);if(h===-1)return 0;let n=0;do{n++;}while(w.findNextFileA(h,out));w.findClose(h);return n;}"""


def run(browser, origin, runtime, out, fixtures):
    result = {'runtime': runtime, 'status': 'running', 'stages': []}

    def save(stage, **values):
        result['stages'].append({'stage': stage, **values})
        (out / 'evidence.json').write_text(json.dumps(result, indent=1, default=str), encoding='utf-8')
        print(json.dumps({'stage': stage, 'runtime': runtime}), flush=True)

    g = None
    try:
        g = Game(browser, origin, runtime, out, 'switches')
        page, panel, poll, tick = g.page, g.panel, g.poll, g.tick
        button = lambda: ('global66aacc', 0x3c90) if native(page, AREA) == 'Adoption Center' else ('global66ab54', 0x3ca4)

        def go(destination):
            if native(page, AREA) != destination:
                travel(page, poll, tick, *button(), destination)
                g.wait(20)

        def goto_menu():
            """Go To as it is offered now: its rows and the rows of Custom Scenes; the menu is closed again."""
            press(page, poll, tick, *button())
            poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
            rows, custom = [r['text'] for r in page.evaluate(ROWS)], []
            sub = page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]')
            if sub.count():
                sub.click()
                poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null")
                custom = [t.strip() for t in page.locator('[data-native-submenu-panel] [role=menuitem]').all_inner_texts()]
            for _ in range(3):
                if page.evaluate("()=>document.querySelector('[data-native-track-popup=true]')===null"):
                    break
                page.keyboard.press('Escape')
                page.wait_for_timeout(200)
            poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
            g.wait(4)
            return {'rows': rows, 'custom': custom}

        def box(name, how='box'):
            """Changes one box of the shown folder; answers the status line and its code."""
            row = g.row(name)
            if how == 'box':
                row.locator('[data-column=check]').click()
            else:
                row.click()
                page.wait_for_timeout(150)
                page.keyboard.press('Space')
            page.wait_for_timeout(150)
            g.settle()
            if g.code() == 'off-other':  # the game's rule failed: say how
                raise AssertionError({'box': name, 'rule': native(page, WHY, [panel.locator('[data-local-files-folder][aria-selected=true]').get_attribute('data-local-files-folder'), name])})
            return g.status(), g.code()

        shown = lambda: {r['name']: r for r in g.rows()}

        def restart_saved():
            """The game's own close (it saves), then a new start."""
            close_game(page, poll)
            page.reload(wait_until='domcontentloaded')
            g.playing()

        def rowsOf(folder):
            """The file names the window lists in a folder."""
            g.open()
            g.folder(folder)
            names = [r['name'] for r in g.rows()]
            g.base()
            names.extend(r['name'] for r in g.rows())
            g.close()
            return names
        stored = lambda: json.loads(page.evaluate(OFF_KEY) or '{"off":[]}')['off']

        # 1. Playscenes.
        before = {'menu': goto_menu(), 'vase': native(page, VASE_ROOMS), 'catalog': native(page, CATALOG)}
        assert 'Kitchen' in before['menu']['rows'] and 'Kitchen' in before['vase'] and before['menu']['custom'] == ['There are no Custom Scenes'], before
        g.open()
        assert [r['kind'] for r in g.upload([fixtures / (SCENE + '.env'), fixtures / (TOYS + '.env')]).values()] == ['added', 'added'], g.results()
        g.folder('area')
        shape, rows = g.geometry(), shown()
        g.base()
        rows.update(shown())
        assert all(r['ticked'] == 'true' and r['off'] == 'false' and not r['grey'] for r in rows.values()) and page.evaluate(OFF_KEY) is None and {'Kitchen.env', 'Family Room.env', SCENE + '.env'} <= set(rows), rows
        note = panel.locator('[data-local-files-note]').inner_text()
        assert 'Untick one to hide it from Go To' in note and 'nothing is deleted' in note, note
        said = box('Kitchen.env')
        assert 'Kitchen.env is off: Go To no longer shows it. Nothing is deleted.' in said[0] and said[1] is None, said
        g.folder('area')
        said = box(SCENE + '.env', 'space')
        assert SCENE + '.env is off' in said[0], said
        rows = shown()
        g.base()
        rows.update(shown())
        for name, whose in [('Kitchen.env', 'Game file'), (SCENE + '.env', 'Yours')]:
            assert (rows[name]['off'], rows[name]['ticked'], rows[name]['waiting'], rows[name]['cells'][3], rows[name]['grey'] or rows[name]['name'] == SCENE + '.env') == ('true', 'false', 'false', whose, True), rows[name]
        assert stored() == ['area\\kitchen.env', 'area\\' + SCENE.lower() + '.env'] and g.banner() == '' and g.geometry() == shape and g.lines()['heights'] == before_heights(g), (stored(), g.banner())
        kept = {}
        for name in ['Family Room.env', 'Adoption Center.env', 'Nursery.env']:
            kept[name] = box(name)
            assert name + ' stays on: the game cannot do without it.' in kept[name][0] and kept[name][1] == 'kept' and shown()[name]['ticked'] == 'true', kept[name]
        page.screenshot(path=str(out / 'playscenes-off.png'))
        g.close()
        off = {'menu': goto_menu(), 'vase': native(page, VASE_ROOMS), 'catalog': native(page, CATALOG)}
        assert off['menu']['rows'] == [r for r in before['menu']['rows'] if r != 'Kitchen'], (before['menu'], off['menu'])
        assert off['menu']['custom'] == [TOYS] and off['vase'] == [r for r in before['vase'] if r != 'Kitchen'] + [TOYS], off
        assert off['catalog']['rooms'] == before['catalog']['rooms'] and off['catalog']['custom'] == [SCENE + '.env', TOYS + '.env'] and sorted(set(off['catalog']['files']) - set(before['catalog']['files'])) == [SCENE + '.env', TOYS + '.env'], 'the rooms and their files are untouched'
        # A room the player is in, and a playscene of the player's that a toy lies in, stay on.
        g.take_box()
        assert native(page, MOVE, [TOYS, True]) is True
        go('Beach')
        g.open()
        g.folder('area')
        refused = {'toys': box(TOYS + '.env')}
        assert shown()[TOYS + '.env']['ticked'] == 'true'
        g.base()
        refused['current'] = box('Beach.env')
        assert refused['current'][1] == 'off-scene-current' and 'so it stays on' in refused['current'][0] and refused['toys'][1] == 'off-scene-toys' and 'There are toys in that playscene, so it stays on' in refused['toys'][0], refused
        assert shown()['Beach.env']['ticked'] == 'true' and len(stored()) == 2 and g.geometry() == shape
        # On again: at once.
        said = box('Kitchen.env', 'space')
        assert 'Kitchen.env is on again: it is back in Go To.' in said[0], said
        assert all(r['ticked'] == 'true' for r in shown().values())
        g.folder('area')
        box(SCENE + '.env')
        assert page.evaluate(OFF_KEY) is None and all(r['ticked'] == 'true' for r in shown().values()) and g.banner() == ''
        g.close()
        on = {'menu': goto_menu(), 'vase': native(page, VASE_ROOMS)}
        assert 'Kitchen' in on['menu']['rows'] and on['menu']['custom'] == [SCENE, TOYS] and 'Kitchen' in on['vase'] and SCENE in on['vase'], on
        save('playscenes', before=before['menu'], off=off['menu'], vaseOff=off['vase'], kept=kept, refused=refused, on=on['menu'], window=shape)

        # 2. Toys. The Music Box lies in a playscene of the player's since stage 1.
        go('Family Room')
        case = native(page, CASE, 'Tulip Seeds.toy')
        assert case['open'] == 1 and case['shown'] == case['all'] and 'Tulip Seeds.toy' in case['all'] and case['cell'], case
        g.open()
        g.base('toyz')
        rows = shown()
        assert len(rows) > 100 and all(r['ticked'] == 'true' and r['status'] == 'original' for r in rows.values()) and g.geometry() == shape and g.lines()['heights'] == before_heights(g), len(rows)
        note = panel.locator('[data-local-files-note]').inner_text()
        assert 'cannot be added yet' in note and 'take it off the shelves' in note, note
        said = box('Tulip Seeds.toy')
        assert "Tulip Seeds.toy is off: the Case no longer offers it. Nothing is deleted." in said[0] and said[1] is None, said
        out_now = box('Music Box.toy', 'space')
        assert out_now[1] == 'off-toy-out' and 'One of these is out in the game' in out_now[0] and shown()['Music Box.toy']['ticked'] == 'true', out_now
        rows = shown()
        assert (rows['Tulip Seeds.toy']['off'], rows['Tulip Seeds.toy']['waiting'], rows['Tulip Seeds.toy']['cells'][3]) == ('true', 'false', 'Game file') and stored() == ['toyz\\tulip seeds.toy'] and g.banner() == '' and g.geometry() == shape, rows['Tulip Seeds.toy']
        page.screenshot(path=str(out / 'toys-off.png'))
        g.close()
        g.wait(6)
        without = native(page, CASE, 'Tulip Seeds.toy')
        assert without['all'] == case['all'] and without['shown'] == [n for n in case['all'] if n != 'Tulip Seeds.toy'] and without['cell'] is None, without
        page.screenshot(path=str(out / 'case-without-toy.png'))
        # Another toy is taken from the shelves as they are shown now.
        other = next(n for n in without['shown'] if n not in ('Music Box.toy',) and native(page, CASE, n)['cell'] and native(page, TOYS_OUT, n) == 0)
        cell = native(page, CASE, other)['cell']
        g.session.move(cell['x'], cell['y'])
        page.mouse.down()
        g.session.wait(3)
        g.session.move(700, 480, steps=12, ticks=6)
        page.mouse.up()
        g.session.wait(30)
        g.session.rest()
        assert native(page, TOYS_OUT, other) == 1 and native(page, TOYS_OUT, 'Tulip Seeds.toy') == 0, other
        g.open()
        g.base('toyz')
        said = box('Tulip Seeds.toy', 'space')
        assert 'Tulip Seeds.toy is on again' in said[0] and page.evaluate(OFF_KEY) is None, said
        g.close()
        g.wait(6)
        back = native(page, CASE, 'Tulip Seeds.toy')
        assert back['shown'] == case['all'] and back['cell'] == case['cell'], back
        save('toys', case=case['all'], offered=without['shown'], taken=other, refused=out_now)

        # 3. Clothes. A pet is adopted and dressed first.
        go('Adoption Center')
        g.wait(20)
        assert adopt(page, poll, tick, test_pet_names()['adopted']) >= 1 and native(page, AREA) == 'Family Room'
        go('Salon')
        g.wait(40)
        closet = Closet.__new__(Closet)
        closet.out, closet.label, closet.runtime, closet.resent, closet.page, closet.errors, closet.poll, closet.tick = out, 'switches', runtime, 0, page, g.errors, poll, tick
        closet.edit, closet.select, closet.clear = page.locator('[data-closet-filter-field=true] input'), page.locator('[data-closet-filter-kind=true] select'), page.locator('[data-closet-filter-clear=true]')
        s = closet.state()
        names, paths = s['names'], s['paths']
        assert s['filter'] and s['filter']['view'] is None and len(names) > 100, s['filter']
        s = closet.query(text='pink sweater', kind='')
        found = s['filter']['view']['rows']
        assert len(found) >= 1, found
        sweater = paths[found[0]].replace('/', '\\').split('\\')[-1]
        within = lambda r, x, y, margin=0: r[0] + margin < x < r[2] - margin and r[1] + margin < y < r[3] - margin
        wearing = lambda: [f for pet in native(page, PETS)['pets'] for f in pet['flat'] if f['file'].replace('/', '\\').split('\\')[-1] == sweater]

        def carry(source):
            at = list(source)
            page.mouse.move(*at, steps=4)
            closet.wait(2)
            page.mouse.down()
            closet.wait(6)
            if native(page, HELD) is None:
                page.mouse.up()
                closet.wait(4)
                return False
            for _ in range(400):
                room, held = native(page, PETS), native(page, HELD)
                if held is None:
                    return True
                r = room['pets'][0]['rect']
                if within(r, held['x'], held['y'], 4) and not within(room['caseRect'], held['x'], held['y']):
                    break
                at = [at[0] + ((r[0] + r[2]) / 2 - held['x']) * 0.6, at[1] + ((r[1] + r[3]) / 2 - held['y']) * 0.6]
                page.mouse.move(*at)
                closet.wait(1)
            page.mouse.up()
            closet.wait(6)
            return True

        assert native(page, PETS)['pets'], 'the adopted pet is not in the Salon'
        assert carry(closet.screen(s, *closet.cell_point(s, 0))), 'the garment did not come out'
        module = paths[found[0]].replace('\\', '/').split('Resource/')[-1]
        for attempt in range(6):
            if wearing():
                break
            w = native(page, WORN)
            fallen = next((x for x in w['garments'] if x['module'] == module and x['deleted'] == 0 and not x['held'] and x['point']), None)
            assert fallen, w['garments']
            carry((fallen['point']['x'], fallen['point']['y']))
        assert len(wearing()) == 1, native(page, PETS)
        s = closet.query(text='', kind='')
        assert s['filter']['view'] is None
        other_row = next(i for i in s['shown'] if i >= 0 and paths[i].replace('/', '\\').split('\\')[-1] != sweater)
        other = paths[other_row].replace('/', '\\').split('\\')[-1]
        g.open()
        g.base('clothes')
        rows = shown()
        assert len(rows) > 100 and {sweater, other} <= set(rows) and all(r['ticked'] == 'true' for r in rows.values()) and g.geometry() == shape and g.lines()['heights'] == before_heights(g), len(rows)
        said = box(other)
        assert other + " is off: the Salon's closet no longer offers it. Nothing is deleted." in said[0] and said[1] is None, said
        worn_now = box(sweater, 'space')
        assert worn_now[1] == 'off-clothes-worn' and 'A pet that is out is wearing it' in worn_now[0] and shown()[sweater]['ticked'] == 'true', worn_now
        assert stored() == ['clothes\\' + other.lower()] and g.banner() == '' and g.geometry() == shape
        page.screenshot(path=str(out / 'clothes-off.png'))
        g.close()
        closet.wait(8)
        s = closet.state()
        assert s['names'] == names and s['filter']['view'] and other_row not in s['filter']['view']['rows'] and s['filter']['view']['count'] == len(names) - 1 and other_row not in s['shown'] and len(wearing()) == 1, (s['filter'], s['shown'])
        page.screenshot(path=str(out / 'closet-without-garment.png'))
        g.open()
        g.base('clothes')
        said = box(other, 'space')
        assert other + ' is on again' in said[0] and page.evaluate(OFF_KEY) is None, said
        g.close()
        closet.wait(8)
        s = closet.state()
        assert s['filter']['view'] is None and s['names'] == names, s['filter']
        save('clothes', garments=len(names), off=other, worn=sweater, refused=worn_now)

        # 4. Breeds. The adopted pet is of the breed Pick A Pet's command 3015 gives.
        go('Adoption Center')
        g.wait(30)

        def pick_a_pet(choose=None):
            """Pick A Pet's rows as they are offered now: [command ID, text]; the menu is closed again, or `choose` is clicked."""
            for _ in range(6):
                while page.locator('[role=alertdialog] button').count():
                    page.locator('[role=alertdialog] button').first.click()
                    page.wait_for_timeout(300)
                free = native(page, FREE)
                assert free >= 0
                press_adoption(page, poll, tick, free)
                try:
                    poll("()=>document.querySelector('[data-native-popup=true]')!==null", timeout=20)
                    break
                except AssertionError:
                    g.wait(20)
            rows = page.evaluate("()=>[...document.querySelectorAll('[data-native-popup=true] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent.trim(),e.disabled])")
            if choose is None:
                page.keyboard.press('Escape')
            else:
                page.locator(f'[data-native-popup="true"] [data-command-id="{choose}"]').click()
            poll("()=>document.querySelector('[data-native-popup=true]')===null")
            g.wait(6)
            return rows

        catalog = native(page, BREEDS)
        split = lambda path: (path.replace('/', '\\').split('\\')[-2].lower(), path.replace('/', '\\').split('\\')[-1])
        menu = pick_a_pet()
        assert [r[0] for r in menu] == [0xef01] + [3000 + i for i in range(catalog['eligible'])] and catalog['drawn'] == list(range(catalog['eligible'])), (menu, catalog['drawn'])
        mine, gone_row = split(catalog['rows'][15]['path']), next(i for i in range(catalog['eligible']) if i != 15)
        gone = split(catalog['rows'][gone_row]['path'])
        g.open()
        g.base(mine[0])
        assert all(r['ticked'] == 'true' for r in shown().values()) and g.geometry() == shape and g.lines()['heights'] == before_heights(g)
        pet_breed = box(mine[1])
        assert pet_breed[1] == 'off-breed-pet' and 'One of your pets is of this breed, so it stays on.' in pet_breed[0], pet_breed
        g.base(gone[0])
        said = box(gone[1], 'space')
        assert gone[1] + ' is off: the Adoption Center no longer offers this breed. Nothing is deleted.' in said[0] and said[1] is None, said
        assert stored() == [gone[0] + '\\' + gone[1].lower()] and g.banner() == '' and g.geometry() == shape and shown()[gone[1]]['cells'][3] == 'Game file'
        page.screenshot(path=str(out / 'breeds-off.png'))
        g.close()
        g.wait(6)
        less, after = pick_a_pet(), native(page, BREEDS)
        assert [r[:2] for r in less] == [r[:2] for r in menu if r[0] != 3000 + gone_row] and after['rows'] == catalog['rows'] and gone_row not in after['drawn'] and sorted(set(after['drawn'])) == [i for i in range(catalog['eligible']) if i != gone_row], (less, after['drawn'])
        g.open()
        g.base(gone[0])
        said = box(gone[1])
        assert gone[1] + ' is on again' in said[0] and page.evaluate(OFF_KEY) is None, said
        g.close()
        g.wait(6)
        assert pick_a_pet() == menu and native(page, BREEDS)['drawn'] == catalog['drawn']
        save('breeds', eligible=catalog['eligible'], off=list(gone), menuWithout=[r[1] for r in less], refused=pet_breed)

        # 5. Everything off, as a restored backup would bring it; the game is started again.
        go('Family Room')
        g.wait(20)
        counts = {d: native(page, FILES, 'C:\\Petz\\Resource\\' + d) for d in ['Area', 'Toyz', 'Clothes', 'Catz', 'Dogz', 'Songz']}
        everything = sorted([split(r['path'])[0] + '\\' + split(r['path'])[1].lower() for r in catalog['rows']] + ['toyz\\' + n.lower() for n in rowsOf('toyz')] + ['clothes\\' + n.lower() for n in rowsOf('clothes')] + ['area\\' + n.lower() for n in rowsOf('area')])
        page.evaluate("off=>localStorage.setItem('petz-port.local-files-off',JSON.stringify({version:1,off}))", everything)
        restart_saved()
        assert native(page, AREA) == 'Family Room' and g.notice() == '' and not g.errors, (native(page, AREA), g.errors)
        g.wait(30)
        # The pet was put away when the game closed: the Case's Pick a Pet brings it out, of its unticked breed.
        press(page, poll, tick, 'global66ab54', 0x3c74)
        poll("()=>{const p=document.querySelector('[data-native-popup]');return !!p&&getComputedStyle(p).visibility==='visible';}")
        stored_pets = page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent.trim(),e.disabled])")
        mine_row = next(r for r in stored_pets if test_pet_names()['adopted'] in r[1] and not r[2])
        page.locator(f'[data-native-popup] [data-command-id="{mine_row[0]}"]').click()
        for _ in range(120):
            if native(page, PETS)['pets']:
                break
            g.wait(10)
        g.wait(30)
        dressed = [f for pet in native(page, PETS)['pets'] for f in pet['flat']]
        loaded = {'pets': len(native(page, PETS)['pets']), 'wearsSweater': any(f['file'].replace('/', '\\').split('\\')[-1] == sweater for f in dressed), 'toyInPlayscene': native(page, MOVE, [TOYS, False]), 'case': native(page, CASE, 'Tulip Seeds.toy'), 'menu': goto_menu(),
                  'files': {d: native(page, FILES, 'C:\\Petz\\Resource\\' + d) for d in counts}, 'catalog': native(page, BREEDS)}
        assert loaded['pets'] == 1 and loaded['wearsSweater'] and loaded['toyInPlayscene'] is True, loaded
        assert len(loaded['case']['all']) >= len(case['all']) and loaded['case']['shown'] == [], loaded['case']
        assert [r for r in loaded['menu']['rows'] if r in before['menu']['rows'][:15]] == ['Adoption Center', 'Family Room'] and loaded['menu']['custom'] == [], loaded['menu']
        assert loaded['files'] == counts and loaded['catalog']['rows'] == catalog['rows'] and set(loaded['catalog']['drawn']) == {-1}, (loaded['files'], counts)
        g.open()
        g.base('toyz')
        assert all(r['off'] == 'true' and r['waiting'] == 'false' for r in shown().values()) and g.banner() == '' and g.geometry() == shape
        g.base('area')
        rows = shown()
        assert rows['Family Room.env']['ticked'] == 'true' and rows['Adoption Center.env']['ticked'] == 'true' and rows['Kitchen.env']['off'] == 'true', rows['Family Room.env']
        said = box('Kitchen.env')
        assert 'Kitchen.env is on again' in said[0], said
        g.close()
        assert 'Kitchen' in goto_menu()['rows']
        page.evaluate("()=>localStorage.removeItem('petz-port.local-files-off')")
        restart_saved()
        g.wait(30)
        again = {'menu': goto_menu(), 'case': native(page, CASE, 'Tulip Seeds.toy')}
        assert again['menu']['rows'] == before['menu']['rows'] and again['case']['shown'] == again['case']['all'] and 'Tulip Seeds.toy' in again['case']['shown'], again
        save('everything-off', listed=len(everything), files=counts, goTo=loaded['menu']['rows'], caseShown=loaded['case']['shown'], pets=loaded['pets'], wearsSweater=loaded['wearsSweater'], toyInPlayscene=loaded['toyInPlayscene'])

        # 6. Breed files kept by the first breed store move into the Local Files store at the next start.
        encoded = lambda data: base64.b64encode(data).decode()
        first = page.evaluate(FIRST_STORE, [{'name': 'Hexcat.cat', 'encoded': encoded(build_breed(fixtures, 'Hexcat', 21001, 'HexPal'))}, {'name': 'HexPal.bmp', 'encoded': encoded(build_palette(fixtures))}])
        assert first == ['hexcat.cat', 'hexpal.bmp'] and page.evaluate(MOVED)['marker'] is None and page.evaluate(MOVED)['first'] is True, first
        restart_saved()
        moved = page.evaluate(MOVED)
        assert {'catz\\hexcat.cat', 'palettes\\hexpal.bmp'} <= set(moved['rows']) and moved['first'] is False and moved['marker'] == '1' and moved['breeds'] == '2' and moved['files'] == str(len(moved['rows'])), moved
        held = native(page, "async R=>(await R.localFiles.snapshot()).breeds")
        assert [(d['fileName'], d['paletteFound']) for d in held['mounted']] == [('Hexcat.cat', True)] and held['failed'] == [] and not g.errors, held
        g.open()
        g.folder('catz')
        assert shown()['Hexcat.cat']['cells'][3] == 'Yours, palette HexPal' and g.banner() == '' and g.geometry() == shape, shown()['Hexcat.cat']
        g.close()
        save('first-breed-store-moved', moved=moved, held=held)

        # 7. Pigs and bunnies, each its own box (General Options had one switch for both). The pig alone is ticked and the
        #    game started again: Pigz\Pig.pig, the bunny still Catz\Bunny.cat, and Pick A Pet offers the pig and not the
        #    bunny. Then the bunny alone: the reverse. A bunny is adopted: its box then stays ticked, with the reason.
        def held():
            return {'on': native(page, PIGS_ON), **{d: native(page, NAMES, 'C:\\Petz\\Resource\\' + d) for d in ('Pigz', 'Bunnyz', 'Dogz', 'Catz')}}

        def adopt_from(command, name):
            """Pick A Pet's row `command` in a free slot, then Adopt Now; every pet that comes (a stray may hold the other
            slot) is named, and the game moves to the Family Room."""
            free = native(page, FREE)
            pick_a_pet(choose=command)
            wait_native(page, SLOT_TAKEN, free)
            g.wait(40)
            press_adoption(page, poll, tick, 2)
            until, named = time.monotonic() + 180, 0
            while native(page, AREA) != 'Family Room':
                assert time.monotonic() < until, native(page, AREA)
                dialog = page.locator('[role=dialog][data-native-dialog-id]')
                identity = dialog.last.get_attribute('data-native-dialog-id') if dialog.count() else None
                if identity == '163':
                    field = page.locator('[role=dialog] [data-native-control-id="1102"]').last
                    field.focus(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(name + (str(named) if named else ''))
                    page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                    page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                    page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
                    named += 1
                elif identity == '177':
                    page.locator('[role=dialog][data-native-dialog-id="177"] [data-native-control-id="1"]').click()
                page.wait_for_timeout(100)
            g.wait(30)
            return named

        go('Adoption Center')
        plain = {r[1] for r in pick_a_pet()}
        g.open()
        g.base('pigz')
        assert [(n, r['ticked'], r['cells'][3]) for n, r in shown().items()] == [('Pig.pig', 'false', 'Game file')] and g.geometry() == shape, shown()
        said = box('Pig.pig')
        assert 'Pigs are adoptable from the next reload.' in said[0] and page.evaluate(PIGS_KEYS) == ['true', None] and shown()['Pig.pig']['cells'][3] == 'Game file (after reload)', (said, shown())
        g.base('bunnyz')
        assert [(n, r['ticked'], r['cells'][3]) for n, r in shown().items()] == [('Bunny.bunny', 'false', 'Game file')], shown()
        g.close()
        restart_saved()
        g.wait(20)
        pig_only = held()
        assert pig_only['on'] == {'pig': True, 'bunny': False} and pig_only['Pigz'] == ['Pig.pig'] and pig_only['Bunnyz'] == [] and 'Pig.dog' not in pig_only['Dogz'] and 'Bunny.cat' in pig_only['Catz'], pig_only
        go('Adoption Center')
        offered_pig = {r[1] for r in pick_a_pet()}
        assert offered_pig == plain | {'Pig'} and 'Bunny' not in offered_pig, offered_pig
        g.open()
        g.base('pigz')
        said = box('Pig.pig', 'space')
        assert 'Pigs are no longer adoptable from the next reload.' in said[0], said
        g.base('bunnyz')
        said = box('Bunny.bunny')
        assert 'Bunnies are adoptable from the next reload.' in said[0] and page.evaluate(PIGS_KEYS) == ['false', 'true'], said
        g.close()
        restart_saved()
        g.wait(20)
        bunny_only = held()
        assert bunny_only['on'] == {'pig': False, 'bunny': True} and bunny_only['Bunnyz'] == ['Bunny.bunny'] and bunny_only['Pigz'] == [] and 'Pig.dog' in bunny_only['Dogz'] and 'Bunny.cat' not in bunny_only['Catz'], bunny_only
        go('Adoption Center')
        rows = pick_a_pet()
        offered_bunny = {r[1] for r in rows}
        assert offered_bunny == plain | {'Bunny'} and 'Pig' not in offered_bunny, offered_bunny
        named = adopt_from(next(r[0] for r in rows if r[1] == 'Bunny'), 'Hopper')
        g.open()
        g.base('bunnyz')
        refused = box('Bunny.bunny')
        assert refused[1] == 'off-bunny-pet' and 'One of your pets is a bunny, so bunnies stay adoptable.' in refused[0] and shown()['Bunny.bunny']['ticked'] == 'true' and page.evaluate(PIGS_KEYS) == ['false', 'true'], refused
        g.close()
        save('pigs-and-bunnies', pigOnly=pig_only, bunnyOnly=bunny_only, adopted=named, refused=refused)

        result['status'] = 'accepted'
        save('accepted')
    except BaseException as failure:
        result['status'] = 'failed'
        save('failed', error=repr(failure)[:4000])
        try:
            g.page.screenshot(path=str(out / 'failure.png'))
        except Exception:
            pass
        raise
    finally:
        if g is not None:
            try:
                close_game(g.page, g.poll)
            except Exception:
                pass
            g.context.close()


def before_heights(g):
    """Every row of the shown folder is one line of one height."""
    heights = g.lines()['heights']
    assert len(heights) == 1, heights
    return heights


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    out = (ROOT / args.out).resolve()
    out.mkdir(parents=True, exist_ok=False)
    fixtures = out / 'fixtures'
    fixtures.mkdir()
    # A playscene as the Editor writes one (tests/petz/playscene-fixture.mjs).
    subprocess.run(['node', '--input-type=module', '-e', "import {writeFileSync} from 'node:fs';import {fullEditorPlayscene} from './tests/petz/playscene-fixture.mjs';for(const path of process.argv.slice(1))writeFileSync(path,fullEditorPlayscene());", str(fixtures / (SCENE + '.env')), str(fixtures / (TOYS + '.env'))], check=True, cwd=ROOT)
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
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, fixtures)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
