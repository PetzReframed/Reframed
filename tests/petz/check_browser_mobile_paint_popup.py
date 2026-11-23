"""Original Paint Can colour rows and palette through the real popup adapter; no native pet painting claim."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,os,subprocess,threading,time,traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.assets import PeFile,AssetStore
from server.petz.native_application_ui_resources import native_application_ui_sources
FIXTURE=Path(__file__).with_name('browser-mobile-paint-popup-fixture.mjs')
def child(a):
 original=a.game_dir/'Petz 5.exe';raw=PeFile(original).get('BMP','PALETTE');palette=list(raw[54:1078]);assert len(palette)==1024
 data=json.dumps({'ui':native_application_ui_sources(AssetStore(a.game_dir)),'palette':palette}).encode();expected=[[[palette[(color*10+10+shade)*4+2],palette[(color*10+10+shade)*4+1],palette[(color*10+10+shade)*4]]for shade in range(10)]for color in range(14)]
 served=(ROOT/'web/petz/browser-native-popup-look.js').read_bytes()
 paths=[*ROOT.joinpath('web').rglob('*.js'),FIXTURE,Path(__file__),original];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths};proof={'before':pins()};result={'status':'running','scope':__doc__,'paletteSha256':hashlib.sha256(bytes(palette)).hexdigest(),'expectedColors':expected,'views':[]}
 (a.out/'served-popup-look.js').write_bytes(served)
 (a.out/'checker.py').write_bytes(Path(__file__).read_bytes());(a.out/'fixture.mjs').write_bytes(FIXTURE.read_bytes())
 def save():(a.out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 class Handler(SimpleHTTPRequestHandler):
  extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.js':'text/javascript'}
  def log_message(self,*args):pass
  def do_GET(self):
   if self.path in ['/paint-source.json','/web/petz/browser-native-popup-look.js']:
    body=data if self.path=='/paint-source.json'else served;self.send_response(200);self.send_header('Content-Type','application/json'if self.path=='/paint-source.json'else'text/javascript');self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body);return
   super().do_GET()
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.evaluate("()=>{const m=document.createElement('meta');m.name='viewport';m.content='width=device-width, initial-scale=1';document.head.append(m);}")
    cdp=page.context.new_cdp_session(page)
    def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
    def tap(x,y):touch('touchStart',[{'x':x,'y':y,'id':1}]);touch('touchEnd',[]);page.wait_for_timeout(80)
    page.evaluate("async()=>{window.k=await(await import('/tests/petz/browser-mobile-paint-popup-fixture.mjs')).createCase();k.open();}")
    for name,w,h in [('portrait',390,844),('landscape',844,390),('desktop',1200,900),('portraitAgain',390,844)]:
     page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(150);s=page.evaluate('k.state()');result['views'].append({'label':name,**s});save();page.screenshot(path=str(a.out/f'{name}.png'))
     assert s['same']and len(s['rows'])==14 and not s['posted'],s
     assert [r['id']for r in s['rows']]==list(range(100,114));assert [r['colors']for r in s['rows']]==[[rgb for color in band for rgb in [color,color]]for band in expected],s
     assert all(abs(r['swatch']['height']-16)<.1 and abs(r['swatch']['width']-102)<.1 for r in s['rows']),s
     if name=='desktop':assert all(abs(r['height']-18)<.1 and r['font']==11 for r in s['rows']),s
    page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(150)
    before=page.evaluate('k.state()');q=before['panel'];x=q['x']+q['width']/2;y=q['y']+q['height']*.8
    for attempt in range(8):
     now=page.evaluate('k.state()');q=now['panel']
     if q['max']-q['scroll']<=2:break
     touch('touchStart',[{'x':x,'y':y,'id':1}])
     for i in range(1,9):touch('touchMove',[{'x':x,'y':y-q['height']*.6*i/8,'id':1}]);page.wait_for_timeout(30)
     touch('touchEnd',[]);page.wait_for_timeout(150)
    after=page.evaluate('k.state()');result['scroll']={'before':before,'after':after};save()
    assert after['open']and not after['posted']and after['panel']['max']-after['panel']['scroll']<=2,after
    last=after['rows'][-1];tap(last['x']+last['width']/2,last['y']+last['height']/2)
    chosen=page.evaluate('k.state()');result['chosen']=chosen;save();assert chosen['posted']==[['window',0x111,113,0]]and not chosen['open']and chosen['hold']==0,chosen
    page.evaluate('k.open()');page.wait_for_timeout(120);tap(830,370);cancel=page.evaluate('k.state()');result['cancel']=cancel;assert not cancel['open']and cancel['posted']==chosen['posted']and cancel['hold']==0,cancel
    result['disposed']=page.evaluate('k.dispose()');assert result['disposed']=={'open':False,'panels':0,'menus':0};assert not errors,errors
    result['functionalPassed']=True;result['readabilityFailures']=[v['label']for v in result['views']if v['label']!='desktop'and any(r['font']<15.9 or r['height']<43.9 or any(f<15.9 for f in r['labelFonts'])for r in v['rows'])];save();assert not result['readabilityFailures'],result['readabilityFailures'];result['status']='passed'
   finally:
    if 'page'in locals()and not result.get('disposed'):
     try:result['failureDisposed']=page.evaluate('()=>window.k?.dispose()??null')
     except Exception as cleanup:result['cleanupError']=repr(cleanup)
    browser.close()
 except BaseException as e:result.update(status='failed',error=repr(e),traceback=traceback.format_exc())
 finally:
  server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v];(a.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8');save()
 return 0 if result['status']=='passed'and not proof['changed']else 1

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');p.add_argument('--game-dir',type=Path,default=os.environ.get('PETZ_GAME_DIR'),required=not os.environ.get('PETZ_GAME_DIR'),help='the original Petz 5 folder (default: PETZ_GAME_DIR)');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('w',encoding='utf-8')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out),'--game-dir',str(a.game_dir)],stdout=log,stderr=subprocess.STDOUT)
  try:code=proc.wait(timeout=90)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],stdout=log,stderr=log);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}),encoding='utf-8');raise SystemExit(code)
