"""Actual page native confirmation and shutdown using the prepared bundle, offline.
--worker opens the default worker runtime (native inspection runs inside the
worker); otherwise ?runtime=main. --restart checks two in-page restarts with an adopted cat.
--restored-family-room selects both room sets through General Options with a moved toy."""
import json,os,re,sys,threading,time,base64,hashlib,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
from tests.petz.native_case_admission_browser import admit_native_case_pet,admit_native_case_pet_out,CAT_ID,WAITING
from tests.petz.native_application_context import native as native_eval,RUNTIME_STOPPED,load_native_fixtures,application_worker,wait_native
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_goto import built_cat, IS_CAT, AREA, travel
from tests.petz.check_browser_native_kitchen_interaction import POINT, centre

from tests.petz.native_arabia_contained_case_parking import origin as case_parking_origin, overlaps
from tests.petz.native_manual_close import request_close as request_public_close

# The file of the test male cat built for the run (tests/petz/built_pets.py), under PETZ_NATIVE_CLOSE_OUT (default
# local/application-close), where the check's other artifacts lie.
CAT_FILE=None
FAMILY_ROOM = """async R => {
    const {world,manager,heap} = R.owners, area = world.global66a820;
    const {createNativeFilmstripFrames} = await import('/petz/native-filmstrip-frames.js');
    const frames = createNativeFilmstripFrames(world), strip = area.fieldc70.execution.field3c24;
    const posts = manager.actors.slice(0,manager.actorCount).filter(a =>
        a?.execution.field3b64 === area && a.execution.field0?.module?.container === 'Toyz/Wool Scratching Post.toy');
    if (posts.length !== 1) throw Error('Expected one Wool Scratching Post, found '+posts.length);
    const s = posts[0].execution;
    const records=heap.readPointer(area,0xc1c);
    const banners=Array.from({length:area.fieldc20},(_,i)=>{
        const text=heap.bytes(records,i*0x240,260);
        return String.fromCharCode(...text.subarray(0,text.indexOf(0)));
    });
    const fire = frames.find(area.fieldc6c.execution.field3c24, 'FireA');
    const module = area.field0.module;
    async function resourceDigest(type,name) {
        const resource = world.findResource(module,name,type);
        if (!resource) throw Error('Missing mounted '+name+' '+type);
        const lease = world.loadResource(module,resource);
        try {
            const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',world.lockResource(lease)));
            return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
        } finally { world.freeResource(lease); }
    }
    const backdrop = await resourceDigest('BMP','FAMILYROOM');
    const fireplace = await resourceDigest('SPR','FAMILYROOM_FIRE');
    return {banners,fire,backdrop,fireplace,postId:s.field3694,open:frames.find(strip,'OpenA'),closed:frames.find(strip,'ClosedA'),
        rect:[s.field140,s.field144,s.field148,s.field14c]};
}"""

def check_family_art(room, restored):
    backdrop, fireplace = (
        ('b713b37fbfa385af4a44564300ef5f8ee0467f02b900f6e3b1f928534941a7a3',
         'a9a7da6f986a0a4fa3767fed047cd934672d57673a49ee583c15a0e162c5e2cc') if restored else
        ('572a14c59dd2c618dc91e4275c08a5a73590e36a35d535dbe1bad6792e04003c',
         '10bc87dd894e8c146831a2c98a9246e5728360e2ec18032af9505d61232041d3'))
    assert (room['backdrop'], room['fireplace']) == (backdrop, fireplace), room
    assert room['fire'] >= 0 and room['open'] >= 0 and (room['closed'] < 0) == restored, room


def move_family_post(page, room, wait_ticks):
    def move(x, y):
        point = native_eval(page, POINT, [x,y])
        page.mouse.move(point['x'],point['y'])

    case_state = """R=>{
        const {world,heap}=R.owners, actor=world.global66ab54, s=actor.execution;
        const handle=heap.bytes(actor,0x3bb0,16), view=new DataView(handle.buffer,handle.byteOffset,16);
        return {rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===world.global66a338,
            handle:[0,4,8,12].map(i=>view.getInt32(i,true))};
    }"""
    post_state = """(R,C,G,id)=>{
        const {world,manager}=R.owners;
        const actor=manager.actors.slice(0,manager.actorCount).find(a=>a?.execution.field3694===id &&
            a.execution.field0?.module?.container==='Toyz/Wool Scratching Post.toy');
        if(!actor)throw Error('Missing original scratching post during carry');
        const s=actor.execution;
        return {rect:[s.field140,s.field144,s.field148,s.field14c],held:s.field3c38===world.global66a338};
    }"""
    destination = [550,495]
    # Reserve the full width and height of a dropped post around the pointer.
    left,top,right,bottom = room['rect']
    width,height = right-left,bottom-top
    dx,dy = destination
    protected = [room['rect'],[dx-width,dy-height,dx+width,dy+height]]
    case = native_eval(page,case_state)
    for _ in range(3):
        if not any(overlaps(case['rect'],rect) for rect in protected):
            break
        target = case_parking_origin(case,[0,0,1024,768],protected)
        assert target is not None, {'case':case,'protected':protected}
        x,y = centre(case['handle'])
        move(x,y);wait_ticks(2);page.mouse.down();wait_ticks(3)
        if native_eval(page,case_state)['held']:
            dx,dy = target[0]-case['rect'][0],target[1]-case['rect'][1]
            for step in range(1,11):
                move(x+dx*step/10,y+dy*step/10);wait_ticks(2)
        page.mouse.up();wait_ticks(5)
        case = native_eval(page,case_state)
    assert not case['held'] and not any(overlaps(case['rect'],rect) for rect in protected), (case,protected)

    for fx,fy in ((.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)):
        left,top,right,bottom = native_eval(page,post_state,room['postId'])['rect']
        move(left+(right-left)*fx,top+(bottom-top)*fy);wait_ticks(2)
        page.mouse.down();wait_ticks(3)
        if native_eval(page,post_state,room['postId'])['held']:
            end = native_eval(page,POINT,destination)
            page.mouse.move(end['x'],end['y'],steps=12);wait_ticks(3);page.mouse.up();wait_ticks(25)
            post = native_eval(page,post_state,room['postId'])
            assert not post['held'] and abs(centre(post['rect'])[0]-centre(room['rect'])[0]) > 100, post
            return post['rect']
        page.mouse.up();wait_ticks(3)
    raise AssertionError({'pickupFailed':native_eval(page,post_state,room['postId']),'case':case})


def check_restart(page, cat_name, errors, poll, switch_room, worker, tour=False):
    """Use the native quit confirmation and durable pet store across two replacement runtimes."""
    page.evaluate("""() => {
        window.initialDocument = document;
        window.initialPage = document.body.firstElementChild;
        entryModule.applicationSession.runtime.start();
    }""")
    head_script = """async name => {
        const store = await petStoreModule.openBrowserNativePetStorage();
        try {
            const row = (await store.loadFiles()).find(row => row.name === name);
            if (!row?.bytes?.length || !row.id) throw Error('Missing saved cat data after restart');
            return row.id;
        } finally { store.close(); }
    }"""
    tick = lambda: page.evaluate('entryModule.applicationSession.runtime.currentTick()')
    def wait_ticks(count):
        poll('t=>entryModule.applicationSession.runtime.currentTick()>=t', tick()+count)

    def family_room():
        current = native_eval(page, AREA)
        if current != 'Family Room':
            travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',
                   0x3c90 if current=='Adoption Center' else 0x3ca4,'Family Room')
        return native_eval(page,FAMILY_ROOM)

    pet_id = native_eval(page,CAT_ID,Path(cat_name).stem)
    assert pet_id is not None
    if switch_room:
        room = family_room()
        check_family_art(room, restored=False)
        strings_path = Path(__file__).resolve().parents[2] / 'resources/petz/program/strings.json'
        strings = json.loads(strings_path.read_text(encoding='utf-8'))
        banners = [strings[str(key)] for key in (145,146,147)]
        assert room['banners'] == banners, room
        moved = move_family_post(page, room, wait_ticks)
    for attempt, answer in enumerate(('No', 'Yes', 'Yes')):
        if attempt == 1 and not native_eval(page,WAITING,pet_id)['out']:
            admit_native_case_pet_out(page,poll,pet_id)
        page.evaluate("""() => {
            window.previousRuntime = entryModule.applicationSession.runtime;
            window.restartOutcome = null;
        }""")
        if switch_room:
            from tests.petz.check_browser_native_options import DIALOG, close_general, open_general
            open_general(page)
            choice = page.locator(DIALOG).get_by_role('combobox', name='Room set', exact=True)
            assert choice.input_value() == ('restored' if attempt == 2 else 'classic')
        # General Options has its own modal message loop. Ordinary gameplay can
        # save a departing cat during this dialog or while room art is fetched.
        # Stop its timer before requesting the switch so only the close operation
        # can change the durable head between these two measurements.
        if answer == 'No':
            native_eval(page, 'R=>R.stop()')
            # KillTimer leaves an already-queued WM_TIMER for the modal pump.
            wait_native(page, 'R=>{const m=R.owners.messages.diagnostics();return !m.timers&&!m.scheduled;}')
            cancelled_at = native_eval(page, 'R=>R.currentTick()')
            before_cancel = page.evaluate(head_script, cat_name)
        if switch_room:
            choice.select_option('restored' if attempt < 2 else 'classic')
            close_general(page)
        else:
            page.evaluate("""() => {
                window.restartResult = entryModule.applicationSession.restart();
                restartResult.then(result=>{window.restartOutcome={result};},
                    error=>{window.restartOutcome={error:error.stack || String(error)};});
            }""")
        poll("""() => {
            if (restartOutcome) {
                const notice=document.querySelector('[data-game-status]')?.textContent;
                throw Error('Restart ended before confirmation: '+(restartOutcome.error || notice || JSON.stringify(restartOutcome)));
            }
            return [...document.querySelectorAll('[role=alertdialog] button')].some(b=>b.textContent.trim()==='Yes');
        }""")
        prompt_head = page.evaluate(head_script, cat_name)
        if answer == 'No':
            assert prompt_head == before_cancel, ('Requesting the restart changed the saved cat', before_cancel, prompt_head)
        page.get_by_role('alertdialog').get_by_role('button', name=answer, exact=True).click()
        deadline = time.monotonic() + 120
        while time.monotonic() < deadline:
            assert not errors, errors
            state = page.evaluate("""() => {
                const session = entryModule.applicationSession, state = session.snapshot();
                if (state.error) throw state.error;
                return {phase: state.phase, tick: session.runtime?.currentTick(),
                        fresh: session.runtime !== previousRuntime};
            }""")
            if state['phase'] == 'playing' and (answer == 'No' or state['fresh'] and (state['tick'] or 0) > 1):
                break
            page.wait_for_timeout(100)
        else:
            raise AssertionError(f'Restart {answer} did not return to gameplay: {state}')
        if switch_room:
            expected_set = 'restored' if attempt == 1 else 'classic'
            poll('set => entryModule.applicationSession.snapshot().roomSet === set', expected_set)
            stored = page.evaluate("localStorage.getItem('petz-port.room-set')")
            assert stored == (None if answer == 'No' else expected_set), stored
        else:
            assert page.evaluate('() => restartResult') == (answer == 'Yes')
        assert state['fresh'] == (answer == 'Yes'), state
        assert page.evaluate('() => initialDocument === document && initialPage === document.body.firstElementChild')
        head = page.evaluate(head_script, cat_name)
        if answer == 'No':
            assert native_eval(page, 'R=>R.currentTick()') == cancelled_at
            assert head == before_cancel, ('Cancelling the restart changed the saved cat', before_cancel, head)
            native_eval(page, 'R=>R.start()')
        if switch_room:
            assert bool(application_worker(page)) == worker
            room = family_room()
            check_family_art(room, restored=attempt == 1)
            assert room['banners'] == banners, room
            assert room['rect'] == moved, (room,moved)
            assert native_eval(page,CAT_ID,Path(cat_name).stem) == pet_id, 'The adopted cat is missing from the roster'
            if answer == 'Yes':
                if not native_eval(page,WAITING,pet_id)['out']:
                    admit_native_case_pet_out(page,poll,pet_id)
                assert native_eval(page,WAITING,pet_id)['out'], 'The cat did not come out into the Family Room'
                native_eval(page,'(R,C,G)=>{G.roomCatUpdates=C.observeApplicationPetUpdates(R);}')
                wait_ticks(3)
                updates = native_eval(page,'(R,C,G)=>G.roomCatUpdates.snapshot()')
                assert updates['count'] > 0 and updates['ownerInstances'] == 1, updates
                assert native_eval(page,WAITING,pet_id)['out'], 'The cat left the Family Room before its update check'
        if tour and attempt == 1:
            from tests.petz.check_browser_restored_room_tour import check_restored_room_tour
            check_restored_room_tour(page,Path(cat_name).stem,pet_id,errors,poll,tick,worker)
            assert native_eval(page,AREA)=='Family Room'
            assert family_room()['rect']==moved
        if answer == 'Yes':
            assert page.evaluate("() => previousRuntime.snapshot().state") == 'closed'
            if attempt == 1:
                assert head != prompt_head, 'Confirmed restart did not save the active cat'
    print('Two same-document restarts preserved the adopted cat and both retired runtimes closed.', flush=True)
    if switch_room:
        print('Stock and restored Family Room backdrops, fireplaces and windows loaded in turn and the moved scratching post kept its position.', flush=True)


def main(worker=False):
 switch_room='--restored-family-room' in sys.argv[1:]
 tour='--restored-room-tour' in sys.argv[1:]
 if tour and not switch_room:raise ValueError('--restored-room-tour requires --restored-family-room')
 global CAT_FILE;CAT_FILE=built_cat(Path(os.environ.get('PETZ_NATIVE_CLOSE_OUT','local/application-close')))
 restart='--restart' in sys.argv[1:] or switch_room
 populated=restart or os.environ.get('PETZ_NATIVE_CLOSE_POPULATED')=='1'
 live_ticks=int(os.environ.get('PETZ_NATIVE_CLOSE_WORLD_TICKS','10'));assert live_ticks>=10
 menu_exit=populated or os.environ.get('PETZ_NATIVE_MENU_EXIT')=='1'
 heap_audit=os.environ.get('PETZ_NATIVE_HEAP_AUDIT')=='1'
 # A closed worker Application has ended, so its heap cannot be inventoried.
 assert not (heap_audit and worker),'PETZ_NATIVE_HEAP_AUDIT requires the main-thread runtime'
 # Both session-stopped and runtime-paused cases use public File > Exit.
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[]})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge' if sys.platform=='win32' else None,headless=True)
   try:
    page=browser.new_page(viewport={'width':1200,'height':900});requests=[];errors=[];failures=[];page.on('request',lambda r:requests.append(r.url));page.on('pageerror',lambda e:errors.append(e.stack or str(e)));page.on('requestfailed',lambda r:None if r.url.endswith('/icons/favicon-32.png') else (failures.append([r.url,r.failure]),print('Request failed:',r.url,r.failure,flush=True)));page.on('response',lambda r:print('HTTP failure:',r.status,r.url,flush=True) if r.status>=400 else None)
    if heap_audit:
     page.add_init_script('Error.stackTraceLimit=40')
     def instrument_memory(route):
      response=route.fetch();source=response.text()
      needle='const record = { raw, kind, freed: false, memory, locks: 0, pointerTokens: new Map() };'
      assert source.count(needle)==1
      source=source.replace(needle,needle+' if(kind === "heap" || kind === "global") record.allocationStack = new Error("allocation").stack;')
      needle='memory = { hostServices, owner, bytes,'
      assert source.count(needle)==1
      source=source.replace(needle,'memory = { allocationInventory:()=>[...live].map(r=>({size:r.raw.length,kind:r.kind,stack:r.allocationStack,firstBytes:Array.from(r.raw.subarray(0,32))})), hostServices, owner, bytes,')
      route.fulfill(response=response,body=source)
     page.route('**/native-runtime-memory.js',instrument_memory)
    response=page.goto(origin+('/petz/' if worker else '/petz/?runtime=main'));assert "'unsafe-eval'" not in response.headers.get('content-security-policy','')
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    page.evaluate('(value)=>window.nativeMenuExit=value',menu_exit)
    page.evaluate('(value)=>window.populatedClose=value',populated)
    original_path=Path(CAT_FILE);original=None;admission=None
    if populated:
     original=original_path.read_bytes()
     page.evaluate("async()=>{window.petStoreModule=await import('/petz/browser-native-pet-storage.js');window.savedPetChecks=await import('/tests/petz/native-application-persistence-fixture.js');}")
     page.locator('input[type=file]').set_input_files(str(original_path))
     page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
    def poll(expression,arg=None,timeout=90):
     until=time.monotonic()+timeout
     while time.monotonic()<until:
      assert not errors,errors
      failure=page.evaluate("()=>{const e=entryModule.applicationSession.snapshot().error;return e?e.stack??String(e):null;}")
      if failure:raise RuntimeError(failure)
      if page.evaluate(expression,arg):return
      page.wait_for_timeout(50)
     raise AssertionError('Populated close condition timed out: '+json.dumps(page.evaluate('entryModule.applicationSession.snapshot()')))

    page.get_by_role('button',name='Run',exact=True).click();deadline=time.monotonic()+240;intro=[];offline=[];blocked=False;playing=None;result=None
    # The browser's own request for the page icon (index.html) is not the game's; a longer run (the populated close)
    # can make it after the page went offline.
    def block(route):
     if not route.request.url.endswith('/icons/favicon-32.png'):offline.append(route.request.url)
     route.abort()
    while time.monotonic()<deadline:
     state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();if(s.error)return{error:s.error.stack??String(s.error)};if(s.phase==='playing'&&s.application.tick>=(window.populatedClose?20:1)){if(window.populatedClose)return{...s,readyForPet:true};if(window.nativeMenuExit){entryModule.applicationSession.runtime.stop();return{...entryModule.applicationSession.snapshot(),pausedForClose:true};}entryModule.applicationSession.stop();return entryModule.applicationSession.snapshot();}return s;}")
     if state.get('error'):raise RuntimeError(state['error'])
     if state['phase'] in ('initializing','playing','stopped') and not blocked:
      load_native_fixtures(page);page.context.route('**/*',block);page.context.set_offline(True);blocked=True
     if state['phase']=='playing' and playing is None:playing=time.monotonic()
     if state['phase']=='stopped' or state.get('pausedForClose') or state.get('readyForPet'):result=state;break
     dialogs=page.locator('[role=dialog]')
     if dialogs.count():
      dialog=dialogs.last;identity=dialog.get_attribute('data-native-dialog-id');button=dialog.locator('[data-native-control-id="10001"]');finish=dialog.locator('[data-native-control-id="10002"]')
      if identity is not None and identity not in intro: # the splash window has no dialog id
       intro.append(identity)
       if button.count() and button.is_enabled():button.click()
       elif finish.count() and finish.is_enabled():finish.click()
       else:raise RuntimeError('Original Intro requires unsupported input')
     page.wait_for_timeout(100)
    assert result is not None,'Page did not reach an initialized phase2 update'
    # A worker Application publishes its stopped snapshot shortly after stop().
    if not result.get('readyForPet'):page.wait_for_function(RUNTIME_STOPPED);result={**page.evaluate('()=>entryModule.applicationSession.snapshot()'),'pausedForClose':result.get('pausedForClose',False)}
    if populated:
     slot,admission_path,admitted=admit_native_case_pet(page,poll);tick=admitted['application']['tick']
     native_eval(page,'(R,C,G)=>{G.closePetUpdates=C.observeApplicationPetUpdates(R);}')
     departures=[];live_deadline=time.monotonic()+max(90,live_ticks*.25)
     while True:
      poll('()=>true')
      state=native_eval(page,"(r,C,G,target)=>{const m=r.owners.manager,tick=r.snapshot().tick,live=m.actors.slice(0,m.actorCount).filter(a=>a&&"+IS_CAT+"(a)&&!(a.execution.field39a8&0x200)).length;if(live===1&&tick>=target)r.stop();return{tick,live};}",tick+live_ticks)
      assert state['live']<=1,state
      if not state['live']:
       poll('()=>entryModule.applicationSession.snapshot().application.stack.frames===0')
       head=native_eval(page,'(R,C)=>C.inspectApplicationDepartedPet(R)')
       departure_bytes=base64.b64decode(head.pop('encoded'));assert head['nativeReloadVerified'] and hashlib.sha256(departure_bytes).hexdigest()==head['id'],head
       returned_slot,returned_path,returned=admit_native_case_pet(page,poll)
       departures.append({'tick':state['tick'],'head':head,'readmittedTick':returned['application']['tick'],'path':returned_path,'caseSlot':returned_slot['index']})
       print('Pre-shutdown departure/readmission:',json.dumps(departures[-1]),flush=True)
      elif state['tick']>=tick+live_ticks:break
      assert time.monotonic()<live_deadline,'Pre-shutdown gameplay timed out'
      page.wait_for_timeout(50)
     result=native_eval(page,"(r,C,G)=>{r.stop();const m=r.owners.manager,live=m.actors.slice(0,m.actorCount).filter(a=>a&&"+IS_CAT+"(a)&&!(a.execution.field39a8&0x200));if(live.length!==1)throw Error('Populated shutdown requires a live writable cat after stopping');if(G.closePetUpdates.snapshot().count<=0)throw Error('Populated shutdown requires actual pet updates');return{application:r.snapshot()};}")
     admission={'path':admission_path,'caseSlot':slot['index'],'tick':tick,'requestedWorldUpdates':live_ticks,'updates':result['application']['tick']-tick,'petUpdates':native_eval(page,'(R,C,G)=>G.closePetUpdates.snapshot()'),'departures':departures}
     print('Populated close admission:',json.dumps(admission),flush=True)
    app=result['application'];assert app['phase']==2 and app['tick']>=1,app
    print('Native close: initialized phase 2, tick',app['tick'],flush=True)
    census=native_eval(page,"R=>{const rows=new Map();for(const actor of R.owners.manager.actors.slice(0,R.owners.manager.actorCount)){if(!actor)continue;const s=actor.execution??actor,t=s.field0,key=t?.module?`${t.module.container}:0x${t.rva.toString(16)}`:`EXE:0x${t?.address?.toString(16)}`;rows.set(key,(rows.get(key)??0)+1);}return Object.fromEntries(rows);}")
    print('Native close actor census:',json.dumps(census,sort_keys=True),flush=True)
    assert app['stack']=={'frames':0,'bytes':0} and app['display']['leases']==0,app
    assert app['messages']['timers']==0 and not app['messages']['faulted'],app
    assert intro==['2006'],intro;assert not offline,offline;assert not errors,errors;assert not failures,failures
    assert not any(url.endswith('/petz/simulation-clock.js') for url in requests),requests
    canvas=page.evaluate("()=>{const c=document.querySelector('[role=menubar]').parentElement.querySelector('canvas');const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<pixels.length;i+=4)colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);return{width:c.width,height:c.height,colors:colors.size};}")
    assert canvas['colors']>1,canvas
    if restart:
     # The old session was tested offline. Its replacement needs access to the bundle again.
     page.context.set_offline(False);page.context.unroute('**/*',block)
     check_restart(page,Path(CAT_FILE).name,errors,poll,switch_room,worker,tour)
     return
    durable_before_close=None
    if populated:durable_before_close=page.evaluate("async()=>{const store=await petStoreModule.openBrowserNativePetStorage();try{return(await store.loadFiles()).find(f=>f.name==='"+Path(CAT_FILE).name+"').id;}finally{store.close();}}")
    def request_close():
     if menu_exit:
      page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click()
      print('Native File menu:',page.get_by_role('menu').all_text_contents(),'errors:',errors,flush=True)
      assert not errors,errors
      page.get_by_role('menuitem',name=re.compile(r'^Exit(?:\s|$)',re.I)).click()
      page.evaluate('entryModule.applicationSession.runtime.start()')
     else:
      request_public_close(page)
      page.evaluate('entryModule.applicationSession.runtime.start()')
    request_close()
    dialog=page.get_by_role('alertdialog')
    def wait_confirmation():
     deadline=time.monotonic()+30
     while time.monotonic()<deadline:
      assert not errors,errors
      state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return{phase:s.phase,error:s.error?.stack??null};}")
      assert not state['error'],state
      if dialog.count() and dialog.is_visible():return
      page.wait_for_timeout(100)
     raise AssertionError('Native confirmation did not open: '+json.dumps(state))
    wait_confirmation()
    assert dialog.get_by_role('button',name='Yes',exact=True).count()==1
    page.keyboard.press('Escape');assert dialog.is_visible()
    dialog.get_by_role('button',name='No',exact=True).click()
    deadline=time.monotonic()+10
    while time.monotonic()<deadline:
     cancelled=page.evaluate('entryModule.applicationSession.snapshot()')
     if cancelled['phase']!='closing':break
     page.wait_for_timeout(50)
    assert cancelled['phase']==('playing' if menu_exit else 'stopped') and cancelled['application']['stack']['frames']==0,cancelled
    if menu_exit:native_eval(page,'R=>R.stop()')
    assert native_eval(page,'R=>R.owners.world.getShlGlobals().field550')==0
    if populated:
     imported=page.evaluate("async()=>{const store=await petStoreModule.openBrowserNativePetStorage();try{return(await store.loadFiles()).find(f=>f.name==='"+Path(CAT_FILE).name+"').id;}finally{store.close();}}")
     assert imported==durable_before_close,'No must leave the prior durable head unchanged before shutdown save'
    print('Native close: Escape/No balanced; beginning Yes cleanup',flush=True)
    request_close()
    wait_confirmation();dialog.get_by_role('button',name='Yes',exact=True).click()
    deadline=time.monotonic()+120;closed=None
    while time.monotonic()<deadline:
     state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();return {...s,error:s.error?.stack??null};}")
     if state.get('error'):raise RuntimeError(state['error'])
     if state['phase']=='closed':closed=state;break
     page.wait_for_timeout(100)
    assert closed is not None,'Native shutdown did not complete'
    page.get_by_role('status').filter(has_text='Game closed.').wait_for(timeout=30000)
    if heap_audit:
     inventory=page.evaluate('entryModule.applicationSession.runtime.owners.heap.allocationInventory()')
     target=Path('local/native-close-heap-inventory.json');target.write_text(json.dumps(inventory,indent=2),encoding='utf-8')
     print('Native close surviving allocation inventory:',len(inventory),'rows in',target,flush=True)
    persisted=None
    if populated:
     persisted=page.evaluate("async()=>{const store=await petStoreModule.openBrowserNativePetStorage();try{const f=(await store.loadFiles()).find(f=>f.name==='"+Path(CAT_FILE).name+"');if(!f)throw Error('Shutdown lost the durable cat');return{name:f.name,id:f.id,bytes:f.bytes.length,encoded:btoa(Array.from(f.bytes,b=>String.fromCharCode(b)).join(''))};}finally{store.close();}}")
     encoded=persisted.pop('encoded');saved=base64.b64decode(encoded);assert saved!=original;assert hashlib.sha256(saved).hexdigest()==persisted['id'];assert original_path.read_bytes()==original
     artifact=Path('local')/(f'native-populated-close-{Path(CAT_FILE).name}' if live_ticks==10 else f'native-populated-close-{live_ticks}-{Path(CAT_FILE).name}');artifact.write_bytes(saved);persisted['artifact']=str(artifact)
     editor=subprocess.run([str(Path('.venv/Lib/site-packages/playwright/driver/node.exe')),'--input-type=module','-e',"import * as p from './web/petz/pet-save.js';import fs from 'node:fs';import assert from 'node:assert/strict';const b=new Uint8Array(Buffer.from(fs.readFileSync(0,'utf8'),'base64')),h=p.inspectPetHeader(b),original=p.inspectPetHeader(new Uint8Array(fs.readFileSync('"+original_path.as_posix()+"')));for(const k of ['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(h[k],original[k],k);assert.equal(h.name,'"+Path(CAT_FILE).stem+"');assert.equal(p.inspectPetAppearance(b).payloadChecksumVerified,true);p.inspectPetBehavior(b);p.inspectPetAssociations(b);console.log(JSON.stringify({name:h.name,checksum:true}));"],input=encoded,text=True,capture_output=True)
     assert editor.returncode==0,editor.stderr;persisted['independentEditor']=json.loads(editor.stdout)
     native_env=dict(os.environ,PETZ_CLOSED_PET_FILE=str(artifact.resolve()))
     native=subprocess.run([str(Path('.venv/Lib/site-packages/playwright/driver/node.exe')),'--test','--test-name-pattern=closed-session durable cat','tests/petz/native-closed-pet-original.test.mjs'],env=native_env,text=True,encoding='utf-8',capture_output=True,timeout=120)
     assert native.returncode==0,native.stdout+'\n'+native.stderr;assert 'pass 1' in native.stdout,native.stdout;persisted['freshNativeReload']=True
     assert original_path.read_bytes()==original

    if populated:print('Populated shutdown saved-file validation: '+json.dumps(persisted),flush=True)
    assert closed['application']['stack']=={'frames':0,'bytes':0},closed
    assert closed['application']['heap']=={'heapAllocations':0,'globalAllocations':0,'globalLocks':0,'allocatedBytes':0},closed
    assert all(value==0 for value in closed['application']['watchers'].values()),closed
    assert closed['application']['audio']=={'interfaces':0,'comInitializations':0} and closed['application']['mixers']==0,closed
    assert closed['application']['graphics']['ownedBitmaps']==0 and closed['application']['graphics']['ownedBytes']==0,closed
    assert closed['application']['windows']=={'classes':0,'windows':0},closed
    assert closed['application']['messages']['windows']==0 and closed['application']['messages']['timers']==0 and closed['application']['messages']['queued']==0,closed
    assert closed['application']['display']['windows']==0 and closed['application']['display']['leases']==0 and closed['application']['input']['disposed'],closed
    assert not closed['application']['messages']['faulted'] and not closed['application']['messages']['scheduled'],closed
    assert not offline and not errors and not failures,(offline,errors,failures)
    print(json.dumps({'populated':populated,'admission':admission,'persisted':persisted,'nativeMenuExit':menu_exit,'closed':closed,'cancelBalanced':True,'escapeStayedOpen':True,'offlineRequests':offline}),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main('--worker' in sys.argv[1:])
