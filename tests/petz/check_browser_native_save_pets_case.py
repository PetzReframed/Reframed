"""Save pets with one imported pet out (startup brings one out) and one in the Case, then a page reload.

SaveAdoptedPets 4da0f0 saves every non-dependent registry pet, so both files are
committed again; the Case pet's file is its registry PetzInfo. Reload reads the
same durable bytes without reimport. Run with --worker for the worker runtime."""
from tests.petz.native_manual_save import save_petz
import base64,json,subprocess,sys,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.bounded_browser_probe import BoundedBrowserProbe
from tests.petz.native_application_context import native,load_native_fixtures
from tests.petz.built_pets import pet_rows, pet_id
TWO_PET='/tests/petz/native-two-pet-persistence-fixture.js'
SAVE='/tests/petz/native-save-pets-case-fixture.js'
# The two cats, built together for the run (tests/petz/built_pets.py: their own IDs, 3000 and 3001, which a fresh
# profile keeps); main() sets PETS.
PETS=None
def built_two_pets():
 rows=pet_rows('maleCat','secondFemaleCat')
 return [{'id':pet_id(rows[r]['file']),'filename':rows[r]['file'].name,'file':rows[r]['file']} for r in ('maleCat','secondFemaleCat')]
EDITOR="import fs from 'node:fs';import * as p from './web/petz/pet-save.js';import assert from 'node:assert/strict';const b=new Uint8Array(Buffer.from(fs.readFileSync(0,'utf8'),'base64')),old=new Uint8Array(fs.readFileSync(process.argv[1])),a=p.inspectPetHeader(b),o=p.inspectPetHeader(old);for(const k of ['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(a[k],o[k]);assert.equal(p.inspectPetAppearance(b).payloadChecksumVerified,true);p.inspectPetBehavior(b);p.inspectPetAssociations(b);"
def main():
 global PETS;PETS=built_two_pets()
 worker='--worker' in sys.argv[1:]
 originals={p['filename']:p['file'].read_bytes() for p in PETS}
 base=handler_for(load_project_assets())
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as playwright:
   browser=playwright.chromium.launch(channel='msedge',headless=True)
   probe=BoundedBrowserProbe(None);evaluate=probe.evaluate
   try:
    probe.capture_browser(browser)
    page=browser.new_page(viewport={'width':1200,'height':900});errors=[];offline=[]
    page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda e:errors.append(e.text) if e.type=='error' and not e.text.startswith('Failed to load resource:') else None)
    probe.page=page
    # The browser's own request for the page icon (index.html) is not the game's.
    def block(route):
     if not route.request.url.endswith('/icons/favicon-32.png'):offline.append(route.request.url)
     route.abort()
    def check():
     failure=evaluate('()=>entryModule.applicationSession.snapshot().error?.stack??null')
     if errors or failure:raise AssertionError(errors or failure)
    nat=lambda source,arg=None,fixtures=TWO_PET:native(page,source,arg,fixtures=fixtures)
    # A pet of 50 or more that has not earned the Happy Pet Certificate earns it (dialog 235) on its
    # first update out of the Case. It is modal: the world waits for its OK. The built Calico female
    # cat carries it already (tests/petz/native-built-pet-fixture.js), so none is expected.
    certificates=[]
    def answer_certificate():
     ok=page.locator('[role=dialog][data-native-dialog-id="235"] [data-native-control-id="1"]')
     if not ok.count():return False
     certificates.append(evaluate('()=>entryModule.applicationSession.snapshot().application.tick'));ok.click()
     page.wait_for_function("()=>!document.querySelector('[data-native-dialog-id=\"235\"]')",timeout=30000);return True
    def poll(expression,arg=None,timeout=180,where='page',fixtures=TWO_PET):
     deadline=time.monotonic()+timeout
     while time.monotonic()<deadline:
      check();answer_certificate()
      if (nat(expression,arg,fixtures) if where=='native' else evaluate(expression,arg)):return
      page.wait_for_timeout(50)
     raise AssertionError('Timed out: '+expression+' blocked='+json.dumps(offline)+' dialogs='+json.dumps(evaluate("()=>[...document.querySelectorAll('[role=dialog]')].map(d=>[d.getAttribute('data-native-dialog-id'),d.innerText.slice(0,300)])"))+' '+json.dumps(evaluate('()=>entryModule.applicationSession.snapshot()')))
    def modules():evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
    def start():
     page.get_by_role('button',name='Run',exact=True).click();deadline=time.monotonic()+300;blocked=False;seen=[]
     while time.monotonic()<deadline:
      check();state=evaluate('()=>entryModule.applicationSession.snapshot()')
      if state['phase'] in ('initializing','playing','stopped') and not blocked:load_native_fixtures(page,TWO_PET);load_native_fixtures(page,SAVE);page.context.route('**/*',block);page.context.set_offline(True);blocked=True
      if state['phase']=='playing' and state['application']['tick']>=20:return
      dialogs=page.locator('[role=dialog]')
      if answer_certificate():pass
      elif dialogs.count():
       dialog=dialogs.last;identity=dialog.get_attribute('data-native-dialog-id')
       if identity not in seen and identity!='235':
        seen.append(identity)
        for control in ('10001','10002'):
         button=dialog.locator('[data-native-control-id="'+control+'"]')
         if button.count() and button.is_enabled():button.click();break
        else:raise AssertionError('Unsupported Intro dialog '+str(identity))
      page.wait_for_timeout(100)
     raise AssertionError('Native startup timeout')
    def heads():return {h['name']:h for h in nat('(R,C)=>C.inspectDurableHeads()',fixtures=SAVE)}
    def editor(name,encoded):
     result=subprocess.run([str(Path('.venv/Lib/site-packages/playwright/driver/node.exe')),'--input-type=module','-e',EDITOR,str(next(p['file'] for p in PETS if p['filename']==name))],input=encoded,text=True,capture_output=True)
     assert result.returncode==0,result.stderr
    response=page.goto(f'http://127.0.0.1:{server.server_port}/petz/'+('' if worker else '?runtime=main'));assert "'unsafe-eval'" not in response.headers.get('content-security-policy','');modules()
    for pet in PETS:
     page.locator('input[type=file]').set_input_files(str(pet['file']))
     page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
     page.wait_for_function("async name=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).some(file=>file.name===name);}finally{store.close();}}",arg=pet['filename'],timeout=30000)
    start()
    # Startup brings one of the two pets out by itself, not always the same one;
    # that pet is the one out, the other stays in the Case.
    live=nat('(R,C,G,ids)=>C.inspectTwoPets(R,ids)',[p['id'] for p in PETS]);print('Live at start:',json.dumps(live),flush=True)
    out=[p for p,state in zip(PETS,live) if state['live']];assert len(out)==1,live;OUT=out[0];CASE=next(p for p in PETS if p is not OUT)
    out_name,case_name=OUT['filename'][:-4],CASE['filename'][:-4]
    nat('(R,C,G,ids)=>{G.saveCaseCounts=C.observeTwoPets(R,ids);}',[OUT['id']])
    poll('(R,C,G)=>Object.values(G.saveCaseCounts()).every(count=>count>=10)',where='native')
    roster=nat('(R,C)=>C.inspectRegistry(R)',fixtures=SAVE)
    by_name={r['name']:r for r in roster}
    assert by_name[out_name]['live'] and not by_name[case_name]['live'],roster
    assert all(r['info'] and not r['dependent'] for r in roster),roster
    expected=[r['name']+'.pet' for r in roster if r['info'] and not r['dependent']]
    imported=heads();assert sorted(imported)==sorted(p['filename'] for p in PETS),list(imported)
    save_petz(page)
    poll(f"()=>[...document.querySelectorAll('[role=status]')].some(e=>!e.hidden&&e.textContent==='Saved {len(expected)} pets in this browser.')")
    evaluate('()=>entryModule.applicationSession.stop()')
    saved=heads()
    for name in expected:assert saved[name]['stat']!=imported[name]['stat'] or saved[name]['id']!=imported[name]['id'],('not committed again',name,imported[name]['stat'],saved[name]['stat'])
    stored=nat('(R,C,G,name)=>C.inspectStoredRegistryPet(R,name)',case_name,fixtures=SAVE)
    for name in expected:editor(name,saved[name]['encoded'])
    case_bytes=base64.b64decode(saved[CASE['filename']]['encoded']);changed=[i for i in range(min(len(case_bytes),len(originals[CASE['filename']]))) if case_bytes[i]!=originals[CASE['filename']][i]]
    before=evaluate('()=>entryModule.applicationSession.snapshot().application');assert before['stack']=={'frames':0,'bytes':0} and before['display']['leases']==0 and before['messages']['timers']==0 and not before['messages']['faulted'],before
    page.context.unroute('**/*',block);page.context.set_offline(False);page.reload();modules();start()
    evaluate('()=>entryModule.applicationSession.stop()')
    reloaded=heads()
    for name in expected:assert reloaded[name]['encoded']==saved[name]['encoded'] and reloaded[name]['id']==saved[name]['id'],name
    after_case=nat('(R,C)=>C.inspectRegistry(R)',fixtures=SAVE);assert [r['name']+'.pet' for r in after_case if r['info'] and not r['dependent']]==expected,after_case
    for pet in PETS:assert (pet['file']).read_bytes()==originals[pet['filename']]
    check();assert not offline,offline
    print(json.dumps({'runtime':'worker' if worker else 'main','registryOrder':expected,'saved':{n:{'id':saved[n]['id'],'bytes':len(base64.b64decode(saved[n]['encoded'])),'stat':saved[n]['stat']} for n in expected},'imported':{n:{'id':imported[n]['id'],'stat':imported[n]['stat']} for n in expected},'caseStored':stored,'out':OUT['filename'],'case':CASE['filename'],'certificateTicks':certificates,'caseBytesChangedFromImport':len(changed),'reloadedRegistry':after_case,'pageReloadWithoutReimport':True,'offlineRequests':offline}),flush=True)
   finally:probe.close(browser)
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
