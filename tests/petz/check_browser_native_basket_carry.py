"""Real-input check that a carried Wicker Basket keeps the toy lying in it.

On the production page a Wicker Basket and a Tennis Ball are taken out of the
Case, the ball is dropped into the basket, then the basket is carried across
the Family Room and dropped. Sprite_Bask::FixRects (493730) carries its
children with every move and, because a move sets its force argument to 1,
SetRects(child, 1) then keeps each toy inside the basket's inner band. The
ball must still lie in the basket, inside that band.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_basket_carry --runtime worker
"""
import argparse,json,threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start,menu,unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA,BUTTON,SNAPSHOT,travel
from tests.petz.check_browser_native_cleanup import CASE
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
from tests.petz.check_browser_native_garden import CASE_ROW,centre
from tests.petz.check_browser_native_flower_seeds import NAV
TOYS=r"""R=>{const{world:w,heap:h,manager:m}=R.owners,tok=x=>x?h.token(x):0,all=[];
 const visit=list=>{for(const a of list){if(!a||all.includes(a))continue;const c=a.execution?.field0?.module?.container;if(c==='Toyz/Wicker Basket.toy'||c==='Toyz/Tennis Ball.toy')all.push(a);const host=a.execution?.field3430;if(host?.field114>0)visit(h.pointerWords(host.field110).slice(0,host.field114));}};
 visit(m.actors.slice(0,m.actorCount));
 return all.map(a=>{const s=a.execution,basket=s.field0.module.container==='Toyz/Wicker Basket.toy';return{module:s.field0.module.container,token:tok(a),hostToken:tok(s.field3430),inHost:tok(s.field3b64),inArea:tok(s.field3b64)===tok(w.global66a820),held:tok(s.field3c38)===tok(w.global66a338),rect:[s.field140,s.field144,s.field148,s.field14c],band:basket?[s.field3c68,s.field3c6c,s.field3c70,s.field3c74]:null};});}"""
def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=native(page,VIEW)['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
  toys=lambda:native(page,TOYS)
  def one(module,area=None):
   rows=[r for r in toys()if r['module']=='Toyz/'+module+'.toy'and(area is None or r['inArea']==area)];assert len(rows)==1,{module:rows};return rows[0]
  def acquire(name):
   if native(page,CASE)['size']!=1: #Case button 5 opens the inventory
    point=native(page,BUTTON,['global66ab54',0x3cc4]);page.mouse.move(point['x'],point['y']);page.mouse.down();wait(2);page.mouse.up();wait(10)
   assert native(page,CASE)['size']==1
   row=native(page,CASE_ROW,name+'.toy')
   for _ in range(6):
    if row:break
    nav=native(page,NAV,name+'.toy');assert nav['index']>=0,nav;move(*centre(nav['knob']));page.mouse.down();wait(3)
    for _ in range(5):
     nav=native(page,NAV,name+'.toy');target=min(nav['max']-.1,nav['index']//nav['columns']+.5)
     desired=nav['start']+(nav['end']-nav['start'])*target/nav['max'];current=centre(nav['knob'])[0]
     move(max(current-30,min(current+30,desired)),centre(nav['knob'])[1],1);wait(5)
     if native(page,CASE_ROW,name+'.toy'):break
    page.mouse.up();wait(5);row=native(page,CASE_ROW,name+'.toy')
   assert row,{'case':native(page,NAV,name+'.toy')}
   move(row['x'],row['y']);page.mouse.down();wait(3)
  def inside(ball,basket):
   l,t,r,b=ball['rect'];bl,bt,br,bb=basket['band']
   return ball['inHost']==basket['hostToken']and l>=bl+20 and r<=br-20 and t>=bt and t<=bb-20 and b<=bb+10
  menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  unlock_supported_toys(panel)
  poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
  assert panel.locator('[role=alert]').inner_text()=='';panel.get_by_role('button',name='Close window',exact=True).click()
  current=native(page,AREA)
  if current!='Family Room':travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Family Room');wait(25)
  acquire('Wicker Basket');assert one('Wicker Basket')['held'];move(650,500);wait(6);page.mouse.up();wait(30)
  basket=one('Wicker Basket');assert basket['inArea']and not basket['held'],basket
  acquire('Tennis Ball');l,t,r,b=one('Wicker Basket')['band'];move((l+r)//2,(t+b)//2);wait(6);page.mouse.up();wait(12)
  basket,ball=one('Wicker Basket'),one('Tennis Ball');result['filled']={'basket':basket,'ball':ball}
  print(json.dumps({'stage':'filled','runtime':runtime,**result['filled']}),flush=True)
  assert inside(ball,basket),result['filled']
  # Press the basket away from the ball, carry it across the room, then drop it.
  l,t,r,b=basket['rect'];bl,bt,br,bb=ball['rect']
  for fx,fy in((.1,.8),(.9,.8),(.1,.4),(.9,.4),(.5,.95),(.5,.2)):
   x,y=l+(r-l)*fx,t+(b-t)*fy
   if bl<=x<br and bt<=y<bb:continue
   move(x,y);page.mouse.down();wait(3)
   if one('Wicker Basket')['held']:break
   page.mouse.up();wait(3)
  assert one('Wicker Basket')['held'],toys()
  carried=[]
  for x,y in((560,440),(450,380),(330,400),(420,430)):move(x,y);wait(2);carried.append({'basket':one('Wicker Basket'),'ball':one('Tennis Ball')})
  result['carried']=carried;print(json.dumps({'stage':'carried','runtime':runtime,'carried':carried}),flush=True)
  page.mouse.up();wait(30)
  basket,ball=one('Wicker Basket'),one('Tennis Ball');result['dropped']={'basket':basket,'ball':ball}
  print(json.dumps({'stage':'dropped','runtime':runtime,**result['dropped']}),flush=True)
  assert basket['inArea']and not basket['held']and basket['rect']!=result['filled']['basket']['rect'],result['dropped']
  assert inside(ball,basket),{'ballOutsideBasket':result['dropped']}
  assert not errors and not page.evaluate(SNAPSHOT)['error'],errors
  print(json.dumps({'stage':'basket-carry-accepted','result':result}),flush=True)
 finally:context.close()
def main():
 parser=argparse.ArgumentParser(description=__doc__.split('\n\n')[0]);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
