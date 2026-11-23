"""Petz Profile (dialog 183, procedure 4140d0) opened by real input on the Case's species icon.

An isolated browser profile imports a read-only copy of the original saved test
male cat through the page's import control, takes him out of the Case with the
pointer, presses the species icon of his Case slot (region 8 or 9, command 14 ->
DoPetProfileDialog 415650) and reads the original dialog: the "%s the %s" title,
the Petz Info text and the empty comment box. It types a two-line comment with
the keyboard, presses OK, saves with Save pets, refreshes the page abruptly, takes the cat out again, reopens the dialog and requires the same comment.
Spay/Neuter then opens dialog 184 with the cat's texts, and its No closes it unchanged.
Restore Original Colors runs; Pick A Pet's popup lists the cat and choosing him
re-initializes the dialog; Family Tree's popup holds the grayed "No Family History".
Rename (dialog 160) renames him by keyboard, which deletes his old file and saves
the new one; Copy downloads his exact stored file; Return (dialogs 161 and 162)
refuses him with error 0x49 because he waits at the Petz door, while the saved
female pet (the female cat or the female dog imported with him, whichever stays
in the Case), chosen through Pick A Pet in the first session, was returned: her file moved to Returned Petz, she left the roster, the
profile closed, and the reloads keep her returned.
The comment is also read from the durable file through a fresh native reader.
The page runs in its default worker runtime; --runtime main pins the main thread."""
from tests.petz.native_manual_save import save_petz
import argparse
import hashlib
import json
import re
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel, press
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.fixture_pets import fixture_pet_path

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'petz-profile-buttons'
DIALOG = '[data-native-dialog-id="183"]'
COMMENT = 'Loves the yarn ball\nNaps at noon'
OTHERS = ['Jeep', 'Lass']
OTHER_IDS = {'Jeep': 3002, 'Lass': 3003}
BREEDS = {'Jeep': 'Siamese', 'Lass': 'Scottie'}
CONTROL = lambda id: f'{DIALOG} [data-native-control-id="{id}"]'
LIVE_COMMENT = r"""R=>{const {world,heap}=R.owners,rows=world.global66aa00,count=world.global66aa04;for(let i=0;i<count;i++){const b=heap.bytes(rows,i*0x430,2);if((b[0]|b[1]<<8)!==3004)continue;const info=heap.readPointer(world.global66aa10,i*16+12),p=info.field5bbbc.field4;if(!p)return null;const t=heap.bytes(p);return String.fromCharCode(...t.subarray(0,t.indexOf(0)));}return 'missing';}"""
STORED = r"""async R=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return (await store.loadFiles()).map(f=>f.path).sort();}finally{store.close();}}"""
READ_STORED_SHA = r"""async R=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{const f=(await store.loadFiles()).find(f=>f.name==='%s');const d=await crypto.subtle.digest('SHA-256',f.bytes);return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('');}finally{store.close();}}"""
STORED_NAMES = r"""async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return (await store.loadFiles()).map(f=>f.name).sort();}finally{store.close();}}"""
CASE_NAME = r"""R=>{const {world,heap}=R.owners,s=world.global66ab54.execution;for(const p of [s.field3da4,s.field3db4])if(p&&(p.execution.field3694&65535)===3004){const b=heap.bytes(p,0x3696,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));}return null;}"""
READ_SAVED = r"""async R=>{
 const [{openBrowserNativePetStorage},{createNativePetSaveDeserialization},{createNativePetSaveInput,nativePetSaveInputHostServices},{constructNativePetzInfo},{createNativePetzInfoDestruction}]=await Promise.all([import('/petz/browser-native-pet-storage.js'),import('/petz/native-pet-save-deserialization.js'),import('/petz/native-pet-save-input.js'),import('/petz/native-petz-info-construction.js'),import('/petz/native-petz-info-destruction.js')]);
 const {world,heap}=R.owners,store=await openBrowserNativePetStorage();let file;try{file=(await store.loadFiles()).find(f=>f.name==='Pouncer.pet');}finally{store.close();}if(!file)throw Error('No durable Pouncer head');
 const info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);let result;
 try{if(!createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1)))throw Error('Native saved read failed');const p=info.field5bbbc.field4,t=p?heap.bytes(p):null;result={bytes:file.bytes.length,comment:t?String.fromCharCode(...t.subarray(0,t.indexOf(0))):null};}
 finally{createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);}return result;
}"""


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    original_path = fixture_pet_path('Pouncer')
    original = original_path.read_bytes()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime, 'originalSha256': hashlib.sha256(original).hexdigest()}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime

        def open_profile(label):
            if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            slot, route, _ = admit_native_case_pet(page, poll)
            # A Case pet menu left open by admission is closed outside the game first.
            if page.locator('[data-native-popup="true"]').count():
                page.mouse.click(1190, 890); poll("()=>document.querySelector('[data-native-popup=true]')===null")
            status = native(page, "R=>{const {world,heap}=R.owners,a=world.global66ab54,s=a.execution,b=heap.bytes(a,0x3e30,10);return{slots:[s.field3d98.fieldc?.execution?.field3694??null,s.field3da8.fieldc?.execution?.field3694??null],indices:[s.field3db8,s.field3dbc],enabled:[...b]};}")
            print(json.dumps({'stage': 'case-slots', 'route': route, 'slot': slot['index'], 'status': status}), flush=True)
            # The species icon of the Case slot holding the cat: Case region 8 + slot (rectangle +3cf4).
            index = status['slots'].index(3004); assert status['enabled'][8 + index] == 1, status
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 100)
            page.screenshot(path=str(OUT / f'{label}-case-{runtime}.png'))
            press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * index)
            page.locator(DIALOG).wait_for(state='visible', timeout=60000)
            shot = OUT / f'{label}-{runtime}.png'; page.screenshot(path=str(shot))
            values = {'title': page.locator(DIALOG).get_attribute('aria-label'),
                      'name': page.locator(CONTROL(1183)).inner_text(),
                      'info': page.locator(CONTROL(1185)).input_value(),
                      'comment': page.locator(CONTROL(1184)).input_value(),
                      'buttons': [page.locator(CONTROL(i)).inner_text() for i in (1, 2, 9, 1186, 1187, 1315, 1268, 1316, 1317, 1318)],
                      'admission': route, 'slot': index, 'screenshot': str(shot)}
            return values

        page.locator('input[type=file]').set_input_files({'name': 'Pouncer.pet', 'mimeType': 'application/octet-stream', 'buffer': original})
        page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        # Two more saved pets (the female cat and the female dog) for Pick A Pet and Return: the Case has two door
        # slots, so at least one of them stays in the Case and can be returned.
        for name in OTHERS:
            page.locator('input[type=file]').set_input_files({'name': f'{name}.pet', 'mimeType': 'application/octet-stream', 'buffer': fixture_pet_path(name).read_bytes()})
            want = sorted(['Pouncer.pet'] + [f'{n}.pet' for n in OTHERS[:OTHERS.index(name) + 1]])
            for _ in range(120):
                if page.evaluate(STORED_NAMES) == want: break
                page.wait_for_timeout(250)
            assert page.evaluate(STORED_NAMES) == want, page.evaluate(STORED_NAMES)
        page.close(); page, errors, poll, tick = start(context, origin, runtime)  # abrupt reload, the Application still running

        first = open_profile('profile-first')
        assert first['title'] == 'Petz Profile', first
        assert first['name'] == 'Pouncer the B+W Shorthair', first
        assert first['buttons'] == ['OK', 'Cancel', 'Help', 'Pick A Pet', 'Family Tree', 'Rename', 'Return', 'Copy', 'Spay/Neuter', 'Restore Original Colors'], first
        info = first['info']
        for line in ['  Owner:\t\tPlayer', '  Breed:\t\tB+W Shorthair', '  Gender:\t\tMale', '  Age:\t\tAdult', '  Neutered:    \tNo',
                     '  Happy Pet Certificate Earned: No', 'Mini Games Results:', 'Obstacle Course:\t\t0 / 0', 'Mr Bonez:\t\t0 / 0',
                     'Mr Knight:\t\t0 / 0', 'Prairie Dogs:\t\t0 / 0', 'Scarab Crunch:\t\t0 / 0']:
            assert line + '\n' in info, (line, info)
        assert re.search(r'\n  Adopted:\t[A-Z][a-z]+ \d{1,2}, \d{4}\n', info), info
        assert re.search(r'\n  MatchStatus:\t[1-9A-HJ-NP-Z]{4}-[1-9A-HJ-NP-Z]{4}-[1-9A-HJ-NP-Z]{4}\n', info), info
        assert first['comment'] == '', first
        out['first'] = first

        def return_pet(expect):
            page.locator(CONTROL(1268)).click()
            texts = []
            for template in ('161', '162'):
                box = f'[data-native-dialog-id="{template}"]'; page.locator(box).wait_for(state='visible', timeout=60000)
                texts.append(page.locator(f'{box} [data-native-control-id="1107"]').inner_text())
                page.screenshot(path=str(OUT / f'return-{template}-{expect}-{runtime}.png'))
                page.locator(f'{box} [data-native-control-id="1"]').click(); page.locator(box).wait_for(state='detached', timeout=60000)
            return texts
        # Pick A Pet chooses a female pet who stays in the Case (not at the Petz door; the world is paused while the
        # profile is open); Return moves her file to Returned Petz, erases her from the roster and closes the profile.
        # The male cat's profile then reopens.
        at_door = native(page, "R=>{const s=R.owners.world.global66ab54.execution;return [s.field3da4,s.field3db4].filter(p=>p).map(p=>p.execution.field3694&65535);}")
        returned = next(n for n in OTHERS if OTHER_IDS[n] not in at_door)
        page.locator(CONTROL(1186)).click()
        popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
        out['firstPick'] = sorted(e.inner_text() for e in popup.locator('[data-command-id]').all())
        assert out['firstPick'] == sorted(['Pouncer the B+W Shorthair'] + [f'{n} the {BREEDS[n]}' for n in OTHERS]), out['firstPick']
        label = f'{returned} the {BREEDS[returned]}'
        popup.locator('[data-command-id]', has_text=label).click(); popup.wait_for(state='detached', timeout=60000)
        assert page.locator(CONTROL(1183)).inner_text() == label
        out['returnedPet'] = {'atDoor': at_door, 'returned': returned}
        out['return'] = return_pet('returned')
        assert out['return'] == [f'{label}?', f'{label} anymore!'], out['return']
        page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors
        out['returnedStore'] = native(page, STORED)
        out['roster'] = native(page, "R=>{const {world,heap}=R.owners;return Array.from({length:world.global66aa04},(_,i)=>{const b=heap.bytes(world.global66aa00,i*0x430+2,256);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));});}")
        kept = next(n for n in OTHERS if n != returned)
        assert out['returnedStore'] == sorted([f'C:\\Petz\\Adopted Petz\\{n}.pet' for n in ('Pouncer', kept)] + [f'C:\\Petz\\Returned Petz\\{returned}.pet']) and sorted(out['roster']) == sorted(['Pouncer', kept]), out
        page.screenshot(path=str(OUT / f'returned-{runtime}.png'))
        press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * first['slot'])
        page.locator(DIALOG).wait_for(state='visible', timeout=60000)
        assert page.locator(CONTROL(1183)).inner_text() == 'Pouncer the B+W Shorthair'

        # Real keyboard input into the comment box (ES_WANTRETURN takes Enter), then OK.
        page.locator(CONTROL(1184)).click()
        first_line, second_line = COMMENT.split('\n')
        page.keyboard.type(first_line); page.keyboard.press('Enter'); page.keyboard.type(second_line)
        assert page.locator(DIALOG).is_visible(), 'Enter in the comment box must not press OK'
        page.locator(CONTROL(1)).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        out['liveComment'] = native(page, LIVE_COMMENT)
        assert out['liveComment'] == COMMENT.replace('\n', '\r\n'), out['liveComment']

        save_petz(page)
        poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>/^Saved [12] pets? in this browser\\.$/.test(e.textContent))")
        out['saved'] = native(page, READ_SAVED)
        assert out['saved']['comment'] == COMMENT.replace('\n', '\r\n'), out['saved']
        page.close(); page, errors, poll, tick = start(context, origin, runtime)  # abrupt reload, the Application still running

        second = open_profile('profile-reopened')
        assert second['comment'] == COMMENT, second
        assert second['name'] == first['name'], second
        out['second'] = second
        # Spay/Neuter (0x525) opens dialog 184 over the profile; its No (2) leaves the cat unneutered.
        page.locator(CONTROL(1317)).click()
        spay = '[data-native-dialog-id="184"]'; page.locator(spay).wait_for(state='visible', timeout=60000)
        out['spay'] = {'title': page.locator(spay).get_attribute('aria-label'),
                       'texts': [page.locator(f'{spay} [data-native-control-id="{i}"]').inner_text() for i in (1190, 1191, 1, 2)]}
        page.screenshot(path=str(OUT / f'spay-{runtime}.png'))
        assert out['spay'] == {'title': 'Spay/Neuter Petz', 'texts': ['If you neuter Pouncer, he will no longer be able to breed.', 'Are you sure you want to neuter Pouncer?', 'Yes', 'No']}, out['spay']
        page.locator(f'{spay} [data-native-control-id="2"]').click(); page.locator(spay).wait_for(state='detached', timeout=60000)
        assert page.locator(DIALOG).is_visible() and not errors, errors
        assert native(page, "R=>{const {world,heap}=R.owners;for(let i=0;i<world.global66aa04;i++){const b=heap.bytes(world.global66aa00,i*0x430,2);if((b[0]|b[1]<<8)===3004)return heap.readPointer(world.global66aa10,i*16+12).flag5bbb1;}return null;}") == 0
        # Restore Original Colors (0x526, 40ce00) runs over the cat and leaves the profile open.
        page.locator(CONTROL(1318)).click()
        assert page.locator(DIALOG).is_visible() and not errors, errors
        # Pick A Pet (0x4a2): the 412e50 popup lists the cat ("%s the %s", id 3004); choosing him re-initializes the dialog.
        page.locator(CONTROL(1186)).click()
        popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
        out['pick'] = [e.inner_text() for e in popup.locator('[data-command-id]').all()]
        page.screenshot(path=str(OUT / f'pick-{runtime}.png'))
        assert sorted(out['pick']) == sorted(['Pouncer the B+W Shorthair', f'{kept} the {BREEDS[kept]}']), out['pick']
        popup.locator('[data-command-id="3004"]').click(); popup.wait_for(state='detached', timeout=60000)
        assert page.locator(CONTROL(1183)).inner_text() == 'Pouncer the B+W Shorthair' and not errors, errors
        # Family Tree (0x4a3): the 413000 popup of an adopted pet holds only the grayed "No Family History"; Escape closes it.
        page.locator(CONTROL(1187)).click()
        tree = page.locator('[data-native-track-popup="true"]'); tree.wait_for(state='visible', timeout=60000)
        out['tree'] = [(e.inner_text(), e.is_disabled()) for e in tree.locator('button').all()]
        page.screenshot(path=str(OUT / f'tree-{runtime}.png'))
        assert out['tree'] == [('No Family History', True)], out['tree']
        page.keyboard.press('Escape'); tree.wait_for(state='detached', timeout=60000)
        assert page.locator(DIALOG).is_visible() and not errors, errors
        # Rename (0x523, 40fc30): dialog 160 over the profile; the keyboard renames the cat, OK deletes Pouncer.pet
        # and saves Pouncey.pet through the page's pet storage.
        page.locator(CONTROL(1315)).click()
        rename = '[data-native-dialog-id="160"]'; page.locator(rename).wait_for(state='visible', timeout=60000)
        name_box = page.locator(f'{rename} [data-native-control-id="1102"]')
        out['rename'] = {'title': page.locator(f'{rename} [data-native-control-id="1108"]').inner_text(), 'name': name_box.input_value(),
                         'owner': page.locator(f'{rename} [data-native-control-id="1103"]').input_value()}
        page.screenshot(path=str(OUT / f'rename-{runtime}.png'))
        assert out['rename'] == {'title': 'Rename Your Pet Male B+W Shorthair', 'name': 'Pouncer', 'owner': 'Player'}, out['rename']
        name_box.click(); page.keyboard.press('Control+A'); page.keyboard.type('Pouncey')
        page.locator(f'{rename} [data-native-control-id="1"]').click(); page.locator(rename).wait_for(state='detached', timeout=60000)
        assert page.locator(DIALOG).is_visible() and not errors, errors
        # The dialog closes before the deletion and the new save commit (worker runtime): poll the durable store.
        renamed = lambda s: 'C:\\Petz\\Adopted Petz\\Pouncey.pet' in s and 'C:\\Petz\\Adopted Petz\\Pouncer.pet' not in s
        for _ in range(240):
            out['renamedStore'] = native(page, STORED)
            if renamed(out['renamedStore']): break
            page.wait_for_timeout(250)
        assert renamed(out['renamedStore']), out['renamedStore']
        page.locator(CONTROL(2)).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        assert native(page, CASE_NAME) == 'Pouncey', 'Command 14 refreshes the Case slot name (4e5050)'
        # Copy (0x524, 40d370): the destination is the browser's downloads; the download holds the exact stored
        # Pouncey.pet bytes, then the original "Copy Operation Successful" message names Catz 5.
        press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * second['slot'])
        page.locator(DIALOG).wait_for(state='visible', timeout=60000)
        with page.expect_download(timeout=60000) as pending:
            page.locator(CONTROL(1316)).click()
        download = pending.value
        copied = Path(download.path()).read_bytes()
        alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=60000)
        out['copy'] = {'name': download.suggested_filename, 'bytes': len(copied), 'sha256': hashlib.sha256(copied).hexdigest(), 'message': alert.inner_text()}
        page.screenshot(path=str(OUT / f'copy-{runtime}.png'))
        stored = native(page, READ_STORED_SHA % 'Pouncey.pet')
        assert out['copy']['name'] == 'Pouncey.pet' and out['copy']['sha256'] == stored, (out['copy'], stored)
        assert 'You have successfully copied your Petz.' in out['copy']['message'] and 'Catz 5' in out['copy']['message'], out['copy']
        alert.get_by_role('button', name='OK', exact=True).click(); alert.wait_for(state='detached', timeout=60000)
        assert page.locator(DIALOG).is_visible() and not errors, errors
        page.locator(CONTROL(2)).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        # Return (0x4f4, 40def0): the cat waits at the Petz door in his Case slot, so after YES on 161 and 162 the
        # original error 0x49 refuses; the profile stays open and nothing moves.
        press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * second['slot'])
        page.locator(DIALOG).wait_for(state='visible', timeout=60000)
        assert page.locator(CONTROL(1183)).inner_text() == 'Pouncey the B+W Shorthair'
        out['returnAtDoor'] = return_pet('door')
        assert out['returnAtDoor'] == ['Pouncey the B+W Shorthair?', 'Pouncey the B+W Shorthair anymore!'], out['returnAtDoor']
        alert = page.get_by_role('alertdialog'); alert.wait_for(state='visible', timeout=60000)
        out['doorError'] = alert.inner_text()
        assert 'While you were in the process of returning your Petz, Pouncey came out to the Petz door.' in out['doorError'], out['doorError']
        alert.get_by_role('button', name='OK', exact=True).click(); alert.wait_for(state='detached', timeout=60000)
        assert page.locator(DIALOG).is_visible() and not errors, errors
        page.locator(CONTROL(2)).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
        page.close(); page, errors, poll, tick = start(context, origin, runtime)  # abrupt reload: the returned cat stays out of Adopted Petz
        out['afterReload'] = {'store': native(page, STORED), 'roster': native(page, "R=>R.owners.world.global66aa04")}
        assert out['afterReload'] == {'store': sorted([f'C:\\Petz\\Adopted Petz\\{n}.pet' for n in ('Pouncey', kept)] + [f'C:\\Petz\\Returned Petz\\{returned}.pet']), 'roster': 2}, out['afterReload']
        assert not errors, errors
        assert original_path.read_bytes() == original, 'Original installation file changed'
        print(json.dumps({'stage': 'petz-profile-accepted', 'result': out}), flush=True)
        (OUT / f'browser-{runtime}.json').write_text(json.dumps(out, indent=2), encoding='utf-8')
        return out
    except Exception:
        try:
            page.screenshot(path=str(OUT / f'failure-{runtime}.png'))
            print(json.dumps({'stage': 'petz-profile-failure', 'errors': errors, 'state': page.evaluate("()=>entryModule.applicationSession.snapshot().error?.message??null"), 'report': page.evaluate("()=>[...document.querySelectorAll('textarea')].map(e=>e.value).join(' | ')")}), flush=True)
        except Exception as error:
            print('Failure diagnostics: ' + str(error), flush=True)
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
