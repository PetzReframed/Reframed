"""Real-input check that loose Easter Eggs and Xmas decorations can be dropped on the Case.

Owner-requested deviation (reported 2026-11-06). The original Case refuses the
Easter Egg, the Xmas ornament and the Xmas light: none is caseable and their
LoadInfo flags lack bit 1. On the production page, with an empty roster and
real mouse input, this check drops on the Case's put-away area:
- an Egg taken from an Easter Basket;
- an ornament and a light taken from their Boxes;
- an ornament picked off a decorated Xmas Tree (the Tree keeps its light);
- a light hung on the wall, which is saved on its own.
Each must leave the room without a Case row. The Basket and the Boxes keep
dispensing, the Tree keeps its other decoration, and after Close (which saves)
and a reload, none of the put-away items comes back while the Tree, its light
row and the Case rows are restored. One more Egg is then dropped on the Case.

  .venv\\Scripts\\python.exe -m tests.check_browser_native_case_seasonal --runtime worker --port 8119
"""
import argparse,json,threading,time
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for,PetzHTTPServer
from tests.native_application_context import native,application_worker
from tests.check_browser_native_options import start,menu
from tests.check_browser_native_goto import AREA,BUTTON,SNAPSHOT,travel
from tests.check_browser_native_cleanup import CASE
from tests.check_browser_native_garden import CASE_ROW,centre
from tests.check_browser_native_flower_seeds import NAV
from tests.check_browser_native_xmas import STATE as XMAS
from tests.check_browser_native_legacy_easter import STATE as EASTER
from tests.check_browser_native_surprise_lid_case import CASE_DROP

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  xmas=lambda:native(page,XMAS);easter=lambda:native(page,EASTER)
  def wait(n):
   poll("t=>entryModule.applicationSession.snapshot().application.tick>=t||!!document.querySelector('[role=alertdialog]')",tick()+n,timeout=300)
   if errors:raise AssertionError(errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():raise AssertionError({'unexpectedNativeDialog':alert.inner_text(),'snapshot':page.evaluate(SNAPSHOT)})
  def move(x,y,steps=8):
   t=xmas()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  def drop_on_case():move(*native(page,CASE_DROP));wait(10);page.mouse.up();wait(20)
  def toy(name):
   rows=[r for r in xmas()['toys']if r['module']==f'Toyz/{name}.toy'and(r['tree']or r['box'])];assert len(rows)==1,xmas();return rows[0]
  def deco(token):return next((r for r in xmas()['toys']if r['token']==token),None)
  def egg(identity):return next((r for r in easter()['toys']if r['id']==identity),None)
  def basket():
   rows=[r for r in easter()['toys']if r['kind']=='easterbasket'and r['inArea']];assert len(rows)==1,easter();return rows[0]
  def family():
   wait(25);current=native(page,AREA)
   if current!='Family Room':travel(page,poll,tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4,'Family Room')
   wait(25);assert native(page,AREA)=='Family Room'
  def open_case():
   if native(page,CASE)['size']!=1: #Case button 5 opens the inventory
    point=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(point['x'],point['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
   assert native(page,CASE)['size']==1
  def acquire(filename,x,y):
   row=native(page,CASE_ROW,filename)
   for _ in range(6):
    if row:break
    nav=native(page,NAV,filename);assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,filename);target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,filename):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,filename)
   assert row,{'case':native(page,NAV,filename)}
   move(row['x'],row['y']);page.mouse.down();wait(3);move(x,y);wait(15);page.mouse.up();wait(30)
  def dispense(name,cell):
   before={r['token']for r in xmas()['toys']};move(*centre(toy(name)['cells'][cell]));page.mouse.down();wait(3)
   new=[r for r in xmas()['toys']if r['token']not in before];assert len(new)==1 and new[0]['held']and new[0]['color']==cell,xmas();return new[0]
  def take_egg():
   owner=basket();children=[r for r in easter()['toys']if r['parent']==owner['host']];assert len(children)==1,easter();inside=children[0]
   move(*centre(inside['rect']));page.mouse.down();wait(2);held=egg(inside['id']);assert held and held['held'],easter()
   children=[r for r in easter()['toys']if r['parent']==owner['host']];assert len(children)==1 and children[0]['id']!=inside['id'],easter();return inside['id']
  def pick(token):
   row=deco(token);l,t,r,b=row['rect']
   for fx,fy in((.5,.5),(.5,.3),(.5,.7),(.3,.5),(.7,.5)):
    move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
    if deco(token)['held']:return
    page.mouse.up();wait(3)
   raise AssertionError({'pickup':row,'toys':xmas()})
  def gone(stage,check):
   assert check(),{stage:xmas(),'easter':easter()};assert native(page,CASE)['rows']==rows,{stage:'Case row added','rows':native(page,CASE)['rows']}
   print(json.dumps({'stage':stage,'runtime':runtime}),flush=True)
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  panel.get_by_role('button',name='Unlock supported toys',exact=True).click()
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close',exact=True).click()
  family();assert xmas()['roster']==0;open_case();rows=native(page,CASE)['rows']
  for filename,x in(('Xmas Ornament Box.toy',420),('Xmas Light Box.toy',550),('Xmas Tree.toy',800),('Easter Basket.toy',430)):acquire(filename,x,540 if filename.startswith('Easter')else 430)
  assert native(page,CASE)['rows']==rows
  # Decorate the Tree with one ornament and one light, as a player does.
  hung=[]
  for index,name in enumerate(['Xmas Ornament Box','Xmas Light Box']):
   child=dispense(name,index);l,t,r,b=toy('Xmas Tree')['rect'];move((l+r)/2,t+90+index*50);wait(15);page.mouse.up();wait(20)
   tree=toy('Xmas Tree');child=deco(child['token']);assert len(tree['rows'])==index+1 and tree['rows'][-1]['child']==child['token']and child['hung']==1,{'tree':tree,'child':child};hung.append(child)
  tree=toy('Xmas Tree');result['decorated']=tree
  # 1. An Egg from the Basket.
  identity=take_egg();drop_on_case();gone('egg-put-away',lambda:egg(identity)is None and len([r for r in easter()['toys']if r['parent']==basket()['host']])==1)
  # 2. A new ornament and a new light straight from their Boxes.
  for name,cell in(('Xmas Ornament Box',1),('Xmas Light Box',2)):
   child=dispense(name,cell);drop_on_case();gone(f'{name}-child-put-away',lambda:deco(child['token'])is None)
  # 3. The ornament picked off the Tree; the Tree keeps only its light.
  pick(hung[0]['token']);drop_on_case();wait(40)
  tree=toy('Xmas Tree');live={r['token']for r in xmas()['toys']}
  gone('tree-ornament-put-away',lambda:deco(hung[0]['token'])is None and [r['child']for r in toy('Xmas Tree')['rows']]==[hung[1]['token']])
  assert all(r['child']in live for r in tree['rows']),tree
  # 4. A light hung on the wall, then dropped on the Case.
  wall=dispense('Xmas Light Box',3);geometry=xmas();positions=[]
  for l,t,r,b in sorted(geometry['walls'],key=lambda v:(v[2]-v[0])*(v[3]-v[1]),reverse=True):
   for y in range(int(t)+30,min(int(b)-30,350),40):
    for x in range(max(int(l)+30,30),min(int(r)-30,990),40):
     if not any(o['token']!=wall['token']and x+20>o['rect'][0]and x-20<o['rect'][2]and y+30>o['rect'][1]and y-20<o['rect'][3]for o in geometry['obstacles']):positions.append((x,y))
  assert positions,{'walls':geometry['walls']}
  for x,y in positions[:12]:
   row=deco(wall['token'])
   if not row['held']:pick(wall['token'])
   move(x,y);wait(15);page.mouse.up();wait(20);row=deco(wall['token'])
   if row['physical']==0 and row['saveable']==1:break
  assert row['physical']==0 and row['saveable']==1 and row['attached']==0,row;result['wallLight']=row
  pick(wall['token']);drop_on_case();gone('wall-light-put-away',lambda:deco(wall['token'])is None)
  wait(60);before=xmas();result['beforeClose']={'tree':toy('Xmas Tree'),'case':native(page,CASE)['rows']==rows}
  # The Basket and the Boxes still dispense.
  assert len([r for r in easter()['toys']if r['parent']==basket()['host']])==1
  # Close saves; then reload.
  page.get_by_role('button',name='Close game',exact=True).click();until=time.monotonic()+180
  while page.evaluate('entryModule.applicationSession.snapshot().phase')!='closed':
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or errors:raise RuntimeError(snap['error']or errors)
   alert=page.get_by_role('alertdialog')
   if alert.count():alert.get_by_role('button',name='Yes',exact=True).click()
   assert time.monotonic()<until,'Close timeout';page.wait_for_timeout(100)
  closed=page.evaluate('entryModule.applicationSession.snapshot().application');assert all(v==0 for v in closed['heap'].values()),closed
  page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/app.js');}");poll('()=>entryModule.applicationSession.snapshot().phase==="playing"',timeout=600);family()
  after=xmas();oldtree=next(t for t in before['toys']if t['tree']);tree=toy('Xmas Tree')
  assert tree['id']==oldtree['id']and [(r['type'],r['color'],r['offset'])for r in tree['rows']]==[(r['type'],r['color'],r['offset'])for r in oldtree['rows']]and len(tree['rows'])==1,{'tree':tree,'before':oldtree}
  assert all(deco(r['child'])['attached']==tree['token']for r in tree['rows']),after
  loose=[r for r in after['toys']if not r['tree']and not r['box']and r['token']not in{x['child']for x in tree['rows']}];assert not loose,{'cameBack':loose}
  assert not any(r['id']==wall['id']for r in after['toys']if not r['tree']and not r['box']),'the put-away wall light came back'
  open_case();assert native(page,CASE)['rows']==rows,native(page,CASE)['rows']
  assert not[r for r in easter()['toys']if r['kind']=='easteregg'and r['inArea']],easter()
  result['restored']={'tree':tree,'basket':basket()}
  identity=take_egg();drop_on_case();gone('egg-put-away-after-reload',lambda:egg(identity)is None)
  assert not errors and not page.evaluate(SNAPSHOT)['error'],errors
  print(json.dumps({'stage':'case-seasonal-accepted','result':result}),flush=True)
 except Exception:
  if 'page'in locals():
   try:print(json.dumps({'stage':'case-seasonal-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT)}),flush=True);page.screenshot(path=f'local/seasonal/failure-{runtime}.png')
   except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:context.close()
def main():
 parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--port',type=int,default=0);args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',args.port),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True,args=['--disable-gpu'])
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
