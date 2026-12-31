"""Reach Random and each breed through the Adoption Center's species menus.

The original 19-pixel breed rows expand on hover to show the selected picture.
Check each menu within the game window and pick Random globally or in one category."""
import argparse,json,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from tests.petz.native_application_context import native,wait_native,application_worker

SLOTS="""R=>{const {world,heap}=R.owners,s=world.global66aacc.execution,text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));return[s.field3cf0,s.field3d00].map(p=>p?{token:heap.token(p),breed:text(heap.bytes(p,0x3694+0x330,256))}:null);}"""

RANDOM = 0xef01
GROUP_RANDOM = {'Catz': 0xef03, 'Dogz': 0xef04, 'Pigz': 0xef05, 'Bunnyz': 0xef06}


def adoption_groups(page):
    root = page.locator('[data-native-popup]')
    root.wait_for(state='visible')
    return root.locator('[data-native-submenu]').evaluate_all('rows=>rows.map(r=>r.dataset.nativeSubmenu)')


def open_adoption_group(page, group):
    page.locator(f'[data-native-popup] [data-native-submenu="{group}"]').click()
    panel = page.locator('[data-native-submenu-panel]').first
    panel.locator(f'[data-command-id="{GROUP_RANDOM[group]}"]').wait_for(state='visible')
    return panel


def adoption_rows(page, *, with_disabled=False):
    """List the global Random and the offered breeds in menu order, leaving Pick A Pet open."""
    def commands(panel):
        return panel.locator('[data-command-id]').evaluate_all("""rows=>rows.map(e=>[
          Number(e.dataset.commandId),e.textContent.trim(),e.disabled||e.getAttribute('aria-disabled')==='true'])""")

    groups = adoption_groups(page)
    rows = commands(page.locator('[data-native-popup]'))
    assert len(rows) == 1 and rows[0][:2] == [RANDOM, 'Random'], rows
    for group in groups:
        choices = commands(open_adoption_group(page, group))
        assert len(choices) > 1 and choices[0] == [GROUP_RANDOM[group], 'Random', False], (group, choices)
        rows.extend(choices[1:])
        page.keyboard.press('Escape')
    return rows if with_disabled else [r[:2] for r in rows]


def choose_adoption(page, command, *, mostly_flealess=False):
    """Select a breed by name or command, following its species and any variant submenu."""
    if command == RANDOM:
        page.locator(f'[data-native-popup] [data-command-id="{command}"]').click()
        return
    for group in adoption_groups(page):
        if command in GROUP_RANDOM.values() and command != GROUP_RANDOM[group]:
            continue
        panel = open_adoption_group(page, group)
        choice = (panel.get_by_role('menuitem', name=command, exact=True) if isinstance(command, str)
                  else panel.locator(f'[data-command-id="{command}"]'))
        if not choice.count():
            page.keyboard.press('Escape')
            continue
        variants = choice.get_attribute('aria-haspopup') == 'menu'
        alley = choice.text_content() == 'Alley Cat'
        if alley:
            assert variants
        choice.click()
        if variants:
            options = page.locator('[data-native-submenu-panel]').nth(1).locator('[data-command-id]')
            options.first.wait_for()
            if alley:
                assert options.all_text_contents() == ['Original', 'Mostly Flealess']
            options.nth(1 if mostly_flealess else 0).click()
        else:
            assert not mostly_flealess
        return
    raise AssertionError(f'No Adoption Center command {command}')


VISIBLE="""p=>{const r=p.getBoundingClientRect(),game=document.querySelector('[aria-label="Petz game"]').getBoundingClientRect(),buttons=[...p.querySelectorAll('[data-command-id],[data-native-submenu]')];return{top:r.top,bottom:r.bottom,left:r.left,right:r.right,game:{top:game.top,bottom:game.bottom,left:game.left,right:game.right},client:p.clientHeight,scroll:p.scrollHeight,offset:p.scrollTop,rows:buttons.map(e=>{const b=e.getBoundingClientRect();return{id:e.dataset.commandId,label:e.textContent,height:b.height,visible:b.top>=r.top+1&&b.bottom<=r.bottom-1};})};}"""

def run(browser,origin,runtime,category=None):
 context=browser.new_context(viewport={'width':2540,'height':1253})
 try:
  page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));page.evaluate("async()=>window.entryModule=await import('/petz/app.js')")
  def poll(expression,arg=None,timeout=180):
   end=time.monotonic()+timeout
   while time.monotonic()<end:
    state=page.evaluate('entryModule.applicationSession.snapshot()')
    assert not state.get('error') and not errors,(state,errors)
    if page.evaluate(expression,arg):return
    page.wait_for_timeout(50)
   raise AssertionError(expression)
  poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
  slot=native(page,"R=>{const a=R.owners.world.global66aacc.execution;return[0,1].find(i=>a['field'+(0x3cf0+i*16).toString(16)]===null)??-1;}");assert slot>=0
  point=native(page,"""(R,C,G,i)=>{const {world,heap,windows}=R.owners,a=world.global66aacc,b=heap.bytes(a,0x3c60+i*16,16),d=new DataView(b.buffer,b.byteOffset,16),c=windows.clientElement(world.getShlGlobals().field540),r=c.getBoundingClientRect();return{x:r.left+(d.getInt32(0,true)+d.getInt32(8,true))/2*r.width/c.clientWidth,y:r.top+(d.getInt32(4,true)+d.getInt32(12,true))/2*r.height/c.clientHeight};}""",slot)
  page.mouse.move(point['x'],point['y']);page.mouse.down();tick=page.evaluate('entryModule.applicationSession.snapshot().application.tick');poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick+2);page.mouse.up()
  poll("()=>{const p=document.querySelector('[data-native-popup]');return !!p&&getComputedStyle(p).visibility==='visible';}") # shown once laid out
  assert ('worker' if application_worker(page) else 'main')==runtime
  image=Path(__file__).resolve().parents[2]/'local'/'random-adoption'/f'{runtime}-menu.png';image.parent.mkdir(parents=True,exist_ok=True)
  assert adoption_groups(page)==['Dogz','Catz']
  root=page.locator('[data-native-popup]').evaluate(VISIBLE)
  assert [r['label'] for r in root['rows']]==['Random','Dogz','Catz'] and all(r['visible'] for r in root['rows']),root
  assert root['rows'][0]['id']==str(RANDOM) and root['rows'][0]['height']==18,root
  assert root['top']>=root['game']['top'] and root['bottom']<=root['game']['bottom'] and root['left']>=root['game']['left'] and root['right']<=root['game']['right'],root
  breeds={};states=[]
  for group,start in [('Dogz',3000),('Catz',3015)]:
   menu=open_adoption_group(page,group)
   first=menu.evaluate(VISIBLE);labels=[r['label'] for r in first['rows']]
   assert labels[:2]==['Random','Bulldog' if group=='Dogz' else 'Alley Cat'] and 'Pig' not in labels and 'Bunny' not in labels,labels
   assert [int(r['id']) for r in first['rows']]==[GROUP_RANDOM[group],*range(start,start+15)],first
   breeds[group]=labels[1:]
   if group==(category or 'Dogz'):page.screenshot(path=str(image))
   assert first['top']>=first['game']['top'] and first['bottom']<=first['game']['bottom'] and first['left']>=first['game']['left'] and first['right']<=first['game']['right'],first
   assert first['rows'][0]['height']==18 and all(r['height']==19 for r in first['rows'][1:]),first
   seen=set()
   box=menu.bounding_box();page.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2)
   for _ in range(12):
    state=menu.evaluate(VISIBLE);states.append({'group':group,'offset':state['offset'],'visible':[r['label'] for r in state['rows'] if r['visible']]});seen.update(r['label'] for r in state['rows'] if r['visible'])
    if state['offset']+state['client']>=state['scroll']-1:break
    page.mouse.wheel(0,max(80,state['client']//2));page.wait_for_timeout(150)
   assert seen==set(labels),(seen,labels,states)
   assert state['rows'][-1]['visible'],state
   # Wheel back to Random before closing this category.
   for _ in range(12):
    state=menu.evaluate(VISIBLE)
    if state['rows'][0]['visible']:break
    page.mouse.wheel(0,-max(80,state['client']//2));page.wait_for_timeout(150)
   assert menu.evaluate(VISIBLE)['rows'][0]['visible']
   page.keyboard.press('Escape')
  labels=breeds[category] if category else breeds['Dogz']+breeds['Catz']
  command=GROUP_RANDOM[category] if category else RANDOM
  before_random=native(page,SLOTS);assert before_random[slot] is None,before_random
  print(json.dumps({'stage':'random-menu-ready','runtime':runtime,'slot':slot,'previews':before_random}),flush=True)
  choose_adoption(page,command)
  poll("()=>!document.querySelector('[data-native-popup]')")
  wait_native(page,"(R,C,G,i)=>R.owners.world.global66aacc.execution['field'+(0x3cf0+i*16).toString(16)]!==null",slot)
  previews=native(page,SLOTS);assert previews[slot]['breed'] in labels,previews
  other=1-slot
  if before_random[other] is not None:assert previews[other]==before_random[other],previews
  print(json.dumps({'stage':'random-preview-created','runtime':runtime,'slot':slot,'previews':previews}),flush=True)
  tick=page.evaluate('entryModule.applicationSession.snapshot().application.tick');poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick+20)
  result=page.evaluate('entryModule.applicationSession.snapshot()');assert result['application']['stack']=={'frames':0,'bytes':0} and not errors,result
  evidence={'runtime':runtime,'breeds':breeds,'scroll':states,'selectedCommand':command,'randomSlot':slot,'beforeRandom':before_random,'previews':previews,'menuScreenshot':str(image),'final':result}
  from tests.petz.check_browser_native_snow_decoration import close_observed
  close_observed(page,poll,lambda value:evidence.update(closed=value))
  print(json.dumps(evidence),flush=True)
 finally:context.close()

def main():
 from server.petz.import_assets import load_project_assets
 from server.shared.server import handler_for,PetzHTTPServer
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker')
 parser.add_argument('--group',choices=['Dogz','Catz'],help='choose Random in this category');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.group)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
