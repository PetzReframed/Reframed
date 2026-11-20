"""Isolated native confirmation mobile readability and original response behavior."""
import json,threading,hashlib,time,traceback,subprocess,sys,argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
SETUP=r"""async()=>{
 const {createBrowserNativeErrorDialog}=await import('/petz/browser-native-error-dialog.js');
 const previous=document.createElement('button');previous.textContent='Previous focus';document.body.append(previous);previous.focus();
 const api=createBrowserNativeErrorDialog({world:{},container:document.body}),bytes=s=>new TextEncoder().encode(s+'\0');
 window.result=undefined;window.openMessage=(flags,long=false)=>{window.result=undefined;previous.focus();void api.messageBox({kind:'message-box',flags,title:bytes('Native confirmation'),message:bytes(long?('Long native message '+('wideword'.repeat(12))+'\n').repeat(10):'Save changes before closing?')}).then(r=>result=r);};
 window.previous=previous;window.dialogState=()=>{const d=document.querySelector('dialog'),r=d.getBoundingClientRect(),body=d.querySelector('p'),buttons=[...d.querySelectorAll('.nd-msg-buttons button')];return{box:{x:r.x,y:r.y,width:r.width,height:r.height},font:parseFloat(getComputedStyle(body).fontSize),buttons:buttons.map(b=>{const r=b.getBoundingClientRect();return{text:b.textContent,width:r.width,height:r.height,font:parseFloat(getComputedStyle(b).fontSize)};}),focus:document.activeElement.textContent,modal:d.matches(':modal')};};
}"""
def main():
 out=ARGS.out;assert not out.exists();out.mkdir(parents=True)
 class Handler(SimpleHTTPRequestHandler):
  def do_GET(self):
   if self.path=='/':
    data=b'<!doctype html><html><head><meta charset=utf-8></head><body></body></html>';self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(data)
   else:super().do_GET()
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'web')));threading.Thread(target=server.serve_forever,daemon=True).start();evidence={}
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True);errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url));page.goto(f'http://127.0.0.1:{server.server_port}/');page.evaluate(SETUP)
    page.evaluate('openMessage(0x104);window.originalDialog=document.querySelector("dialog")');page.screenshot(path=str(out/'portrait.png'));evidence['portrait']=page.evaluate('dialogState()');assert evidence['portrait']['font']>=16,evidence
    r=evidence['portrait']['box'];assert r['x']>=0 and r['y']>=0 and r['x']+r['width']<=391 and r['y']+r['height']<=845,r
    assert all(b['height']>=44 and b['font']>=16 for b in evidence['portrait']['buttons']),evidence
    assert evidence['portrait']['focus']=='No';page.keyboard.press('Escape');assert page.evaluate('result===undefined&&document.querySelector("dialog").matches(":modal")')
    page.set_viewport_size({'width':844,'height':390});page.get_by_role('button',name='Yes',exact=True).hover();evidence['landscape']=page.evaluate('dialogState()');assert page.evaluate('document.querySelector("dialog")===originalDialog');r=evidence['landscape']['box'];assert r['x']>=0 and r['y']>=0 and r['x']+r['width']<=845 and r['y']+r['height']<=391,r;assert all(b['height']>=44 and b['font']>=16 for b in evidence['landscape']['buttons']);page.get_by_role('button',name='No',exact=True).tap();assert page.evaluate('result')==7;assert page.evaluate('document.activeElement===previous')
    page.evaluate('openMessage(0,true)');d=page.get_by_role('alertdialog');r=d.bounding_box();assert r['x']>=0 and r['y']>=0 and r['x']+r['width']<=845 and r['y']+r['height']<=391,r;page.get_by_role('button',name='OK',exact=True).scroll_into_view_if_needed();page.get_by_role('button',name='OK',exact=True).tap();assert page.evaluate('result')==1
    for flags,expected in [(1,2),(5,2),(0,1)]:
     page.evaluate('(f)=>openMessage(f)',flags);page.keyboard.press('Escape');assert page.evaluate('result')==expected
    page.evaluate('openMessage(4)');page.set_viewport_size({'width':1200,'height':900});evidence['desktop']=page.evaluate('dialogState()');assert evidence['desktop']['font']==11;assert all(b['width']==75 and b['height']==23 for b in evidence['desktop']['buttons']);page.get_by_role('button',name='Yes',exact=True).click();assert page.evaluate('result')==6
    assert errors==[],errors;assert not any('/petz/app.js' in u or 'browser-native-application-worker' in u or '/api/' in u for u in requests),requests;evidence['errors']=errors;evidence['requests']=requests
    evidence['passed']=True;(out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
   except BaseException as error:
    evidence.update(error=repr(error),traceback=traceback.format_exc());(out/'failure.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8');raise
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--out',type=Path,required=True);parser.add_argument('--child',action='store_true');ARGS=parser.parse_args();ARGS.out=ARGS.out.resolve()
 if ARGS.child:main()
 else:
  base=ARGS.out.parent;label=ARGS.out.name;paths=[*sorted((ROOT/'web').rglob('*.js')),ROOT/'web/content/ui-en.json',Path(__file__)];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths};before=pins();started=time.monotonic();timed=False
  with(base/(label+'.log')).open('wb') as log:
   process=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(ARGS.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
   try:code=process.wait(timeout=90)
   except subprocess.TimeoutExpired:
    timed=True;subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],capture_output=True);code=process.wait(timeout=30)
  after=pins();changed=[k for k,v in before.items() if after.get(k)!=v];(base/(label+'-pins.json')).write_text(json.dumps({'before':before,'after':after,'changed':changed},indent=2),encoding='utf-8');(base/(label+'-terminal.json')).write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-started}),encoding='utf-8');sys.exit(code or int(bool(changed)))

