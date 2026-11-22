"""Local Files: playscenes made in the Playscene Editor, from the Editor to another browser profile and back.

Nothing is taken from a player: the check draws a backdrop bitmap, and the Editor makes the playscene. One browser
profile makes and shares it, a second, fresh profile receives it:

 1. the Editor saves a playscene with a backdrop (which also gives it a menu icon), an interaction and two of the
    Editor's own sounds, one PCM and one ADPCM; File > Local Files... lists it in Playscenes as the player's, beside
    the game's own scenes; while it is open in the Editor it cannot be deleted;
 2. Download gives the saved file's exact bytes, which the strict reader accepts;
 3. files the reader refuses (cut short, a sound and a picture with sizes that lead out of the file) and files with
    a name the game cannot use or one of the game's own are refused, each for its reason, and nothing is stored;
 4. two copies under other names are added: each is in Go To > Custom Scenes at once; the check travels to one
    through the Go To menu and finds its backdrop on the screen, its interaction and its sounds;
 5. in use: the playscene the player stands in cannot be deleted, renamed or replaced; with a toy in it (the
    Music Box, put there by the game's own MoveAlpoToHost as Vase send does), it cannot be deleted or renamed
    from another room either;
 6. the other copy is renamed (Go To follows at once), refused a taken name and a name of the game's, replaced
    after the question, then deleted: it leaves Go To and the store at once;
 7. after a reload the playscenes and the toy rule are as before, and Go To still leads there;
 8. File > Back Up... carries the playscenes with their exact bytes;
 9. a fresh profile: the downloaded file is added, is in Go To at once, is travelled to and shows the same backdrop
    and contents, and is still there after a reload; its backdrop file was put where the Editor looks for it, and
    the Editor opens the playscene;
10. the first profile's backup with one of its two playscenes cut short is restored: the question before the game
    closes and the notice after the reload name the playscene that is left out and why, the other playscene arrives
    with the toy in it, and this browser's own copy of the cut one is untouched; the added playscene is then deleted
    and stays gone after a reload.

Run once per runtime:
  .venv\\Scripts\\python.exe -X utf8 tests/petz/check_browser_local_files_playscenes.py --runtime worker --out local/playscenes/check-worker
"""
import argparse
import io
import json
import re
import struct
import subprocess
import sys
import threading
import time
import zipfile
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.mods import ModsConfig
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_local_files import Game, sha
from tests.petz.check_browser_mods import verify_room_disable_error
from tests.petz.check_browser_native_goto import AREA, travel, press, arrive
from tests.petz.check_browser_native_editor_media import MEDIA, bmp24, explorer_choose
from tests.petz.check_browser_native_music_box_tracks import STATE as BOX
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.native_application_context import native

SCENE = 'Flower Corner'
COLOUR = (200, 40, 160)
FOLDER = '\\resource\\playscene editor\\'
SOUNDS = ['Bird1.wav', 'Loop 01.WAV']  # 8-bit PCM and IMA ADPCM among the Editor's own
FILE_AT = r"""(R,C,self,path)=>{const b=R.owners.filesystem.fileBytes(path);return b?Array.from(b):null;}"""
AREA_FILE = r"""(R,C,self,name)=>{const b=R.owners.filesystem.fileBytes('C:\\Petz\\Resource\\Area\\'+name);return b?Array.from(b):null;}"""
# The first two bytes of a room's file, read as the game reads the head of every Resource\Area\*.env (the ifstream
# service; UserAreaFindFiles::Accept 4bb290). A room that has not been entered has only its head in the filesystem
# (rooms arrive when they are entered, assets-and-running.md "Load on demand"), and fileBytes refuses such a file.
AREA_HEAD = r"""(R,C,self,name)=>{const{world}=R.owners,z=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),input=world.constructNativePetSaveFileInput(z('C:\\Petz\\Resource\\Area\\'+name),0xa1,world.getNativePetSaveFileOpenProtection(),1);
 if(input.fileDescriptor===-1){world.destroyNativePetSaveFileInput(input);return null;}const head=new Uint8Array(2);input.read(head,2);world.closeNativePetSaveFileInput(input);world.destroyNativePetSaveFileInput(input);return Array.from(head);}"""
# The Back Up window's Download link once the backup is made: it is gray, without an address, until then.
DOWNLOAD_READY = "()=>document.querySelector('[data-player-transfer=backup] a[href][aria-disabled=false]')!==null"
# Go To's custom scenes as the game holds them: the file list 66a360 and whether an Area of that name is registered.
SCENES = r"""async R=>{const{createNativeAreaLookup}=await import('/petz/native-area-lookup.js');const{world:w,heap}=R.owners,files=w.global66a360,out=[];
 for(let i=0;i<w.global66a368;i++){const b=heap.bytes(heap.readPointer(files,4)).subarray(i*0x208,i*0x208+260);let name=String.fromCharCode(...b.subarray(0,b.indexOf(0)));const dot=name.indexOf('.');if(dot>=0)name=name.slice(0,dot);out.push([name,createNativeAreaLookup(w).find(w.global66a810,name)!==null]);}
 return out;}"""
# The custom scene the player stands in: its mode (22), and the sounds it carries (+d84).
INSIDE = r"""R=>{const{world,heap}=R.owners,a=world.global66a820,i32=(p,o)=>{const x=heap.bytes(p);return new DataView(x.buffer,x.byteOffset,x.length).getInt32(o,true);},rows=heap.readPointer(a,0xd84),names=[];
 for(let i=0;i<i32(a,0xd88);i++){const b=heap.bytes(heap.readPointer(rows,i*4));names.push(String.fromCharCode(...b.subarray(0,b.indexOf(0))));}return{mode:a.fielddd4,sounds:names};}"""
# Oberon::MoveAlpoToHost 4cdf00 of the Music Box to the room of that name (native-vase-send.js moves a Vase this way).
MOVE = r"""async(R,C,self,[name,move])=>{const{createNativeSceneMembership}=await import('/petz/native-scene-membership.js'),{createNativeAreaLookup}=await import('/petz/native-area-lookup.js'),{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');
 const{world:w,manager:m}=R.owners,box=m.actors.slice(0,m.actorCount).find(a=>a&&nativeFamilyRoomToyKind(a.execution?.field0)==='musicbox'),area=createNativeAreaLookup(w).find(w.global66a810,name);
 if(!box||!area)return false;if(move){if(box.execution.field3b64!==w.global66a820)return false;createNativeSceneMembership(w).moveToArea(w.global66a810,box,area,-1);return true;}return box.execution.field3b64===area;}"""
STORED = r"""async()=>{const m=await import('/petz/browser-native-playscene-storage.js'),s=await m.openBrowserNativePlaysceneStorage();try{return(await s.loadFiles()).map(f=>[f.name,f.bytes.length,f.id]);}finally{s.close();}}"""
READ = r"""async bytes=>{const m=await import('/petz/browser-playscene-file.js');try{return{ok:true,scene:m.readEditorPlayscene(Uint8Array.from(bytes))};}catch(e){return{ok:false,reason:e.reason??String(e),detail:e.detail??''};}}"""
# A backup with one playscene's bytes replaced, written by the page's own archive writer.
SPOIL = r"""async({zip,member,bytes})=>{const {decodeBackupArchive,encodeBackupArchive}=await import('/shared/browser-file-backup.js');const {manifest,members}=await decodeBackupArchive(new File([Uint8Array.from(zip)],'b.zip'),'backup.json',/^(?:backup\.json|[A-Za-z ]+\/.+)$/);
 const data=Uint8Array.from(bytes),id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join(''),path='Resource\\Area\\'+member.slice('Playscenes/'.length),row=manifest.playscenes.find(e=>e.path===path);
 if(!row||!members.has(member))throw Error('no such playscene in the backup');row.id=id;row.size=data.length;members.set(member,data);
 return Array.from(new Uint8Array(await new File([encodeBackupArchive('backup.json',manifest,Object.fromEntries(members))],'b.zip').arrayBuffer()));}"""


def png_rows(data):
    """The pixel rows of a small 8-bit RGB or RGBA PNG (a clipped screenshot)."""
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    at, packed, head = 8, b'', None
    while at < len(data):
        size, kind = struct.unpack('>I4s', data[at:at + 8])
        body = data[at + 8:at + 8 + size]
        at += 12 + size
        if kind == b'IHDR':
            head = struct.unpack('>IIBBBBB', body)
        elif kind == b'IDAT':
            packed += body
    width, height, depth, colour, _, _, interlace = head
    assert depth == 8 and colour in (2, 6) and interlace == 0, head
    step, raw, rows, before, p = (3 if colour == 2 else 4), zlib.decompress(packed), [], None, 0
    stride = width * step
    for _ in range(height):
        kind, line = raw[p], bytearray(raw[p + 1:p + 1 + stride])
        p += 1 + stride
        for i in range(stride):
            a = line[i - step] if i >= step else 0
            b = before[i] if before else 0
            c = before[i - step] if before and i >= step else 0
            if kind == 1:
                line[i] = (line[i] + a) & 255
            elif kind == 2:
                line[i] = (line[i] + b) & 255
            elif kind == 3:
                line[i] = (line[i] + ((a + b) >> 1)) & 255
            elif kind == 4:
                e = a + b - c
                ea, eb, ec = abs(e - a), abs(e - b), abs(e - c)
                line[i] = (line[i] + (a if ea <= eb and ea <= ec else b if eb <= ec else c)) & 255
        rows.append([tuple(line[x * step:x * step + 3]) for x in range(width)])
        before = line
    return rows


def run(browser, origin, runtime, out, pack_room=False):
    result = {'runtime': runtime, 'status': 'running', 'stages': []}
    files = out / 'fixtures'
    files.mkdir()
    backdrop = bmp24(64, 48, lambda x, y: COLOUR)
    (files / 'backdrop.bmp').write_bytes(backdrop)

    def save(stage, **values):
        result['stages'].append({'stage': stage, **values})
        (out / 'evidence.json').write_text(json.dumps(result, indent=1, default=str), encoding='utf-8')
        print(json.dumps({'stage': stage, 'runtime': runtime}), flush=True)

    g = other = None

    def tools(game):
        """The helpers of one profile."""
        page, panel, poll, tick, wait = game.page, game.panel, game.poll, game.tick, game.wait

        def go(destination):
            current = native(page, AREA)
            if current != destination:
                travel(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54', 0x3c90 if current == 'Adoption Center' else 0x3ca4, destination)
                wait(20)

        def custom_menu():
            current = native(page, AREA)
            press(page, poll, tick, 'global66aacc' if current == 'Adoption Center' else 'global66ab54', 0x3c90 if current == 'Adoption Center' else 0x3ca4)
            poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
            page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]').click()
            poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null")
            return [t.strip() for t in page.locator('[data-native-submenu-panel] [role=menuitem]').all_inner_texts()]

        def go_custom(name):
            """Through Go To > Custom Scenes; answers the submenu's rows as they were shown."""
            rows = custom_menu()
            assert name in rows, (name, rows)
            page.locator(f'[data-native-submenu-panel] [role=menuitem]:text-is("{name}")').click()
            poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
            arrive(page, poll, tick, name)
            wait(25)
            return rows

        def inside(name):
            """What the custom scene the player stands in shows and holds."""
            game.session.rest()
            wait(6)
            state, held = native(page, MEDIA), native(page, INSIDE)
            samples = []
            for x, y in [(30, 70), (400, 60), (770, 70), (30, 330)]:
                px, py = game.session.to_page(x, y)
                samples.append(png_rows(page.screenshot(clip={'x': px - 2, 'y': py - 2, 'width': 4, 'height': 4}))[2][2])
            near = [s for s in samples if all(abs(s[i] - COLOUR[i]) <= 24 for i in range(3))]
            page.screenshot(path=str(out / f'{game.name}-{name.replace(" ", "-").lower()}.png'))
            seen = {'area': native(page, AREA), 'mode': held['mode'], 'sounds': held['sounds'], 'backdropSurface': state['backdropSurface'], 'embeddedBackdrop': state['embedded'], 'interactions': state['count'],
                    'interactionSounds': [o['sounds'] for o in state['objects']], 'samples': samples}
            assert seen['area'] == name and seen['mode'] == 22 and seen['backdropSurface'] and seen['embeddedBackdrop'] == len(backdrop), seen
            assert seen['interactions'] == 1 and seen['interactionSounds'] == [2] and seen['sounds'] == [FOLDER + s for s in SOUNDS], seen
            assert len(near) >= 2, ('the backdrop colour is on the screen', seen)
            return seen

        def scenes():
            return native(page, SCENES)

        def own():
            game.folder('area')
            return [(r['name'], r['status'], r['waiting'], r['cells'][1], r['cells'][3]) for r in game.rows() if r['status'] != 'original']

        def refused(action, name, code):
            """Delete or Rename of a stored playscene is refused with this code and changes nothing."""
            before = (scenes(), page.evaluate(STORED))
            game.folder('area')
            game.row(name).click()
            if action == 'delete':
                game.button('Delete').click()
                assert 'Delete the playscene ' + name in game.question() and 'cannot be undone' in game.question(), game.question()
                game.button('Delete').last.click()
            else:
                game.button('Rename').click()
                panel.locator('[data-local-files-rename] input').fill('Somewhere Else')
                game.button('OK').click()
            game.settle()
            assert game.code() == code and game.row(name).count() == 1 and (scenes(), page.evaluate(STORED)) == before, (action, name, code, game.code(), game.status())
            return game.status()

        return go, go_custom, inside, scenes, own, refused

    try:
        g = Game(browser, origin, runtime, out, 'first')
        page, panel = g.page, g.panel
        go, go_custom, inside, scenes, own, refused = tools(g)
        assert scenes() == [] and page.evaluate(STORED) == []

        # 1. The Editor makes the playscene.
        def dialog(n):
            g.poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null")
            return page.locator(f'[data-native-dialog-id="{n}"]')

        def editor_menu(d, top, row):
            d.get_by_role('menuitem', name=top, exact=True).click()
            d.locator('[role=menu] button', has_text=row).first.click()

        go('Editor')
        d = dialog(252)
        editor_menu(d, 'Goto', 'Import Bitmap')
        d = dialog(253)
        g.wait(3)
        d.locator('[data-native-control-id="1221"]').click()
        explorer_choose(page, g.poll, [files / 'backdrop.bmp'])
        g.wait(6)
        editor_menu(d, 'Goto', 'Define Interactions')
        d = dialog(267)
        g.wait(3)
        d.locator('[data-native-control-id="1267"]').click()
        g.wait(4)
        spot = native(page, MEDIA)['objects'][0]['points']
        g.session.move((spot[0][0] + spot[1][0]) // 2, (spot[0][1] + spot[2][1]) // 2, ticks=3)
        page.mouse.down(button='right')
        g.wait(3)
        page.mouse.up(button='right')
        g.poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
        page.locator('[data-native-track-popup="true"] [data-native-submenu="Play Sound..."]').click()
        page.locator('[data-native-submenu-panel="true"] button', has_text='Add / Remove Sounds').first.click()
        sounds = dialog(208)
        g.wait(4)
        for name in SOUNDS:
            sounds.locator('[data-native-control-id="1245"] [role=option]', has_text=name).first.click()
            g.wait(2)
            page.wait_for_timeout(600)
        sounds.locator('[data-native-control-id="1"]').click()
        g.poll("()=>document.querySelector('[data-native-dialog-id=\"208\"]')===null")
        g.wait(4)
        assert native(page, MEDIA)['objects'][0]['sounds'] == 2
        editor_menu(d, 'Goto', 'Save Your Playscene')
        d = dialog(272)
        d.locator('[data-native-control-id="1269"]').fill(SCENE)
        d.locator('[data-native-control-id="10001"]').click()
        alert = page.get_by_role('alertdialog')
        alert.wait_for(state='visible', timeout=120000)
        assert f"Your playscene '{SCENE}' has been saved." in alert.inner_text(), alert.inner_text()
        alert.get_by_role('button', name='OK').click()
        alert.wait_for(state='detached', timeout=60000)
        g.wait(20)
        saved = bytes(native(page, AREA_FILE, SCENE + '.env'))
        assert scenes() == [[SCENE, True]] and [(n, s, i) for n, s, i in page.evaluate(STORED)] == [(SCENE + '.env', len(saved), sha(saved))]

        # The window lists it as the player's; open in the Editor, it cannot be deleted. (The Editor's dialog has a
        # File menu of its own: the page's is the first.)
        page.get_by_role('menubar').first.get_by_role('menuitem', name='File', exact=True).click()
        page.get_by_role('menuitem', name='Local Files...', exact=True).click()
        panel.wait_for(state='visible', timeout=30000)
        page.wait_for_function("()=>!document.querySelector('[data-browser-options=local-files] [data-local-files-list]').textContent.includes('Reading')", timeout=30000)
        g.settle()
        g.folder('area')
        note = panel.locator('[data-local-files-note]')
        assert note.get_attribute('data-supported') == 'true' and 'Go To > Custom Scenes at once' in note.inner_text() and 'no restart' in note.inner_text(), note.inner_text()
        listed = g.rows()
        assert own() == [(SCENE + '.env', 'own', 'false', 'Playscene', 'Yours')], listed
        game_scenes = sorted(r['name'] for r in listed if r['status'] == 'original')
        assert {'Editor.env', 'Kitchen.env', 'Family Room.env'} <= set(game_scenes) and len(game_scenes) >= 16 and g.banner() == '', game_scenes
        assert '0 files' in panel.locator('[data-local-files-usage]').inner_text() and g.flag() is None, 'playscenes are not counted with the Local Files store'
        g.row('Kitchen.env').click()
        assert g.button('Delete').is_disabled() and g.button('Download').is_disabled()
        page.keyboard.press('Delete')
        assert "game's own playscenes cannot be renamed, deleted, downloaded or replaced" in g.status(), g.status()
        editing = refused('delete', SCENE + '.env', 'scene-editing')
        page.screenshot(path=str(out / 'first-window-editing.png'))
        g.close()
        save('editor-saved', bytes=len(saved), sha=sha(saved), gameScenes=len(game_scenes), refusedWhileEditing=editing)

        # 2. Download: the exact saved bytes, which the reader accepts.
        go('Family Room')
        g.open()
        g.folder('area')
        g.row(SCENE + '.env').click()
        with page.expect_download(timeout=30000) as pending:
            g.button('Download').click()
        downloaded = Path(pending.value.path()).read_bytes()
        g.settle()
        assert pending.value.suggested_filename == SCENE + '.env' and downloaded == saved
        (out / (SCENE + '.env')).write_bytes(downloaded)
        read = page.evaluate(READ, list(downloaded))
        assert read['ok'] and read['scene']['objects'] == {'ledges': 0, 'mouseholes': 0, 'below': 0, 'above': 0, 'interactions': 1, 'paths': 0}, read
        assert read['scene']['sounds'] == SOUNDS and read['scene']['backdrop'] == {'width': 64, 'height': 48, 'bits': 24} and read['scene']['pictures'] == 1, read
        save('downloaded', scene=read['scene'])

        if pack_room:
            g.close()
            packed = files / 'local-pack'
            subprocess.run(['node', str(ROOT / 'tests/petz/mod-fixture-build.mjs'), str(packed), '--editor-room',
                            str(out / (SCENE + '.env'))], check=True, cwd=ROOT, timeout=30)
            exercise_room_pack(g, packed / 'gallery.petzmod', downloaded, go, go_custom, inside, scenes, save)
            assert not g.errors, g.errors
            result['status'] = 'passed'
            save('accepted')
            return

        # 3. Refusals, each for its reason; nothing is stored.
        first_wave = downloaded.index(b'RIFF')
        loud = bytearray(downloaded)
        struct.pack_into('<I', loud, downloaded.index(b'data', first_wave) + 4, 0x7ffffff0)
        wide = bytearray(downloaded)
        struct.pack_into('<i', wide, downloaded.index(b'BM') + 18, 5000)
        hostile = {'Cut Short.env': (downloaded[:-10], 'playscene-damaged', 'truncated'), 'Loud.env': (bytes(loud), 'playscene-sound', 'chunks'), 'Wide.env': (bytes(wide), 'playscene-picture', 'pixels'),
                   'More.env': (downloaded + b'\0', 'playscene-damaged', 'trailing'), 'Kitchen.env': (downloaded, 'scene-original', ''), 'My.Scene.env': (downloaded, 'name', ''), 'x' * 50 + '.env': (downloaded, 'name', '49')}
        for name, (data, _, _) in hostile.items():
            (files / name).write_bytes(data)
            checked = page.evaluate(READ, list(data))
            assert checked['ok'] == (data == downloaded), (name, checked)
        results = g.upload([files / name for name in hostile])
        for name, (_, code, word) in hostile.items():
            assert results[name]['kind'] == 'refused' and results[name]['code'] == code and word in results[name]['text'], results[name]
        assert [n for n, _, _ in page.evaluate(STORED)] == [SCENE + '.env'] and scenes() == [[SCENE, True]] and native(page, AREA_HEAD, 'Kitchen.env') == [0x4d, 0x5a]
        page.screenshot(path=str(out / 'first-window-refused.png'))
        save('refused', results={n: [r['code'], r['text']] for n, r in results.items()})

        # 4. Two copies under other names: in Go To at once.
        for name in ['Copy Scene.env', 'Spare Scene.env']:
            (files / name).write_bytes(downloaded)
        results = g.upload([files / 'Copy Scene.env', files / 'Spare Scene.env'])
        for name in ['Copy Scene.env', 'Spare Scene.env']:
            assert (results[name]['kind'], results[name]['folder'], results[name]['ready']) == ('added', 'area', 'true') and 'It is in Go To > Custom Scenes now.' in results[name]['text'], results[name]
            assert 'Editor looks for them' not in results[name]['text'], 'this browser has the backdrop file already'
        assert sorted(scenes()) == [['Copy Scene', True], [SCENE, True], ['Spare Scene', True]] and g.banner() == '', scenes()
        assert own() == [('Copy Scene.env', 'own', 'false', 'Playscene', 'Yours'), (SCENE + '.env', 'own', 'false', 'Playscene', 'Yours'), ('Spare Scene.env', 'own', 'false', 'Playscene', 'Yours')], own()
        page.screenshot(path=str(out / 'first-window-added.png'))
        g.close()
        shown = go_custom('Copy Scene')
        there = inside('Copy Scene')
        save('added-and-visited', gotoCustomScenes=shown, inside=there)

        # 5. In use.
        g.open()
        current = [refused('delete', 'Copy Scene.env', 'scene-current'), refused('rename', 'Copy Scene.env', 'scene-current')]
        g.upload([files / 'Copy Scene.env'])
        assert 'You already have a file with this name: Copy Scene.env' in g.question(), g.question()
        g.button('Replace').click()
        g.settle()
        assert g.results()['Copy Scene.env']['code'] == 'scene-current', g.results()
        g.close()
        # A toy for the playscene: the Music Box is taken out in the Family Room and put into the playscene's room
        # by the game's own Oberon::MoveAlpoToHost, as Vase send does (toys released inside a custom scene are
        # tests/petz/check_browser_custom_scene_toys.py).
        go('Family Room')
        g.take_box()
        g.wait(30)
        assert native(page, MOVE, ['Copy Scene', True]) is True
        g.wait(20)
        assert native(page, MOVE, ['Copy Scene', False]) is True and not (native(page, BOX) or {}).get('inArea'), 'the Music Box is in the playscene now'
        g.open()
        toys = [refused('delete', 'Copy Scene.env', 'scene-toys'), refused('rename', 'Copy Scene.env', 'scene-toys')]
        page.screenshot(path=str(out / 'first-window-toys.png'))
        save('in-use', current=current, toys=toys)

        # 6. Rename, replace, delete.
        box = panel.locator('[data-local-files-rename] input')
        for typed, code in [('Kitchen', 'scene-original'), (SCENE.upper(), 'exists'), ('bad:name', 'name'), ('with.dot', 'name'), ('Jard\u00edn', 'name')]:
            g.row('Spare Scene.env').click()
            g.button('Rename').click()
            box.fill(typed)
            g.button('OK').click()
            g.settle()
            assert g.code() == code and g.row('Spare Scene.env').count() == 1, (typed, g.code(), g.status())
        g.row('Spare Scene.env').click()
        page.keyboard.press('F2')
        box.fill('Meadow Copy')
        page.keyboard.press('Enter')
        g.settle()
        assert 'Spare Scene.env is now Meadow Copy.env' in g.status() and sorted(scenes()) == [['Copy Scene', True], [SCENE, True], ['Meadow Copy', True]], (g.status(), scenes())
        assert sorted(n for n, _, _ in page.evaluate(STORED)) == ['Copy Scene.env', SCENE + '.env', 'Meadow Copy.env'] and native(page, AREA_FILE, 'Spare Scene.env') is None and bytes(native(page, AREA_FILE, 'Meadow Copy.env')) == downloaded
        (files / 'Meadow Copy.env').write_bytes(downloaded)
        g.upload([files / 'Meadow Copy.env'])
        asked = g.question()
        assert 'You already have a file with this name: Meadow Copy.env' in asked, asked
        g.button('Skip').click()
        g.settle()
        assert g.results()['Meadow Copy.env']['kind'] == 'skipped'
        g.upload([files / 'Meadow Copy.env'])
        g.button('Replace').click()
        g.settle()
        assert g.results()['Meadow Copy.env']['kind'] == 'replaced' and ['Meadow Copy', True] in scenes(), g.results()
        g.close()
        assert 'Meadow Copy' in go_custom('Meadow Copy') and native(page, INSIDE)['mode'] == 22, 'the renamed and replaced playscene is entered from Go To'
        go('Family Room')
        g.open()
        g.folder('area')
        g.row('Meadow Copy.env').click()
        page.keyboard.press('Delete')
        assert 'Delete the playscene Meadow Copy.env?' in g.question()
        page.keyboard.press('Escape')
        assert g.question() == '' and g.row('Meadow Copy.env').count() == 1
        page.keyboard.press('Delete')
        page.keyboard.press('Enter')
        g.settle()
        assert 'Meadow Copy.env was deleted. It is no longer in Go To > Custom Scenes.' in g.status() and g.row('Meadow Copy.env').count() == 0, g.status()
        assert sorted(scenes()) == [['Copy Scene', True], [SCENE, True]] and sorted(n for n, _, _ in page.evaluate(STORED)) == ['Copy Scene.env', SCENE + '.env'] and native(page, AREA_FILE, 'Meadow Copy.env') is None
        g.close()
        after_delete = go_custom(SCENE)
        assert sorted(after_delete) == ['Copy Scene', SCENE], after_delete
        go('Family Room')
        save('renamed-replaced-deleted', question=asked, gotoCustomScenes=after_delete)

        # 7. A reload.
        g.wait(40)
        g.restart(click=False)
        assert sorted(scenes()) == [['Copy Scene', True], [SCENE, True]] and not g.errors, (scenes(), g.errors)
        g.open()
        assert [r[0] for r in own()] == ['Copy Scene.env', SCENE + '.env']
        kept = refused('delete', 'Copy Scene.env', 'scene-toys')
        g.close()
        go_custom('Copy Scene')
        again = inside('Copy Scene')
        assert native(page, BOX)['inArea'], 'the toy is still in the playscene'
        go('Family Room')
        save('reloaded', toys=kept, inside=again)

        # 8. The backup.
        page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
        page.locator('[data-port-command="backup"]').click()
        transfer = page.locator('[data-player-transfer="backup"]')
        transfer.wait_for(state='visible')
        page.wait_for_function(DOWNLOAD_READY, timeout=180000)
        with page.expect_download(timeout=180000) as pending:
            transfer.get_by_role('link', name='Download', exact=True).click()
        archive_bytes = Path(pending.value.path()).read_bytes()
        transfer.get_by_role('button', name='Close', exact=True).click()
        with zipfile.ZipFile(io.BytesIO(archive_bytes)) as archive:
            members, manifest = archive.namelist(), json.loads(archive.read('backup.json'))
            carried = {name: archive.read(name) for name in members if name.startswith('Playscenes/')}
        assert carried == {'Playscenes/' + SCENE + '.env': downloaded, 'Playscenes/Copy Scene.env': downloaded} and 'localFiles' not in manifest and not any(m.startswith('Local Files/') for m in members), members
        assert sorted(e['path'] for e in manifest['playscenes']) == ['Resource\\Area\\Copy Scene.env', 'Resource\\Area\\' + SCENE + '.env']
        save('backed-up', members=members)
        close_game(page, g.poll)
        assert not g.errors, g.errors
        g.end()
        g = None

        # 9. A fresh profile receives the downloaded file.
        other = Game(browser, origin, runtime, out, 'second')
        page, panel = other.page, other.panel
        go, go_custom, inside, scenes, own, refused = tools(other)
        assert scenes() == [] and page.evaluate(STORED) == []
        other.open()
        results = other.upload([out / (SCENE + '.env')])
        assert (results[SCENE + '.env']['kind'], results[SCENE + '.env']['ready']) == ('added', 'true') and scenes() == [[SCENE, True]], results
        # The backdrop file the Editor will look for is put into C:\Uploads with the playscene (the two sounds are the Editor's own).
        assert 'Its pictures and sounds were also put where the Playscene Editor looks for them.' in results[SCENE + '.env']['text'] and bytes(native(page, FILE_AT, 'C:\\Uploads\\backdrop.bmp')) == backdrop, results
        assert own() == [(SCENE + '.env', 'own', 'false', 'Playscene', 'Yours')] and other.flag() is None
        page.screenshot(path=str(out / 'second-window-added.png'))
        other.close()
        shown = go_custom(SCENE)
        received = inside(SCENE)
        go('Family Room')
        other.wait(40)
        other.restart(click=False)
        assert scenes() == [[SCENE, True]] and [(n, s, i) for n, s, i in page.evaluate(STORED)] == [(SCENE + '.env', len(downloaded), sha(downloaded))]
        go_custom(SCENE)
        after_reload = inside(SCENE)
        # The Editor opens the added playscene, with its backdrop from the file put beside it.
        go('Editor')
        other.poll("()=>document.querySelector('[data-native-dialog-id=\"252\"]')!==null")
        page.locator('[data-native-dialog-id="252"] [data-native-control-id="1379"]').select_option(label=SCENE)
        other.wait(20)
        opened = native(page, MEDIA)
        assert opened['backdrop'] == 'C:\\Uploads\\backdrop.bmp' and opened['backdropSurface'] and opened['count'] == 1 and opened['objects'][0]['sounds'] == 2, opened
        page.screenshot(path=str(out / 'second-editor-opened.png'))
        go('Family Room')
        assert bytes(native(page, FILE_AT, 'C:\\Uploads\\backdrop.bmp')) == backdrop
        save('received-in-fresh-profile', gotoCustomScenes=shown, inside=received, afterReload=after_reload, editor={k: opened[k] for k in ('backdrop', 'backdropSurface', 'count')})

        # 10. A backup with one playscene cut short: that one is left out and named, everything else is restored.
        spoiled = bytes(page.evaluate(SPOIL, {'zip': list(archive_bytes), 'member': 'Playscenes/' + SCENE + '.env', 'bytes': list(downloaded[:-10])}))
        why = SCENE + ' (the file is damaged or cut short)'
        asked = []
        page.on('dialog', lambda d: (asked.append(d.message), d.accept()))
        page.get_by_role('menubar').get_by_role('menuitem', name='File', exact=True).click()
        page.locator('[data-port-command="restore"]').click()
        transfer = page.locator('[data-player-transfer="restore"]')
        transfer.wait_for(state='visible')
        transfer.locator('input[type=file]').set_input_files({'name': 'spoiled.zip', 'mimeType': 'application/zip', 'buffer': spoiled})
        with page.expect_navigation(wait_until='domcontentloaded', timeout=300000):
            transfer.get_by_role('button', name='Restore and reload', exact=True).click()
            yes = page.get_by_role('alertdialog').get_by_role('button', name='Yes', exact=True)
            yes.wait_for(state='visible', timeout=200000)
            yes.click()
        page.wait_for_load_state('load')
        # The notice of the page that starts next: what was restored and the playscene that was left out.
        page.wait_for_function("()=>{const s=document.querySelector('[data-game-status]');return s&&!s.hidden&&s.textContent.includes('was left out');}", timeout=240000)
        said = other.notice()
        page.screenshot(path=str(out / 'second-restore-notice.png'))
        other.playing()
        assert len(asked) == 1 and asked[0].startswith('1 playscene of this backup cannot be used and will be left out: ' + why + '. Everything else is restored.\n\nThis backup also holds game settings'), asked
        assert said.startswith('Restored 0 pets, 1 playscene, ') and said.endswith('1 playscene was left out: ' + why + '.'), said
        # The good playscene arrived; this browser's own copy of the cut one is as it was.
        assert sorted(scenes()) == [['Copy Scene', True], [SCENE, True]] and sorted((n, i) for n, _, i in page.evaluate(STORED)) == [('Copy Scene.env', sha(downloaded)), (SCENE + '.env', sha(downloaded))], scenes()
        other.open()
        with_toy = refused('delete', 'Copy Scene.env', 'scene-toys')
        other.folder('area')
        other.row(SCENE + '.env').click()
        other.button('Delete').click()
        other.button('Delete').last.click()
        other.settle()
        assert other.row(SCENE + '.env').count() == 0 and scenes() == [['Copy Scene', True]] and [n for n, _, _ in page.evaluate(STORED)] == ['Copy Scene.env'], (other.status(), scenes())
        other.close()
        left = go_custom('Copy Scene')
        restored = inside('Copy Scene')
        assert left == ['Copy Scene'] and native(page, BOX)['inArea'], 'the restored playscene holds the toy the backup had in it'
        go('Family Room')
        other.wait(40)
        other.restart(click=False)
        assert scenes() == [['Copy Scene', True]] and [n for n, _, _ in page.evaluate(STORED)] == ['Copy Scene.env']
        save('restored-and-deleted', notice=said, question=asked, toys=with_toy, inside=restored)
        close_game(page, other.poll)
        assert not other.errors, other.errors
        result['status'] = 'passed'
        save('accepted')
    except BaseException as failure:
        result['status'] = 'failed'
        save('failed', error=repr(failure)[:4000])
        for game in (g, other):
            if game is not None:
                try:
                    game.page.screenshot(path=str(out / f'failure-{game.name}.png'))
                except Exception:
                    pass
        raise
    finally:
        for game in (g, other):
            if game is not None:
                game.end()


def exercise_room_pack(game, package, editor_bytes, go, go_custom, inside, scenes, save):
    """A player scene and a pack with identical content have independent native names and owners."""
    page = game.page
    mods = page.locator('[data-browser-options=mods]')
    key = 'test.editor-room@1.0.0'
    room = 'fixturegallery'
    player_file = SCENE + '.env'
    expected_player = [[player_file, len(editor_bytes), sha(editor_bytes)]]
    upload_index = """async()=>{
        const {openBrowserNativeUploadStorage,browserUploadBackupPath}=await import('/petz/browser-native-upload-storage.js');
        const store=await openBrowserNativeUploadStorage();
        try{return (await store.loadFiles()).map(f=>[browserUploadBackupPath(f.folder,f.name),f.id]).sort();}
        finally{store.close();}
    }"""
    player_uploads = page.evaluate(upload_index)

    def open_mods():
        page.get_by_role('menubar').first.get_by_role('menuitem', name='Options', exact=True).click()
        page.get_by_role('menuitem', name='Mods...', exact=True).click()
        mods.wait_for(state='visible')
        mods.get_by_role('tab', name='Installed', exact=True).click()

    def select_room():
        mods.locator('[data-mods-list] [role=option]').filter(has_text='Gallery Room').click()

    def disable_in_use():
        open_mods()
        select_room()
        mods.get_by_role('button', name='Disable', exact=True).click()
        alert = mods.locator('[data-mods-error]').filter(has_text=re.compile(r'\S'))
        alert.wait_for(state='visible')
        verify_room_disable_error(alert.inner_text(), room)
        page.keyboard.press('Escape')
        mods.wait_for(state='detached')

    def transfer(command):
        page.get_by_role('menubar').first.get_by_role('menuitem', name='File', exact=True).click()
        page.locator('[data-port-command="' + command + '"]').click()
        panel = page.locator('[data-player-transfer="' + command + '"]')
        panel.wait_for(state='visible')
        return panel

    open_mods()
    mods.locator('input[type=file]').set_input_files(str(package))
    mods.locator('[data-mods-status]').filter(has_text='imported and enabled').wait_for(timeout=60000)
    page.keyboard.press('Escape')
    close_game(page, game.poll)
    game.restart(click=False)
    rows = go_custom(room)
    assert set(rows) == {SCENE, room}, rows
    evidence = inside(room)
    assert page.evaluate(upload_index) == player_uploads
    assert bytes(native(page, AREA_FILE, room + '.env')) == editor_bytes
    assert page.evaluate(STORED) == expected_player
    disable_in_use()
    go('Family Room')
    game.take_box()
    game.wait(30)
    assert native(page, MOVE, [room, True])
    game.wait(20)
    assert native(page, MOVE, [room, False])
    disable_in_use()
    save('pack-room-visited', menu=rows, inside=evidence)

    panel = transfer('backup')
    page.wait_for_function(DOWNLOAD_READY, timeout=180000)
    with page.expect_download(timeout=180000) as pending:
        panel.get_by_role('link', name='Download', exact=True).click()
    backup = Path(pending.value.path()).read_bytes()
    panel.get_by_role('button', name='Close', exact=True).click()
    with zipfile.ZipFile(io.BytesIO(backup)) as archive:
        members = archive.namelist()
        assert [m for m in members if m.startswith('Playscenes/')] == ['Playscenes/' + player_file], members
        assert archive.read('Playscenes/' + player_file) == editor_bytes
        contents = json.loads(archive.read('backup.json'))
        assert sorted([e['path'], e['id']] for e in contents.get('uploads', [])) == player_uploads
        assert json.loads(archive.read('Mods/lock.json'))['order'] == [key]
        assert not any(m.endswith('.petzmod') for m in members)
    # Change the toy's room to distinguish a real restore from simply reopening the same save.
    go_custom(room)
    assert native(page, BOX)['inArea'] and native(page, MOVE, ['Family Room', True])
    go('Family Room')
    game.wait(40)
    assert native(page, BOX)['inArea']
    panel = transfer('restore')
    panel.locator('input[type=file]').set_input_files({'name': 'rooms.zip', 'mimeType': 'application/zip', 'buffer': backup})
    def confirm_restore(dialog):
        dialog.accept()
    page.on('dialog', confirm_restore)
    try:
        panel.get_by_role('button', name='Restore and reload', exact=True).click()
        with page.expect_navigation(wait_until='domcontentloaded', timeout=300000):
            page.get_by_role('alertdialog').get_by_role('button', name='Yes', exact=True).click(timeout=180000)
    finally:
        page.remove_listener('dialog', confirm_restore)
    game.playing()
    go_custom(room)
    assert native(page, BOX)['inArea'] and page.evaluate(STORED) == expected_player
    assert native(page, MOVE, ['Family Room', True])
    go('Family Room')
    game.wait(40)
    # A clean stop flushes the saved room and toy records checked by the installer.
    close_game(page, game.poll)
    game.restart(click=False)
    open_mods()
    select_room()
    mods.get_by_role('button', name='Disable', exact=True).click()
    mods.locator('[data-mods-status]').filter(has_text='disabled').wait_for(timeout=60000)
    page.keyboard.press('Escape')
    close_game(page, game.poll)
    game.restart(click=False)
    assert scenes() == [[SCENE, True]] and native(page, AREA_FILE, room + '.env') is None
    assert go_custom(SCENE) == [SCENE] and page.evaluate(STORED) == expected_player
    inside(SCENE)
    close_game(page, game.poll)
    save('pack-room-restored-and-unmounted', playerScene=player_file, lockKey=key, backupMembers=members)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--pack-room', action='store_true', help='Use the downloaded Editor room to check local mod installation, travel, backup, restore and removal.')
    parser.add_argument('--browser', choices=['chromium', 'msedge'], default='msedge')
    args = parser.parse_args()
    out = (ROOT / args.out).resolve()
    out.mkdir(parents=True, exist_ok=False)
    deployment = {'mods_config': ModsConfig(enabled=True, local_import=True)} if args.pack_room else {}
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True}, **deployment)

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            channel = {'channel': 'msedge'} if args.browser == 'msedge' else {}
            browser = p.chromium.launch(headless=True, args=['--disable-gpu'], **channel)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, args.pack_room)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
