"""Two original pets through public import, native Case admission, save and reload."""
from tests.petz.native_manual_save import save_petz
import base64,hashlib,json,os,subprocess,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from urllib.parse import urlsplit
from tests.petz.peer_reinforcement_trace import snapshot_trace_modules
from tests.petz.bounded_browser_probe import BoundedBrowserProbe
from tests.petz.native_application_context import native,load_native_fixtures
from tests.petz.built_pets import pet_rows, pet_id
import sys
# Native inspection runs where the Application runs (page or worker).
TWO_PET='/tests/petz/native-two-pet-persistence-fixture.js'

# The two cats, built together for the run (tests/petz/built_pets.py: their own IDs, 3000 and 3001, which a fresh
# profile keeps); main() sets PETS.
PETS=None
def built_two_pets():
 rows=pet_rows('maleCat','secondFemaleCat')
 return [{'id':pet_id(rows[r]['file']),'filename':rows[r]['file'].name,'file':rows[r]['file']} for r in ('maleCat','secondFemaleCat')]
def main():
 global PETS;PETS=built_two_pets()
 ticks=int(os.environ.get('PETZ_TWO_PET_TICKS','30'));assert ticks>=10
 relationships=os.environ.get('PETZ_TWO_PET_RELATIONSHIP')=='1'
 relationship_seconds=int(os.environ.get('PETZ_TWO_PET_RELATIONSHIP_SECONDS','180'));assert relationship_seconds>0
 tracing=os.environ.get('PETZ_TWO_PET_REINFORCEMENT_TRACE')=='1'
 worker='--worker' in sys.argv[1:]
 assert not (tracing and worker),'The reinforcement trace requires the main-thread runtime'
 trace_modules,trace_hash=snapshot_trace_modules() if tracing else ({},None)
 if tracing:print('Diagnostic-only reinforcement trace; wall-clock timing may differ. Module snapshot:',trace_hash,flush=True)
 originals={p['filename']:p['file'].read_bytes() for p in PETS}
 base=handler_for(load_project_assets())
 class Handler(base):
  def log_message(self,*args):pass
  def do_GET(self):
   data=trace_modules.get(urlsplit(self.path).path)
   if data is None:return super().do_GET()
   self.send_response(200);self.send_header('Content-Type','text/javascript; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(data)
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as playwright:
   browser=playwright.chromium.launch(channel='msedge',headless=True)
   probe=BoundedBrowserProbe(None);evaluate=probe.evaluate;last_trace=None
   try:
    probe.capture_browser(browser)
    page=browser.new_page(viewport={'width':1200,'height':900});errors=[];offline=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda e:errors.append(e.text) if e.type=='error' and not e.text.startswith('Failed to load resource:') else None);page.on('response',lambda r:errors.append(f'HTTP {r.status}: {r.url}') if r.status>=400 and not r.url.endswith('/favicon.ico') else None)
    probe.page=page;last_trace_at=time.monotonic()
    page.on('crash',lambda *_:probe.unavailable('page crash event'))
    page.on('close',lambda *_:probe.unavailable('page close event'))
    browser.on('disconnected',lambda *_:probe.unavailable('browser disconnected event'))
    def flush_trace(force=False):
     nonlocal last_trace_at,last_trace
     if not tracing or probe.failure is not None:return
     now=time.monotonic()
     if not force and now-last_trace_at<30:return
     snapshot={**evaluate('()=>({trace:window.peerReinforcementTrace?.snapshot()??null,applicationTick:window.entryModule?.applicationSession?.snapshot().application?.tick??null,completedPetUpdates:null})'),'completedPetUpdates':nat('(R,C,G)=>G.twoPetCounts?.()??null')}
     last_trace={'elapsedSeconds':round(now-trace_started,3),**snapshot}
     print('Diagnostic reinforcement checkpoint:',json.dumps(last_trace),flush=True)
     last_trace_at=now
    trace_started=time.monotonic()
    # The browser's own request for the page icon (index.html) is not the game's.
    def block(route):
     if not route.request.url.endswith('/icons/favicon-32.png'):offline.append(route.request.url)
     route.abort()
    def check():
     # A pet of 50 or more without the Happy Pet Certificate earns it (dialog 235) on its first update out; while it is
     # open the File menu is disabled. The built Calico female cat carries it already, so none is expected.
     certificate=page.locator('[role=dialog][data-native-dialog-id="235"] [data-native-control-id="1"]')
     if certificate.count() and certificate.is_enabled():certificate.click();page.wait_for_function("()=>!document.querySelector('[data-native-dialog-id=\"235\"]')",timeout=30000)
     flush_trace()
     failure=evaluate('()=>entryModule.applicationSession.snapshot().error?.stack??null')
     if errors or failure:
      print('Peer relationship observation:',json.dumps(nat('(R,C,G)=>G.peerRelationshipChanges?.()??null')),flush=True)
      print('Failed peer progress:',json.dumps({'application':evaluate('()=>entryModule.applicationSession.snapshot().application'),'pets':nat('(R,C,G,ids)=>R?C.inspectTwoPets(R,ids):null',[p['id'] for p in PETS])}),flush=True)
      try:
       diagnostic=nat("""R=>{const {world,heap,windows,windowPlatform}=R.owners,a=world.global66a820,m=a.fieldc28,s=world.getShlGlobals(),word=(o,n)=>{const b=heap.bytes(o,n,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},v=heap.readPointer(m,24);return{area:a.name??a.execution?.name,mapBytes:heap.bytes(m).length,map:[12,16,20].map(n=>word(m,n)),horizonBytes:heap.bytes(v).length,shell:[684,688,692,696].map(n=>word(s,n)),elementWidth:windows.windowElement(s.field540).style.width};}""")
       print('Failure geometry: '+json.dumps(diagnostic),flush=True)
      except Exception as diagnostic_error:print('Failure geometry unavailable: '+str(diagnostic_error),flush=True)
      raise AssertionError(errors or failure)
     failure=evaluate('()=>entryModule.applicationSession.snapshot().error?.stack??null')
     if failure:raise RuntimeError(failure)
    nat=lambda source,arg=None:native(page,source,arg,fixtures=TWO_PET)
    def poll(expression,arg=None,timeout=120,where='page'):
     deadline=time.monotonic()+timeout
     while time.monotonic()<deadline:
      check()
      if (nat(expression,arg) if where=='native' else evaluate(expression,arg)):return
      page.wait_for_timeout(50)
     raise AssertionError('Timed out: '+expression+' '+json.dumps(evaluate('()=>entryModule.applicationSession.snapshot()')))
    def modules():
     evaluate("async()=>{window.entryModule=await import('/petz/app.js');window.twoPetChecks=await import('/tests/petz/native-two-pet-persistence-fixture.js');}")
     if tracing:evaluate("async ids=>{const {installPeerReinforcementTrace}=await import('/tests/petz/native-peer-reinforcement-trace.js');window.peerReinforcementTrace=installPeerReinforcementTrace({runtime:()=>entryModule.applicationSession.runtime,ids});}",[p['id'] for p in PETS])
    def start():
     page.get_by_role('button',name='Run',exact=True).click();deadline=time.monotonic()+240;blocked=False;seen=[];last=None;territory_checked=False
     while time.monotonic()<deadline:
      check();state=evaluate('()=>entryModule.applicationSession.snapshot()')
      if state['phase']!=last:last=state['phase'];print('Two-pet application phase:',last,flush=True)
      if not territory_checked and state['phase'] in ('initializing','playing'):
       print('Initial native territory:',json.dumps(nat('(R,C)=>C.inspectInitialTerritoryStorage(R)')),flush=True);territory_checked=True
      if state['phase'] in ('initializing','playing','stopped') and not blocked:load_native_fixtures(page,TWO_PET);page.context.route('**/*',block);page.context.set_offline(True);blocked=True
      if state['phase']=='playing' and state['application']['tick']>=20:return
      dialogs=page.locator('[role=dialog]')
      if dialogs.count():
       dialog=dialogs.last;identity=dialog.get_attribute('data-native-dialog-id')
       if identity not in seen:
        seen.append(identity)
        for control in ('10001','10002'):
         button=dialog.locator('[data-native-control-id="'+control+'"]')
         if button.count() and button.is_enabled():button.click();break
        else:raise AssertionError('Unsupported Intro dialog')
      page.wait_for_timeout(100)
     raise AssertionError('Native startup timeout')
    def admit(pet):
     state=nat('(R,C,G,ids)=>C.inspectTwoPets(R,ids)',[pet['id']])[0]
     if not state['live']:
      slot=nat("""R=>{const {world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,i=[0,1].find(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(i===undefined)throw Error('No empty Case slot');const b=heap.bytes(a,0x3c74+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""")
      # A press made while a dialog of the game is open (the Happy Pet Certificate, answered in check()) is lost with it:
      # a press that brings no menu within ten seconds is made again, as a player would (six presses at most).
      for press in range(6):
       page.mouse.move(slot['x'],slot['y']);page.mouse.down();pressed=evaluate('()=>entryModule.applicationSession.snapshot().application.tick');poll('t=>entryModule.applicationSession.snapshot().application.tick>=t+2',pressed);page.mouse.up()
       try:poll("()=>document.querySelector('[data-native-popup=true]')!==null",timeout=10 if press<5 else 120);break
       except AssertionError as missed:
        if press==5 or not str(missed).startswith('Timed out: '):raise
        print('Case slot press',press+1,'brought no menu; pressing again',flush=True)
      command=page.locator('[data-native-popup=true]').locator('[data-command-id="'+str(pet['id'])+'"]');assert command.is_enabled(),command.text_content();command.click()
     poll('(R,C,G,id)=>C.inspectTwoPets(R,[id]).every(p=>p.live&&p.writable&&p.inCase)',pet['id'],where='native')
     print('Native Case admitted',pet['filename'],flush=True)
    response=page.goto(f'http://127.0.0.1:{server.server_port}/petz/'+('' if worker else '?runtime=main'));assert "'unsafe-eval'" not in response.headers.get('content-security-policy','');modules()
    for pet in PETS:
     page.locator('input[type=file]').set_input_files(str(pet['file']))
     page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
     page.wait_for_function("async name=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).some(file=>file.name===name);}finally{store.close();}}",arg=pet['filename'],timeout=30000)
    start()
    for pet in PETS:admit(pet)
    nat('(R,C,G,ids)=>{G.twoPetCounts=C.observeTwoPets(R,ids);}',[p['id'] for p in PETS]);begin=evaluate('()=>entryModule.applicationSession.snapshot().application.tick')
    peer_before=nat('(R,C,G,{ids,observe})=>{const baseline=C.inspectPeerRelationships(R,ids);if(observe)G.peerRelationshipChanges=C.observePeerRelationshipChanges(R,ids);return baseline;}',{'ids':[p['id'] for p in PETS],'observe':relationships})
    print('Initial peer relationships:',json.dumps(peer_before),flush=True)
    flush_trace(force=True)
    poll('(R,C,G,n)=>Object.values(G.twoPetCounts()).every(count=>count>=n)',ticks,timeout=180,where='native')
    readmissions=[]
    if relationships:
     viewport=page.locator('[role=menubar]').locator('..').locator('canvas').bounding_box();assert viewport
     page.mouse.move(viewport['x']+viewport['width']-10,viewport['y']+10)
     relationship_deadline=time.monotonic()+relationship_seconds;last_report=0
     print('Natural peer observation seconds:',relationship_seconds,flush=True)
     while time.monotonic()<relationship_deadline:
      check();current=nat('(R,C,G,ids)=>C.inspectTwoPets(R,ids)',[p['id'] for p in PETS])
      observed_tick=evaluate('()=>entryModule.applicationSession.snapshot().application.tick')
      if observed_tick>=last_report+100:last_report=observed_tick;print('Natural peer progress:',observed_tick,json.dumps(current),flush=True)
      if not all(p['live'] for p in current):
       poll('()=>entryModule.applicationSession.snapshot().application.stack.frames===0')
       for pet,state in zip(PETS,current):
        if not state['live']:admit(pet);readmissions.append(pet['id'])
      if nat("(R,C,G,{baseline,ids})=>C.diffPeerRelationships(baseline,C.inspectPeerRelationships(R,ids)).length>0",{'baseline':peer_before,'ids':[p['id'] for p in PETS]}):break
      page.wait_for_timeout(50)
     else:
      print('Completed pet updates at observation limit:',json.dumps(evaluate('()=>twoPetCounts()')),flush=True)
      raise AssertionError('No naturally changed peer relationship within bounded observation: '+json.dumps(nat('(R,C,G,ids)=>C.inspectPeerRelationships(R,ids)',[p['id'] for p in PETS])))
    live=nat('(R,C,G,ids)=>C.inspectTwoPets(R,ids)',[p['id'] for p in PETS]);assert all(p['live'] and p['writable'] and p['inCase'] for p in live),live
    updates=nat('(R,C,G)=>G.twoPetCounts()');save_petz(page);poll("()=>[...document.querySelectorAll('[role=status]')].some(e=>!e.hidden&&e.textContent==='Saved 2 pets in this browser.')")
    evaluate('()=>entryModule.applicationSession.stop()');saved=[]
    peer_saved=nat('(R,C,G,ids)=>C.inspectPeerRelationships(R,ids)',[p['id'] for p in PETS])
    peer_changes=nat('(R,C,G)=>G.peerRelationshipChanges?.()??null')
    if relationships:assert peer_changes['changes'],'No peer change observed during a completed native pet update'
    if relationships:assert nat('(R,C,G,[before,after,journal])=>C.persistentPeerRelationshipChanges(before,after,journal).length>0',[peer_before,peer_saved,peer_changes['changes']]),'No persistent relationship difference matches the latest completed-update observation'
    for pet in PETS:
     record=nat('(R,C,G,pet)=>C.inspectApplicationPersistedPet(R,pet)',{'id':pet['id'],'filename':pet['filename']});encoded=record.pop('encoded');data=base64.b64decode(encoded);assert data!=originals[pet['filename']] and hashlib.sha256(data).hexdigest()==record['id'];record['encoded']=encoded;saved.append(record)
     verify=subprocess.run([str(Path('.venv/Lib/site-packages/playwright/driver/node.exe')),'--input-type=module','-e',"import fs from 'node:fs';import * as p from './web/petz/pet-save.js';import assert from 'node:assert/strict';const b=new Uint8Array(Buffer.from(fs.readFileSync(0,'utf8'),'base64')),old=new Uint8Array(fs.readFileSync(process.argv[1])),a=p.inspectPetHeader(b),o=p.inspectPetHeader(old);for(const k of ['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(a[k],o[k]);assert.equal(p.inspectPetAppearance(b).payloadChecksumVerified,true);p.inspectPetBehavior(b);p.inspectPetAssociations(b);",str(pet['file'])],input=encoded,text=True,capture_output=True);assert verify.returncode==0,verify.stderr
    before=evaluate('()=>entryModule.applicationSession.snapshot().application');assert before['stack']=={'frames':0,'bytes':0} and before['display']['leases']==0 and before['messages']['timers']==0 and not before['messages']['faulted'],before
    if tracing:print('Diagnostic reinforcement trace before reload:',json.dumps(evaluate('()=>peerReinforcementTrace.snapshot()')),flush=True)
    page.context.unroute('**/*',block);page.context.set_offline(False);page.reload();modules();start()
    for pet in PETS:admit(pet)
    evaluate('()=>entryModule.applicationSession.stop()')
    peer_reloaded=nat('(R,C,G,ids)=>C.inspectPeerRelationships(R,ids)',[p['id'] for p in PETS]);assert peer_reloaded==peer_saved,(peer_saved,peer_reloaded)
    for pet,previous in zip(PETS,saved):
     loaded=nat('(R,C,G,pet)=>C.inspectApplicationPersistedPet(R,pet)',{'id':pet['id'],'filename':pet['filename']});assert loaded['encoded']==previous.pop('encoded') and loaded['id']==previous['id'],loaded
     assert (pet['file']).read_bytes()==originals[pet['filename']]
    after=evaluate('()=>entryModule.applicationSession.snapshot().application');assert after['stack']=={'frames':0,'bytes':0} and after['display']['leases']==0 and after['messages']['timers']==0 and not after['messages']['faulted'],after
    check();assert not offline,offline
    print(json.dumps({'diagnosticOnly':tracing,'pristineRelationshipAcceptanceStillRequired':tracing,'pets':saved,'peerBefore':peer_before,'peerSaved':peer_saved,'peerReloaded':peer_reloaded,'peerChanges':peer_changes,'naturalRelationshipChangeRequired':relationships,'relationshipObservationSeconds':relationship_seconds if relationships else None,'publicReadmissions':readmissions,'completedPetUpdates':updates,'initialTick':begin,'simultaneousLiveOwners':live,'pageReloadWithoutReimport':True,'offlineRequests':offline,'application':before}),flush=True)
   finally:
    if tracing and probe.failure is None:
     try:print('Diagnostic reinforcement trace:',json.dumps(evaluate('()=>window.peerReinforcementTrace?.snapshot()??null')),flush=True)
     except Exception as error:print('Diagnostic reinforcement trace unavailable:',str(error),flush=True)
    elif tracing:print('Diagnostic reinforcement trace unavailable:',probe.failure,flush=True)
    if tracing:print('Last successful diagnostic checkpoint:',json.dumps(last_trace),flush=True)
    try:probe.close(browser)
    except Exception as error:
     print('Bounded browser close failed:',str(error),flush=True)
     raise
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
