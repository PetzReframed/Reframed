"""Travel to a scene module's Area through Go To on the production page, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. The check presses
the Adoption Center's Go To button and chooses the scene's row (WM_COMMAND
0x2b5c+n for home scenes, 0x2cec+n for travel scenes -> 4046b0 ->
SetAreaByMenuText 409900 -> 4ceb10). It requires the scene to become current
and to keep updating, reports the scene objects InitTempAlpo built, then
returns to the Family Room through the Case's Go To button (Sprite_Case
4e17a0 button 3).

--with-pet imports the saved test male cat (a read-only copy of the installed
file), starts through the original Intro, admits it into the Family Room from
the Case and travels with it. A home scene's +40 answers true (4cfdb0), so
RealGoToArea's MovePetz (+84) must move the cat into the scene, and MovePetz in
the Family Room must bring it back.

--host (Arabia) sets the documented test hook world.acceptNativeHostCharacterRolls,
which accepts CreateHostCharacter's (4b0e20) two 85 draws (the draws are still
made). It requires a host made by MakeHostCharacter (+138) at Area +c6c, dressed
from its scene LnZ: every worn row bound to its Ballz, flat rows masked and
textured from the garment, and the host drawn in the scene. Leaving the scene
must run KillHostCharacter (+13c): the link is cleared and the host is marked
for deletion.

--toy (Arabia) sets the documented test hook world.forceNativeArabiaThemedToy,
which makes InitTempAlpo (10001aa0) load the named themed toy (its CRT draw is
still made) and requires that module's toy in the scene.

--assets-dir selects another imported asset bundle (with its own
native-application packets). The page runs in its default worker runtime;
--runtime main pins the main-thread runtime."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets, ASSET_ROOT
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native
from tests.native_case_admission_browser import admit_native_case_pet
from tests.check_browser_native_goto import SAVED_PET, PET, AREA, SNAPSHOT, ROWS, travel

# Kitchen: five Sprite_Cabn at +c6c, the sink at +c80, windows +c84/+c88, handles +c8c/+c90.
OBJECTS = {'Kitchen': [0xc6c, 0xc70, 0xc74, 0xc78, 0xc7c, 0xc80, 0xc84, 0xc88, 0xc8c, 0xc90],
           # Arabia: the four Sprite_StaticVaseLid made by RealGoToArea (100012e0).
           'Arabia': [0xc88, 0xc8c, 0xc90, 0xc94],
           # Back Yard InitTempAlpo (100030f0): the three Sprite_BackyardProp leaves (+c70..+c78).
           # The blinds (Sprite_Prop, +c6c) wait in the Crib until RunUpdate starts them.
           'Back Yard': [0xc70, 0xc74, 0xc78]}
# The host XTSmartPtr of each host scene (Arabia +c6c, Back Yard +cb8).
HOST_LINKS = {'Arabia': 0xc6c, 'Back Yard': 0xcb8}
# Back Yard: the blinds, the DistantDog Sprite_Util (+cb0) and the registered GoalDistantDogBarking (0x4e91).
BACK_YARD = """async R=>{const {getNativeGoalRegistry}=await import('/native-behavior-registry.js');const w=R.owners.world,area=w.global66a820,b=area.fieldc6c,u=area.fieldcb0,name=a=>{const x=a.execution.field3696;let s='';for(const c of x){if(!c)break;s+=String.fromCharCode(c);}return s;};
 const reg=getNativeGoalRegistry(w);let goal=null;if(reg)for(let i=0;i<reg.field4;i++){const g=reg.field0[i];if(g&&(g.field28&65535)===0x4e91)goal={index:i,library:g.field24};}
 return{blinds:b?{inScene:b.execution.field3b64===area,host:b.execution.field3b64?.field32a?String.fromCharCode(...b.execution.field3b64.field32a.subarray(0,b.execution.field3b64.field32a.indexOf(0))):null}:null,util:u?{name:name(u),adjective0:u.execution.field3ac4}:null,goal};}"""
# Arabia InitTempAlpo (10001aa0): the themed toy held by the +c98 link.
TOY = """R=>{const area=R.owners.world.global66a820,t=area.fieldc98?.fieldc;return t?{host:t.execution.field3b64===area,id:t.execution.field3694&65535,module:t.execution.field0?.module?.container??null}:null;}"""
# The host (Area +c6c link), its worn clothing rows (428b80 binds +c8; flat
# 4275a0 masks each part's ball and points it at the garment's textures) and
# whether it is current and on screen.
HOST = """async(R,C,G,link)=>{
 const {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView,nativeLnzClothingPointerView}=await import('/native-lnz-clothing-construction.js');
 const w=R.owners.world,area=w.global66a820,p=area['field'+link.toString(16)]?.fieldc;if(!p)return null;G.nativeSceneHost=p;
 const s=p.execution,ballz=s.field3080,root=ballz.fieldc.field184,c=nativeLnzClothingAllocationView(root.field3218),k=createNativeLnzClothingConstruction(w),textures=nativeLnzClothingPointerView(ballz.field10dc),flat=[],added=[];
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 for(let i=0;i<c.field4;i++){const r=k.vectorEntry(c,0,'flat',i),balls=[];
  for(let j=0;j<r.fielde4;j++){const ball=k.vectorEntry(r,0xe0,'part',j).field0,t=root.field8dc[ball].field0;
   balls.push({ball,mask:c.field18[ball],garment:t>=r.fieldcc&&t<r.fieldcc+r.fieldd4,texture:textures[ball]!==null&&textures[ball]!==0});}
  flat.push({bound:r.fieldc8===ballz,textures:r.fieldd4,file:text(r.field8),balls});}
 for(let i=0;i<c.field10;i++){const r=k.vectorEntry(c,0xc,'added',i);added.push({bound:r.fieldc8===ballz,textures:r.fieldd4,file:text(r.field8)});}
 const client=R.owners.windows.clientElement(w.getShlGlobals().field540),rect=[s.field140,s.field144,s.field148,s.field14c];
 return{id:s.field3e16,module:s.field0?.module?.container??null,lnzName:(()=>{try{return text(s.field4b64.field2);}catch(e){return null;}})(),flag200:(s.field39a8&0x200)!==0,inArea:s.field3b64===area,onScreen:rect[2]>0&&rect[0]<client.clientWidth&&rect[3]>0&&rect[1]<client.clientHeight&&rect[2]>rect[0],rect,flat,added};}"""
# After KillHostCharacter the host is marked for deletion (+6c(1) sets +1c8) and
# Oberon frees it; reading a freed allocation throws.
HOST_GONE = """(R,C,G)=>{const p=G.nativeSceneHost;try{return{freed:false,deleteFlag:p.execution.flag1c8&255};}catch(e){return{freed:/has not been freed/.test(e.message)};}}"""
VASES = [0x3c, 0x12c, 0xa0, 0x1cc]  # Arabia RunClicks 100016f0: CheckForMiniGameStart rectangle
SCENE = """(R,C,G,offsets)=>{const area=R.owners.world.global66a820;return offsets.map(o=>{const a=area['field'+o.toString(16)];return a?{host:a.execution.field3b64===area,id:a.execution.field3694&65535}:null;});}"""


def run(browser, origin, runtime, scene, with_pet, screenshot=None, host=False, toy=None):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
        page.evaluate("async()=>{window.entryModule=await import('/app.js');}")

        notices = []

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors: raise RuntimeError(state['error'] or '\n'.join(errors))
                # A scene's first-visit help (Area::RunUpdate -> request 16 -> 41b1d0) is a MessageBox.
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    notices.append(notice.first.inner_text()); notice.first.get_by_role('button').first.click(); continue
                if page.evaluate(expression, arg): return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        if with_pet:
            page.locator('input[type=file]').set_input_files(SAVED_PET)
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
        worker = any(w.url.split('?')[0].endswith('/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main', 'startArea': native(page, AREA)}
        if host:
            native(page, "R=>{R.owners.world.acceptNativeHostCharacterRolls=true;return true;}")
        if toy:
            native(page, "(R,C,G,name)=>{R.owners.world.forceNativeArabiaThemedToy=name;return true;}", toy)
        if with_pet:
            if out['startArea'] != 'Family Room':
                travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')
            admissions, until = 0, time.monotonic() + 300
            while True:
                pets = native(page, PET)
                if len(pets) == 1 and pets[0]['inCurrentArea'] and pets[0]['state'] not in (13, 15, 16): break
                if time.monotonic() > until: raise AssertionError({'pet': pets, 'area': native(page, AREA)})
                if not pets and admissions < 3: admit_native_case_pet(page, poll); admissions += 1
                page.wait_for_timeout(200)
            out['petBefore'] = native(page, PET)
            go = travel(page, poll, tick, 'global66ab54', 0x3ca4, scene)
        else:
            go = travel(page, poll, tick, 'global66aacc', 0x3c90, scene)
        out['rows'] = [r['text'] for r in go.pop('rows')]
        out['toScene'] = go
        start = tick(); poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", start + 60)
        out['objects'] = native(page, SCENE, OBJECTS.get(scene, []))
        if scene == 'Arabia':
            out['toy'] = native(page, TOY)
        if scene == 'Back Yard':
            out['backYard'] = native(page, BACK_YARD)
        link = HOST_LINKS.get(scene)
        if host and scene == 'Back Yard':
            # NATIVE_PIG_BUNNY_HOSTS_LOADABLE is false: CreateHostCharacter accepts the rolls,
            # draws the species and stops before loading the pig or bunny.
            until = time.monotonic() + 120
            while not native(page, "R=>R.owners.world.nativePigBunnyHostSkipped|0"):
                if time.monotonic() > until: raise AssertionError('MakeHostCharacter never reached the castle host')
                page.wait_for_timeout(200)
            out['host'] = {'skipped': native(page, "R=>R.owners.world.nativePigBunnyHostSkipped|0"), 'link': native(page, "(R,C,G,o)=>R.owners.world.global66a820['field'+o.toString(16)].fieldc?1:0", link)}
        elif host:
            until = time.monotonic() + 120
            while (found := native(page, HOST, link)) is None:
                if time.monotonic() > until: raise AssertionError('No host character arrived')
                page.wait_for_timeout(200)
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
            out['host'] = native(page, HOST, link)
            if screenshot: page.screenshot(path=str(screenshot))
        out['ticksInScene'] = tick() - start
        if screenshot: page.screenshot(path=str(screenshot))
        if with_pet:
            out['petInScene'] = native(page, PET)
            assert out['petInScene'][0]['host'] == scene and out['petInScene'][0]['inCurrentArea'], out   # MovePetz (+84)
        if scene == 'Arabia' and not with_pet:
            # The Case's Go To buttons lie inside Arabia's vase rectangle (RunClicks
            # 100016f0: [60,300,160,460]); a press there with exactly one pet (the host)
            # starts the vase mini-game (CheckForMiniGameStart 4adb70 -> StartMiniGame
            # 593400, not recovered). With two pets it posts the "too many" notice instead.
            raise AssertionError('Arabia needs --with-pet to leave through the Case')
        # Arabia's RunClicks (100016f0) calls CheckForMiniGameStart (4adb70) after Host::RunClicks.
        # A press inside the vase rectangle with two pets queues the "too many pets" notice
        # (request 15) into the one-row command list 6587e0, and CommandList::Push (406280)
        # replaces the pending row: the Case's Go To command 9 is lost, as in the original.
        # Depending on where the Case lies, its Go To button can overlap that rectangle,
        # so the return press uses the part of the button outside it.
        avoid = VASES if scene == 'Arabia' else None
        out['back'] = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room', avoid); out['back'].pop('rows')
        if host and scene != 'Back Yard':
            out['hostAfter'] = native(page, HOST_GONE)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
        if with_pet:
            out['petBack'] = native(page, PET)
            assert out['petBack'][0]['inCurrentArea'], out
        assert scene in out['rows'] and out['toScene']['area'] == scene, out
        assert all(o and o['host'] for o in out['objects']), out
        if scene == 'Arabia':
            assert out['toy'] and out['toy']['host'], out
            if toy:
                assert out['toy']['module'] == 'Toyz/' + toy + '.toy', out
        if scene == 'Back Yard':
            b = out['backYard']
            assert b['util'] == {'name': 'DistantDog', 'adjective0': 5} and b['goal'], out
        if host and scene == 'Back Yard':
            assert out['host']['skipped'] >= 1 and out['host']['link'] == 0, out
        elif host:
            h = out['host']
            assert h['flag200'] and h['inArea'] and h['onScreen'], out
            assert h['flat'] or h['added'], out
            assert all(r['bound'] and r['balls'] and all(b['mask'] == 1 for b in r['balls']) for r in h['flat']), out
            assert all(r['bound'] for r in h['added']), out
            assert any(b['garment'] and b['texture'] for r in h['flat'] for b in r['balls']), out
            assert out['hostAfter']['freed'] or out['hostAfter']['deleteFlag'] == 1, out
        out['notices'] = notices
        assert not errors, errors
        return out
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--scene', default='Kitchen')
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--with-pet', action='store_true')
    parser.add_argument('--host', action='store_true', help='Arabia: accept the host rolls and require a dressed host; Back Yard: require the off-scene castle host')
    parser.add_argument('--toy', help="Arabia: the themed toy InitTempAlpo loads (for example 'Genie Lamp')")
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--screenshot', type=Path, help='save a page screenshot taken in the scene')
    args = parser.parse_args()
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': not args.with_pet})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.scene, args.with_pet, args.screenshot, args.host, args.toy)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
