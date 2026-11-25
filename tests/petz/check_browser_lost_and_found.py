"""The Adoption Center's Lost and Found board: a runaway still in the roster, taken back.

Its own server on a free port with PETZ_SKIP_PREGAME (a fresh profile starts in the
Adoption Center). The pets are made here through the public UI (the rehoming check's
adoption helper): a first cat is adopted, Cheat Options' Set need raises its neglect to
its own runaway limit while it is out, then a second cat is adopted (Adopt Now puts the
first away, saving it). Back at the Adoption Center the board's refresh runs the game's
runaway test on every roster pet (GetIsRunaway 4db3b0), which records the runaway date.
The board lists a runaway only from the next day on (ENV2150), so the check moves that
recorded date back one day through the engine: the one direct write in this check.
- The small board shows the cat; pressing it opens the large board with its picture.
- Pressing the picture shows the game's question (DoReAdoptPet 40a220): "Do you want to
  re-adopt me? This will be your last chance!", caption "Warning!", Yes and No. No changes
  nothing. Yes sets neglect to half the limit, the history +5bc6c to 1 and clears the date.
- The large board keeps the picture until it is closed (as the original); after closing,
  the small board's refresh drops the cat.
- File > Save Petz, then a reload: the saved cat keeps the new neglect and history, it
  comes out of the Case without the Runaway Petz dialog, and the board stays empty.
The question is asked with the press on the picture still held when it appears, and answered
with a mouse click on No, then on Yes: the message box ends the game window's mouse capture
when it opens (WM_CANCELMODE), so neither click reaches the game under the box (the large
board stays open, no second question appears, no button is left held). It is also asked
with a quick click and answered from the keyboard (Enter on the focused button).
Screenshots go to local/lost-and-found/. --runtime main|worker (default: both)."""
import argparse, json, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.native_manual_save import save_petz
from tests.petz.check_browser_native_options import menu, start as start_anywhere
from tests.petz.check_browser_native_goto import AREA
from tests.petz.check_browser_rehoming import start, adopt, hold, to_adoption_center, ROSTER
from tests.petz.built_pets import names

OUT = Path('local/lost-and-found')
PANEL = '[data-browser-options="cheat"]'
# What the Cheat Options panel holds: its summary and error lines, whether it is busy, and each control's value and state.
CONTROLS = "e=>({summary:[...e.querySelectorAll('p,[role=status]')].map(x=>x.textContent).filter(Boolean).slice(0,4),alert:e.querySelector('[role=alert]')?.textContent??null,busy:e.querySelector('[role=dialog]')?.getAttribute('aria-busy')??null,controls:[...e.querySelectorAll('select,input,button')].map(x=>({label:x.getAttribute('aria-label')??x.textContent.trim().slice(0,30),value:x.value??null,disabled:x.disabled}))})"
PET = """async(R,C,G,name)=>{const [{nativeLoadInfoRows},{nativePetzInfoTraits}]=await Promise.all([import('/petz/native-breed-load-info.js'),import('/petz/native-petz-info-storage.js')]);const w=R.owners.world,h=R.owners.heap,rows=nativeLoadInfoRows(w.global66aa00);
 for(let i=0;i<w.global66aa04;i++){const b=rows[i].field2;if(String.fromCharCode(...b.subarray(0,b.indexOf(0)))!==name)continue;const info=h.readPointer(w.global66aa10,i*16+12),s=h.bytes(info,0x5bc6c,4);
  return{id:rows[i].field0&65535,neglect:nativePetzInfoTraits(info.field9b0.field0)[7].field4,limit:info.field28,history:new DataView(s.buffer,s.byteOffset,4).getInt32(0,true),stamp:[...h.bytes(info,0x5bc70,16)]};}
 return null;}"""
# The ran-away date as GetSystemTime writes it (UTC SYSTEMTIME), one day earlier.
YESTERDAY = """(R,C,G,name)=>{const w=R.owners.world,h=R.owners.heap;for(let i=0;i<w.global66aa04;i++){const b=h.bytes(w.global66aa00,i*0x430+2,256);if(String.fromCharCode(...b.subarray(0,b.indexOf(0)))!==name)continue;
 const info=h.readPointer(w.global66aa10,i*16+12),s=h.bytes(info,0x5bc70,16),v=new DataView(s.buffer,s.byteOffset,16),d=new Date(Date.now()-86400000);
 [d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDay(),d.getUTCDate(),d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds(),d.getUTCMilliseconds()].forEach((x,k)=>v.setUint16(k*2,x,true));return[...s];}}"""
# The SmallPost (Area +c74) and its LargePost: listed pets, open state, and page points of
# their frames (small board frame i; large board frame 0 = the board, i+2 = pet i, moved
# by the LargePost's +3c6c/+3c70), mapped from the game window's client area.
BOARD = """async R=>{const {createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js');const {world,heap,windows}=R.owners,small=world.global66a820.fieldc74.execution,large=small.field3c6c.execution,frames=createNativeFilmstripFrames(world);
 const client=windows.clientElement(world.getShlGlobals().field540),r=client.getBoundingClientRect(),sx=r.width/client.clientWidth,sy=r.height/client.clientHeight;
 const frame=(strip,i,dx=0,dy=0)=>{const q=frames.rectangle(strip,{},i),rect=[q.field0+dx,q.field4+dy,q.field8+dx,q.fieldc+dy];return{rect,x:r.left+(rect[0]+rect[2])/2*sx,y:r.top+(rect[1]+rect[3])/2*sy,corner:{x:r.left+(rect[0]+6)*sx,y:r.top+(rect[1]+6)*sy}};};
 const names=[],count=small.field3c64>>>0;for(let i=0;i<count;i++){const info=heap.readPointer(small.field3c60,i*16+12);for(let k=0;k<world.global66aa04;k++)if(heap.readPointer(world.global66aa10,k*16+12)===info){const b=heap.bytes(world.global66aa00,k*0x430+2,256);names.push(String.fromCharCode(...b.subarray(0,b.indexOf(0))));}}
 return{names,open:!!small.flag3c70,small:Array.from({length:count},(_,i)=>frame(small.field3c24,i)),board:frame(large.field3c24,0,large.field3c6c,large.field3c70),pets:Array.from({length:count},(_,i)=>frame(large.field3c24,i+2,large.field3c6c,large.field3c70))};}"""
WHERE = "R=>{const w=R.owners.world,h=R.owners.heap,scene=[];for(let i=0;i<(w.global66a860|0);i++){const p=h.readPointer(w.global66a85c,i*4);if(p)scene.push(p.execution.field3694&65535);}return scene;}"
QUESTION = 'dialog[role=alertdialog][open]'
HELD = "R=>{const a=R.owners.application;return{captured:R.owners.clientInput.diagnostics().captured,buttons:[a.flag2c&255,a.flag2d&255]};}"


def serve():
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'fps': 20})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f'http://127.0.0.1:{server.server_port}'


def run(browser, origin, runtime):
    OUT.mkdir(parents=True, exist_ok=True)
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    result = {'runtime': runtime}
    # The names of the two cats the check adopts, by role (tests/petz/test-pets.js ADOPTION_NAMES).
    first, second = names()['adopted'], names()['secondAdopted']
    shot = lambda name: page.screenshot(path=str(OUT / f'{runtime}-{name}.png'))
    try:
        page, errors, poll, tick = start(context, origin, runtime)
        assert ('worker' if application_worker(page) else 'main') == runtime
        wait = lambda n=20: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        adopt(page, poll, tick, 'Calico', first, 'Owner Alpha')
        first_state = native(page, PET, first)

        # Set need: neglect (biorhythm 7) to the cat's own runaway limit while it is out.
        panel = page.locator(PANEL)
        settled = lambda: poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        menu(page, '^Cheat Options'); panel.wait_for(state='visible', timeout=60000); settled()
        select = panel.get_by_label('Pet', exact=True)
        select.select_option(next(o['value'] for o in select.evaluate("e=>[...e.options].map(o=>({value:o.value,text:o.textContent}))") if o['text'] == first))
        panel.get_by_label('Need', exact=True).select_option('7'); panel.get_by_label('Need value (0–100)', exact=True).fill(str(first_state['limit']))
        # The button follows the panel's last snapshot (the game ready, the chosen pet out in the room) and the typed
        # value (enabled in browser-options-panels.js, run on a change, an input and around an action). Nothing
        # enables it later, so a click that times out reports what the panel holds instead of waiting longer.
        try: panel.get_by_role('button', name='Set need', exact=True).click()
        except Exception as error: raise AssertionError({'setNeed': panel.evaluate(CONTROLS), 'pet': first_state}) from error
        settled()
        assert panel.locator('[role=alert]').inner_text() == ''
        panel.get_by_role('button', name='Close window', exact=True).last.click(); panel.wait_for(state='detached')
        wait()

        to_adoption_center(page, poll, tick)
        adopt(page, poll, tick, 'Siamese', second, 'Owner Alpha')  # puts the first cat away
        away = native(page, PET, first)
        assert away['id'] not in native(page, WHERE) and away['neglect'] == first_state['limit'] and away['history'] == 0, away
        to_adoption_center(page, poll, tick)
        wait(30)
        recorded = native(page, PET, first)
        assert recorded['stamp'] != [0] * 16, 'the board refresh ran the runaway test and recorded the date (already while the cat was out)'
        assert native(page, BOARD)['names'] == [], 'not on the board the same day'
        result['recorded'] = recorded['stamp']
        result['yesterday'] = native(page, YESTERDAY, first)
        for _ in range(200):
            wait(5)
            if native(page, BOARD)['names']: break
        board = native(page, BOARD)
        assert board['names'] == [first] and not board['open'], board
        shot('board-before')

        hold(page, poll, tick, board['small'][0], False); wait(5)
        board = native(page, BOARD)
        assert board['open'], board
        shot('large-board')
        result['board'] = {k: board[k] for k in ('names', 'open')} | {'small': board['small'][0]['rect'], 'large': board['board']['rect'], 'pet': board['pets'][0]['rect']}

        question = page.locator(QUESTION)

        def ask(held=False):
            pet = native(page, BOARD)['pets'][0]
            if held: page.mouse.move(pet['x'], pet['y']); page.mouse.down()
            else: page.mouse.click(pet['x'], pet['y'])
            try:
                poll(f"()=>document.querySelector('{QUESTION}')!==null", timeout=60)
            except (RuntimeError, AssertionError):
                page.wait_for_timeout(1000); shot('failure'); print(json.dumps(native(page, BOARD))); raise
            if held: page.mouse.up()
            return question.inner_text()

        def answer(name, mouse=False):
            if mouse: question.get_by_role('button', name=name).click()
            else: question.get_by_role('button', name=name).focus(); page.keyboard.press('Enter')
            question.wait_for(state='detached'); wait(10)
            # Nothing of the answer reached the game: no new question, no capture, no held button.
            assert question.count() == 0 and native(page, HELD) == {'captured': False, 'buttons': [0, 0]}, (name, native(page, HELD))

        text = ask(held=True)
        result['question'] = text
        assert 'Do you want to re-adopt me? This will be your last chance!' in text and 'Warning!' in text, text
        shot('question')
        answer('No', mouse=True)
        assert native(page, BOARD)['open'], 'the large board stays open after No'
        assert native(page, PET, first) == recorded | {'stamp': result['yesterday']}, 'No changes nothing'
        ask(); answer('No')
        assert native(page, BOARD)['open'] and native(page, PET, first) == recorded | {'stamp': result['yesterday']}, 'No from the keyboard changes nothing'
        ask(held=True); answer('Yes', mouse=True)
        back = native(page, PET, first)
        assert back['neglect'] == first_state['limit'] // 2 and back['history'] == 1 and back['stamp'] == [0] * 16 and back['limit'] == first_state['limit'], back
        result['readopted'] = back
        board = native(page, BOARD)
        assert board['open'] and board['names'] == [first], 'the open large board keeps the picture'
        shot('after-yes')

        # Close the large board (a press on it away from the pictures): the refresh drops the cat.
        hold(page, poll, tick, board['board']['corner'], False); wait(30)
        board = native(page, BOARD)
        assert not board['open'] and board['names'] == [], board
        shot('board-after')

        save_petz(page)
        poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>!e.hidden&&/^Saved 2 pets/.test(e.textContent))")
        page.close(); errors.clear()
        page, errors, poll, tick = start_anywhere(context, origin, runtime)
        wait = lambda n=20: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
        assert sorted(native(page, ROSTER)) == [first, second], native(page, ROSTER)
        result['reloadArea'] = native(page, AREA)
        wait(30)
        reloaded = native(page, PET, first)
        assert reloaded['neglect'] == back['neglect'] and reloaded['history'] == 1 and reloaded['stamp'] == [0] * 16, reloaded
        admit_native_case_pet(page, poll, reloaded['id'])
        assert page.locator('[role=dialog][data-native-dialog-id="180"]').count() == 0 and reloaded['id'] in native(page, WHERE)
        assert sorted(native(page, ROSTER)) == [first, second]
        if result['reloadArea'] != 'Adoption Center': to_adoption_center(page, poll, tick)
        wait(30)
        assert native(page, BOARD)['names'] == []
        shot('reload-board')
        assert not errors, errors
        result['reload'] = reloaded
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(); parser.add_argument('--runtime', choices=['main', 'worker', 'both'], default='both'); args = parser.parse_args()
    server, origin = serve()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for runtime in (['main', 'worker'] if args.runtime == 'both' else [args.runtime]):
                    print(json.dumps(run(browser, origin, runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()


if __name__ == '__main__':
    main()
