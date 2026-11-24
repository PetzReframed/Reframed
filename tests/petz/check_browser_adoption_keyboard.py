"""Original adoption template: keyboard-size viewport changes preserve DOM input/commands.
This is Chromium emulation, not an OS keyboard or full adoption/save check.
"""
import hashlib,json,os,sys,threading
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import pefile
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
def main():
 sys.path.insert(0,str(ROOT));from tests.petz.built_pets import names
 NAME=names()['adopted']  # the name typed for the pet, by role (tests/petz/test-pets.js ADOPTION_NAMES)
 out=ROOT/'local/adoption-keyboard';out.mkdir(parents=True,exist_ok=True)
 original=Path(os.environ.get('PETZ_GAME_DIR') or sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.'))/'Petz 5.exe';data=original.read_bytes();assert hashlib.sha256(data).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
 pe=pefile.PE(data=data);entry=next(x for t in pe.DIRECTORY_ENTRY_RESOURCE.entries if t.id==5 for n in t.directory.entries if n.id==163 for x in n.directory.entries);raw=pe.get_data(entry.data.struct.OffsetToData,entry.data.struct.Size)
 pins={str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in [ROOT/'web/shared/browser-mobile-layout.js',ROOT/'web/petz/browser-intro-dialog-platform.js',ROOT/'web/petz/browser-adoption-name.js']}
 class Handler(SimpleHTTPRequestHandler):
  extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.js':'text/javascript'}
  def log_message(self,*args):pass
 class Server(ThreadingHTTPServer):request_queue_size=128
 server=Server(('127.0.0.1',0),partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.evaluate("()=>{const m=document.createElement('meta');m.name='viewport';m.content='width=device-width, initial-scale=1';document.head.append(m)}")
    page.evaluate("async raw=>{window.k= (await import('/tests/petz/browser-adoption-keyboard-fixture.mjs')).createAdoptionKeyboardCase(raw);}",list(raw))
    edit=page.locator('[data-native-control-id="1102"]');edit.wait_for();edit.fill(NAME);edit.focus();edit.evaluate('e=>{window.originalEdit=e;e.setSelectionRange(3,5)}')
    page.wait_for_timeout(100)
    def state():return page.evaluate("""()=>{const e=originalEdit,r=e.getBoundingClientRect(),d=e.closest('[role=dialog]').getBoundingClientRect();return{same:document.querySelector('[data-native-control-id="1102"]')===e,focused:document.activeElement===e,value:e.value,start:e.selectionStart,end:e.selectionEnd,edit:{x:r.x,y:r.y,right:r.right,bottom:r.bottom},dialog:{x:d.x,y:d.y,right:d.right,bottom:d.bottom},viewport:{width:innerWidth,height:innerHeight}};}""")
    before=state();assert before['same'] and before['focused'] and (before['start'],before['end'])==(3,5),before
    page.set_viewport_size({'width':390,'height':360});page.wait_for_timeout(100);shrunk=state()
    assert shrunk['same'] and shrunk['focused'] and shrunk['value']==NAME and (shrunk['start'],shrunk['end'])==(3,5),shrunk
    assert shrunk['dialog']['y']>=0 and shrunk['dialog']['bottom']<=360 and shrunk['edit']['bottom']<=360,shrunk
    edited=NAME[:3]+'ab'+NAME[5:];page.keyboard.insert_text('ab');assert edit.input_value()==edited
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(100);expanded=state();assert expanded['same'] and expanded['focused'] and (expanded['start'],expanded['end'])==(5,5),expanded
    page.screenshot(path=str(out/'expanded.png'));page.locator('[data-native-control-id="1"]').click();page.wait_for_function('k.status().result===1');final=page.evaluate('k.status()')
    assert final['submitted']==edited and page.evaluate('k.commands.at(-1)')==1,final
    assert final['dialogs']=={'dialogs':0,'controls':0,'paints':0} and final['stack']=={'frames':0,'bytes':0},final
    assert final['heap']['allocatedBytes']==0 and final['surface']['ownedBitmaps']==0 and final['display']['leases']==0,final
    page.evaluate('k.dispose()');result={'passed':True,'scope':'original-template adapter; no OS keyboard or full adoption validation','before':before,'shrunk':shrunk,'expanded':expanded,'final':final,'pins':pins};(out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
 assert all(hashlib.sha256((ROOT/p).read_bytes()).hexdigest()==h for p,h in pins.items())
if __name__=='__main__':main()
