"""Tools > Basic Petz Editor's visual editor on the development page, with its preview drawn in the browser.

One pet, the male cat, is made by the port's own adoption (tests/petz/build-test-pets.mjs), imported into the game and
comes out into the room; the check opens it in Tools > Basic Petz Editor... and works in the visual editor. The development
server's preview requests (/api/catalog, /api/individual-preview) are refused for the whole browser context, and none
may be made: the preview is drawn from the game's own resources (web/petz/editor/preview-model.js). It requires:

1. The preview drawn: the parts listed, the canvas painted, no preview error.
2. Selection: a click on a ball selects it, a Ctrl-drag box selects several, Visible head selects the head and Clear
   empties the selection.
3. The views: back, left, right and 3/4 turn the view, Pitch and Roll turn it further (a view no preset names), each
   drawn without a preview error with the eyes in every view, and Reset view brings it back; none of them in the
   history.
4. Hiding and locking in the view only (the canvas keys H and K): the state line counts them, the file and its history
   stay as they were.
5. The context menu: by a right-click on a ball (its title names the ball), moved through with the arrow keys and closed
   with Escape, the canvas focused again; by Shift+F10 on the focused canvas.
6. In the selected definition's preview, a Move drag on a ball: one undo step and a changed definition; Undo gives the
   definition back.
7. A palette colour on the selected ball: one undo step and a redrawn canvas.

Screenshots and evidence.json go to --out.

  python -m tests.petz.check_browser_pet_editor_visual --out DIRECTORY [--runtime worker|main]"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,json,re,threading,traceback
from playwright.sync_api import sync_playwright
from server.shared.server import PetzHTTPServer,handler_for
from server.petz.import_assets import load_project_assets
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.native_application_context import application_worker
from tests.petz.built_pets import build_pets

PANEL='[data-browser-options="editor"]'
# Balls under the pointer: a hover over a grid of the canvas, read from the editor's hover line (one evaluation).
SCAN="()=>{const c=document.getElementById('visual-canvas'),r=c.getBoundingClientRect(),hover=document.getElementById('visual-hover'),hits=[];"\
 "for(let gy=1;gy<36;gy++)for(let gx=1;gx<48;gx++){const x=r.left+r.width*gx/48,y=r.top+r.height*gy/36;"\
 "c.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:y,bubbles:true,pointerId:1,pointerType:'mouse'}));"\
 "const m=/^Ball (\\d+)( \\|)?/.exec(hover.textContent);if(m)hits.push({x,y,id:Number(m[1]),overlap:Boolean(m[2])});}return hits;}"
PAINTED="()=>{const c=document.getElementById('visual-canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;return n;}"
TEXT="id=>document.getElementById(id).textContent"
# A view slider moved as a drag moves it: its value set and its input event sent.
SLIDE="([id,value])=>{const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));}"

def run(a):
 built=build_pets(a.out/'pets','maleCat');files=[row['file'] for row in built];name=built[0]['name']
 e={'status':'running','runtime':a.runtime,'pets':[{**row,'file':str(row['file'])} for row in built],'serverRequests':[]};s=browser=pw=None
 def save(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2),encoding='utf-8');print(stage,flush=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'fps':20,'maxPets':2,'maxPetsCap':10})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();old=soak.ADOPTED
 try:
  pw=sync_playwright().start();browser=pw.chromium.launch(channel='msedge',headless=True);soak.ADOPTED=files[0].parent
  s=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,[p.name for p in files],print);page=s.page
  # The development server's preview: refused and counted for the page and its workers.
  def refuse(route):e['serverRequests'].append(route.request.url);route.abort()
  for pattern in ('**/api/catalog','**/api/catalog?*','**/api/individual-preview/**'):page.context.route(pattern,refuse)
  assert bool(application_worker(page))==(a.runtime=='worker')
  s.admit_all(1);s.rest();s.wait(20)
  history=lambda:page.evaluate(TEXT,'editor-history')
  text=lambda:page.locator('#editor-text').input_value()
  status=lambda:page.evaluate(TEXT,'visual-status')
  def drawn(label):
   """The preview of the selected definition is drawn: parts listed, canvas painted, no error."""
   page.wait_for_function("()=>/parts?\\. Click the pet/.test(document.getElementById('visual-status').textContent)||!document.getElementById('visual-error').hidden",timeout=180000)
   error=page.locator('#visual-error')
   assert error.is_hidden(),f'{label}: {error.text_content()}'
   painted=page.evaluate(PAINTED);e.setdefault('painted',{})[label]=painted;assert painted>2000,(label,painted)
   assert page.locator('#visual-parts option').count()>=67
  # The editor on the male cat.
  page.get_by_role('menubar').get_by_role('menuitem',name='Tools',exact=True).click();page.get_by_role('menuitem',name='Basic Petz Editor...',exact=True).click()
  panel=page.locator(PANEL);panel.wait_for(state='visible',timeout=60000)
  s.poll("()=>document.querySelector('[data-browser-options=editor] [role=dialog]')?.getAttribute('aria-busy')==='false'",timeout=120)
  panel.locator('select[data-pet-editor="source"]').select_option('pet')
  select=panel.locator('select[data-pet-editor="pet"]');select.select_option(select.locator('option').filter(has_text=re.compile('^'+re.escape(name)+' ')).get_attribute('value'))
  panel.locator('[data-pet-editor="open"]').click();page.locator('.pet-editor').wait_for(state='visible',timeout=120000)
  page.wait_for_function("()=>document.getElementById('editor-definition')?.options.length===2",timeout=60000)
  drawn('saved');page.screenshot(path=str(a.out/'preview.png'));save('preview')
  original=text();start=history();assert start.startswith('Undo 0 | Redo 0'),start
  hits=page.evaluate(SCAN);single=[hit for hit in hits if not hit['overlap']];e['hits']=len(hits)
  assert single,'balls under the pointer';hit=single[len(single)//2]
  # 2. Selection: a click, a Ctrl-drag box, the visible head, clear.
  page.mouse.click(hit['x'],hit['y'])
  page.wait_for_function("id=>document.getElementById('visual-parts').value===String(id)",arg=hit['id'],timeout=10000)
  assert page.evaluate(TEXT,'visual-selection-info').startswith(f'Selected: {hit["id"]}.'),page.evaluate(TEXT,'visual-selection-info')
  box=page.locator('#visual-canvas').bounding_box()
  page.keyboard.down('Control');page.mouse.move(box['x']+4,box['y']+4);page.mouse.down()
  page.mouse.move(box['x']+box['width']-4,box['y']+box['height']-4,steps=6);page.mouse.up();page.keyboard.up('Control')
  boxed=page.evaluate(TEXT,'visual-selection-info');assert boxed.startswith('Selected: ') and ',' in boxed.split('.')[0],boxed
  page.locator('#visual-select-head').click();head=page.evaluate(TEXT,'visual-selection-info');assert ',' in head.split('.')[0],head
  page.locator('#visual-select-clear').click();assert page.evaluate(TEXT,'visual-selection-info').startswith('No parts selected'),'cleared'
  assert history()==start;save('selection')
  # 3. The views turn the pet and never enter the history; each is a renderer of its own, drawn with the eyes.
  def view_drawn(label):
   assert page.evaluate(PAINTED)>2000,label
   assert page.locator('#visual-error').is_hidden(),(label,page.locator('#visual-error').text_content())
  for view,angle in (('back','180'),('left','-90'),('right','90'),('three-quarter','45')):
   page.locator('#visual-view').select_option(view);assert page.locator('#visual-angle').input_value()==angle,(view,page.locator('#visual-angle').input_value())
   view_drawn(view)
  page.screenshot(path=str(a.out/'three-quarter.png'))
  page.evaluate(SLIDE,['visual-pitch','30']);view_drawn('pitch');page.evaluate(SLIDE,['visual-roll','-40']);view_drawn('roll')
  assert page.locator('#visual-view').input_value()=='custom',page.locator('#visual-view').input_value()
  page.screenshot(path=str(a.out/'pitch-roll.png'))
  page.locator('#visual-fit').click()
  assert [page.locator(f'#visual-{id}').input_value() for id in ('angle','pitch','roll')]==['0','0','0'];view_drawn('reset');assert history()==start;save('views')
  # 4. Hide and lock in the view only, with the canvas's own keys (H, K).
  page.mouse.click(hit['x'],hit['y']);page.keyboard.press('h')
  assert page.evaluate(TEXT,'visual-view-state').startswith('1 hidden in view | 0 locked'),page.evaluate(TEXT,'visual-view-state')
  page.locator('#visual-show-all').click();page.mouse.click(hit['x'],hit['y']);page.keyboard.press('k')
  assert page.evaluate(TEXT,'visual-view-state').startswith('0 hidden in view | 1 locked'),page.evaluate(TEXT,'visual-view-state')
  page.locator('#visual-unlock-all').click();assert history()==start and text()==original;save('view-state')
  # 5. The context menu, by mouse and by keyboard.
  menu=page.locator('#visual-context-menu')
  page.mouse.click(hit['x'],hit['y'],button='right');menu.wait_for(state='visible',timeout=10000)
  assert menu.locator('.visual-context-title').text_content()==f'Ball {hit["id"]} - 1 selected',menu.locator('.visual-context-title').text_content()
  first=page.evaluate("()=>document.activeElement.dataset.action");page.keyboard.press('ArrowDown')
  assert page.evaluate("()=>document.activeElement.dataset.action")!=first,'the arrow keys move through the menu'
  page.keyboard.press('Escape');menu.wait_for(state='hidden',timeout=10000)
  assert page.evaluate("()=>document.activeElement.id")=='visual-canvas','Escape gives the canvas back'
  page.keyboard.press('Shift+F10');menu.wait_for(state='visible',timeout=10000);page.screenshot(path=str(a.out/'context-menu.png'))
  page.keyboard.press('Escape');menu.wait_for(state='hidden',timeout=10000);assert history()==start;save('context-menu')
  # 6. The selected definition alone, then a Move drag on a ball.
  page.locator('#visual-age-mode').select_option('definition');drawn('definition')
  hits=page.evaluate(SCAN);single=[hit for hit in hits if not hit['overlap']];assert single,'balls under the pointer';hit=single[len(single)//2]
  page.locator('#visual-quick-tools [data-tool="move"]').click()
  page.mouse.move(hit['x'],hit['y']);page.mouse.down();page.mouse.move(hit['x']+24,hit['y']+6,steps=8);page.mouse.up()
  page.wait_for_function("()=>/^Undo 1 \\| Redo 0/.test(document.getElementById('editor-history').textContent)||!document.getElementById('visual-error').hidden",timeout=180000)
  assert page.locator('#visual-error').is_hidden(),page.locator('#visual-error').text_content()
  moved=text();assert moved!=original,'the drag changed the definition';e['moveLabel']=status();drawn('moved')
  page.screenshot(path=str(a.out/'moved.png'))
  page.locator('#visual-parts').press('Control+z');page.wait_for_function("()=>/^Undo 0 \\| Redo 1/.test(document.getElementById('editor-history').textContent)",timeout=60000)
  assert text()==original,'Undo gives the definition back';drawn('undone');save('move')
  # 7. A palette colour on the selected ball redraws the pet.
  page.locator('#visual-quick-tools [data-tool="select"]').click();page.mouse.click(hit['x'],hit['y'])
  page.wait_for_function("id=>document.getElementById('visual-parts').value===String(id)",arg=hit['id'],timeout=10000)
  current=page.locator('#visual-color').input_value();colour='30' if current!='30' else '31'
  before=page.evaluate("()=>document.getElementById('visual-canvas').toDataURL()")
  page.locator(f'#visual-palette button[data-color="{colour}"]').click()
  page.wait_for_function("()=>/^Undo 1 \\| Redo 0/.test(document.getElementById('editor-history').textContent)||!document.getElementById('visual-error').hidden",timeout=180000)
  assert page.locator('#visual-error').is_hidden(),page.locator('#visual-error').text_content()
  assert page.locator('#visual-color').input_value()==colour;assert text()!=original
  page.wait_for_function("before=>document.getElementById('visual-canvas').toDataURL()!==before",arg=before,timeout=60000)
  page.screenshot(path=str(a.out/'coloured.png'));save('colour')
  assert e['serverRequests']==[],e['serverRequests']
  # Back to the game: the edited copy asks first; the game resumes.
  page.once('dialog',lambda dialog:dialog.accept());page.locator('#editor-back').click();page.locator('.pet-editor').wait_for(state='detached',timeout=60000)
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
