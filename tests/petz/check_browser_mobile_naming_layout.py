"""Original naming templates/real adapter; readable touch layout, not native adoption validation."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,os,subprocess,threading,time,traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import pefile
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

def child(a):
 from tests.petz.built_pets import names
 # The name typed for the pet and the one the dice suggests (the fixture's stand-in), by role (tests/petz/test-pets.js).
 NAME,SUGGESTED=names()['adopted'],names()['secondAdopted']
 original=Path(os.environ.get('PETZ_GAME_DIR') or sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.'))/'Petz 5.exe';pe=pefile.PE(str(original))
 raw={str(n.id):list(pe.get_data(n.directory.entries[0].data.struct.OffsetToData,n.directory.entries[0].data.struct.Size)) for t in pe.DIRECTORY_ENTRY_RESOURCE.entries if t.id==5 for n in t.directory.entries if n.id in (160,163)}
 paths=[*ROOT.joinpath('web').rglob('*.js'),ROOT/'tests/petz/browser-adoption-keyboard-fixture.mjs',ROOT/'tests/petz/test-pets.js',Path(__file__),original]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths};proof={'before':pins()};result={'status':'running','scope':__doc__,'cases':[]}
 (a.out/'checker.py').write_bytes(Path(__file__).read_bytes());(a.out/'fixture.mjs').write_bytes((ROOT/'tests/petz/browser-adoption-keyboard-fixture.mjs').read_bytes())
 class Handler(SimpleHTTPRequestHandler):
  extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.js':'text/javascript'}
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.evaluate("()=>{const m=document.createElement('meta');m.name='viewport';m.content='width=device-width, initial-scale=1';document.head.append(m);}")
    def tap(locator):
     locator.scroll_into_view_if_needed();r=locator.bounding_box();page.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2)
    for id in [163,160]:
     case={'id':id,'views':[]};result['cases'].append(case)
     page.set_viewport_size({'width':390,'height':844});page.evaluate("async({raw,id})=>{window.k=(await import('/tests/petz/browser-adoption-keyboard-fixture.mjs')).createAdoptionKeyboardCase(raw,{id});}",{'raw':raw[str(id)],'id':id})
     edit=page.locator('[data-native-control-id="1102"]');owner=page.locator('[data-native-control-id="1103"]');edit.wait_for();edit.fill(NAME);owner.fill('Owner');edit.focus();edit.evaluate('e=>{window.originalEdit=e;window.originalOwner=document.querySelector(\'[data-native-control-id="1103"]\');e.setSelectionRange(3,5)}')
     for label,w,h in [('portrait',390,844),('landscape',844,390),('keyboard',390,360),('desktop',1200,900),('portraitAgain',390,844)]:
      page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(120)
      state=page.evaluate("""()=>{const e=originalEdit,d=e.closest('[role=dialog]'),r=d.getBoundingClientRect(),c=e.parentElement,b=document.querySelector('[data-native-control-id="1"]'),q=b.getBoundingClientRect(),x=e.getBoundingClientRect(),v=c.getBoundingClientRect(),dice=d.querySelector('[data-adoption-name-suggestion] button');return{same:document.querySelector('[data-native-control-id="1102"]')===e&&document.querySelector('[data-native-control-id="1103"]')===originalOwner,focused:document.activeElement===e,value:e.value,owner:originalOwner.value,selection:[e.selectionStart,e.selectionEnd],font:parseFloat(getComputedStyle(e).fontSize)*x.width/e.offsetWidth,inputHeight:x.height,buttonHeight:q.height,diceHeight:dice?.getBoundingClientRect().height??null,box:[r.left,r.top,r.right,r.bottom],clientWidth:c.clientWidth,scrollWidth:c.scrollWidth,edit:[x.top,x.bottom],client:[v.top,v.bottom]};}""")
      case['views'].append({'label':label,**state});page.screenshot(path=str(a.out/f'{id}-{label}.png'))
      assert state['same']and state['focused']and state['value']==NAME and state['owner']=='Owner'and state['selection']==[3,5],state
      assert state['box'][0]>=-1 and state['box'][1]>=-1 and state['box'][2]<=w+1 and state['box'][3]<=h+1,state
      if label!='desktop':
       assert state['font']>=15.9 and state['inputHeight']>=43.9 and state['buttonHeight']>=43.9,state
       assert state['scrollWidth']<=state['clientWidth']+1 and state['edit'][0]>=state['client'][0]-1 and state['edit'][1]<=state['client'][1]+1,state
       if id==163:assert state['diceHeight']>=43.9,state
      else:assert state['font']<12 and state['inputHeight']<30 and state['buttonHeight']<30,state
     if id==163:
      tap(page.get_by_role('button',name='Suggest a random name',exact=True));page.wait_for_function("name=>originalEdit.value===name",arg=SUGGESTED);assert page.evaluate('k.status().result')is None
      assert owner.input_value()=='Owner';tap(page.locator('[data-native-control-id="2"]'));expected=2
     else:
      page.keyboard.insert_text('ab');assert edit.input_value()==NAME[:3]+'ab'+NAME[5:];page.keyboard.press('Enter');expected=1
     page.wait_for_function('x=>k.status().result===x',arg=expected);case['closed']=page.evaluate('k.status()')
     assert case['closed']['dialogs']=={'dialogs':0,'controls':0,'paints':0}and case['closed']['stack']=={'frames':0,'bytes':0},case
     assert all(v==0 for v in case['closed']['heap'].values())and all(v==0 for v in case['closed']['display'].values()),case
     page.evaluate('k.dispose()')
    assert not errors,errors;result['status']='passed'
   finally:browser.close()
 except BaseException as e:result.update(status='failed',error=repr(e),traceback=traceback.format_exc())
 finally:
  server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v];(a.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8');(a.out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 return 0 if result['status']=='passed'and not proof['changed']else 1

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with (a.out/'run.log').open('w',encoding='utf-8')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out)],stdout=log,stderr=subprocess.STDOUT)
  try:code=proc.wait(timeout=90)
  except subprocess.TimeoutExpired:
   timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],stdout=log,stderr=log);code=124
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}),encoding='utf-8');raise SystemExit(code)
