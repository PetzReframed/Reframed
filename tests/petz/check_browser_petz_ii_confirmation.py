"""Petz II import confirmation (dialog 167, ImportConfirmDlgProc 4c5980) reached by real input.

The page's import accepts only current-format (0x0acb0003) pet files, so the
test animals are copies of the built male cat and female cat whose LoadInfo
+314 carries the Petz II sex mark 0xc00 (header checksum +31c recomputed): the
state the original saves when a converted Petz II pet (4daf00 sets the mark) is
saved before its first admission. After a reload:
- Case admission (LoadPetz 4e37b0, DialogBoxParamA at 4e397d): choosing the
  male cat in the Case pet menu opens dialog 167 owned by the main window while
  the admission is suspended; Female and OK admit him as female.
- Pick A Pet (4140d0 row 3000..3999, 414c1c): his Petz Profile's Pick A Pet
  popup row for the female cat, delivered by WinMenu::EndMenu's SendMessage,
  opens dialog 167 owned by the profile; Male and OK re-initialize the
  profile for her as male. Each answer is the opposite of the saved sex, so the
  PetzInfo +5bbb0 and AncestryInfo +31 stores are visible. The copies live only in
  the isolated browser profile.
Both runtimes: the page runs in its default worker runtime; --runtime main
pins the main thread. The server listens on a free local port."""
import argparse
import json
import struct
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA, travel, press
from tests.petz.native_application_context import native, application_worker, wait_native
from tests.petz.built_pets import names, pet_files_named

ROOT = Path(__file__).parents[2]
OUT = ROOT / 'local' / 'petz-ii-confirm'
PROFILE = '[data-native-dialog-id="183"]'
CONFIRM = '[data-native-dialog-id="167"]'
CASE_PET, PICKED_PET = (names()['maleCat']), (names()['femaleCat'])
BREEDS = {(names()['maleCat']): 'B+W Shorthair', (names()['femaleCat']): 'Siamese'}
ROW = r"""(R,C,W,name)=>{const {world,heap}=R.owners;for(let i=0;i<world.global66aa04;i++){const b=heap.bytes(world.global66aa00,i*0x430,0x430),d=new DataView(b.buffer,b.byteOffset,0x430);if(String.fromCharCode(...b.subarray(2,b.indexOf(0,2)))!==name)continue;const info=heap.readPointer(world.global66aa10,i*16+12);return{id:d.getInt16(0,true),flags:d.getUint32(0x314,true),female:info.flag5bbb0,ancestry:info.field5bbb4.flag31,version:d.getInt32(0x318,true)};}return null;}"""
SLOTS = r"""R=>{const s=R.owners.world.global66ab54.execution;return [s.field3d98.fieldc?.execution?.field3694??null,s.field3da8.fieldc?.execution?.field3694??null];}"""
MODAL = r"""R=>R.owners.world.getShlGlobals().field550"""
STORED_NAMES = r"""async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return (await store.loadFiles()).map(f=>f.name).sort();}finally{store.close();}}"""


def marked(name):
    """A copy of a built pet with the Petz II sex mark (LoadInfo +314 |= 0xc00)."""
    b = bytearray(pet_files_named('maleCat', 'femaleCat')[name].read_bytes())
    assert struct.unpack_from('<I', b, 0x318)[0] == 0x0acb0003
    struct.pack_into('<I', b, 0x314, struct.unpack_from('<I', b, 0x314)[0] | 0xc00)
    struct.pack_into('<H', b, 0x31c, 0)
    struct.pack_into('<H', b, 0x31c, sum(b[:0x330]) & 65535)
    return bytes(b)


def confirm_texts(page):
    return [page.locator(f'{CONFIRM} [data-native-control-id="{i}"]').inner_text() for i in (1131, 1132, 1133)]


def answer(page, button):
    page.locator(f'{CONFIRM} [data-native-control-id="{button}"]').click()
    page.locator(f'{CONFIRM} [data-native-control-id="1"]').click()
    page.locator(CONFIRM).wait_for(state='detached', timeout=60000)


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    out = {'runtime': runtime}
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        for name in (CASE_PET, PICKED_PET):
            page.locator('input[type=file]').set_input_files({'name': f'{name}.pet', 'mimeType': 'application/octet-stream', 'buffer': marked(name)})
            for _ in range(120):
                if f'{name}.pet' in page.evaluate(STORED_NAMES): break
                page.wait_for_timeout(250)
            assert f'{name}.pet' in page.evaluate(STORED_NAMES), page.evaluate(STORED_NAMES)
        page.close(); page, errors, poll, tick = start(context, origin, runtime)
        rows = {n: native(page, ROW, n) for n in (CASE_PET, PICKED_PET)}
        out['marked'] = rows
        assert all(r and r['flags'] & 0xc00 for r in rows.values()) and rows[CASE_PET]['female'] == 0 and rows[PICKED_PET]['female'] == 1, rows
        # Any notice the startup import queued (message 0x862) is answered first.
        alert = page.get_by_role('alertdialog')
        if alert.count():
            out['startupNotice'] = alert.inner_text(); alert.get_by_role('button', name='OK', exact=True).click(); alert.wait_for(state='detached', timeout=60000)
        if native(page, AREA) != 'Family Room': travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')

        # Case admission: the Case pet menu row reaches LoadPetz, which opens dialog 167 owned by the main window.
        slot = native(page, """R=>{const {world,heap,windows}=R.owners,actor=world.global66ab54,s=actor.execution,shell=world.getShlGlobals(),index=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);const b=heap.bytes(actor,0x3c74+index*16,16),d=new DataView(b.buffer,b.byteOffset,16),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();return{index,x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/client.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/client.clientHeight};}""")
        page.mouse.move(slot['x'], slot['y']); page.mouse.down()
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
        page.mouse.up()
        popup = page.locator('[data-native-popup="true"]'); popup.wait_for(state='visible', timeout=60000)
        popup.locator(f'[data-command-id="{rows[CASE_PET]["id"]}"]').click(); popup.wait_for(state='detached', timeout=60000)
        page.locator(CONFIRM).wait_for(state='visible', timeout=60000)
        page.screenshot(path=str(OUT / f'case-confirm-{runtime}.png'))
        out['caseConfirm'] = {'title': page.locator(CONFIRM).get_attribute('aria-label'), 'texts': confirm_texts(page),
                              'whileOpen': native(page, ROW, CASE_PET), 'slots': native(page, SLOTS), 'profileOpen': page.locator(PROFILE).count()}
        assert f'Petz 5 has imported a Catz named "{CASE_PET}" from Petz II' in out['caseConfirm']['texts'][0], out['caseConfirm']
        assert out['caseConfirm']['whileOpen']['flags'] & 0xc00 and rows[CASE_PET]['id'] not in out['caseConfirm']['slots'], out['caseConfirm']
        answer(page, 1207)  # Female
        wait_native(page, f"R=>{{const s=R.owners.world.global66ab54.execution;return [s.field3d98.fieldc,s.field3da8.fieldc].some(p=>p&&(p.execution.field3694&65535)==={rows[CASE_PET]['id']});}}")
        out['caseAdmitted'] = {'row': native(page, ROW, CASE_PET), 'slots': native(page, SLOTS)}
        admitted = out['caseAdmitted']['row']
        assert not admitted['flags'] & 0xc00 and admitted['female'] == 1 and admitted['ancestry'] == 1, out['caseAdmitted']
        assert not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), errors

        # Pick A Pet: his profile's popup row for the female cat opens dialog 167 owned by the profile.
        index = out['caseAdmitted']['slots'].index(rows[CASE_PET]['id'])
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
        press(page, poll, tick, 'global66ab54', 0x3cf4 + 16 * index)
        page.locator(PROFILE).wait_for(state='visible', timeout=60000)
        assert page.locator(f'{PROFILE} [data-native-control-id="1183"]').inner_text() == f'{CASE_PET} the {BREEDS[CASE_PET]}'
        page.locator(f'{PROFILE} [data-native-control-id="1186"]').click()
        popup.wait_for(state='visible', timeout=60000)
        popup.locator(f'[data-command-id="{rows[PICKED_PET]["id"]}"]').click(); popup.wait_for(state='detached', timeout=60000)
        page.locator(CONFIRM).wait_for(state='visible', timeout=60000)
        page.screenshot(path=str(OUT / f'pick-confirm-{runtime}.png'))
        out['pickConfirm'] = {'texts': confirm_texts(page), 'profileVisible': page.locator(PROFILE).is_visible(),
                              'profileName': page.locator(f'{PROFILE} [data-native-control-id="1183"]').inner_text(), 'whileOpen': native(page, ROW, PICKED_PET), 'shell550': native(page, MODAL)}
        assert f'Petz 5 has imported a Catz named "{PICKED_PET}" from Petz II' in out['pickConfirm']['texts'][0], out['pickConfirm']
        # The row's re-initialization (WM_INITDIALOG) waits for the answer.
        assert out['pickConfirm']['profileName'] == f'{CASE_PET} the {BREEDS[CASE_PET]}' and out['pickConfirm']['whileOpen']['flags'] & 0xc00, out['pickConfirm']
        answer(page, 1206)  # Male
        assert page.locator(f'{PROFILE} [data-native-control-id="1183"]').inner_text() == f'{PICKED_PET} the {BREEDS[PICKED_PET]}'
        info = page.locator(f'{PROFILE} [data-native-control-id="1185"]').input_value()
        out['picked'] = {'row': native(page, ROW, PICKED_PET), 'genderLine': next((l for l in info.split('\n') if 'Gender:' in l), None)}
        picked = out['picked']['row']
        assert not picked['flags'] & 0xc00 and picked['female'] == 0 and picked['ancestry'] == 0 and out['picked']['genderLine'] == '  Gender:\t\tMale', out['picked']
        page.screenshot(path=str(OUT / f'picked-{runtime}.png'))
        page.locator(f'{PROFILE} [data-native-control-id="2"]').click(); page.locator(PROFILE).wait_for(state='detached', timeout=60000)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
        out['shell550After'] = native(page, MODAL)
        assert out['shell550After'] == 0 and not errors and not page.evaluate("()=>entryModule.applicationSession.snapshot().error"), (out, errors)
        print(json.dumps({'stage': 'petz-ii-confirmation-accepted', 'result': out}), flush=True)
        (OUT / f'browser-{runtime}.json').write_text(json.dumps(out, indent=2), encoding='utf-8')
        return out
    except Exception:
        try:
            page.screenshot(path=str(OUT / f'failure-{runtime}.png'))
            print(json.dumps({'stage': 'petz-ii-confirmation-failure', 'errors': errors, 'state': page.evaluate("()=>entryModule.applicationSession.snapshot().error?.message??null"), 'out': out}), flush=True)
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
