"""Tools > Breed on the production page.

A male and a female cat are made by the port's own adoption (tests/petz/build-test-pets.mjs) and imported into a
game that allows four pets out. One of them is taken out of the Case; the other stays put away. The check opens
Tools > Breed, chooses the pet that is out and the one that is put away, and makes two litters through the window:
three kids put away with nothing ticked, then four more with an age, one sex and a trimmed family tree, out in the
room, where the Case has room for three. It requires the window's own sentences, every kid named from the tool's list
(web/content/pet-names/kids-en.json), the kids' files in the browser's pet storage, the put-away kids in the Case's
list of pets, the kids out in the room with the chosen age and sex, a parent out that is not pregnant, and a game that
still runs. For the put-away parent it requires that the pet is
still in the Case's list, that no sprite of it is in the room and that its stored file is the same file as before.
The window has no Close button: its Help button, at the right end of its Refresh row (no row of its own, so it adds
no height and the window does not scroll), opens the window's own Help page from its top, in its title band, above
the window; its caption's X closes it. Screenshots of the window go to --out.

  python -m tests.petz.check_browser_breed_tool --out DIRECTORY [--runtime worker|main]

It takes about six to ten minutes: two pets are built, the game starts once, and each kid is a pet the game loads,
pictures and saves."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,json,re,threading,traceback
from playwright.sync_api import sync_playwright
from server.shared.server import PetzHTTPServer,handler_for
from server.petz.import_assets import load_project_assets
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.native_application_context import native,application_worker
from tests.petz.built_pets import build_pets
from tests.petz.check_browser_classic_panels import help_row

# The stored pet files by name, each with the identity the storage keeps for its bytes.
STORED="async()=>{const {openBrowserNativePetStorage}=await import('/petz/browser-native-pet-storage.js'),store=await openBrowserNativePetStorage();try{return Object.fromEntries((await store.loadFiles()).map(file=>[file.name,file.id]));}finally{store.close();}}"
PANEL='[data-browser-options="breed"]'
# The help the window's Help button opened: the title in its title band, the start of its text and how far that is
# scrolled, its layer against the window's, and whether a press on its caption reaches it (it lies above the window).
HELP_SHOWN=r"""()=>{const v=document.querySelector('[data-help-viewer=true]'),b=v.querySelector('[data-help-region=body]'),o=document.querySelector('[data-browser-options="breed"]');
 const caption=v.querySelector('.nd-caption').getBoundingClientRect(),hit=document.elementFromPoint(caption.x+30,caption.y+caption.height/2);
 return{open:v.dataset.helpOpen,title:v.querySelector('[data-help-region=nonScroll]').textContent,text:b.innerText.trim().slice(0,60),scrolled:b.scrollTop,helpZ:Number(v.style.zIndex),windowZ:Number(getComputedStyle(o).zIndex),onTop:v.contains(hit)};}"""
# The window's Help page: its title, then its first paragraph.
HELP_PAGE=(ROOT/'web'/'content'/'help'/'breed-tool.md').read_text(encoding='utf-8').split('\n\n')[:2]
# The names the tool gives its kids (web/petz/browser-pet-names.js), fetched by the game as it runs.
KIDS=set(json.loads((ROOT/'web'/'content'/'pet-names'/'kids-en.json').read_text(encoding='ascii')))

def run(a):
 # The parents: the test cat pair, built for the run; their names come from the build.
 built=build_pets(a.out/'pets','maleCat','femaleCat');files=[row['file'] for row in built];sire,dam=(row['name'] for row in built)
 e={'status':'running','runtime':a.runtime,'pets':[{**row,'file':str(row['file'])} for row in built]};s=browser=pw=None
 def save(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2),encoding='utf-8');print(stage,flush=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'fps':20,'maxPets':4,'maxPetsCap':10})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED
 try:
  pw=sync_playwright().start();browser=pw.chromium.launch(channel='msedge',headless=True);soak.ADOPTED=files[0].parent
  s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,[p.name for p in files],print);page=s.page
  assert bool(application_worker(page))==(a.runtime=='worker')
  current=native(page,AREA)
  if current!='Family Room':travel(page,s.poll,s.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
  # One parent comes out; the other stays in the Case for the whole check.
  s.admit_all(1);s.rest();s.wait(20)
  cheats=lambda:native(page,'R=>R.cheatOptions.snapshot()')
  state=cheats();out=[p['name'] for p in state['pets']];inside=[p['name'] for p in state['awayPets']]
  assert len(out)==1 and len(inside)==1 and sorted(out+inside)==sorted([dam,sire]),(out,inside)
  out,inside=out[0],inside[0];before=page.evaluate(STORED);e['out'],e['putAway']=out,inside;save('one-parent-out')
  def untouched():
   """The put-away parent: still in the Case's list, no sprite of it in the room, the same stored file."""
   now=cheats();assert inside in [p['name'] for p in now['awayPets']] and inside not in [p['name'] for p in now['pets']],now
   assert page.evaluate(STORED)[inside+'.pet']==before[inside+'.pet'],'the put-away parent\'s file was written'
  # Tools is a menu of the bar, between Options and Web; Breed... is its row.
  names=page.get_by_role('menubar').get_by_role('menuitem').all_inner_texts();e['menus']=names
  assert names[names.index('Options')+1]=='Tools',names
  page.get_by_role('menubar').get_by_role('menuitem',name='Tools',exact=True).click();page.get_by_role('menuitem',name=re.compile('^Breed')).click()
  panel=page.locator(PANEL);panel.wait_for(state='visible',timeout=60000);status=panel.locator('[data-breed="status"]')
  def settled():
   s.poll("()=>document.querySelector('[data-browser-options=breed] [role=dialog]')?.getAttribute('aria-busy')==='false'",timeout=300)
   alert=panel.locator('[role=alert]').inner_text();assert alert=='',alert
  def pick(which,name):
   select=panel.locator(f'select[data-breed="{which}"]');option=select.locator('option').filter(has_text=re.compile('^'+name+' '));text=option.text_content();select.select_option(option.get_attribute('value'));return text
  def breed():
   ticks=s.tick();panel.get_by_role('button',name='Breed',exact=True).click();settled();text=status.inner_text();s.wait(5);assert s.tick()>ticks,'the game runs on behind the window'
   return text
  def named():
   """No pet without a name: among the pets out, in the Case's list of put-away pets, and in the window's parent list."""
   now=cheats();assert all(p['name'] for p in now['pets']+now['awayPets']),now
   rows=panel.locator('select[data-breed="first"] option').all_text_contents()[1:];assert len(rows)==len(now['pets'])+len(now['awayPets']) and all(re.match(r'\S.* \(cat, ',row) for row in rows),rows
  settled();assert status.inner_text()=='Choose two parents and press Breed.',status.inner_text();named()
  assert panel.get_by_role('button',name='Breed',exact=True).is_disabled()
  panel.screenshot(path=str(a.out/'breed-window-empty.png'))
  # The pet that is out is chosen first, the put-away one second: the female is the mother either way.
  first,second=pick('first',out),pick('second',inside);e['rows']=[first,second]
  assert not first.endswith('put away)') and second.endswith(', put away)'),(first,second)
  mother=panel.locator('[data-breed="mother"]').inner_text();assert mother.startswith(f'Mother: {dam}.'),mother
  # 1. Three kids, nothing ticked: put away, waiting in Pick A Pet.
  panel.get_by_label('Amount of kids (1–10)',exact=True).fill('3');panel.screenshot(path=str(a.out/'breed-window-chosen.png'))
  text=breed();e['putAwayLitter']=text
  made=re.fullmatch(rf'3 kids of {re.escape(dam)} and {re.escape(sire)} were made: (.+), (.+) and (.+)\. They are put away and wait in Pick A Pet\.',text);assert made,text
  away=list(made.groups());assert len(set(away))==3,away;assert all(name in KIDS for name in away),away
  state=cheats();assert [p['name'] for p in state['pets']]==[out],state['pets']
  assert sorted(p['name'] for p in state['awayPets'])==sorted(away+[inside]),state['awayPets']
  assert all(not p['pregnant'] and not p['raisingLitter'] for p in state['pets']),state['pets']
  stored=page.evaluate(STORED);assert all(name+'.pet' in stored for name in away),stored
  untouched();named();assert len(s.state()['pets'])==1,'only the parent that is out has a sprite'
  panel.screenshot(path=str(a.out/'breed-window-put-away.png'));save('litter-put-away')
  # 2. Four more, all female, age 30, parents only in their tree, out in the room: the Case has room for three.
  assert panel.locator('[data-breed="mother"]').inner_text().startswith(f'Mother: {dam}.'),'the parents stay chosen'
  panel.get_by_label('Amount of kids (1–10)',exact=True).fill('4')
  panel.get_by_label('Set age to',exact=True).check();panel.get_by_label('Age (12–100)',exact=True).fill('30')
  panel.get_by_label('Sex of all kids',exact=True).check();panel.get_by_label('Sex',exact=True).select_option('female')
  panel.get_by_label('Trim family tree',exact=True).check();panel.get_by_label('Family tree',exact=True).select_option('keep');panel.get_by_label('Generations above the parents (0–20)',exact=True).fill('0')
  panel.get_by_label('Where the kids go',exact=True).select_option('room')
  room=panel.locator('[data-breed="room"]').inner_text();assert room=='Room for 3 more now (at most 4 petz out). Kids that do not fit are put away.',room
  text=breed();e['outInRoom']=text
  made=re.fullmatch(rf'4 kids of {re.escape(dam)} and {re.escape(sire)} were made: (.+), (.+), (.+) and (.+)\. Out in the room: 3\. Put away, waiting in Pick A Pet: 1\.',text);assert made,text
  more=list(made.groups());assert len(set(away+more))==7,(away,more);assert all(name in KIDS for name in more),more
  state=cheats();kids=[p for p in state['pets'] if p['name'] in more];e['kidsOut']=[{k:p[k] for k in ('name','age','female','dependent','species')} for p in kids]
  assert len(state['pets'])==4 and len(kids)==3,state['pets']
  assert all(p['age']==30 and p['female'] and not p['dependent'] and p['species']=='cat' for p in kids),kids
  assert sorted(p['name'] for p in state['awayPets'])==sorted(away+[inside]+[n for n in more if n not in [p['name'] for p in kids]]),state['awayPets']
  assert all(not p['pregnant'] and not p['raisingLitter'] for p in state['pets'] if p['name']==out),state['pets']
  stored=page.evaluate(STORED);assert all(name+'.pet' in stored for name in away+more),stored
  untouched();named()
  room=panel.locator('[data-breed="room"]').inner_text();assert room=='No more petz can come out right now: every kid will be put away.',room
  panel.screenshot(path=str(a.out/'breed-window-out-in-room.png'));page.screenshot(path=str(a.out/'page-with-window.png'))
  # The window keeps one line and has no Close button; its Help button, at the right end of the Refresh row, opens the
  # window's own Help page (web/content/help/breed-tool.md) from its top, above the window, which stays open.
  assert panel.get_by_role('button',name='Close',exact=True).count()==0
  assert panel.get_by_text('Makes kids of two of your petz at once, with the game’s own breeding.',exact=True).count()==1
  e['helpRow']=help_row(page,'breed','Refresh')
  panel.get_by_role('button',name='Help',exact=True).click();viewer=page.locator('[data-help-viewer=true]')
  page.wait_for_function("()=>document.querySelector('[data-help-viewer=true]')?.dataset.helpOpen==='true'&&document.querySelector('[data-help-region=body] p')!==null",timeout=60000)
  e['help']=shown=page.evaluate(HELP_SHOWN);page.screenshot(path=str(a.out/'breed-help.png'))
  assert shown['title']==HELP_PAGE[0].removeprefix('# ') and HELP_PAGE[1].startswith(shown['text']) and shown['text'] and shown['scrolled']==0,(shown,HELP_PAGE)
  assert shown['helpZ']>shown['windowZ'] and shown['onTop'],shown
  viewer.get_by_label('Close',exact=True).click();page.wait_for_function("()=>document.querySelector('[data-help-viewer=true]')?.dataset.helpOpen==='false'",timeout=15000)
  assert panel.is_visible(),'closing the help leaves the window open';save('help-page')
  panel.get_by_role('button',name='Close window',exact=True).click();panel.wait_for(state='detached')
  # The kids out are pets of the room like any other: four adopted pets in the current area, and the game goes on.
  # A pet taken out comes in through the Door, which takes a while.
  s.rest()
  for _ in range(30):
   here=[p for p in s.state()['pets'] if p['adopted'] and p['inCurrentArea']]
   if len(here)==4:break
   s.wait(20)
  e['inRoom']=here;assert len(here)==4 and len(s.state()['pets'])==4,s.state()['pets']
  page.screenshot(path=str(a.out/'room-with-kids.png'));s.check();untouched()
  e['status']='passed';save('passed')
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
