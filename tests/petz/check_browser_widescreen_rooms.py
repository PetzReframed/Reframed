"""Exercise stock Family Room wing placement with real pointer and Options input on the source game page."""
import argparse
import base64
import json
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright
from server.petz.import_assets import ASSET_ROOT, load_project_assets
from server.shared.server import PetzHTTPServer, handler_for
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.petz.check_browser_native_options import DIALOG, control, menu, open_general
from tests.petz.native_application_context import native, application_worker


WORLD = """async R=>{
 const {world,manager,heap}=R.owners,s=world.getShlGlobals(),area=world.global66a820;
 const bytes=heap.bytes(s,0x2ac,16),d=new DataView(bytes.buffer,bytes.byteOffset,16);
 const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
 const {isWideRoomSavePosition}=await import('/petz/native-wide-room-recovery.js');
 const items=[];
 for(const actor of manager.actors.slice(0,manager.actorCount)){
  if(!actor)continue;
  const e=actor.execution,table=e.field0,kind=table?.module?.container??'';
  const pet=isNativeBreedVtable(table)&&!(e.field39a8&512);
  if(!pet&&!kind.startsWith('Toyz/'))continue;
  if(e.field3b64!==area&&e.field3c38!==world.global66a338)continue;
  items.push({token:heap.token(actor),kind,petId:pet?e.field3694&65535:null,held:e.field3c38===world.global66a338,
   wingPlacement:isWideRoomSavePosition(actor,area),room:e.field3b64===area,rect:[e.field140,e.field144,e.field148,e.field14c]});
 }
 return {active:!!world.wideRoomActive?.(),bounds:[0,4,8,12].map(i=>d.getInt32(i,true)),
  camera:[s.field2bc,s.field2c0],tick:s.field368,items};
}"""
SCRUFF = """async(R,C,G,id)=>{
 const {world,manager}=R.owners,{createNativePettingContact}=await import('/petz/native-petting-contact.js');
 const actor=manager.actors.slice(0,manager.actorCount).find(a=>a&&(a.execution.field3694&65535)===id&&!(a.execution.field39a8&512));
 if(!actor)return null;
 const s=actor.execution,shell=world.getShlGlobals();
 if(s.field3b64!==world.global66a820||[9,10,13,14,15,16].includes(s.field3d04))return null;
 const contact=createNativePettingContact(actor,world),ball=contact.getModelBall(2);
 const left=Math.max(-shell.field2bc,s.field140),right=Math.min(shell.field290-shell.field2bc,s.field148);
 let longest=0,best=null;
 for(let y=Math.max(0,s.field144);y<Math.min(shell.field294,s.field14c);y+=2){
  let run=0;
  for(let x=left;x<right;x+=2){
   const isScruff=contact.pickCartesianBall(s.field3080,{x:s.field140,y:s.field144},{x,y})===ball;
   run=isScruff?run+1:0;
   if(run>longest){longest=run;best=[x-run+1+shell.field2bc,y+shell.field2c0];}
  }
 }
 return best;
}"""
LIGHTING = """(R,C,G,token)=>{
 const {world,heap,manager}=R.owners,area=world.global66a820,mode=area.field6a4;
 const bitmap=heap.readPointer(area,[0x698,0x69c,0x6a0,0x69c][mode]);
 const text=heap.bytes(area,[0x6aa,0x7ae,0x8b2,0x7ae][mode],260);
 const path=String.fromCharCode(...text.slice(0,text.indexOf(0)));
 const wide=world.wideRoomBackground?.(),actor=manager.actors.slice(0,manager.actorCount).find(a=>a&&heap.token(a)===token);
 const toy=actor?.execution;
 let hash=2166136261;
 if(wide){const pixels=heap.bytes(wide.field94);
  for(let y=3;y<1080;y+=29)for(let x=3;x<1920;x+=23){
   if(y<768&&x>=448&&x<1472)continue;
   const i=(1079-y)*wide.field1c+x*3;
   for(let c=0;c<3;c++)hash=Math.imul(hash^pixels[i+c],16777619);
  }
 }
 return {path,bitmap:bitmap?heap.token(bitmap):null,area:heap.token(area),wide:wide?heap.token(wide):null,
   wings:hash>>>0,mode,toyX:toy&&toy.field3b64===area&&toy.field3c38!==world.global66a338?(toy.field140+toy.field148)/2:null};
}"""
CENTER = """R=>{
 const {world:w,heap:h}=R.owners,wide=w.wideRoomBackground(),native=h.readPointer(w.global668e30,4);
 const field=(s,k)=>new DataView(h.bytes(s,k,4).slice().buffer).getInt32(0,true);
 const bytes=s=>h.bytes(h.readPointer(s,0x94)),src=bytes(native),dst=bytes(wide);
 const shape=[field(wide,20),field(wide,24),field(native,20),field(native,24)];
 if(String(shape)!=='1920,1080,1024,768')throw Error('Unexpected wide/source shape '+shape);
 const stride=field(native,28),wideStride=field(wide,28);
 for(let y=0;y<768;y++){
  const i=(767-y)*stride,j=(1079-y)*wideStride+448*3;
  for(let n=0;n<1024*3;n++)if(src[i+n]!==dst[j+n])return {x:Math.floor(n/3),y,expected:src[i+n],actual:dst[j+n]};
 }
 return null;
}"""
CLIENT = '[data-petz-main-window] [data-desktop-client]'


def center(row):
    l, t, r, b = row['rect']
    return (l+r)//2, (t+b)//2


def run(browser, origin, runtime, out, pet, compare=False):
    viewport = {'width':2048,'height':1200} if compare else {'width':1600,'height':1000}
    context = browser.new_context(viewport=viewport, device_scale_factor=1)
    page = context.new_page()
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    report = {'runtime': runtime, 'placements': []}
    try:
        if pet is not None:
            # Write the fixture before navigation starts the native roster scan. All saves belong to this fresh context.
            page.goto(origin + '/api/runtime-config')
            saved = page.evaluate("""async ([name,encoded])=>{
              const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js');
              const store=await openBrowserNativePetStorage();
              try{
                const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
                const stamp=Math.floor(Date.now()/1000);
                const head=await store.commit({name,bytes,stat:{ctime:stamp,mtime:stamp},expectedId:null});
                return (await store.loadFiles()).some(file=>file.name===name&&file.id===head.id&&file.bytes.length===bytes.length);
              }finally{store.close();}
            }""", [pet.name, base64.b64encode(pet.read_bytes()).decode('ascii')])
            assert saved, 'Native pet storage did not reopen the committed fixture'
            print(runtime, 'seeded fixture cat', flush=True)
        page.goto(origin + '/petz/' + ('?runtime=main' if runtime == 'main' else ''))
        page.evaluate("async()=>{window.entryModule=await import(document.querySelector('script[type=module][src]').src)}")
        def poll(expression, arg=None, timeout=45):
            until = time.monotonic() + min(timeout, 120)
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors:
                    raise AssertionError({'error': state['error'], 'page': errors})
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    notice.first.get_by_role('button').first.click()
                if state['phase'] == 'awaiting-audio':
                    page.mouse.click(8, 8)
                if state['phase'] is not None and page.evaluate(expression, arg):
                    return
                page.wait_for_timeout(60)
            raise AssertionError({'timeout': expression, 'state': state})

        def tick():
            return page.evaluate(SNAPSHOT)['tick']

        def ticks(count):
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick()+count)

        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20}", timeout=120)
        assert ('worker' if application_worker(page) else 'main') == runtime
        print(runtime, 'started', flush=True)
        if native(page, AREA) != 'Family Room':
            travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
        print(runtime, 'Family Room', flush=True)

        def wait_mode(enabled):
            poll("yes=>!!document.querySelector('[data-wide-room=true]')===yes", enabled)
            state = native(page, WORLD)
            assert state['active'] == enabled, state
            if enabled:
                expected = page.evaluate('''()=>{
                  const view=document.querySelector('[data-game-view]').getBoundingClientRect();
                  const client=document.querySelector('[data-petz-main-window] [data-desktop-client]');
                  const box=client.getBoundingClientRect(),sx=client.clientWidth/box.width,sy=client.clientHeight/box.height;
                  return [Math.round((Math.max(view.left,box.left)-box.left)*sx)-448,0,
                    Math.round((Math.min(view.right,box.right)-box.left)*sx)-448,
                    Math.floor((Math.min(view.bottom,box.bottom)-box.top)*sy+0.001)];
                }''')
                for _ in range(20):
                    if state['bounds'] == expected:
                        break
                    ticks(1)
                    state = native(page, WORLD)
                assert state['bounds'] == expected and state['camera'] == [448, 0], (state, expected)
            else:
                assert state['bounds'][0] == 0 and state['bounds'][2] <= 1024, state
            return state

        def toggle(enabled):
            open_general(page)
            checkbox = page.locator(DIALOG).get_by_role('checkbox', name='Widescreen Playrooms', exact=True)
            assert checkbox.is_checked() != enabled
            checkbox.click()
            control(page, 1).click()
            page.locator(DIALOG).wait_for(state='hidden')
            return wait_mode(enabled)

        def point(x, y, state):
            # The visible client lives in the page even when the simulation lives in a worker.
            frame = page.locator(CLIENT).evaluate("""e=>{const b=e.getBoundingClientRect();
              return [b.left,b.top,b.width/e.clientWidth,b.height/e.clientHeight]}""")
            return (frame[0]+(x+state['camera'][0])*frame[2],
                    frame[1]+(y+state['camera'][1])*frame[3])

        def actor(token):
            return next((a for a in native(page, WORLD)['items'] if a['token'] == token), None)

        def grab_pet(row):
            # Resolve the DOM transform before sampling the moving pet. The native picker returns
            # a point inside its broadest visible scruff span in that exact pose and camera revision.
            frame = page.locator(CLIENT).evaluate("""e=>{const b=e.getBoundingClientRect();
              return [b.left,b.top,b.width/e.clientWidth,b.height/e.clientHeight]}""")
            until = time.monotonic()+45
            while time.monotonic()<until:
                pos = native(page, SCRUFF, row['petId'])
                if pos is not None:
                    page.mouse.move(frame[0]+pos[0]*frame[2], frame[1]+pos[1]*frame[3])
                    page.mouse.down(button='right')
                    ticks(2)
                    held = actor(row['token'])
                    if held and held['held']:
                        return True
                    page.mouse.up(button='right')
                ticks(1)
            return False

        def grab(row):
            for fx, fy in ((.5,.5),(.35,.6),(.65,.6),(.5,.75),(.5,.3)):
                state = native(page, WORLD)
                current = next((a for a in state['items'] if a['token'] == row['token']), None)
                if current is None:
                    return False
                l,t,r,b = current['rect']
                pos = (l+(r-l)*fx, t+(b-t)*fy)
                page.mouse.move(*point(*pos, state))
                page.mouse.down()
                ticks(3)
                held = actor(row['token'])
                if held and held['held']:
                    return True
                page.mouse.up()
                ticks(2)
            return False

        def drop(row, x, button, depth=620):
            wanted = 'bottom' if depth >= 768 else 'left' if x < 0 else 'right'
            for y in (depth-20, depth):
                page.mouse.move(*point(x, y, native(page, WORLD)), steps=10)
                ticks(4)
            held = actor(row['token'])
            assert held and held['held'], {'stage': 'drag', 'wing': wanted, 'actor': held}
            page.mouse.up(button=button)
            ticks(8)
            dropped = actor(row['token'])
            assert dropped and dropped['room'] and not dropped['held'], {'stage':'drop', 'wing':wanted,'actor':dropped}
            dx, dy = center(dropped)
            region = {'left':-448 <= dx < 0, 'right':1024 <= dx < 1472, 'bottom':0 <= dx < 1024 and 768 <= dy < 1080}
            assert region[wanted] and 0 <= dy < 1080, {'region':wanted,'center':[dx,dy],'actor':dropped}
            report['placements'].append({'wing': wanted, 'button':button, 'held':held, 'released':dropped})
            page.screenshot(path=str(out/f'{runtime}-{button}-{wanted}.png'))
            print(runtime, button, wanted, [dx,dy], flush=True)

        def admit_pet():
            from tests.petz.built_pets import names
            from tests.petz.native_case_admission_browser import CAT_ID, WAITING
            from tests.petz.check_browser_native_scene_soak import CASE_SLOT
            toggle(False)
            pet_id = native(page, CAT_ID, names()['maleCat'])
            assert isinstance(pet_id, int), 'Imported cat missing from the native roster'
            until = time.monotonic() + 60
            while not (waiting := native(page, WAITING, pet_id))['out']:
                if time.monotonic() >= until:
                    raise AssertionError({'petAdmission': waiting})
                if not waiting['present'] and (slot := native(page, CASE_SLOT)):
                    page.mouse.move(slot['x'], slot['y'])
                    page.mouse.down()
                    ticks(2)
                    page.mouse.up()
                    command = page.locator(f'[data-native-popup=true] [data-command-id="{pet_id}"]')
                    command.wait_for(state='visible')
                    if command.is_enabled():
                        command.click()
                    else:
                        page.keyboard.press('Escape')
                ticks(3)
            state = toggle(True)
            return next(a for a in state['items'] if a['petId'] == pet_id)

        state = wait_mode(True)
        if compare:
            from tests.petz.widescreen_scale_browser import compare_scale
            assert native(page,CENTER) is None,'Native room centre differs from the original'
            named = admit_pet() if pet else None
            compare_scale(page, runtime, out, ticks, toggle, grab_pet, named, report)
            travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Kitchen')
            wait_mode(True)
            ticks(16)
            page.mouse.move(5, 5)
            room=page.locator(CLIENT).bounding_box()
            assert abs(room['width']-1920)<.01 and abs(room['height']-1080)<.01,room
            page.screenshot(path=str(out/f'{runtime}-kitchen-widescreen.png'),clip=room)
            assert not errors, errors
            return report
        candidates = [a for a in state['items'] if a['room'] and not a['held'] and a['kind'].startswith('Toyz/')]
        candidates.sort(key=lambda a: 'Pillow' not in a['kind'])
        toy = next((a for a in candidates if grab(a)), None)
        assert toy, {'stage':'pick up free toy','candidates':candidates}
        drop(toy, -220, 'left')
        assert grab(toy), {'stage':'retrieve toy from left wing','actor':actor(toy['token'])}
        drop(toy, 490, 'left', depth=940)
        assert grab(toy), {'stage':'retrieve toy from bottom','actor':actor(toy['token'])}
        drop(toy, 1250, 'left')
        toggle(False)
        recovered = actor(toy['token'])
        report['classic'] = recovered
        assert recovered and 0 <= center(recovered)[0] < 1024, recovered
        toggle(True)
        restored = actor(toy['token'])
        report['restored'] = restored
        assert restored and 1024 <= center(restored)[0] < 1472, restored

        def lighting():
            return native(page, LIGHTING, toy['token'])

        def expected_wings(key):
            # Decode the shipped strips independently of the live scene, then sample the same BGR pixels as LIGHTING.
            return page.evaluate("""async key=>{
              const {decodeIntroPicture}=await import('/petz/browser-intro-pages.js');
              const url='/content/images/wide-'+key+'.jxl',response=await fetch(url);
              if(!response.ok)throw Error('Expected room extensions: HTTP '+response.status);
              const {width,height,rgba:pixels}=await decodeIntroPicture(await response.blob(),url);
              if(width!==1920||height!==1080)throw Error('Unexpected extension dimensions '+width+'x'+height);
              let hash=2166136261;
              for(let y=3;y<1080;y+=29)for(let x=3;x<1920;x+=23){
                if(y<768&&x>=448&&x<1472)continue;
                const i=(y*1920+x)*4;
                for(const c of [2,1,0])hash=Math.imul(hash^pixels[i+c],16777619);
              }
              return hash>>>0;
            }""", key)

        wing_hashes = {key: expected_wings(key) for key in ('familyroom','familyroomn','familyroomr')}
        baseline = lighting()
        report['lighting'] = []

        def weather(mode):
            menu(page, '^Cheat Options')
            panel = page.locator('[data-browser-options="cheat"]')
            poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
            panel.get_by_role('tab', name='Rooms', exact=True).click()
            panel.get_by_label('Weather', exact=True).select_option(mode)
            poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
            assert panel.locator('[role=alert]').inner_text() == ''
            panel.get_by_role('button', name='Close window', exact=True).click()
            panel.wait_for(state='detached')

        def light(radio):
            open_general(page)
            control(page, radio).click()
            control(page, 1).click()
            page.locator(DIALOG).wait_for(state='hidden')

        def observe_lighting(key, previous=None, expected=None):
            until = time.monotonic()+45
            while time.monotonic()<until:
                state = lighting()
                assert state['area']==baseline['area'] and state['wide']==baseline['wide'], state
                assert state['toyX'] is not None and 1024 <= state['toyX'] < 1472, state
                changed = previous is None or state['wings'] != previous['wings']
                matches = expected is None or state['wings'] == expected['wings']
                if (state['path'].replace(chr(92), '/').lower().endswith('/'+key+'.bmp') and state['bitmap']
                        and state['wings']==wing_hashes[key] and changed and matches):
                    mismatch=native(page,CENTER)
                    assert mismatch is None,(key,mismatch)
                    report['lighting'].append(state)
                    print(runtime, key, state['bitmap'], state['wings'], flush=True)
                    return state
                page.wait_for_timeout(80)
            raise AssertionError({'expectedLight': key, 'previous': previous, 'observed': state})

        weather('clear')
        light(0x4fb)  # Off holds the native day image.
        day = observe_lighting('familyroom')
        light(0x4fa)  # Always Night.
        night = observe_lighting('familyroomn', previous=day)
        assert night['bitmap'] != day['bitmap'], [day,night]
        light(0x4fb)
        observe_lighting('familyroom', previous=night, expected=day)
        weather('rain')
        rain = observe_lighting('familyroomr', previous=day)
        assert rain['bitmap'] not in (night['bitmap'], day['bitmap']), rain
        weather('clear')
        observe_lighting('familyroom', previous=rain, expected=day)

        if pet is not None:
            named = admit_pet()
            for x,depth in ((-220,620),(1250,620),(490,940)):
                assert grab_pet(named), {'stage':'scruff grab','actor':actor(named['token'])}
                drop(named, x, 'right', depth)
        assert not errors, errors
        return report
    except Exception as failure:
        report['failure'] = str(failure)
        page.screenshot(path=str(out/f'{runtime}-failure.png'), timeout=6000)
        raise
    finally:
        (out/f'{runtime}.json').write_text(json.dumps(report, indent=2))
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=('worker','main','both'), default='worker')
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--with-pet', action='store_true', help='Also import and place a newly built named cat.')
    parser.add_argument('--compare-scale', action='store_true', help='Compare the native 1920 x 1080 room and Classic at one device pixel per game pixel.')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    pet = None
    if args.with_pet:
        from tests.petz.built_pets import build_pets
        pet = build_pets(args.out/'pets', 'maleCat', reuse=True)[0]['file']
    bundle = args.assets_dir/'native-application'
    if not (bundle/'manifest.json').is_file():
        parser.error('--assets-dir must contain native-application/manifest.json')
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=bundle,
                       runtime_config={'hidden':[], 'disabled':[], 'skipPregame':True})
    class Handler(base):
        def log_message(self, *args):
            pass
    server = PetzHTTPServer(('127.0.0.1',0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', headless=True)
            try:
                for runtime in (('worker','main') if args.runtime=='both' else (args.runtime,)):
                    run(browser, f'http://127.0.0.1:{server.server_port}', runtime, args.out, pet, args.compare_scale)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
