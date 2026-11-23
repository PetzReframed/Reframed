"""Actual dialog adapter menu-command continuation and modal-release regression."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,os,threading,time,traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import pefile
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

def main():
 p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();result={'status':'running'}
 paths=[ROOT/'web/petz/browser-intro-dialog-platform.js',ROOT/'web/shared/browser-mobile-layout.js',Path(__file__),(ROOT/'tests/petz/browser-mobile-profile-fixture.mjs')];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths};before=pins()
 pe=pefile.PE(os.path.join(os.environ.get('PETZ_GAME_DIR') or sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.'),'Petz 5.exe'));entry=next(x for t in pe.DIRECTORY_ENTRY_RESOURCE.entries if t.id==5 for n in t.directory.entries if n.id==183 for x in n.directory.entries);raw=pe.get_data(entry.data.struct.OffsetToData,entry.data.struct.Size)
 class Handler(SimpleHTTPRequestHandler):
  extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.js':'text/javascript'}
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as pw:
   browser=pw.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{server.server_port}/');result['cases']=[]
    for fail in [False,True]:
     page.evaluate("async raw=>{window.f=(await import('/tests/petz/browser-mobile-profile-fixture.mjs')).profileCase(raw,{asynchronous:true});}",list(raw))
     for command in [3004,3005]:
      assert page.evaluate('id=>f.sendFinal(id)',command)==0
      held=page.evaluate('f.status()');assert held['pending']and held['holds']==1,held
      page.evaluate('f.complete()');page.wait_for_timeout(50);released=page.evaluate('f.status()');assert released['holds']==0 and not released['pending']and not errors,(released,errors)
     assert page.evaluate('f.commands')==[3004,3005]
     if fail:
      page.evaluate('f.sendFinal(3006)');page.evaluate("f.complete('expected native failure')");page.wait_for_timeout(50);closed=page.evaluate('f.status()');assert closed['resultError']=='expected native failure',closed
     else:
      page.locator('[data-native-control-id="2"]').click();assert page.evaluate('f.status().pending');page.evaluate('f.complete()');page.wait_for_timeout(50);closed=page.evaluate('f.status()');assert closed['result']==2,closed
     assert closed['holds']==0 and closed['releases']==3 and closed['dialogs']=={'dialogs':0,'controls':0,'paints':0},closed
     assert closed['stack']=={'frames':0,'bytes':0}and all(v==0 for v in closed['heap'].values()),closed
     result['cases'].append(closed);page.evaluate('f.dispose()')
    assert not errors,errors;result['status']='passed'
   finally:browser.close()
 except BaseException as e:result.update(status='failed',error=repr(e),traceback=traceback.format_exc())
 finally:
  server.shutdown();server.server_close();after=pins();result['pins']={'before':before,'after':after,'changed':[k for k,v in before.items()if after.get(k)!=v]};result['seconds']=time.monotonic()-began;(a.out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 return 0 if result['status']=='passed'and not result['pins']['changed']else 1
if __name__=='__main__':raise SystemExit(main())
