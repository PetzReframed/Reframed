"""Adoption Center end to end on the production page with empty browser storage.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. The check presses
Pick A Pet on a free slot (Sprite_Adpt 4dddc0), chooses Alley Cat from the
original breed menu (WM_COMMAND 3015 -> 4ddfe0), presses Adopt Now (command 4,
4de7a0), types a name containing a filtered '/' into the original naming dialog
163 (40ea70/40ea10), accepts the pledge dialog 164 (40f4c0) and declines any
second pet. It then requires the Family Room, one registry row, the adopted pet
in a Case slot, and one durable Adopted Petz head that the independent
Petz5OnlineEditor reads as the named Alley Cat with a verified appearance checksum.
Random walk-in pets of breeds with [Flat Clothing] rows can still fail during
clothing attachment; the check reports that failure instead of hiding it."""
import base64, json, subprocess, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer

NAME, OWNER, TYPED = 'Whiskers', 'Tester', 'Whis/kers'


def inspect_with_editor(encoded):
    script = ("import * as p from '../Petz5OnlineEditor/web/pet-save.js';import fs from 'node:fs';"
              "const b=new Uint8Array(Buffer.from(fs.readFileSync(0,'utf8'),'base64')),h=p.inspectPetHeader(b);"
              "console.log(JSON.stringify({name:h.name,breedName:h.breedName,species:h.species,"
              "checksum:p.inspectPetAppearance(b).payloadChecksumVerified}));")
    editor = subprocess.run([str(Path('.venv/Lib/site-packages/playwright/driver/node.exe')), '--input-type=module', '-e', script],
                            input=encoded, text=True, capture_output=True)
    assert editor.returncode == 0, editor.stderr
    return json.loads(editor.stdout)


def main():
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'allowPrototype': True, 'skipPregame': True})

    class Handler(base):
        def log_message(self, *args): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                page = browser.new_page(viewport={'width': 1200, 'height': 900})
                errors = []
                page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
                page.goto(origin + '/')
                page.evaluate("async()=>{window.entryModule=await import('/app.js');window.savedPetChecks=await import('/tests/native-application-persistence-fixture.js');}")
                snapshot = "()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,tick:s.application?.tick??null,error:s.error?(s.error.stack??String(s.error)):null};}"

                def poll(expression, arg=None, timeout=240):
                    until = time.monotonic() + timeout
                    while time.monotonic() < until:
                        state = page.evaluate(snapshot)
                        if state['error'] or errors:
                            raise RuntimeError(state['error'] or '\n'.join(errors))
                        if page.evaluate(expression, arg):
                            return
                        page.wait_for_timeout(50)
                    raise AssertionError('Timed out waiting for ' + expression)

                def tick():
                    return page.evaluate(snapshot)['tick']

                poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
                world = "entryModule.applicationSession.runtime.owners.world"
                assert page.evaluate(f"()=>String.fromCharCode(...{world}.global66a820.field32a.slice(0,15))") == 'Adoption Center'
                assert page.evaluate(f"()=>{world}.global66aa04") == 0

                def press(index):
                    point = page.evaluate(f"""i=>{{const {{world,heap,windows}}=entryModule.applicationSession.runtime.owners,a=world.global66aacc,s=world.getShlGlobals(),b=heap.bytes(a,0x3c60+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(s.field540),r=c.getBoundingClientRect();return{{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight}};}}""", index)
                    page.mouse.move(point['x'], point['y']); page.mouse.down()
                    poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
                    page.mouse.up()

                slots = f"()=>{{const s={world}.global66aacc.execution;return[s.field3cf0,s.field3d00].map(p=>p?String.fromCharCode(...p.execution.field3696.slice(0,p.execution.field3696.indexOf(0))):null);}}"
                free = page.evaluate(f"()=>{{const s={world}.global66aacc.execution;return[0,1].find(i=>s['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}}")
                chosen = None
                if free >= 0:
                    press(free)
                    poll("()=>document.querySelector('[data-native-popup=true]')!==null")
                    menu = page.evaluate("()=>[...document.querySelectorAll('[data-native-popup] [data-command-id]')].map(e=>[Number(e.dataset.commandId),e.textContent])")
                    assert len(menu) == 30 and menu[0] == [3000, 'Bulldog'] and [3015, 'Alley Cat'] in menu and 'Pig' not in [m[1] for m in menu], menu
                    page.locator('[data-native-popup="true"] [data-command-id="3015"]').click()
                    poll(f"i=>{world}.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]!==null", free)
                    chosen = free
                poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
                before = page.evaluate(slots)
                press(2)
                adopted, declined, dialogs = None, [], []
                deadline = time.monotonic() + 120
                while time.monotonic() < deadline:
                    state = page.evaluate(snapshot)
                    if state['error'] or errors:
                        raise RuntimeError(state['error'] or '\n'.join(errors))
                    if page.evaluate(f"()=>String.fromCharCode(...{world}.global66a820.field32a.slice(0,11))") == 'Family Room':
                        break
                    dialog = page.locator('[role=dialog][data-native-dialog-id]')
                    if dialog.count():
                        identity = dialog.last.get_attribute('data-native-dialog-id')
                        heading = page.locator('[role=dialog] [data-native-control-id="1108"]').last.text_content() if identity == '163' else ''
                        if identity == '163' and adopted is None and (chosen is None or 'Alley Cat' in heading):
                            dialogs.append(heading)
                            for control, value in (('1102', TYPED), ('1103', OWNER)):
                                field = page.locator(f'[role=dialog] [data-native-control-id="{control}"]').last
                                field.click(); page.keyboard.press('Control+A'); page.keyboard.press('Delete'); page.keyboard.type(value)
                            assert page.locator('[role=dialog] [data-native-control-id="1102"]').last.input_value() == NAME
                            page.locator('[role=dialog] [data-native-control-id="1"]').last.click()
                            page.locator('[role=dialog][data-native-dialog-id="164"]').wait_for(timeout=30000)
                            pledge = page.evaluate("()=>[...document.querySelectorAll('[role=dialog][data-native-dialog-id=\"164\"] [data-native-control-id]')].map(e=>e.textContent)")
                            assert any(f'I promise to give {NAME}, my' in line for line in pledge) and any(f'{NAME} the ' in line for line in pledge), pledge
                            page.locator('[role=dialog][data-native-dialog-id="164"] [data-native-control-id="1"]').click()
                            adopted = heading
                        elif identity == '163':
                            declined.append(heading)
                            page.locator('[role=dialog] [data-native-control-id="2"]').last.click()
                    page.wait_for_timeout(100)
                assert adopted is not None, 'Original naming dialog was not shown'
                poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
                result = page.evaluate(f"""()=>{{const w={world},rows=w.global66aa04,c=w.global66ab54?.execution,name=p=>p?String.fromCharCode(...p.execution.field3696.slice(0,p.execution.field3696.indexOf(0))):null;
                    return{{area:String.fromCharCode(...w.global66a820.field32a.slice(0,11)),rows,caseSlots:c?[name(c.field3d98.fieldc),name(c.field3da8.fieldc)]:null}};}}""")
                assert result['area'] == 'Family Room' and result['rows'] == 1 and NAME in (result['caseSlots'] or []), result
                heads = page.evaluate("async()=>{const {openBrowserNativePetStorage}=await import('/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).map(f=>{let s='';for(const b of f.bytes)s+=String.fromCharCode(b);return{name:f.name,size:f.bytes.length,encoded:btoa(s)};});}finally{store.close();}}")
                assert [h['name'] for h in heads] == [NAME + '.pet'], [h['name'] for h in heads]
                editor = inspect_with_editor(heads[0]['encoded'])
                breed = adopted.split(' ', 3)[3]  # 'Name Your <sex> <breed>'
                assert editor['name'] == NAME and editor['breedName'] == breed and (chosen is None or breed == 'Alley Cat') and editor['checksum'] is True, editor
                assert not errors, errors
                print(json.dumps({'slotsBeforeAdoptNow': before, 'namingHeadings': dialogs, 'declined': declined, 'result': result,
                                  'durableHead': {'name': heads[0]['name'], 'bytes': heads[0]['size']}, 'editor': editor,
                                  'tick': tick()}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
