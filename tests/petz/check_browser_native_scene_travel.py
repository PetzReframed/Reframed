"""Travel to a scene module's Area through Go To on the production page, with real input.

PETZ_SKIP_PREGAME starts the page in the Adoption Center. The check presses
the Adoption Center's Go To button and chooses the scene's row (WM_COMMAND
0x2b5c+n for home scenes, 0x2cec+n for travel scenes -> 4046b0 ->
SetAreaByMenuText 409900 -> 4ceb10). It requires the scene to become current
and to keep updating, reports the scene objects InitTempAlpo built, then
returns to the Family Room through the Case's Go To button (Sprite_Case
4e17a0 button 3).

--with-pet imports the test male cat built for the run (tests/petz/built_pets.py),
starts through the original Intro, admits it into the Family Room from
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
still made) and requires that module's toy in the scene. For the Fantasy Castle
it sets world.forceNativeFantasyCastleThemedToy ('Unicorn' or 'Cat Night
Light'); the check requires that toy in the castle's toy link (+c8c).

--hold-toy (with --with-pet) makes the cat hold a toy each time it leaves a
scene that has one lying in it. While the Go To popup is open (Shell +554
holds the world update) the cat takes the toy through its own AttachSprite
(+394, 4b6c90) with its +e8(3,0) ball, as Arabia's host takes its gem; then
the row is chosen. Area exit (4af3c0) runs ResetPet (+918, 57e600), whose
DetachSprites (+3a0(-1,0x29a), 4b6ee0) hands the toy to
Oberon::MoveAlpoToHere (4cdec0) while the old scene is still current: the
check requires the cat to arrive without it and the toy to stay in the scene
it left.
--hold-toy MODULE (for example 'Toyz/Hermit Crab.toy' with --crab) tries that
module first. A scene temporary is deleted by the scene's own exit (+90)
before ResetPet, so it must be gone with nothing dropped.

--assets-dir selects another imported asset bundle (with its own
native-application packets). The page runs in its default worker runtime;
--runtime main pins the main-thread runtime."""
import argparse, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, goto_row
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_goto import built_cat, IS_CAT, PET, AREA, SNAPSHOT, ROWS, travel, press, arrive

# Kitchen: five Sprite_Cabn at +c6c, the sink at +c80, windows +c84/+c88, handles +c8c/+c90.
OBJECTS = {'Kitchen': [0xc6c, 0xc70, 0xc74, 0xc78, 0xc7c, 0xc80, 0xc84, 0xc88, 0xc8c, 0xc90],
           # Arabia: the four Sprite_StaticVaseLid made by RealGoToArea (100012e0).
           'Arabia': [0xc88, 0xc8c, 0xc90, 0xc94],
           # Back Yard InitTempAlpo (100030f0): the three Sprite_BackyardProp leaves (+c70..+c78).
           # The blinds (Sprite_Prop, +c6c) wait in the Crib until RunUpdate starts them.
           'Back Yard': [0xc70, 0xc74, 0xc78],
           # AsianTemple InitTempAlpo (10002700): Snow and Rain Sprite_AT_Weather (+c88, +c8c) and
           # Sprite_DayToCloudy_AT (+c90); RealGoToArea (10002560): the Sleeping Monkey in +21c.
           'AsianTemple': [0xc88, 0xc8c, 0xc90, 0x21c],
           # Fantasy Castle RealGoToArea (10002a50): Sprite_SpellBook (+c6c); the knight (+21c) is checked by CASTLE.
           'Fantasy Castle': [0xc6c],
           # Haunted Mansion RealGoToArea (10003650): MrBonez (+21c), the eyes (+c74) and the bat (+c70, registered
           # but only moved into the scene by its Start); the clock (+c6c) is never added, its parts are (MANSION).
           'Haunted Mansion': [0x21c, 0xc74],
           # Salon InitTempAlpo (10004740): the windows (+c7c, +c80), Snow and Rain (+c84, +c88), the cloud (+c8c).
           'Salon': [0xc7c, 0xc80, 0xc84, 0xc88, 0xc8c]}
# The host XTSmartPtr of each host scene (Arabia +c6c, Back Yard +cb8).
HOST_LINKS = {'Arabia': 0xc6c, 'Back Yard': 0xcb8, 'South Seas': 0xc6c}
# Back Yard: the blinds, the DistantDog Sprite_Util (+cb0), the registered GoalDistantDogBarking (0x4e91)
# and the toys lying in the scene (the first visit's Watering Can).
BACK_YARD = """async R=>{const {getNativeGoalRegistry}=await import('/petz/native-behavior-registry.js');const w=R.owners.world,area=w.global66a820,b=area.fieldc6c,u=area.fieldcb0,name=a=>{const x=a.execution.field3696;let s='';for(const c of x){if(!c)break;s+=String.fromCharCode(c);}return s;};
 const reg=getNativeGoalRegistry(w);let goal=null;if(reg)for(let i=0;i<reg.field4;i++){const g=reg.field0[i];if(g&&(g.field28&65535)===0x4e91)goal={index:i,library:g.field24};}
 const m=R.owners.manager,toys=m.actors.slice(0,m.actorCount).filter(a=>a&&a.execution.field3b64===area&&a.execution.field0?.module?.container?.startsWith('Toyz/')).map(a=>a.execution.field0.module.container);
 return{blinds:b?{inScene:b.execution.field3b64===area,host:b.execution.field3b64?.field32a?String.fromCharCode(...b.execution.field3b64.field32a.subarray(0,b.execution.field3b64.field32a.indexOf(0))):null}:null,util:u?{name:name(u),adjective0:u.execution.field3ac4}:null,goal,toys};}"""
# Fantasy Castle: the knight (Sprite_Armor, Area +21c, never added to the scene) with its arm
# (+3c68) and head (+3c6c) in the scene, and the visible byte RunClicks (10002bf0) sets.
CASTLE = """R=>{const area=R.owners.world.global66a820,k=area.field21c;if(!k)return null;const s=k.execution,part=p=>p?{host:p.execution.field3b64===area,visible:p.execution.flag3c60&255,id:p.execution.field3694&65535}:null;
 return{visible:s.flag3c60&255,arm:part(s.field3c68),head:part(s.field3c6c)};}"""
# Arabia InitTempAlpo (10001aa0): the themed toy held by the +c98 link; the Fantasy Castle's
# InitTempAlpo (10002400) holds it in +c8c.
TOY = """(R,C,G,o)=>{const area=R.owners.world.global66a820,t=area['field'+o.toString(16)]?.fieldc;return t?{host:t.execution.field3b64===area,id:t.execution.field3694&65535,module:t.execution.field0?.module?.container??null,rect:[t.execution.field140,t.execution.field144,t.execution.field148,t.execution.field14c]}:null;}"""
# The host (Area +c6c link), its worn clothing rows (428b80 binds +c8; flat
# 4275a0 masks each part's ball and points it at the garment's textures) and
# whether it is current and on screen.
HOST = """async(R,C,G,link)=>{
 const {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView,nativeLnzClothingPointerView}=await import('/petz/native-lnz-clothing-construction.js');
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
CAT_FILE = None  # with --with-pet: the file of the cat built for the run (tests/petz/built_pets.py), under --out
VASES = [0x3c, 0x12c, 0xa0, 0x1cc]  # Arabia RunClicks 100016f0: CheckForMiniGameStart rectangle
# Each mini-game scene's CheckForMiniGameStart rectangle (AsianTemple RunClicks 10002120: the monkey).
# Beach InitTempAlpo (10002da0): the two clouds (+c94, +c98), the plane (+c9c) and the Ocean Wave
# (+ca0) are made in the Crib; RealGoToArea (10002cd0) schedules the wave's first start 100..280
# ticks after entry (+c84), when RunUpdate moves it into the scene.
BEACH = """R=>{const w=R.owners.world,area=w.global66a820,part=p=>p?{host:p.execution.field3b64===area,module:p.execution.field0?.module?.container??null,rva:p.execution.field0?.rva??null}:null;
 const toys=R.owners.manager.actors.slice(0,R.owners.manager.actorCount).filter(a=>a&&a.execution.field3b64===area&&a.execution.field0?.module?.container?.startsWith('Toyz/')).map(a=>a.execution.field0.module.container);
 return{clouds:[part(area.fieldc94),part(area.fieldc98)],plane:part(area.fieldc9c),wave:part(area.fieldca0),waveStart:area.fieldc84,crab:part(area.fieldca4),toys};}"""
# Salon: the EXE closet (g_CClo, built by RealInitArea 10004580) hosted by the Salon with its
# 15 cells, and the Sprite_Shower's five parts (RealGoToArea 10004ca0) hosted by the Salon.
SALON = """R=>{const w=R.owners.world,area=w.global66a820,c=w.global66ab98,sh=area.fieldc90,part=p=>p?p.execution.field3b64===area:null;
 return{closet:c?{host:c.execution.field3b64===area,cells:c.execution.field3d00.field4,rows:c.execution.field3ca4.field4,columns:c.execution.field3cf0}:null,
  shower:sh?[sh.fieldc,sh.field10,sh.field14,sh.field18,sh.field1c].map(part):null};}"""
# Haunted Mansion: the clock (+c6c, never in a scene) with its four parts in the scene, the bat, and
# the first visit's toys lying there (RealFillOnce 100039c0), among them the Haunted Box (root 696c,
# shut, its one song).
MANSION = """R=>{const w=R.owners.world,area=w.global66a820,c=area.fieldc6c,part=p=>p?{host:p.execution.field3b64===area,rva:p.execution.field0?.rva??null}:null;
 const toys=R.owners.manager.actors.slice(0,R.owners.manager.actorCount).filter(a=>a&&a.execution.field3b64===area&&a.execution.field0?.module?.container?.startsWith('Toyz/')).map(a=>a.execution.field0.module.container);
 const hb=R.owners.manager.actors.slice(0,R.owners.manager.actorCount).find(a=>a&&a.execution.field3b64===area&&a.execution.field0?.module?.container==='Toyz/Haunted Box.toy');
 return{clock:c?{host:c.execution.field3b64===area,parts:[c.execution.field3c60,c.execution.field3c64,c.execution.field3c68,c.execution.field3c6c].map(part)}:null,bat:part(area.fieldc70),toys,
  box:hb?{rva:hb.execution.field0.rva,open:hb.execution.flag3c91,songs:hb.execution.field3cd4}:null};}"""
MINI_GAME = {'Arabia': VASES, 'AsianTemple': [0x1c6, 0x109, 0x235, 0x174], 'Fantasy Castle': [0x2fd, 0x32, 0x339, 0x12c], 'Haunted Mansion': [0x1c6, 0x5a, 0x235, 0xac]}
# Haunted Mansion --open-box: the Haunted Box's lid rectangle (+3c94..+3ca0) as page coordinates,
# its open flag (+3c91) and the Sprite_Ghosts (root 65f8 of the box's module) in the scene.
BOX = """R=>{const {world,heap,windows,manager}=R.owners,area=world.global66a820,shell=world.getShlGlobals(),client=windows.clientElement(shell.field540),r=client.getBoundingClientRect();
 const all=manager.actors.slice(0,manager.actorCount).filter(a=>a&&a.execution.field0?.module?.container==='Toyz/Haunted Box.toy'),hb=all.find(a=>a.execution.field0.rva===0x696c);if(!hb)return null;
 const s=hb.execution,ghosts=all.filter(a=>a.execution.field0.rva===0x65f8).map(g=>({host:g.execution.field3b64===area,x:g.execution.field3c60,y:g.execution.field3c64,flying:g.execution.flag3c6c,rect:[g.execution.field140,g.execution.field144,g.execution.field148,g.execution.field14c],frame:g.execution.field3c24.field112,layer:g.execution.field3b6c}));
 return{open:s.flag3c91,request:s.flag3c90,lid:[s.field3c94,s.field3c98,s.field3c9c,s.field3ca0],x:r.left+(s.field3c94+s.field3c9c)/2*r.width/client.clientWidth,y:r.top+(s.field3c98+s.field3ca0)/2*r.height/client.clientHeight,ghosts};}"""
TOY_LINKS = {'Arabia': 0xc98, 'Fantasy Castle': 0xc8c, 'Beach': 0xc6c, 'South Seas': 0xc90}
# South Seas InitTempAlpo (10001b00): the Sprite_Ship (+c8c, root 4640), which RunUpdate (100018d0)
# starts on every tick, so it is hosted by the scene from the first update; its state +3c60.
SOUTH_SEAS = """R=>{const w=R.owners.world,area=w.global66a820,s=area.fieldc8c;return{ship:s?{host:s.execution.field3b64===area,rva:s.execution.field0?.rva??null,state:s.execution.field3c60,rect:[s.execution.field140,s.execution.field144,s.execution.field148,s.execution.field14c]}:null};}"""
# --hold-toy: the cat (the built test male cat) takes the first toy lying in the current scene that AttachSprite accepts
# (the named module first when one is given).
# DetachSprites' scene move goes through world.addNativeAttachmentToCurrentArea when it is set; the
# check sets it to record which scene was current and whether Pet Area exit made the call, then does
# the same move (addToCurrent, 4cdec0).
HOLD = """async(R,C,G,prefer)=>{const {world,manager}=R.owners,area=world.global66a820,actors=manager.actors.slice(0,manager.actorCount).filter(Boolean);
 const {createNativePetPickupAttachment}=await import('/petz/native-pet-pickup-attachment.js'),{createNativeFrameConstraints}=await import('/petz/native-frame-constraints.js'),{createNativeSceneMembership}=await import('/petz/native-scene-membership.js');
 const pet=actors.find(a=>""" + IS_CAT + """(a)),table=pet.execution.field0,live=a=>{try{return a.execution.field3b64;}catch{return null;}},toys=actors.filter(a=>live(a)===area&&a.execution.field0?.module?.container?.startsWith('Toyz/')).sort((a,b)=>(b.execution.field0.module.container===prefer)-(a.execution.field0.module.container===prefer));
 for(const toy of toys){const ball=createNativeFrameConstraints(world).invoke(pet,table,0xe8,3,0);createNativePetPickupAttachment(world).invoke(pet,table,0x394,toy,ball,-1,0,1,0);
  if(pet.execution.field32fc===toy){G.nativeHeldToy=toy;G.nativeHeldToyDrops=[];
   world.addNativeAttachmentToCurrentArea=(oberon,sprite,index)=>{if(sprite===toy){const b=world.global66a820.field32a;G.nativeHeldToyDrops.push({current:String.fromCharCode(...b.slice(0,b.indexOf(0))),areaExit:/\\/native-pet-area-exit\\.js/.test(new Error().stack)});}return createNativeSceneMembership(world).addToCurrent(oberon,sprite,index);};
   return{module:toy.execution.field0.module.container,heldByPet:toy.execution.field3b64===pet.execution.field3430};}}
 return{module:null,toys:toys.map(a=>a.execution.field0.module.container)};}"""
# Where the held toy is after the move: its Host (+3b64) and whether the cat still holds it (+100 = +32fc).
HELD = """(R,C,G)=>{const {world,manager}=R.owners,toy=G.nativeHeldToy,drops=G.nativeHeldToyDrops;delete world.addNativeAttachmentToCurrentArea;pet=manager.actors.slice(0,manager.actorCount).find(a=>a&&""" + IS_CAT + """(a));
 const petHolds=pet.execution.field32fc===null||pet.execution.field32fc===0?null:'held';
 try{const h=toy.execution.field3b64;let host=null;try{host=String.fromCharCode(...h.field32a.slice(0,h.field32a.indexOf(0)));}catch{host=h===pet.execution.field3430?'cat':'other';}
  return{freed:false,host,inCurrentArea:h===world.global66a820,deleteFlag:toy.execution.flag1c8&255,petHolds,drops};}
 catch(e){if(!/has not been freed/.test(e.message))throw e;return{freed:true,petHolds,drops};}}"""
SCENE = """(R,C,G,offsets)=>{const area=R.owners.world.global66a820;return offsets.map(o=>{const a=area['field'+o.toString(16)];return a?{host:a.execution.field3b64===area,id:a.execution.field3694&65535}:null;});}"""


def leave(page, poll, tick, destination, avoid, hold, held):
    """Go To through the Case; with hold, the cat takes a toy while the popup holds the world."""
    if not hold: return travel(page, poll, tick, 'global66ab54', 0x3ca4, destination, avoid)
    left = native(page, AREA)
    press(page, poll, tick, 'global66ab54', 0x3ca4, avoid)
    poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
    rows = page.evaluate(ROWS); taken = native(page, HOLD, hold if isinstance(hold, str) else None)
    page.locator(f'[data-native-track-popup="true"] [role=menuitem]:text-is("{goto_row(destination)}")').click()
    poll("()=>document.querySelector('[data-native-track-popup=true]')===null")
    arrive(page, poll, tick, destination)
    if taken['module']:
        taken['after'] = native(page, HELD); taken['left'] = left; held.append(taken)
    return {'rows': rows, 'area': native(page, AREA), 'tick': tick()}


def run(browser, origin, runtime, scene, with_pet, screenshot=None, host=False, toy=None, crab=False, hold=False, open_box=False):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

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
            page.locator('input[type=file]').set_input_files(CAT_FILE)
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
        worker = any(w.url.split('?')[0].endswith('/petz/browser-native-application-worker.js') for w in page.workers)
        out = {'runtime': 'worker' if worker else 'main', 'startArea': native(page, AREA)}
        if host:
            native(page, "R=>{R.owners.world.acceptNativeHostCharacterRolls=true;return true;}")
        if crab:
            native(page, "R=>{R.owners.world.acceptNativeBeachCrabDraw=true;return true;}")
        if toy:
            hook = {'Fantasy Castle': 'forceNativeFantasyCastleThemedToy', 'Beach': 'forceNativeBeachThemedToy', 'South Seas': 'forceNativeSouthSeasThemedToy'}.get(scene, 'forceNativeArabiaThemedToy')
            native(page, "(R,C,G,[hook,name])=>{R.owners.world[hook]=name;return true;}", [hook, toy])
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
            out['held'] = []
            go = leave(page, poll, tick, scene, None, hold, out['held'])
        else:
            go = travel(page, poll, tick, 'global66aacc', 0x3c90, scene)
        out['rows'] = [r['text'] for r in go.pop('rows')]
        out['toScene'] = go
        start = tick(); poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", start + 60)
        out['objects'] = native(page, SCENE, OBJECTS.get(scene, []))
        if scene in TOY_LINKS:
            out['toy'] = native(page, TOY, TOY_LINKS[scene])
        if scene == 'Fantasy Castle':
            out['castle'] = native(page, CASTLE)
        if scene == 'Back Yard':
            out['backYard'] = native(page, BACK_YARD)
        if scene == 'Salon':
            out['salon'] = native(page, SALON)
        if scene == 'Haunted Mansion':
            out['mansion'] = native(page, MANSION)
        if scene == 'South Seas':
            out['southSeas'] = native(page, SOUTH_SEAS)
        if scene == 'Beach':
            # Wait (up to 400 ticks after entry) for the wave's first start (+c84) to host it in the scene.
            while True:
                out['beach'] = native(page, BEACH)
                if out['beach']['wave']['host'] or tick() > start + 400: break
                page.wait_for_timeout(100)
            if crab:
                native(page, "R=>{R.owners.world.nativeCheckBeachArea=R.owners.world.global66a820;return true;}")
        link = HOST_LINKS.get(scene)
        if host:
            until = time.monotonic() + 120
            while (found := native(page, HOST, link)) is None:
                if time.monotonic() > until: raise AssertionError('No host character arrived')
                page.wait_for_timeout(200)
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 20)
            out['host'] = native(page, HOST, link)
            if screenshot: page.screenshot(path=str(screenshot))
        if open_box:
            # Press the middle of the shut box's lid (Host RunClicks 100021f0), wait for RunUpdate to
            # open it, then for its 3% chance per played-out tick to send up a ghost (up to 600 ticks).
            b = native(page, BOX)
            page.mouse.move(b['x'], b['y']); page.mouse.down()
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 2)
            page.mouse.up()
            def box_wait(ready, ticks, reason):
                until, deadline = tick() + ticks, time.monotonic() + 180
                while not ready(b := native(page, BOX)):
                    state = page.evaluate(SNAPSHOT)
                    if state['error'] or errors: raise RuntimeError(state['error'] or chr(10).join(errors))
                    if state['tick'] > until or time.monotonic() > deadline: raise AssertionError({'box': b, 'tick': state['tick'], 'reason': reason})
                    page.wait_for_timeout(50)
                return b
            b = box_wait(lambda b: b['open'], 200, 'the lid did not open')
            out['boxOpened'] = b
            b = box_wait(lambda b: b['ghosts'], 600, 'no ghost within 600 ticks')
            out['ghost'] = b
            assert b['ghosts'][0]['host'] and b['ghosts'][0]['flying'], out
            poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 30)
            out['ghostLater'] = native(page, BOX)['ghosts']
            if screenshot: page.screenshot(path=str(screenshot)); screenshot = None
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
        avoid = MINI_GAME.get(scene)
        out['back'] = leave(page, poll, tick, 'Family Room', avoid, hold, out.get('held', [])); out['back'].pop('rows')
        if crab:
            # KillTempAlpo (100035c0) deletes the crab through slot 0 and clears +ca4.
            out['crabAfter'] = native(page, "R=>{const a=R.owners.world.nativeCheckBeachArea;delete R.owners.world.nativeCheckBeachArea;return a.fieldca4?1:0;}")
        if host:
            out['hostAfter'] = native(page, HOST_GONE)
        poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + 40)
        if with_pet:
            out['petBack'] = native(page, PET)
            assert out['petBack'][0]['inCurrentArea'], out
        assert scene in out['rows'] and out['toScene']['area'] == scene, out
        if hold:
            # DetachSprites (4b6ee0) drops the toy into the scene being left (MoveAlpoToHere 4cdec0). A scene
            # temporary (the Beach's crab) is deleted first by the scene's own exit (+90 KillTempAlpo): the pet's
            # held reference is cleared with it and ResetPet has nothing to drop. The cat's own state may also
            # drop the toy in the updates between the choice and the scene change; at least one drop must be
            # Pet Area exit's.
            assert out['held'], out
            dropped = lambda h: not h['after']['freed'] and h['after']['host'] == h['left'] and not h['after']['inCurrentArea'] and len(h['after']['drops']) == 1 and h['after']['drops'][0]['current'] == h['left']
            deleted = lambda h: (h['after']['freed'] or h['after']['deleteFlag'] == 1) and h['after']['drops'] == []
            assert all(h['heldByPet'] and h['after']['petHolds'] is None and (dropped(h) or deleted(h)) for h in out['held']), out
            assert any(d['areaExit'] for h in out['held'] for d in h['after']['drops']), out
        assert all(o and o['host'] for o in out['objects']), out
        if scene == 'Salon':
            closet = out['salon']['closet']
            assert closet and closet['host'] and closet['cells'] == 15 and closet['columns'] == 5 and closet['rows'] >= 1, out
            assert out['salon']['shower'] == [True] * 5, out
        if scene == 'Arabia':
            assert out['toy'] and out['toy']['host'], out
        if scene == 'Fantasy Castle':
            c = out['castle']
            assert c and c['visible'] == 1 and all(c[p] and c[p]['host'] and c[p]['visible'] == 1 for p in ('arm', 'head')), out
            if toy:
                assert out['toy'] and out['toy']['host'], out
        if scene in TOY_LINKS:
            if toy:
                assert out['toy']['module'] == 'Toyz/' + toy + '.toy', out
        if scene == 'Beach':
            b = out['beach']
            assert all(c and c['rva'] == 0x668c for c in b['clouds']) and b['plane']['rva'] == 0x6a18, out
            assert b['wave']['rva'] == 0x6ee8 and b['wave']['host'], out
            assert out['toy'] and out['toy']['host'], out
            if crab:
                assert b['crab'] and b['crab']['host'] and b['crab']['module'] == 'Toyz/Hermit Crab.toy' and b['crab']['rva'] == 0x249c and out['crabAfter'] == 0, out
        if scene == 'South Seas':
            assert out['southSeas']['ship'] and out['southSeas']['ship']['rva'] == 0x4640 and out['southSeas']['ship']['host'], out
            assert out['toy'] and out['toy']['host'], out
        if scene == 'Haunted Mansion':
            m = out['mansion']
            assert m['clock'] and not m['clock']['host'] and [p['rva'] for p in m['clock']['parts']] == [0x69d0, 0x668c, 0x6348, 0x6004], out
            assert all(p['host'] for p in m['clock']['parts']) and m['bat']['rva'] == 0x5974, out
            assert m['box'] == {'rva': 0x696c, 'open': 0, 'songs': 1}, out
        if scene == 'Back Yard':
            b = out['backYard']
            assert b['util'] == {'name': 'DistantDog', 'adjective0': 5} and b['goal'], out
            # RealFillOnce (10002f90) places the Watering Can on the first visit.
            assert 'Toyz/Watering Can.toy' in b['toys'], out
        if host and scene == 'Back Yard':
            # The castle's pig (Pig.pig) or bunny (Bunny.bunny), a plain pet: with the pigs and
            # bunnies switch on (the default) the port moves it into the scene.
            h = out['host']
            assert h['module'] and any(n in h['module'] for n in ('Pig.', 'Bunny.')), out
            assert h['flag200'] and h['inArea'], out
            assert out['hostAfter']['freed'] or out['hostAfter']['deleteFlag'] == 1, out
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
    parser.add_argument('--toy', help="Arabia or Fantasy Castle: the themed toy InitTempAlpo loads (for example 'Genie Lamp', 'Unicorn')")
    parser.add_argument('--crab', action='store_true', help='Beach: accept the Hermit Crab draw; require the crab in +ca4 and deleted after leaving')
    parser.add_argument('--open-box', action='store_true', help='Haunted Mansion: open the Haunted Box with a press on its lid and wait for a ghost')
    parser.add_argument('--hold-toy', nargs='?', const=True, default=False, metavar='MODULE', help="with --with-pet: the cat holds a toy lying in each scene it leaves (MODULE, e.g. 'Toyz/Hermit Crab.toy', first when present); require the original outcome")
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--screenshot', type=Path, help='save a page screenshot taken in the scene')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'scene-travel', help='with --with-pet: folder for the cat built for the run')
    args = parser.parse_args()
    global CAT_FILE
    if args.with_pet: CAT_FILE = built_cat(args.out)
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': not args.with_pet})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, args.scene, args.with_pet, args.screenshot, args.host, args.toy, args.crab, args.hold_toy, args.open_box)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
