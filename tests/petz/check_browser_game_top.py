"""The game's top edge is its menu bar: the main window's caption strip is not shown, and the game is not told.

During play (--runtime main|worker), on a wide desktop page (1200x900, mouse), an
upright phone (390x844) and a phone held sideways (844x390, both touch): the
page's game view starts at the menu bar's top edge and is 1024 by 742 native
pixels tall at the shown scale (the workspace sits 26 rows above it, clipped);
the main window still has its native 1024 by 768 rectangle at (0,0) and its
only buttons are the menu bar's. A pointer on the client reaches the game at
the client point under it, and the cursor position the game reads is that
point plus the client origin (2,48), as before. The File menu, General Options
(a native dialog) and the Go To list (a native popup) open inside the view.
On the desktop, General Options dragged by its caption far upward stops with
its caption at the view's top edge, still reachable.
Chromium emulation with CDP touch events; no physical device.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
import argparse,json,threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.native_application_context import native

GEOMETRY="""()=>{const game=document.querySelector('[aria-label="Petz game"]'),view=game.parentElement,main=[...game.querySelectorAll('[data-native-window-class]')].find(e=>e.querySelector(':scope > [role=menubar]')),bar=main.querySelector(':scope > [role=menubar]'),client=bar.nextElementSibling;
 const box=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];};
 return{view:box(view),gameView:view.dataset.gameView==='true',workspace:box(game),native:[game.clientWidth,game.clientHeight],window:[main.style.left,main.style.top,main.style.width,main.style.height],menubar:box(bar),client:box(client),clientNative:[client.clientWidth,client.clientHeight],
  strayButtons:[...main.querySelectorAll('button')].filter(b=>!bar.contains(b)).length,captionText:main.firstElementChild.textContent};}"""
BOX="s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom];}"
CURSOR="R=>R.owners.input.cursorPosition()"

def serve():
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();return server

def layout(browser,origin,runtime,out,name,size,touch):
 context=browser.new_context(viewport=size,is_mobile=touch,has_touch=touch);page,errors,poll,tick=start(context,origin,runtime);page.wait_for_timeout(1000);row={}
 cdp=context.new_cdp_session(page) if touch else None
 def press(x,y,hold=None):
  if touch:cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'id':1,'x':x,'y':y}]})
  else:page.mouse.move(x,y);page.mouse.down()
  page.wait_for_timeout(80);held=hold() if hold else None
  if touch:cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  else:page.mouse.up()
  page.wait_for_timeout(250);return held
 g=page.evaluate(GEOMETRY);row['geometry']=g;v,m,c=g['view'],g['menubar'],g['client'];k=(c[2]-c[0])/g['clientNative'][0]
 assert g['gameView'] and g['native']==[1024,768] and g['window']==['0px','0px','1024px','768px'],g
 assert abs(m[1]-v[1])<=0.5 and g['strayButtons']==0 and g['captionText']=='',g  # the menu bar is the top edge; no title, no window boxes
 assert abs((v[3]-v[1])-742*k)<=1 if not touch else abs((g['workspace'][3]-v[1])-742*k)<=1,g  # 742 native rows shown down to the game's bottom
 assert abs(g['workspace'][1]-(v[1]-26*k))<=0.5,g
 # Pointer mapping: the client point under the pointer, and the cursor at that point plus the client origin.
 row['points']=[]
 for px,py in [(300,200),(900,650),(512,400)]:
  x,y=c[0]+px*k,c[1]+py*k;cursor=press(x,y,lambda:native(page,CURSOR));row['points'].append({'client':[px,py],'cursor':cursor})
  assert abs(cursor['x']-px-2)<=1.01 and abs(cursor['y']-py-48)<=1.01,row['points']
 page.screenshot(path=str(out/f'{name}.png'))
 page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True).click();page.get_by_role('menu').first.wait_for(state='visible');row['fileMenu']=page.evaluate(BOX,'[role=menubar] [role=menu]')
 assert row['fileMenu'][1]>=v[1]-0.5,row;page.screenshot(path=str(out/f'{name}-file-menu.png'));page.keyboard.press('Escape');page.wait_for_timeout(200)
 page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click();page.get_by_role('menuitem',name='General Options...').click()
 dialog=page.locator('[data-native-dialog-id="128"]');dialog.wait_for(state='visible');page.wait_for_timeout(400);caption='[data-native-dialog-id="128"] .nd-caption';row['generalOptions']=page.evaluate(BOX,caption)
 assert row['generalOptions'][1]>=v[1]-0.5,row;page.screenshot(path=str(out/f'{name}-general-options.png'))
 if not touch:
  r=row['generalOptions'];x,y=(r[0]+r[2])/2-40,(r[1]+r[3])/2;page.mouse.move(x,y);page.mouse.down();page.mouse.move(x,y-200,steps=4);page.mouse.move(x,y-900,steps=4);page.mouse.up();page.wait_for_timeout(300)
  row['draggedUp']={'window':page.evaluate(BOX,'[data-native-dialog-id="128"]'),'caption':page.evaluate(BOX,caption)};assert abs(row['draggedUp']['window'][1]-v[1])<=1.5 and row['draggedUp']['caption'][1]>=v[1],row;page.screenshot(path=str(out/f'{name}-general-options-dragged.png'))
 dialog.locator('[data-native-control-id="2"]').click();dialog.wait_for(state='detached');page.wait_for_timeout(300)
 press(c[0]+506*k,c[1]+300*k);popup=page.locator('[data-native-popup]').first;popup.wait_for(state='visible',timeout=5000);page.wait_for_timeout(300)
 row['goto']=page.evaluate(BOX,'[data-native-popup]');assert row['goto'][1]>=v[1]-0.5,row;page.screenshot(path=str(out/f'{name}-goto.png'));page.keyboard.press('Escape');popup.wait_for(state='detached',timeout=5000)
 assert not errors,errors;context.close();return row

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path)
 args=parser.parse_args();out=args.out or Path('local/game-top')/args.runtime;out.mkdir(parents=True,exist_ok=True)
 result={'runtime':args.runtime,'scope':'Chromium emulation with CDP touch events; no physical device','status':'running'}
 server=serve()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    origin=f'http://127.0.0.1:{server.server_port}'
    for name,size,touch in [('desktop',{'width':1200,'height':900},False),('phone',{'width':390,'height':844},True),('sideways',{'width':844,'height':390},True)]:result[name]=layout(browser,origin,args.runtime,out,name,size,touch)
    result['status']='passed'
   finally:browser.close()
 except BaseException as error:
  result.update(status='failed',error=repr(error));raise
 finally:
  server.shutdown();server.server_close();(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 print(json.dumps({'status':result['status']}))
if __name__=='__main__':main()
