from tests.petz.native_manual_save import save_petz
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.native_application_context import native,stop_application,load_native_fixtures
"""Actual page startup, Case admission, durable save, and fresh native reload.
--worker opens the default worker runtime (native inspection runs inside the
worker); otherwise ?runtime=main."""
import json,threading,time,base64,subprocess,os,hashlib,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_goto import built_cat, IS_CAT
from tests.petz.built_pets import pet_id

def cleanup_preserving_error(operation,label):
 primary=sys.exc_info()[1]
 try:return operation()
 except Exception as error:
  if primary is None:raise
  print(f'{label} cleanup failed while preserving {type(primary).__name__}: {error}',flush=True)

def save_cpu_profile(session,artifact):
 try:profile=session.send('Profiler.stop')['profile']
 finally:cleanup_preserving_error(session.detach,'CPU profiler detach')
 artifact.parent.mkdir(exist_ok=True);artifact.write_text(json.dumps(profile),encoding='utf-8')
 print('Gameplay CPU profile:',str(artifact),'samples:',len(profile.get('samples',[])),flush=True)

def validate_editor(encoded):
 editor=subprocess.run([str(Path('.venv/Lib/site-packages/playwright/driver/node.exe')),'--input-type=module','-e',"""import * as p from './web/petz/pet-save.js';import fs from 'node:fs';import assert from 'node:assert/strict';const b=new Uint8Array(Buffer.from(fs.readFileSync(0,'utf8'),'base64')),old=new Uint8Array(fs.readFileSync('"""+Path(CAT_FILE).as_posix()+"""')),a=p.inspectPetHeader(b),o=p.inspectPetHeader(old);for(const k of ['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(a[k],o[k],k);assert.equal(p.inspectPetAppearance(b).payloadChecksumVerified,true);p.inspectPetBehavior(b);p.inspectPetAssociations(b);console.log(JSON.stringify({name:a.name,characterId:a.characterId,checksum:true}));"""],input=encoded,text=True,capture_output=True)
 assert editor.returncode==0,editor.stderr;return json.loads(editor.stdout)

# The file of the test male cat built for the run (tests/petz/built_pets.py), under PETZ_APPLICATION_PET_OUT (default
# local/application-persistence).
CAT_FILE=None
def main(worker=False):
 global CAT_FILE;CAT_FILE=built_cat(Path(os.environ.get('PETZ_APPLICATION_PET_OUT','local/application-persistence')))
 live_ticks=int(os.environ.get('PETZ_APPLICATION_PET_TICKS','5'));assert live_ticks>=5
 base=handler_for(load_project_assets())
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   profiler=None
   def finish_profile():
    nonlocal profiler
    if profiler is None:return
    session=profiler;profiler=None
    artifact=Path('local')/f'native-application-persistence-{live_ticks}.cpuprofile'
    cleanup_preserving_error(lambda:save_cpu_profile(session,artifact),'CPU profile')
   try:
    page=browser.new_page(viewport={'width':1200,'height':900});requests=[];errors=[];failures=[];page.on('request',lambda r:requests.append(r.url));page.on('pageerror',lambda e:errors.append(getattr(e,'stack',str(e))));page.on('console',lambda e:errors.append(e.text) if e.type=='error' and not e.text.startswith('Failed to load resource:') else None);page.on('requestfailed',lambda r:None if r.url.endswith('/icons/favicon-32.png') else (failures.append([r.url,r.failure]),print('Request failed:',r.url,r.failure,flush=True)));page.on('response',lambda r:print('HTTP failure:',r.status,r.url,flush=True) if r.status>=400 else None)
    response=page.goto(origin+('/petz/' if worker else '/petz/?runtime=main'));assert "'unsafe-eval'" not in response.headers.get('content-security-policy','')
    page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');window.savedPetChecks=await import('/tests/petz/native-application-persistence-fixture.js');}")
    original=Path(CAT_FILE).read_bytes()
    page.locator('input[type=file]').set_input_files(CAT_FILE)
    page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
    page.get_by_role('button',name='Run',exact=True).click();deadline=time.monotonic()+240;intro=[];offline=[];blocked=False;playing=None;result=None;last_phase=None
    # The browser's own request for the page icon (index.html) is not the game's.
    def block(route):
     if not route.request.url.endswith('/icons/favicon-32.png'):offline.append(route.request.url)
     route.abort()
    def poll(expression,arg=None,timeout=90,where='page'):
     until=time.monotonic()+timeout
     while time.monotonic()<until:
      if errors:
       print('Native errors:', '\n'.join(errors), flush=True)
       print('Failed native progress:',json.dumps(native(page,"(r,C,G)=>{return{application:r?.snapshot(),updates:G.petUpdateObservation?.snapshot()??null,pets:r?.owners.manager.actors.slice(0,r.owners.manager.actorCount).filter(a=>a&&"+IS_CAT+"(a)).map(a=>({id:a.execution.field3694,flags:a.execution.field39a8,state:a.execution.field3d04}))};}")),flush=True)
       raise RuntimeError('\n'.join(errors))
      failure=page.evaluate("()=>{const e=entryModule.applicationSession.snapshot().error;return e?e.stack??String(e):null;}")
      if failure:
       print('Failed native progress:',json.dumps(native(page,"(R,C,G)=>({application:R.snapshot(),updates:G.petUpdateObservation?.snapshot()??null})")),flush=True)
       raise RuntimeError(failure)
      try:
       if (native(page,expression,arg) if where=='native' else page.evaluate(expression,arg)):return
      except Exception as error:
       if 'Live writable cat ownership changed' in str(error):
        print('Departure durable heads:',json.dumps(native(page,'(R,C)=>C.inspectApplicationDurableHeads()')), 'original SHA256:',hashlib.sha256(original).hexdigest(),flush=True)
        print('Departure native evidence:',str(error),flush=True)
       raise
      page.wait_for_timeout(50)
     diagnostic=page.evaluate("()=>{const p=document.querySelector('[data-native-popup=true]');return{snapshot:entryModule.applicationSession.snapshot(),status:document.querySelector('[role=status],[role=alert]')?.textContent,popup:p?{style:p.getAttribute('style'),rect:p.getBoundingClientRect().toJSON()}:null};}")
     diagnostic.update(native(page,"r=>{const w=r?.owners.world,s=w?.getShlGlobals(),c=w?.global66ab54?.execution;return{shell:s?{x:s.field2f8,y:s.field2fc,down:s.flag2da,prior:s.flag2db,popup:s.flag554}:null,case:c?{slot:c.field3dc0,button0:c.field3d14,button1:c.field3d18}:null};}"))
     raise AssertionError('Native UI condition did not complete: '+json.dumps(diagnostic))
    while time.monotonic()<deadline:
     if errors:raise RuntimeError('\n'.join(errors))
     state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();if(s.error)return{error:s.error.stack??String(s.error)};return s;}")
     if state.get('error'):raise RuntimeError(state['error'])
     if state['phase']!=last_phase:last_phase=state['phase'];print('Application phase:',last_phase,flush=True)
     if state['phase'] in ('initializing','playing','stopped') and not blocked:
      load_native_fixtures(page);page.context.route('**/*',block);page.context.set_offline(True);blocked=True
     if state['phase']=='playing' and playing is None:playing=time.monotonic()
     if state['phase']=='playing' and state['application']['tick']>=20:result=state;break
     dialogs=page.locator('[role=dialog]')
     if dialogs.count():
      dialog=dialogs.last;identity=dialog.get_attribute('data-native-dialog-id');button=dialog.locator('[data-native-control-id="10001"]');finish=dialog.locator('[data-native-control-id="10002"]')
      if identity is not None and identity not in intro: # the splash window has no dialog id
       intro.append(identity)
       if button.count() and button.is_enabled():button.click()
       elif finish.count() and finish.is_enabled():finish.click()
       else:raise RuntimeError('Original Intro requires unsupported input')
     page.wait_for_timeout(100)
    assert result is not None,'Page did not complete20 ticks'
    def admit_from_case():return admit_native_case_pet(page,poll)
    slot,admission_path,admitted=admit_from_case()
    if os.environ.get('PETZ_APPLICATION_CPU_PROFILE')=='1':
     profiler=page.context.new_cdp_session(page)
     profiler.send('Profiler.enable');profiler.send('Profiler.setSamplingInterval',{'interval':1000});profiler.send('Profiler.start')
    native(page,'(R,C,G)=>{G.petUpdateObservation=C.observeApplicationPetUpdates(R);}')
    if os.environ.get('PETZ_APPLICATION_MOUSE_CONTACT')=='1':
     # Original Mouse idle activation explicitly rejects a nearby cursor.
     # Move the real pointer away from the Case/lair before waiting for emergence.
     viewport=page.locator('[role=menubar]').locator('..').locator('canvas').bounding_box();assert viewport
     page.mouse.move(viewport['x']+viewport['width']-10,viewport['y']+10)
     print('Mouse contact setup:',native(page,"R=>{const m=R.owners.manager;return m.actors.slice(0,m.actorCount).filter(a=>a?.execution.field0.address===0x5b7124).map(a=>({id:a.execution.field3694,state:a.execution.field3d04,holder:!!a.execution.field3c38,attachment:!!a.execution.field3320,rect:[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c]}));}"),flush=True)
     poll("R=>R.owners.manager.actors.slice(0,R.owners.manager.actorCount).some(a=>a?.execution.field0.address===0x5b7124&&a.execution.field3d04!==1&&!a.execution.field3c38&&!a.execution.field3320)",timeout=120,where='native')
     print('Mouse contact:',native(page,'(R,C)=>C.exerciseApplicationMouseContact(R)'),flush=True)
    tick=admitted['application']['tick'];print('Writable cat admitted:',admission_path,'at tick',tick,'target updates',live_ticks,flush=True)
    departures=[];live_deadline=time.monotonic()+360
    while True:
     poll('()=>true')
     state=native(page,"(runtime,C,G)=>{const m=runtime.owners.manager,p=m.actors.slice(0,m.actorCount).filter(a=>a&&"+IS_CAT+"(a)&&!(a.execution.field39a8&0x200)),c=runtime.owners.world.global66ab54.execution;return{application:runtime.snapshot(),live:p.length,caseSlots:[c.field3d98.fieldc?.execution?.field3694??null,c.field3da8.fieldc?.execution?.field3694??null],updates:G.petUpdateObservation.snapshot()};}")
     assert state['live']<=1,state
     if not state['live']:
      poll("()=>entryModule.applicationSession.snapshot().application.stack.frames===0")
      head=native(page,'(R,C)=>C.inspectApplicationDepartedPet(R)');departure_encoded=head.pop('encoded');departure_bytes=base64.b64decode(departure_encoded)
      assert head['nativeReloadVerified'] and head['id']!=hashlib.sha256(original).hexdigest() and hashlib.sha256(departure_bytes).hexdigest()==head['id'],(state,head)
      head['independentEditor']=validate_editor(departure_encoded)
      assert state['updates']['lastLive']['state']==15 and state['updates']['lastLive']['departing']==1,state
      assert state['caseSlots']==[None,None] and not state['application']['messages']['faulted'],state
      departure={'tick':state['application']['tick'],'updates':state['updates'],'savedHead':head};print('Native Door departure committed:',json.dumps(departure),flush=True)
      returned_slot,returned_route,returned=admit_from_case();departure.update({'readmittedTick':returned['application']['tick'],'readmissionPath':returned_route,'caseSlot':returned_slot['index']});departures.append(departure)
      print('Public Case readmission:',json.dumps(departure),flush=True)
     elif state['application']['tick']>=tick+live_ticks:break
     assert time.monotonic()<live_deadline,'Extended world run timed out'
     page.wait_for_timeout(50)
    update_evidence=native(page,'(R,C,G)=>G.petUpdateObservation.snapshot()')
    finish_profile()

    registry_vacant_slots=native(page,"R=>{const m=R.owners.manager;return m.actors.slice(0,m.actorCount).filter(a=>a===null||a===0).length;}")
    freed_tail=None
    if os.environ.get('PETZ_APPLICATION_FAULT_TAIL')=='1':
     freed_tail=native(page,'(R,C,G)=>{G.registryTailFault=C.injectApplicationFreedRegistryTail(R);return G.registryTailFault.evidence;}')
     print('Freed registry capacity tail:',json.dumps(freed_tail),flush=True)
    try:
     save_petz(page)
     poll("()=>[...document.querySelectorAll('[role=status],[role=alert]')].some(e=>!e.hidden&&(/Saved [1-9][0-9]* pets? in this browser\\./.test(e.textContent)||e.getAttribute('role')==='alert'||e.textContent==='No pets are ready to save.'))")
     save_status=page.locator('[role=status],[role=alert]').all_text_contents();assert any('Saved ' in text and 'in this browser.' in text for text in save_status),save_status
     print('Public Save completed:',save_status,flush=True)
    finally:
     if freed_tail is not None:native(page,'(R,C,G)=>{G.registryTailFault.restore();delete G.registryTailFault;}')
    stop_application(page)
    persisted=native(page,"(R,C)=>C.inspectApplicationPersistedPet(R)")
    encoded=persisted.pop('encoded');saved_bytes=base64.b64decode(encoded);assert saved_bytes!=original,'Actual live save must change the original PET bytes'
    assert hashlib.sha256(saved_bytes).hexdigest()==persisted['id'],'Durable head must address the exact committed bytes'
    persisted['independentEditor']=validate_editor(encoded)
    assert persisted['saved'] and persisted['reloaded'] and persisted['filename']==Path(CAT_FILE).name,persisted
    artifact=Path('local')/f'native-application-persistence-{live_ticks}-{Path(CAT_FILE).name}';artifact.parent.mkdir(exist_ok=True);artifact.write_bytes(saved_bytes);persisted['artifact']=str(artifact)
    result=page.evaluate("()=>entryModule.applicationSession.snapshot()")
    app=result['application'];assert app['phase']==2 and app['tick']>=20,app
    assert app['stack']=={'frames':0,'bytes':0} and app['display']['leases']==0,app
    assert app['messages']['timers']==0 and not app['messages']['faulted'],app
    assert intro==['2006'],intro;assert not offline,offline;assert not errors,errors;assert not failures,failures
    assert not any(url.endswith('/petz/simulation-clock.js') for url in requests),requests
    canvas=page.evaluate("()=>{const c=document.querySelector('[role=menubar]').parentElement.querySelector('canvas');const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<pixels.length;i+=4)colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);return{width:c.width,height:c.height,colors:colors.size};}")
    assert canvas['colors']>1,canvas
    assert Path(CAT_FILE).read_bytes()==original,'The built cat must remain unchanged'
    Path('local').mkdir(exist_ok=True);page.screenshot(path='local/native-application-persistence.png',full_page=True)
    # A second document in the same context must mount the committed head without import.
    page.context.unroute('**/*',block);page.context.set_offline(False)
    page.reload();page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');window.savedPetChecks=await import('/tests/petz/native-application-persistence-fixture.js');}")
    kept=page.evaluate("()=>savedPetChecks.readApplicationDurablePet()");assert kept['encoded']==encoded and kept['id']==persisted['id'],'Reload must keep the exact committed PET bytes'
    page.get_by_role('button',name='Run',exact=True).click()
    reload_deadline=time.monotonic()+240;reload_blocked=False;reload_intro=[];reload_ready=False;mounted=None
    while time.monotonic()<reload_deadline:
     if errors:raise RuntimeError('\n'.join(errors))
     state=page.evaluate("()=>{const s=entryModule.applicationSession.snapshot();if(s.error)return{error:s.error.stack??String(s.error)};return s;}")
     if state.get('error'):raise RuntimeError(state['error'])
     if state['phase'] in ('initializing','playing','stopped') and not reload_blocked:
      load_native_fixtures(page);page.context.route('**/*',block);page.context.set_offline(True);reload_blocked=True
     # The file the game's own file system holds, read before the game can save the pet again by itself.
     if state['phase']=='playing' and mounted is None:
      mounted=native(page,"(R,C,G)=>{if(!R)return null;const file=C.readApplicationMountedPet(R);G.livePetSaves=C.observeApplicationLivePetSaves(R);return file;}")
      if mounted is not None:assert mounted.pop('encoded')==encoded,('Reload must mount the exact committed PET bytes',mounted)
     if mounted is not None and state['phase']=='playing' and state['application']['tick']>=20:reload_ready=True;break
     dialogs=page.locator('[role=dialog]')
     if dialogs.count():
      dialog=dialogs.last;identity=dialog.get_attribute('data-native-dialog-id');button=dialog.locator('[data-native-control-id="10001"]');finish=dialog.locator('[data-native-control-id="10002"]')
      if identity is not None and identity not in reload_intro:
       reload_intro.append(identity)
       if button.count() and button.is_enabled():button.click()
       elif finish.count() and finish.is_enabled():finish.click()
       else:raise RuntimeError('Reloaded original Intro requires unsupported input')
     page.wait_for_timeout(100)
    assert reload_ready,'Persisted page reload did not reach live native updates'
    reload_slot,reload_route,reload_admitted=admit_from_case()
    stop_application(page)
    reloaded=native(page,"(R,C)=>C.inspectApplicationPersistedPet(R)");reloaded_encoded=reloaded.pop('encoded')
    # The game saves a pet itself when it leaves the room: one it brought to the Case Door at the start
    # and that gave up waiting is saved by its destructor (57f770) on the way back into the Case. Only
    # such a save, or the periodic autosave, may have replaced the committed file since it was mounted.
    resaved=native(page,'(R,C,G)=>G.livePetSaves.snapshot()');autosaved=page.evaluate("()=>entryModule.applicationSession.snapshot().application.autosave.completed")
    assert all(save['id']==pet_id(CAT_FILE) and save['state']==15 and save['departing']==1 for save in resaved),resaved
    if resaved or autosaved:
     assert hashlib.sha256(base64.b64decode(reloaded_encoded)).hexdigest()==reloaded['id'],'Durable head must address the bytes the game saved'
     reloaded['independentEditor']=validate_editor(reloaded_encoded)
    else:assert reloaded_encoded==encoded and reloaded['id']==persisted['id'],'A reload without a save must leave the exact committed PET bytes'
    assert reloaded['filename']==persisted['filename'],reloaded
    assert not offline and not errors and not failures,(offline,errors,failures)
    assert Path(CAT_FILE).read_bytes()==original
    reloaded.update({'admissionPath':reload_route,'caseSlot':reload_slot['index'],'withoutReimport':True,'mounted':mounted,'savedAgainByTheGame':resaved,'autosaves':autosaved})
    print(json.dumps({'application':app,'worldUpdates':app['tick']-tick,'requestedWorldUpdates':live_ticks,'petUpdates':update_evidence,'departures':departures,'registryVacantSlots':registry_vacant_slots,'freedRegistryTail':freed_tail,'persisted':persisted,'pageReload':reloaded,'caseSlot':slot['index'],'admissionPath':admission_path,'canvas':canvas,'introPages':intro,'offlineRequests':offline,'elapsedSinceFirstPlayingSeconds':None if playing is None else time.monotonic()-playing}),flush=True)
   finally:
    try:finish_profile()
    finally:cleanup_preserving_error(browser.close,'Browser')
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main('--worker' in sys.argv[1:])
