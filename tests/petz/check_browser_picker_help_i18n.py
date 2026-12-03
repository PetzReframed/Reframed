"""Isolated real-DOM English Help/picker localization acceptance; no game startup."""
import json,threading,hashlib,time,traceback,subprocess,sys,argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
SETUP=r"""async()=>{
 const {createBrowserHelpViewer}=await import('/shared/browser-help-viewer.js'),{PETZ_HELP}=await import('/petz/browser-help-content.js'),{createBrowserOpenFilePicker}=await import('/petz/browser-open-file-picker.js'),{createBrowserI18n}=await import('/shared/browser-i18n.js');
 const workspace=document.createElement('main');Object.assign(workspace.style,{position:'relative',width:'1024px',height:'768px'});document.body.append(workspace);
 const topic=title=>({title,nonScroll:[],body:[],prev:null,next:null});
 window.viewer=createBrowserHelpViewer({container:workspace,game:PETZ_HELP,load:async()=>({title:'Authored {title}',defaultTopic:0,fonts:[],topics:[topic('Alpha'),topic('Beta')],contents:[{level:1,text:'Alpha',topic:0}],keywords:[{text:'Shared keyword',topics:[0,1]}]})});
 window.prints=[];window.print=()=>prints.push([...document.querySelectorAll('[data-help-print-topic]')].map(e=>Number(e.dataset.helpPrintTopic)));
 await viewer.request({file:'Petz5.hlp',command:9});
 window.picker=createBrowserOpenFilePicker({container:document.body,i18n:createBrowserI18n({messages:{'filePicker.open':'Choose test','filePicker.cancel':'Abort test'}})});
}"""
def main():
 out=ARGS.out;assert not out.exists();out.mkdir(parents=True)
 class Handler(SimpleHTTPRequestHandler):
  def do_GET(self):
   if self.path=='/':
    data=b'<!doctype html><html><head><meta charset=utf-8></head><body></body></html>';self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
   else:super().do_GET()
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'web')));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':1100,'height':820});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));requests=[];page.on('request',lambda r:requests.append(r.url));page.goto(f'http://127.0.0.1:{server.server_port}/');page.evaluate(SETUP)
    assert page.get_by_role('dialog',name='Help Topics: Authored {title}',exact=True).is_visible()
    page.get_by_role('tab',name='Index',exact=True).click();page.get_by_role('option',name='Shared keyword',exact=True).dblclick()
    page.get_by_role('dialog',name='Topics Found').get_by_role('button',name='Cancel',exact=True).click()
    page.get_by_role('tab',name='Index',exact=True).click();page.get_by_role('option',name='Shared keyword',exact=True).dblclick();page.get_by_role('option',name='Beta',exact=True).click();page.get_by_role('button',name='Display',exact=True).click();assert page.evaluate('viewer.diagnostics().topic')==1
    page.get_by_role('button',name='Options',exact=True).click();page.get_by_role('menuitem',name='Print Topic...',exact=True).click();assert page.evaluate('prints')==[[1]];page.evaluate("dispatchEvent(new Event('afterprint'))")
    page.get_by_role('button',name='Help Topics',exact=True).click();page.get_by_role('tab',name='Find',exact=True).click();page.get_by_text('2 Topics Found',exact=True).wait_for()
    search=page.get_by_role('textbox',name='Type the word(s) you want to find');search.fill('Alpha');page.get_by_text('1 Topic Found',exact=True).wait_for();search.fill('no-such-word');page.get_by_text('0 Topics Found',exact=True).wait_for();search.fill('');page.get_by_text('2 Topics Found',exact=True).wait_for();page.screenshot(path=str(out/'help-find.png'))
    page.evaluate("viewer.quit();window.fileResult=undefined;void picker.open({kind:'open-file',title:'Native {title}',filter:'Pets\\0*.pet\\0\\0'}).then(r=>fileResult=r&&{name:r.name,bytes:[...r.bytes]})")
    assert page.get_by_role('dialog',name='Native {title}',exact=True).is_visible()
    assert page.locator('input[type=file]').get_attribute('accept')=='.pet'
    page.locator('input[type=file]').set_input_files({'name':'Chosen.pet','mimeType':'application/octet-stream','buffer':bytes([1,2,255])});page.get_by_role('button',name='Choose test',exact=True).click();assert page.evaluate('fileResult')=={'name':'Chosen.pet','bytes':[1,2,255]}
    page.evaluate("window.fileResult=undefined;void picker.open({kind:'open-file'}).then(r=>fileResult=r)");page.keyboard.press('Escape');assert page.evaluate('fileResult===null');assert errors==[],errors;assert not any('/petz/app.js' in u or 'browser-native-application-worker' in u or '/api/' in u for u in requests),requests
    page.evaluate("viewer.request({file:'Missing {file}.hlp',command:3})");assert page.locator('[data-help-viewer]').get_attribute('aria-label')=='Petz Reframed Help';assert page.get_by_text('Cannot find the Missing {file}.hlp file.',exact=True).is_visible()
    (out/'evidence.json').write_text(json.dumps({'passed':True,'errors':errors,'prints':page.evaluate('prints'),'requests':requests,'scope':'Isolated real DOM; no native engine or worker startup'}),encoding='utf-8');print('PASS isolated Help and picker')
   except BaseException as error:
    (out/'failure.json').write_text(json.dumps({'error':repr(error),'traceback':traceback.format_exc()},indent=2),encoding='utf-8')
    try:page.screenshot(path=str(out/'failure.png'))
    except Exception:pass
    raise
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

