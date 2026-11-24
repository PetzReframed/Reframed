"""Public Salon outer-column clothing and settled overlapping Case controls.

Fresh profile; the built test male dog imported, no native state/clock/RNG writes.
Run separately for main and worker. A moving handle is a setup failure, never
evidence that a different object incorrectly captured the pointer.
"""
import argparse
import hashlib
import json
import threading
import time
import traceback
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import PetzHTTPServer, handler_for
from tests.petz.check_browser_native_scene_soak import Session, build_session_pets
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_goto import AREA

ROOT = Path(__file__).resolve().parents[2]
STATE = r'''async R=>{const{world:w,heap:h,manager:m}=R.owners,c=w.global66ab98,s=c.execution,k=w.global66ab54,ks=k.execution;
 const{createNativeFilmstripFrames}=await import('/petz/native-filmstrip-frames.js'),{nativeLoadInfoRows}=await import('/petz/native-breed-load-info.js');const frames=createNativeFilmstripFrames(w),text=b=>String.fromCharCode(...b).split('\0')[0],rect=r=>[r.field0,r.field4,r.field8,r.fieldc];
 const tok=x=>x?h.token(x):null,actor=x=>!x?null:{token:tok(x),isCase:x===k,isCloset:x===c,module:x.execution?.field0?.module?.container??null,table:x.execution?.field0?.address??null};
 const vectorBytes=p=>{const b=h.bytes(h.owner(p)),off=h.bytes(p).byteOffset-b.byteOffset;return new DataView(b.buffer,b.byteOffset+off,b.length-off);},cells=vectorBytes(s.field3d00.field0),thumbs=s.field3cbc.field0;
 const rows=nativeLoadInfoRows(s.field3ca4.field0),items=[];
 for(let n=0;n<s.field3d00.field4;n++){const cell=[0,4,8,12].map(o=>cells.getInt32(n*16+o,true)),index=s.field3cf4*s.field3ccc+n;if(index<0||index>=s.field3ca4.field4)continue;const base=h.owner(thumbs),offset=h.bytes(thumbs).byteOffset-h.bytes(base).byteOffset,strip=h.readPointer(base,offset+index*4);if(!strip||!strip.fieldc)continue;const frame=((frames.find(strip,'AwayA')<<16)>>16)+n%s.field3cf4,b=rect(frames.rectangle(strip,{},frame)),width=b[2]-b[0],height=b[3]-b[1],x=Math.trunc((cell[0]+cell[2])/2),y=cell[3]-10;items.push({cell:n,index,path:text(rows[index].field202),rect:cell,draw:[x-Math.trunc(width/2),y-height,x-Math.trunc(width/2)+width,y],cooldown:vectorBytes(s.field3d0c.field0).getInt32(n*4,true)});}
 const all=m.actors.slice(0,m.actorCount).filter(Boolean);return{tick:R.snapshot().tick,pointer:[w.getShlGlobals().field2f8,w.getShlGlobals().field2fc],scene:text(w.global66a820.field32a),picked:actor(w.global66a0a4),held:actor(w.global66a094),closet:{inputEnabled:s.flag3667,rect:[s.field140,s.field144,s.field148,s.field14c],inv:rect(s.field3cd0),clip:rect(s.field3ce0),scroll:s.field3ccc,dirty:s.flag3bcc,buttons:[rect(s.field3c60),rect(s.field3c70)],items},case:{inputEnabled:ks.flag3667,size:ks.field3c60,rect:[ks.field140,ks.field144,ks.field148,ks.field14c],handle:[ks.field3bb0,ks.field3bb4,ks.field3bb8,ks.field3bbc],held:ks.field3c38===w.global66a338},toys:all.filter(a=>a.execution.field0?.module?.container?.match(/Sponge|Towel/)).map(a=>({token:tok(a),module:a.execution.field0.module.container,host:tok(a.execution.field3b64),id:a.execution.field3694&65535,canonical:a===w.global66a820.fieldc6c||a===w.global66a820.fieldc70})),heldActors:all.filter(a=>a.execution.field3c38===w.global66a338).map(actor)};}'''


def enter_salon(session):
    # The closet's catalog is only materialized after visiting Salon.
    if native(session.page, AREA) != 'Salon':
        session.go('Salon')


def inside(point, rect):
    return rect[0] <= point[0] < rect[2] and rect[1] <= point[1] < rect[3]


def centre(rect):
    return ((rect[0] + rect[2]) // 2, (rect[1] + rect[3]) // 2)


def check_closed(closed):
    assert closed['state'] == 'closed', closed
    for group in ('stack', 'heap', 'audio', 'watchers', 'windows', 'display', 'graphics'):
        assert all(value == 0 for value in closed[group].values()), (group, closed)
    assert closed['mixers'] == 0, closed
    assert all(value == 0 for value in closed['messages'].values()), closed
    assert closed['input']['windows'] == 0 and not closed['input']['captured'], closed
    assert closed['input']['disposed'], closed  # active is a disposed non-owner bit.


def module_path(path):
    return path.replace('\\', '/').lstrip('/').removeprefix('Resource/')


def run(browser, origin, runtime, out, result, pet):
    # pet: the file name of the built male dog, which the session imports.
    session = None

    def save(stage, **values):
        result['stages'].append({'stage': stage, **values})
        (out / 'evidence.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
        print(stage, flush=True)

    def state():
        session.check()
        return native(session.page, STATE)

    def stable_case(label):
        started = state(); previous = started; since = started['tick']; wall = time.monotonic()
        while True:
            session.wait(2)
            current = state()
            assert current['tick'] - started['tick'] <= 300 and time.monotonic() - wall <= 30, 'Case did not settle within fixed budget'
            if current['case']['rect'] != previous['case']['rect']:
                since = current['tick']
            previous = current
            if current['tick'] - since >= 20:
                assert not current['held'], current
                save(label, state=current, stableUpdates=current['tick'] - since)
                return current

    def pick_case(label, overlap=False):
        current = stable_case(label + '-stable')
        point = centre(current['case']['handle'])
        session.move(*point, ticks=1)
        before = state()
        save(label + '-before-press', point=point, state=before)
        assert before['case']['rect'] == current['case']['rect'], 'Case moved after stable targeting'
        assert inside(before['pointer'], before['case']['handle']), before
        if overlap:
            assert inside(before['pointer'], before['closet']['rect']), before
        session.page.mouse.down(); session.wait(2)
        after = state(); save(label + '-pressed', state=after)
        assert after['held'] and after['held']['isCase'] and after['case']['held'], after
        return after

    def controls(label):
        enter_salon(session)
        session.rest(); session.wait(15)
        first = state(); save(label + '-entry', state=first)
        assert session.runtime == runtime and first['scene'] == 'Salon'
        scroll = first['closet']['scroll']
        for cell in (0, 1, 2, 12, 13, 14):
            current = state()
            item = next(row for row in current['closet']['items'] if row['cell'] == cell)
            point = centre(item['draw'])
            assert inside(point, current['closet']['clip']), item
            assert current['closet']['scroll'] == scroll and item['cooldown'] == 0, item
            session.move(*point, ticks=1)
            before = state(); save(label + '-clothing-before', cell=cell, point=point, item=item, state=before)
            assert inside(before['pointer'], item['draw']) and not before['held'], before
            session.page.mouse.down(); session.wait(2)
            held = state(); save(label + '-clothing-held', cell=cell, state=held)
            assert held['held'] and held['held']['module'] == module_path(item['path']), held
            token = held['held']['token']
            session.move(480, 550, steps=6, ticks=2)
            session.page.mouse.up(); session.wait(3)
            dropped = state(); save(label + '-clothing-dropped', cell=cell, token=token, state=dropped)
            assert not dropped['held'] and not dropped['heldActors'], dropped
            assert dropped['closet']['scroll'] == scroll, 'No scrolling is permitted before the six picks'
        original = pick_case(label + '-case-initial')
        session.move(820, 291, steps=12, ticks=3)
        moved = state(); save(label + '-case-dragged', state=moved)
        assert moved['held'] and moved['held']['isCase'] and moved['case']['rect'] != original['case']['rect'], moved
        session.page.mouse.up()
        overlap = pick_case(label + '-case-overlap', overlap=True)
        session.page.screenshot(path=str(out / (label + '-overlap-held.png')))
        session.move(300, 500, steps=8, ticks=3)
        moved = state(); save(label + '-case-moved-away', state=moved)
        assert moved['held'] and moved['held']['isCase'] and moved['case']['rect'] != overlap['case']['rect'], moved
        session.page.mouse.up(); stable_case(label + '-case-final')

    try:
        session = Session.__new__(Session)
        session.__init__(browser, origin, runtime, [pet], print)
        controls('initial')
        try:
            result['closedInitial'] = close_game(session.page, session.poll)
        finally:
            result['initialCloseSnapshot'] = session.page.evaluate('entryModule.applicationSession.snapshot()')
            save('initial-close', snapshot=result['initialCloseSnapshot'])
        check_closed(result['closedInitial'])
        session.page.reload()
        session.page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        session.page.get_by_role('button', name='Run', exact=True).click()
        deadline = time.monotonic() + 120
        while True:
            snapshot = session.check()
            if snapshot['phase'] == 'playing' and snapshot['tick'] >= 20:
                break
            assert time.monotonic() < deadline, 'Reload startup timeout'
            for control in ('10001', '10002'):
                button = session.page.locator('[role=dialog]').last.locator(f'[data-native-control-id="{control}"]')
                if button.count() and button.is_visible() and button.is_enabled():
                    button.click(); break
            session.page.wait_for_timeout(100)
        session.runtime = 'worker' if application_worker(session.page) else 'main'
        controls('reloaded')
        result['status'] = 'passed'
    except BaseException as error:
        result.update(status='failed', error=repr(error), traceback=traceback.format_exc())
    finally:
        if session is not None:
            try:
                session.page.mouse.up()
                if session.page.evaluate('entryModule.applicationSession.snapshot().phase') != 'closed':
                    try:
                        result['closedFinal'] = close_game(session.page, session.poll)
                    finally:
                        result['closeSnapshot'] = session.page.evaluate('entryModule.applicationSession.snapshot()')
                    check_closed(result['closedFinal'])
            except BaseException as error:
                result.update(status='failed', closeError=repr(error))
            result['errors'] = session.errors
            if session.errors:
                result['status'] = 'failed'
            session.close()
        save('terminal', status=result['status'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=('main', 'worker'), default='worker')
    parser.add_argument('--evidence-prefix', required=True)
    args = parser.parse_args()
    out = ROOT / args.evidence_prefix; out.mkdir(parents=True, exist_ok=False)
    # Include shared Python helpers, served JS/WASM, published bundle and fonts.
    paths = sorted(set(p for directory in ('web', 'server', 'tests', 'resources/petz') for p in (ROOT / directory).rglob('*') if p.is_file() and '__pycache__' not in p.parts and (directory == 'assets' or p.suffix in ('.py', '.js', '.wasm'))))
    dog = build_session_pets(['maleDog'], out / 'pets')[0]['file']; paths += [dog]  # the male dog is built for the run and imported from here
    def hashes():
        values = {}
        for path in paths:
            with path.open('rb') as stream:
                values[str(path)] = hashlib.file_digest(stream, 'sha256').hexdigest()
        return values
    proof = {'before': hashes()}; result = {'status': 'running', 'runtime': args.runtime, 'stages': []}
    (out / 'provenance.json').write_text(json.dumps(proof, indent=2), encoding='utf-8')
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})
    class Handler(base):
        def log_message(self, *_args):
            pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, result, dog.name)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()
        proof['after'] = hashes()
        proof['changedSource'] = [key for key, value in proof['before'].items() if proof['after'].get(key) != value]
        if proof['changedSource']:
            result.update(status='failed', sourceError=proof['changedSource'])
        (out / 'provenance.json').write_text(json.dumps(proof, indent=2), encoding='utf-8')
        (out / 'evidence.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    assert result['status'] == 'passed', result.get('error', result)


if __name__ == '__main__':
    main()
