"""The Editor opens a playscene whose picture files are not there.

Production page, isolated browser storage. The check writes a playscene file itself (tests/petz/playscene-fixture.mjs): a
backdrop, an interaction sprite and a flying sprite, each recorded under C:\\Elsewhere, a folder the game does not
have, with the pictures embedded as the Editor's writer embeds them. The file is added in File > Local Files...
(only pictures recorded under C:\\Uploads are put where the Editor looks for them).

- In the Editor the playscene is chosen in the playscene list: the original's "Error loading BMP" box comes up once
  for each missing file, in the order the Editor reads them (the interaction's picture, the flying sprite's, then
  the backdrop), each naming its own file. After the last OK the Editor has the playscene open without those
  pictures, no automatic storage is left and the game goes on.
- Go To the Family Room and back to the Editor: no box, the playscene is still open.
- Go To > Custom Scenes: the playscene itself plays from its embedded pictures.
- File > Exit ends with zero owners.

Default worker; --runtime main runs the same input on the main thread.
"""
import argparse,json,subprocess,sys,threading,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_local_files import Game
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,travel,press,arrive
from tests.petz.check_browser_native_editor_media import MEDIA
from tests.petz.check_browser_vase_send import close_game
from tests.petz.native_application_context import native
NAME='Lost Pictures'
FILES=['C:\\Elsewhere\\frame.bmp','C:\\Elsewhere\\bird.bmp','C:\\Elsewhere\\backdrop.bmp']
SCENE="{name:'Lost Pictures',backdrop:m.playsceneBmp(64,48,24),backdropFile:'C:\\\\Elsewhere\\\\backdrop.bmp',interactions:[{points:m.playsceneBox(500,300,600,400),sprite:{rect:[500,300,520,312],pictures:[{name:'C:\\\\Elsewhere\\\\frame.bmp',bytes:m.playsceneBmp(20,12,24)}]}}],paths:[{points:[[0,75],[512,90],[1024,75]],pictures:[{name:'C:\\\\Elsewhere\\\\bird.bmp',bytes:m.playsceneBmp(9,7,24)}]}]}"
# The Editor's open playscene: its name (+dbc), its backdrop file (+ce8), its objects, the shell's count of open modals and the automatic storage.
OPEN=r"""R=>{const{world:w,heap:h}=R.owners,a=w.global66a820,text=o=>{const p=h.readPointer(a,o);if(!p)return null;const b=h.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));},i32=o=>{const b=h.bytes(a,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 return{area:String.fromCharCode(...a.field32a.subarray(0,a.field32a.indexOf(0))),mode:a.fielddd4,name:text(0xdbc),backdrop:text(0xce8),interactions:i32(0xd34),paths:i32(0xd28),modals:w.getShlGlobals().field550,error:w.global6696c0,stack:h.stackDiagnostics()};}"""

def run(browser,origin,runtime,out):
 result={'runtime':runtime};file=out/(NAME+'.env')
 subprocess.run(['node','--input-type=module','-e',f"import fs from 'node:fs';const m=await import('./tests/petz/playscene-fixture.mjs');fs.writeFileSync({json.dumps(str(file))},m.buildEditorPlayscene({SCENE}));"],cwd=ROOT,check=True)
 g=Game(browser,origin,runtime,out,'missing');page=g.page
 def progress(label,**data):print(json.dumps({'stage':label,'runtime':runtime,**data}),flush=True)
 def boxes(quiet=4):
  """Every message box that comes up, answered with OK, until none has come for a while."""
  seen=[];until=time.monotonic()+quiet
  while time.monotonic()<until:
   snap=page.evaluate(SNAPSHOT)
   if snap['error']or g.errors:raise RuntimeError(snap['error']or g.errors)
   box=page.get_by_role('alertdialog')
   if box.count():
    shown=box.first.element_handle();seen.append(shown.inner_text());assert box.first.get_by_role('button').count()==1,seen[-1]
    box.first.get_by_role('button',name='OK',exact=True).click();page.wait_for_function('e=>!e.isConnected',arg=shown,timeout=20000);until=time.monotonic()+quiet
   page.wait_for_timeout(100)
  return seen
 def editor():
  current=native(page,AREA);press(page,g.poll,g.tick,'global66aacc'if current=='Adoption Center'else'global66ab54',0x3c90 if current=='Adoption Center'else 0x3ca4)
  g.poll("()=>document.querySelector('[data-native-track-popup=true]')!==null");page.locator('[data-native-track-popup="true"] [role=menuitem]:text-is("Editor")').click()
  g.poll("()=>document.querySelector('[data-native-track-popup=true]')===null");arrive(page,g.poll,g.tick,'Editor')
  g.poll("()=>document.querySelector('[data-native-dialog-id=\"252\"]')!==null");return page.locator('[data-native-dialog-id="252"]')
 try:
  g.open();added=g.upload([file]);assert added[NAME+'.env']['kind']=='added',added;g.close();progress('added',result=added[NAME+'.env'])
  d=editor();assert boxes()==[];g.wait(10)
  d.locator('[data-native-control-id="1379"]').select_option(label=NAME);seen=boxes();result['messages']=seen
  assert len(seen)==3 and all(s.startswith('Error loading BMP')and'Asset not found'in s for s in seen),seen
  assert [next(f for f in FILES if f in s)for s in seen]==FILES,seen
  g.wait(20);now=native(page,OPEN);result['opened']=now;progress('opened',messages=seen,editor=now)
  assert now['area']=='Editor'and now['name']==NAME and now['backdrop']==''and now['interactions']==1 and now['paths']==1,now
  assert now['modals']==0 and now['error']==0 and now['stack']=={'frames':0,'bytes':0},now
  state=native(page,MEDIA);assert state['count']==1 and state['backdrop']==''and state['embedded']==0 and state['objects'][0]['bmp']is None,state # the blank backdrop, the interaction without its sprite
  page.screenshot(path=str(out/f'missing-pictures-{runtime}-editor.png'))
  # Away and back: the Editor restores the playscene it had open, now without the names of the missing files.
  travel(page,g.poll,g.tick,'global66ab54',0x3ca4,'Family Room');g.wait(20);editor();again=boxes();g.wait(20);back=native(page,OPEN);result['returned']={'messages':again,'editor':back}
  assert again==[]and back['area']=='Editor'and back['name']==NAME and back['modals']==0 and back['stack']=={'frames':0,'bytes':0},result['returned'];progress('returned',**result['returned'])
  # The playscene itself needs none of the files.
  press(page,g.poll,g.tick,'global66ab54',0x3ca4);g.poll("()=>document.querySelector('[data-native-track-popup=true]')!==null");page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]').click()
  g.poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null");page.locator(f'[data-native-submenu-panel] [role=menuitem]:text-is("{NAME}")').click()
  g.poll("()=>document.querySelector('[data-native-track-popup=true]')===null");arrive(page,g.poll,g.tick,NAME);played=boxes(2);g.wait(25);inside=native(page,OPEN);media=native(page,MEDIA)
  result['played']={'messages':played,'scene':inside,'backdropSurface':media['backdropSurface'],'embedded':media['embedded']}
  assert played==[]and inside['area']==NAME and inside['mode']==22 and media['backdropSurface']and media['embedded']>0,result['played'];progress('played',**result['played'])
  page.screenshot(path=str(out/f'missing-pictures-{runtime}-playscene.png'))
  g.wait(20);result['closed']=close_game(page,g.errors);assert not g.errors,g.errors;progress('closed')
  return result
 except Exception:
  try:print(json.dumps({'stage':'missing-pictures-failure','runtime':runtime,'snapshot':page.evaluate(SNAPSHOT)}),flush=True);page.screenshot(path=str(out/f'missing-pictures-{runtime}-failure.png'))
  except Exception as e:print('Diagnostic failure: '+str(e),flush=True)
  raise
 finally:g.end()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker')
 parser.add_argument('--out',type=Path,default=ROOT/'local/custom-scene-stops/missing-pictures');args=parser.parse_args()
 out=args.out;out.mkdir(parents=True,exist_ok=True)
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*a):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:result=run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,out)
   finally:browser.close()
 finally:server.shutdown();server.server_close()
 (out/f'missing-pictures-{args.runtime}.json').write_text(json.dumps(result,indent=1))
 print(json.dumps({'stage':'missing-pictures-accepted','runtime':args.runtime,'messages':result['messages']}),flush=True)
if __name__=='__main__':main()
