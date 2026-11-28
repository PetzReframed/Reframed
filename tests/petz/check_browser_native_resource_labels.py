"""Actual General static and initialized label expansion, catalog override and native handle/text probes.
No native source transforms or asset edits. Keyboard effects, native readback and explicit WM_SETTEXT precedence; no translated Alt-mnemonic claim.
"""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,tempfile,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.browser_i18n import browser_i18n_module
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_pig_bunny_appearance import start
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.check_browser_native_options import open_general,DIALOG,control
from tests.petz.check_browser_native_goto import travel
from tests.petz.native_application_context import native,application_worker
HERE=Path(__file__).resolve().parent
LABELS={'native.main.dialog.128.title':'Options pilot','native.main.dialog.128.control.1':'Apply pilot','native.main.dialog.128.control.2':'Discard pilot','native.main.dialog.128.control.9':'Guide pilot','native.main.dialog.128.control.1019':'&Burrows closed','native.main.dialog.128.control.1139':'&Clear','native.main.dialog.128.label.supplyCase':'Case pilot','native.main.dialog.128.label.help':'Help pilot'}
DYNAMIC={1319:'Weather Effects',1320:'Day-Night Effects',1272:'Compressed Time',1273:'Real Time',1274:'Always Night',1275:'Off'}
LABELS.update({f'native.main.dialog.128.control.{id}':text for id,text in [(1319,'Weather pilot'),(1320,'Day/night pilot'),(1272,'Fast day'),(1273,'Clock time'),(1274,'Night pilot'),(1275,'Off pilot')]})
MODE='R=>{const b=R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x4fc,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}'
RADIOS={1:1272,2:1273,3:1274,0:1275}
BYTE='R=>R.owners.heap.bytes(R.owners.world.getShlGlobals(),0x3ef,1)[0]'
PROBE='/native-label-handle-observer.mjs'
def pins():
 paths=[p for p in (ROOT/'web').rglob('*')if p.suffix in ('.js','.json','.wasm')]+list((ROOT/'server').rglob('*.py'))+list((ROOT/'tests').rglob('*.py'))+[Path(__file__),HERE/'browser-native-resource-label-observer.mjs']
 return{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest()for p in sorted(set(paths))}
def run(a):
 before=pins();e={'runtime':a.runtime,'scope':__doc__,'status':'running','episodes':[]};page=None;closed=False;installed=False
 def record(stage):e['stage']=stage;(a.out/'evidence.json').write_text(json.dumps(e,indent=2,default=str),encoding='utf8')
 catalog=json.loads((ROOT/'web/content/ui-en.json').read_bytes());catalog.update(LABELS);encoded=json.dumps(catalog,ensure_ascii=False).encode();(a.out/'served-ui-en.json').write_bytes(encoded)
 # The game's catalog is the one the server writes into /shared/browser-i18n.js (server/shared/browser_i18n.py), not a
 # request for /content/ui-en.json, so that module is made the same way from the changed catalog.
 with tempfile.TemporaryDirectory() as folder:
  web=Path(folder);(web/'shared').mkdir();(web/'content').mkdir()
  (web/'shared'/'browser-i18n.js').write_bytes((ROOT/'web/shared/browser-i18n.js').read_bytes());(web/'content'/'ui-en.json').write_bytes(encoded)
  i18n_module=browser_i18n_module(web)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def do_GET(self):
   path=self.path.split('?',1)[0]
   if path=='/shared/browser-i18n.js':self.send_data(200,i18n_module,'text/javascript; charset=utf-8');return
   if path in ('/content/ui-en.json',PROBE):
    data=encoded if path=='/content/ui-en.json'else(HERE/'browser-native-resource-label-observer.mjs').read_bytes();self.send_response(200);self.send_header('Content-Type','application/json'if path=='/content/ui-en.json'else'text/javascript');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
   super().do_GET()
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900})
   try:
    record('starting');page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',a.runtime)
    assert('worker'if application_worker(page)else'main')==a.runtime
    e['travel']=travel(page,poll,tick,'global66aacc',0x3c90,'Family Room');e['travel'].pop('rows',None)
    native(page,"async(R,C,G)=>{const{installGeneralHandleObserver}=await import('"+PROBE+"');G.generalLabelProbe=installGeneralHandleObserver(R.owners.world);return true;}");installed=True
    opening=native(page,BYTE);e['openingByte']=opening
    def opened():
     native(page,'(R,C,G)=>G.generalLabelProbe.begin()');open_general(page);captured=native(page,'(R,C,G)=>G.generalLabelProbe.end()');assert captured['captured']and captured['calls']>0,captured
     dialog=page.locator(DIALOG);assert dialog.get_attribute('aria-label')==LABELS['native.main.dialog.128.title']
     for id in (1,2,9):assert control(page,id).inner_text()==LABELS[f'native.main.dialog.128.control.{id}']
     rows=native(page,'(R,C,G)=>G.generalLabelProbe.read()');assert rows==[{'id':id,'length':len(text),'bytes':list(text.encode())+[0]}for id,text in [(1,'OK'),(2,'Cancel'),(9,'Help')]],rows
     assert control(page,1019).inner_text()=='Burrows closed';assert control(page,1139).inner_text()=='Clear'
     assert dialog.get_by_role('group',name='Case pilot',exact=True).is_visible();assert dialog.get_by_role('group',name='Help pilot',exact=True).is_visible()
     static=native(page,'(R,C,G)=>G.generalLabelProbe.read([1019,1139,1022])')
     for row,text in zip(static[:2],['&Mouse Holes Closed','&Reset']):assert row=={'id':row['id'],'length':len(text),'bytes':list(text.encode())+[0]},row
     filename=bytes(static[2]['bytes'][:-1]).decode('latin1');assert control(page,1022).text_content()==filename,static
     initialized=native(page,'(R,C,G)=>G.generalLabelProbe.read([1319,1320,1272,1273,1274,1275])')
     assert initialized==[{'id':id,'length':len(text),'bytes':list(text.encode())+[0]}for id,text in DYNAMIC.items()],initialized
     for id in DYNAMIC:
      node=control(page,id);assert node.inner_text()==LABELS[f'native.main.dialog.128.control.{id}']
      if id in (1319,1320):assert node.get_attribute('aria-label')==LABELS[f'native.main.dialog.128.control.{id}']
     return{'handleCapture':captured,'nativeText':rows,'staticNativeText':static,'initializedNativeText':initialized}
    def toggle():
     box=control(page,0x3fb);assert box.is_enabled();box.click()
    def endkey(key,id=None):
     if key=='X':page.locator(DIALOG).get_by_label('Close window',exact=True).click()
     elif id is None:page.locator('[data-port-general-options] select[aria-label=Language]').focus();page.keyboard.press(key)
     else:control(page,id).focus();page.keyboard.press(key)
     page.locator(DIALOG).wait_for(state='detached');assert not errors,errors
    # General Options has no OK button: its options apply as they are changed. Escape, Enter (the hidden default OK) and
    # the caption's X send IDOK (closeCommand, web/petz/browser-native-application.js), which keeps the change; only the
    # Cancel button puts it back (docs/petz/interface/options-windows.md).
    for name,key,id,commits in [('escape','Escape',None,True),('cancel-space','Space',2,False),('default-enter','Enter',None,True),('close-x','X',None,True)]:
     initial=native(page,BYTE);row={'name':name,'commandId':1 if commits else 2,'before':initial,**opened()};e['episodes'].append(row);record(name+'-open')
     if name=='escape':
      # Tab passes over the hidden OK: Cancel, then Help.
      control(page,2).focus();page.keyboard.press('Tab');assert page.evaluate('document.activeElement.dataset.nativeControlId')=='9';page.keyboard.press('Shift+Tab');assert page.evaluate('document.activeElement.dataset.nativeControlId')=='2';row['tabIds']=[2,9,2];page.screenshot(path=str(a.out/'translated-general.png'))
     toggle();endkey(key,id);row['after']=native(page,BYTE);assert row['after']==(1-initial if commits else initial),row;record(name+'-closed')
    assert native(page,BYTE)==1-opening  # three of the four episodes commit their toggle
    initial_mode=native(page,MODE);changed_mode=2 if initial_mode!=2 else 1
    for name,selection,commits in [('day-night-cancel',changed_mode,False),('day-night-commit',changed_mode,True),('day-night-restore',initial_mode,True)]:
     row={'name':name,'beforeMode':native(page,MODE),'selection':selection,**opened()};e['episodes'].append(row)
     control(page,RADIOS[selection]).focus();page.keyboard.press('Space')
     row['checks']={str(mode):control(page,id).get_attribute('aria-checked')for mode,id in RADIOS.items()}
     assert row['checks']=={str(mode):'true'if mode==selection else'false'for mode in RADIOS},row
     endkey('Escape' if commits else 'Space',None if commits else 2);row['afterMode']=native(page,MODE)
     assert row['afterMode']==(selection if commits else row['beforeMode']),row;record(name+'-accepted')
    assert native(page,MODE)==initial_mode
    row={'name':'native-text-precedence','before':native(page,BYTE),**opened()};e['episodes'].append(row)
    native(page,"(R,C,G)=>G.generalLabelProbe.setCheckboxText('Later && {literal}')")
    assert control(page,1019).inner_text()=='Later & {literal}'
    row['laterNativeText']=native(page,'(R,C,G)=>G.generalLabelProbe.read([1019])')
    literal='Later && {literal}';assert row['laterNativeText']==[{'id':1019,'length':len(literal),'bytes':list(literal.encode())+[0]}]
    control(page,1019).focus();page.keyboard.press('Space');assert control(page,1019).inner_text()=='Later & {literal}'
    endkey('Escape');row['after']=native(page,BYTE);assert row['after']==1-row['before'];record('native-text-precedence-accepted')  # Escape keeps the Space toggle
    row={'name':'reset-space',**opened()};e['episodes'].append(row);control(page,1139).focus();page.keyboard.press('Space')
    row['warnings']=native(page,'R=>{const w=R.owners.world,h=R.owners.heap;return{screenSaver:h.bytes(w.getNativeShellGlobalStorage().global668a84,0x11,1)[0],dialog:[0x166,0x167,0x16b,0x16c,0x16d,0x16e,0x16f,0x170].map(o=>h.bytes(w.getNativeApplicationGlobals(),o,1)[0])};}')
    assert row['warnings']=={'screenSaver':1,'dialog':[1]*8},row;assert page.locator(DIALOG).is_visible();endkey('Escape');record('public-reset-accepted')
    row={'name':'help-space',**opened()};e['episodes'].append(row);control(page,9).focus();page.keyboard.press('Space');help_root=page.locator('[data-help-viewer=true]');help_root.wait_for(state='visible');assert page.locator(DIALOG).is_visible();row['commandId']=9;page.screenshot(path=str(a.out/'translated-help.png'));help_root.locator('button.nd-close:visible').first.click();help_root.wait_for(state='hidden');endkey('Escape');record('keyboard-effects-accepted')
    native(page,'(R,C,G)=>{G.generalLabelProbe.restore();delete G.generalLabelProbe;return true;}');installed=False
    close_observed(page,poll,lambda value:e.update(close=value));closed=True;assert not errors,errors;e['status']='passed';record('passed')
   except BaseException as error:
    e.update(status='failed',error=repr(error),traceback=traceback.format_exc());record('failed')
    if page:
     try:e['session']=page.evaluate('entryModule.applicationSession.snapshot()');page.screenshot(path=str(a.out/'failure.png'))
     except BaseException as capture:e['captureError']=repr(capture)
    raise
   finally:
    primary=sys.exc_info()[0] is not None
    if page and installed:
     try:native(page,'(R,C,G)=>{G.generalLabelProbe.restore();delete G.generalLabelProbe;return true;}');installed=False
     except BaseException as error:e['observerCleanupError']=repr(error);e['status']='failed'
    if page and not closed:
     for action in [lambda:page.keyboard.press('Escape'),lambda:page.mouse.up(button='left'),lambda:page.mouse.up(button='right')]:
      try:action()
      except BaseException as error:e.setdefault('releaseErrors',[]).append(repr(error))
     try:close_observed(page,poll,lambda value:e.update(failureClose=value))
     except BaseException as error:e['cleanupError']=repr(error);e['status']='failed'
    for label,action in [('context',context.close),('browser',browser.close)]:
     try:action()
     except BaseException as error:e.setdefault('ownerCleanupErrors',{})[label]=repr(error);e['status']='failed'
    try:record(e['stage'])
    except BaseException:
     if not primary:raise
    if not primary and e['status']!='passed':raise AssertionError('Checker cleanup failed: '+json.dumps(e,default=str))
 finally:
  server.shutdown();server.server_close();thread.join(2);after=pins();(a.out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));assert before==after

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--runtime',choices=['main','worker'],required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:run(a);return
 assert not a.out.exists(),'fresh output only';a.out.mkdir(parents=True);begun=time.monotonic();timed=False
 with(a.out/'run.log').open('w',encoding='utf8')as log:
  child=subprocess.Popen([sys.executable,'-X','utf8','-u',str(Path(__file__).resolve()),*sys.argv[1:],'--child'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);print(json.dumps({'pid':child.pid,'runtime':a.runtime}),flush=True)
  try:code=child.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(child.pid),'/T','/F'],capture_output=True);code=child.wait(timeout=30)
 terminal={'exitCode':code,'watchdog':timed,'elapsedSeconds':time.monotonic()-begun};(a.out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal));raise SystemExit(code or int(timed))
if __name__=='__main__':main()
