"""Real-input check that a Mouse picked up and thrown in the Family Room falls and lands.

Crash report RF-A98A51D5 (worker runtime): a thrown Mouse reached AlpoSprite::DoDefaultPhysics
4a9ac0 through MouseSprite::DoPhysics 4cb610 and its +1d4 GetDropped 420740 had no route. The
production page travels to the Family Room, waits for a Mouse out of its hole, then the real
pointer presses on it, lifts it, flings it sideways and lets go; the Mouse must fall (state 7)
and land with the page still running.

  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_mouse_throw --runtime worker
"""
import argparse,json,threading
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel
from tests.petz.check_browser_native_held_toy_position import STATE as VIEW
MICE=r"""async R=>{const{NATIVE_MOUSE_SPRITE_TABLES}=await import('/petz/native-mouse-sprite-construction.js');const{world:w,heap:h}=R.owners,m=w.global66a810,sh=w.getShlGlobals(),screen=sh.field2ac;
 const scene=h.pointerWords(m.field4c).slice(0,m.field50).filter(Boolean),box=a=>{const s=a.execution;return[s.field140,s.field144,s.field148,s.field14c];};
 const inside=(x,y,b)=>x>=b[0]&&x<b[2]&&y>=b[1]&&y<b[3];
 return scene.filter(a=>a.execution?.field0===NATIVE_MOUSE_SPRITE_TABLES.root).map(a=>{const s=a.execution,b=box(a),others=scene.filter(o=>o!==a&&o.execution?.field3b64===s.field3b64).map(box);let free=null;
  for(let fy=.3;fy<.9&&!free;fy+=.1)for(let fx=.2;fx<.9&&!free;fx+=.1){const x=Math.round(b[0]+(b[2]-b[0])*fx),y=Math.round(b[1]+(b[3]-b[1])*fy);if(inside(x,y,b)&&!others.some(o=>inside(x,y,o)))free=[x,y];}
  const visible=b[2]>(screen.left??screen.field0)+60&&b[0]<(screen.right??screen.field8)-60&&b[3]>(screen.top??screen.field4)+60&&b[1]<(screen.bottom??screen.fieldc)-60;
  return{token:h.token(a),cockroach:s.flag3d5c,outer:s.field3d00.field4,state:s.field3d04,rect:b,free,visible,held:s.field3c38===w.global66a338,inArea:s.field3b64===w.global66a820};});}"""
def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});result={'runtime':runtime}
 try:
  page,errors,poll,tick=start(context,origin,runtime)
  assert ('worker'if application_worker(page)else'main')==runtime
  wait=lambda n:poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=600)
  def move(x,y,steps=8):
   t=native(page,VIEW)['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps)
  assert native(page,AREA)=='Adoption Center'
  result['entry']=travel(page,poll,tick,'global66aacc',0x3c90,'Family Room')['tick']
  assert native(page,AREA)=='Family Room'
  move(900,100);start_tick=tick();mouse=None
  seen_out=[]
  while mouse is None and tick()-start_tick<6000:
   wait(1);rows=native(page,MICE);mouse=next((m for m in rows if not m['cockroach'] and m['outer']!=1 and m['visible'] and m['free'] and m['inArea']),None)
   seen_out+=[[tick(),m['outer'],m['rect'],bool(m['free'])] for m in rows if not m['cockroach'] and m['outer']!=1][:2]
  assert mouse,{'noMouseOut':rows,'ticks':tick()-start_tick,'out':seen_out[-20:]}
  result['found']={'tick':tick(),'mouse':mouse}
  token=mouse['token'];row=lambda:next(m for m in native(page,MICE) if m['token']==token)
  x,y=mouse['free'];move(x,y,steps=1);page.mouse.down();wait(2)
  held=row();result['grabbed']=held;assert held['held'],{'notGrabbed':held}
  for _ in range(4):
   y=max(80,y-40);move(x,y,steps=2);wait(1)
  move(x+60,y,steps=1);wait(1);move(x+120,y,steps=1);page.mouse.up()
  samples=[];seen=False
  for _ in range(60):
   wait(1);r=row();seen=seen or r['state']==7;samples.append([tick(),r['state'],r['rect']])
   if seen and r['state']!=7:break
  result['flight']=samples[:40]
  assert seen,{'neverFell':samples}
  wait(40);final=row();result['final']=final
  assert final['state']!=7 and not final['held'],final
  assert not errors and not page.evaluate(SNAPSHOT)['error'],errors or page.evaluate(SNAPSHOT)['error']
  print(json.dumps({'stage':'mouse-throw-accepted','result':result}),flush=True)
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
