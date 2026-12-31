"""Tools > Basic Petz Editor on the development page.

One pet, the male cat, is made by the port's own adoption (tests/petz/build-test-pets.mjs) and imported into the game,
and comes out into the room. The check opens Tools > Basic Petz Editor... twice:

1. One of your petz: the male cat. It requires that the game was saved (the pet's stored file is written again) and
   paused (the game's tick stands still and the Debug pause holds), that the editor covers the whole browser window
   with the pet's file open (its name in the title, its two definitions, a valid inspection) and the page under it
   inert, and that Back to the game resumes the game and gives the page back.
2. A new pet from a template: a female of the first cat breed the window offers, age 30. The same requirements, with
   the breed's name in the title, and the game's pets unchanged: no new pet out or in the Case, no new stored file.

What the visual editor's preview line says is recorded, not required: tests/petz/check_browser_pet_editor_visual.py
checks the visual editor. Screenshots and evidence.json go to --out.

  python -m tests.petz.check_browser_pet_editor --out DIRECTORY [--runtime worker|main]"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,json,re,threading,traceback
from playwright.sync_api import sync_playwright
from server.shared.server import PetzHTTPServer,handler_for
from server.petz.import_assets import load_project_assets
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.native_application_context import native,application_worker
from tests.petz.built_pets import build_pets

STORED="async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return Object.fromEntries((await store.loadFiles()).map(file=>[file.name,file.id]));}finally{store.close();}}"
PANEL='[data-browser-options="editor"]'
# The editor window: on top, the size of the browser window, and the game's page under it inert.
WINDOW="()=>{const e=document.querySelector('.pet-editor');if(!e)return null;const r=e.getBoundingClientRect(),c=document.querySelector('canvas');"\
 "return{left:r.left,top:r.top,width:r.width,height:r.height,viewWidth:innerWidth,viewHeight:innerHeight,gameInert:Boolean(c?.closest('[inert]')),"\
 "title:document.getElementById('editor-frame-title').textContent,status:document.getElementById('editor-status').textContent,"\
 "definitions:[...document.getElementById('editor-definition').options].map(o=>o.textContent),validation:document.getElementById('editor-validation').textContent,"\
 "error:document.getElementById('editor-error').hidden?'':document.getElementById('editor-error').textContent,preview:document.getElementById('visual-status').textContent};}"

def run(a):
 built=build_pets(a.out/'pets','maleCat');files=[row['file'] for row in built];name=built[0]['name']
 e={'status':'running','runtime':a.runtime,'pets':[{**row,'file':str(row['file'])} for row in built]};s=browser=pw=None
 def save(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2),encoding='utf-8');print(stage,flush=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'fps':20,'maxPets':2,'maxPetsCap':10})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED
 try:
  pw=sync_playwright().start();browser=pw.chromium.launch(channel='msedge',headless=True);soak.ADOPTED=files[0].parent
  s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,[p.name for p in files],print);page=s.page
  assert bool(application_worker(page))==(a.runtime=='worker')
  s.admit_all(1);s.rest();s.wait(20)
  cheats=lambda:native(page,'R=>R.cheatOptions.snapshot()')
  paused=lambda:native(page,'async R=>(await R.debugOptions.status()).paused')
  pets=lambda:sorted(p['name'] for p in cheats()['pets']+cheats()['awayPets'])
  assert pets()==[name],pets()
  def open_editor(choose,screenshot):
   page.get_by_role('menubar').get_by_role('menuitem',name='Tools',exact=True).click();page.get_by_role('menuitem',name='Basic Petz Editor...',exact=True).click()
   panel=page.locator(PANEL);panel.wait_for(state='visible',timeout=60000)
   s.poll("()=>document.querySelector('[data-browser-options=editor] [role=dialog]')?.getAttribute('aria-busy')==='false'",timeout=120)
   status=panel.locator('[data-pet-editor="status"]').inner_text();assert status=='Choose a pet, then Open in the editor.',status
   ticks=s.tick();s.wait(5);assert s.tick()>ticks,'the chooser does not pause the game'
   choose(panel);panel.screenshot(path=str(a.out/f'{screenshot}-chooser.png'))
   before=page.evaluate(STORED);panel.locator('[data-pet-editor="open"]').click()
   page.locator('.pet-editor').wait_for(state='visible',timeout=120000);page.locator(PANEL).wait_for(state='detached',timeout=60000)
   return before
  def editor_open(title,file,before,written):
   """The editor window: the whole browser window, the pet open, the game paused and saved, the page inert."""
   page.wait_for_function("()=>document.getElementById('editor-definition')?.options.length===2",timeout=60000)
   window=page.evaluate(WINDOW);e.setdefault('windows',[]).append(window)
   assert window['left']==0 and window['top']==0 and window['width']==window['viewWidth'] and window['height']==window['viewHeight'],window
   assert window['gameInert'],'the game\'s page is inert under the editor'
   assert window['title']==f'Editor: {title}',window['title'];assert window['status']==f'Opened {file}. The game\'s file is unchanged.',window['status']
   assert window['definitions']==['Adult definition','Juvenile definition'],window['definitions'];assert 'checksums match' in window['validation'],window['validation'];assert window['error']=='',window['error']
   assert paused(),'the game is paused';ticks=s.tick();page.wait_for_timeout(1500);assert s.tick()==ticks,'the game\'s tick stands still under the editor'
   stored=page.evaluate(STORED);assert written(before,stored),(before,stored)
   page.screenshot(path=str(a.out/f'editor-{len(e["windows"])}.png'))
  def back():
   page.locator('#editor-back').click();page.locator('.pet-editor').wait_for(state='detached',timeout=60000)
   assert not paused(),'Back to the game resumes';ticks=s.tick();s.wait(5);assert s.tick()>ticks
   assert not page.evaluate("()=>Boolean(document.querySelector('canvas')?.closest('[inert]'))"),'the page is given back'
  # 1. The male cat, out in the room.
  def pet(panel):
   panel.locator('select[data-pet-editor="source"]').select_option('pet')
   select=panel.locator('select[data-pet-editor="pet"]');option=select.locator('option').filter(has_text=re.compile('^'+re.escape(name)+' '))
   select.select_option(option.get_attribute('value'))
  before=open_editor(pet,'pet')
  editor_open(name,name+'.pet',before,lambda old,new:new[name+'.pet']!=old[name+'.pet'])
  e['previewPet']=page.evaluate(WINDOW)['preview'];back();save('pet')
  # 2. A template: a female of the first cat breed, age 30. Nothing joins the player's pets.
  chosen={}
  def template(panel):
   panel.locator('select[data-pet-editor="source"]').select_option('template')
   panel.locator('select[data-pet-editor="kind"]').select_option('cat')
   breed=panel.locator('select[data-pet-editor="breed"]');chosen['breed']=breed.locator('option').first.text_content();breed.select_option(index=0)
   panel.locator('select[data-pet-editor="sex"]').select_option('female');panel.locator('input[data-pet-editor="age"]').fill('30')
  before=open_editor(template,'template')
  stored_names=lambda old,new:set(new)==set(old)
  title=page.evaluate("()=>document.getElementById('editor-frame-title').textContent").removeprefix('Editor: ')
  editor_open(title,title+'.pet',before,stored_names);e['template']={'breed':chosen['breed'],'name':title}
  assert pets()==[name],'the template pet is not one of the player\'s pets: '+repr(pets())
  e['previewTemplate']=page.evaluate(WINDOW)['preview'];back();assert pets()==[name]
  s.check();e['status']='passed';save('passed')
 except BaseException as error:
  e.update(status='failed',error=repr(error),traceback=traceback.format_exc())
  try:
   if s:s.page.screenshot(path=str(a.out/'failure.png'))
  except Exception:pass
  save('failure')
 finally:
  if s:
   try:s.close()
   except Exception as error:e.update(status='failed',contextCloseError=repr(error))
  if browser:
   try:browser.close()
   except Exception as error:e.update(status='failed',browserCloseError=repr(error))
  if pw:pw.stop()
  soak.ADOPTED=old;server.shutdown();server.server_close();save('terminal')
 return 0 if e['status']=='passed' else 1

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',required=True,type=Path);a=p.parse_args()
 a.out=a.out.resolve();a.out.mkdir(parents=True,exist_ok=True);raise SystemExit(run(a))
