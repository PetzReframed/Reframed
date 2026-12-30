"""Save a playscene in the original Editor, leave through Go To, come back,
open the playscene from the wizard, and do it again after a page reload.

Uses the ordinary skip-pregame configuration and no native state, biology,
randomness or procedure overrides; every step is real page input. The
playscene is described and saved as in check_browser_native_editor_save.py
(Advanced, Roll, Grow, description, author, name, Save). The supply shelf's
Go To leaves for the Adoption Center: KillTempAlpo 1000c730 runs 1000ca80,
which records "Playscene Editor State Size/Data", "Playscene Wiz Page" and
"Playscene Editor Name" through SetInstData (the browser registry). Go To >
Editor enters again: Restore 1000cba0 reads that state through the reader
1000d910 (flag 1), so the description, name, Rollable and Growable are back.
On page 0 the scene list (1000fc80) first chooses "Create New Playscene"
(Reset, empty name), then the saved playscene, which 100101a0 opens from
<root>\\Resource\\Area\\<name>.env. The Roll and Grow pages show their ticked
boxes and the description page its texts. After the world checkpoint commits,
the page is reloaded and the same entry and opening checks pass from the
browser registry and the browser playscene store.

--custom-scene instead enters the saved playscene after leaving the Editor:
the Adoption Center's Go To > Custom Scenes lists it (0x2ee0+n), choosing it
enters the Editor Area in custom-scene mode 22, whose construction opens the
file through 100101a0 with flag 0 (the reader 1000d910 also reads the bitmap
and the "more"/"done" sound list, then sets +f44). The scene must carry the
saved values, run ordinary updates with no errors, and leave through the
Case's Go To; KillTempAlpo skips 1000ca80 in mode 22, so the recorded Editor
state is unchanged.
"""
import argparse
import json
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_goto import SNAPSHOT,AREA,press,arrive,travel
from tests.petz.check_browser_native_editor_save import session,start,STORE

ROOT=Path(__file__).parents[2]
NAME='Browser Garden'
DESCRIPTION='A sunny garden made in the browser.'
EDITOR="""R=>{const{world,heap}=R.owners,a=world.global66a820,ptr=o=>heap.readPointer(a,o),s=p=>p?String.fromCharCode(...heap.bytes(p).subarray(0,heap.bytes(p).indexOf(0))):null,b=heap.bytes(a);return{scene:String.fromCharCode(...a.field32a.subarray(0,a.field32a.indexOf(0))),page:a.fielddd4,rollable:b[0xc8c],growable:b[0xc8d],saved:b[0xce4],loaded:b[0xf44],name:s(ptr(0xdbc)),description:s(ptr(0xca8)),author:s(ptr(0xcac)),id:new DataView(b.buffer,b.byteOffset).getInt32(0xcd4,true),stack:heap.stackDiagnostics()};}"""
# The Editor state through the recovered GetInstData477e40 over the browser registry.
STATE="""async R=>{const {createNativeOptionStorage}=await import('/petz/native-option-storage.js'),w=R.owners.world,o=createNativeOptionStorage(w),get=(k,n,t)=>{const b=new Uint8Array(n);return o.read(w.global6658d0,k,b,n,t,0)?b:null;},i=b=>b?new DataView(b.buffer).getInt32(0,true):null;
 const size=i(get('Playscene Editor State Size',4,3)),name=get('Playscene Editor Name',256,1);return{size,page:i(get('Playscene Wiz Page',4,3)),name:name?String.fromCharCode(...name.subarray(0,name.indexOf(0))):null,advanced:(get('Playscene Editor Advanced',1,3)??[null])[0]};}"""
# The committed world checkpoint (what a reload reads) holds the Editor state.
COMMITTED="""()=>{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k.endsWith(':world-checkpoint.v1'))continue;for(const [,v] of JSON.parse(localStorage.getItem(k)).entries)if(v&&JSON.parse(v).values?.some(x=>x.name==='PLAYSCENE EDITOR STATE SIZE'))return true;}return false;}"""

def dialog(page,poll,n):
 poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null");return page.locator(f'[data-native-dialog-id="{n}"]')

def menu(d,top,row):
 d.get_by_role('menuitem',name=top,exact=True).click();d.locator('[role=menu] button',has_text=row).first.click()

def scenes(d):return d.locator('[data-native-control-id="1379"] option').evaluate_all('(rows)=>rows.map(r=>({text:r.textContent,selected:r.selected}))')

def enter(page,poll,tick):
 entry=travel(page,poll,tick,'global66ab54', 0x3ca4,'Editor');d=dialog(page,poll,252)
 return d,{'gotoEditor':[r for r in entry['rows'] if r['text']=='Editor'],'state':native(page,EDITOR),'list':scenes(d)}

def expect_scene(state,author='Tester'):
 assert (state['name'],state['description'],state['author'],state['rollable'],state['growable'])==(NAME,DESCRIPTION,author,1,1),state
 assert state['loaded']==1 and state['stack']=={'frames':0,'bytes':0},state

def open_from_list(page,poll,tick,d):
 """Choose Create New Playscene, then the saved playscene, in the page-0 scene list."""
 out={}
 d.locator('[data-native-control-id="1379"]').select_option(index=0);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2)
 out['new']=native(page,EDITOR);assert out['new']['name']=='' and out['new']['description']=='' and (out['new']['rollable'],out['new']['growable'])==(0,0),out
 d=dialog(page,poll,252);d.locator('[data-native-control-id="1379"]').select_option(label=NAME);poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2)
 d=dialog(page,poll,252);out['opened']=native(page,EDITOR);expect_scene(out['opened']);assert out['opened']['saved']==1 and out['opened']['page']==0,out
 out['title']=d.inner_text().split('\n')[0];assert out['title']==f"Editing Playscene:  '{NAME}'",out
 # The wizard pages show what was opened.
 menu(d,'Goto','Roll');d=dialog(page,poll,261);out['rollBox']=d.locator('[data-native-control-id="1234"]').is_checked()
 menu(d,'Goto','Grow');d=dialog(page,poll,262);out['growBox']=d.locator('[data-native-control-id="1254"]').is_checked()
 menu(d,'Goto','Write About Your Playscene');d=dialog(page,poll,271)
 out['texts']=[d.locator(f'[data-native-control-id="{n}"]').input_value() for n in (1269,1211)]
 assert out['rollBox'] and out['growBox'] and out['texts']==[DESCRIPTION,'Tester'],out
 return out

def custom_scene(page,poll,tick,errors,saved,state,screenshot):
 """Go To > Custom Scenes > the saved playscene, ordinary updates, then leave through the Case's Go To."""
 out={}
 press(page,poll,tick,'global66ab54', 0x3ca4);poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
 page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]').click()
 poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null")
 out['customScenes']=page.evaluate("()=>[...document.querySelectorAll('[data-native-submenu-panel] [role=menuitem]')].map(e=>({text:e.textContent,disabled:e.disabled,id:e.dataset.commandId??null}))")
 assert {'text':NAME,'disabled':False,'id':str(0x2ee0)} in out['customScenes'],out
 page.locator(f'[data-native-submenu-panel] [role=menuitem]:text-is("{NAME}")').click()
 poll("()=>document.querySelector('[data-native-track-popup=true]')===null");arrive(page,poll,tick,NAME)
 out['entered']=native(page,EDITOR);expect_scene(out['entered'])
 assert out['entered']['scene']==NAME and out['entered']['page']==22 and out['entered']['saved']==1 and out['entered']['id']==saved['id'],out
 assert page.evaluate("()=>document.querySelector('[data-native-dialog-id]')===null"),out
 # Ordinary updates in the custom scene.
 t=tick();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',t+60)
 out['updated']=native(page,EDITOR);out['updated']['tick']=tick();expect_scene(out['updated']);assert out['updated']['scene']==NAME and out['updated']['page']==22,out
 assert not errors,errors
 out['screenshot']=screenshot;page.screenshot(path=screenshot)
 out['leave']=travel(page,poll,tick,'global66ab54',0x3ca4,'Adoption Center');del out['leave']['rows']
 t=tick();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',t+20)
 out['area']=native(page,AREA);out['state']=native(page,STATE);assert out['area']=='Adoption Center' and out['state']==state,out
 assert not errors,errors
 return out

def run(browser,origin,runtime,custom=False):
 context=browser.new_context(viewport={'width':1200,'height':900});out={'runtime':runtime}
 try:
  page,errors,poll=session(context);tick=lambda:page.evaluate(SNAPSHOT)['tick']
  start(page,poll,runtime,origin)
  assert page.evaluate(STORE,['list',None])==[]
  d,out['entry']=enter(page,poll,tick);assert out['entry']['state']['name']=='' and native(page,STATE)['size'] is None,out
  # Describe and save (as check_browser_native_editor_save.py).
  menu(d,'Advanced','Advanced Options On');poll("()=>document.querySelector('[data-native-dialog-id=\"252\"] [role=menu]')===null")
  menu(d,'Goto','Roll');d=dialog(page,poll,261);d.locator('[data-native-control-id="1234"]').click()
  menu(d,'Goto','Grow');d=dialog(page,poll,262);d.locator('[data-native-control-id="1254"]').click()
  menu(d,'Goto','Write About Your Playscene');d=dialog(page,poll,271)
  d.locator('[data-native-control-id="1269"]').fill(DESCRIPTION);d.locator('[data-native-control-id="1211"]').fill('Tester')
  d.locator('[data-native-control-id="10001"]').click();d=dialog(page,poll,272)
  d.locator('[data-native-control-id="1269"]').fill(NAME);d.locator('[data-native-control-id="10001"]').click()
  alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=120000);assert f"Your playscene '{NAME}' has been saved." in alert.inner_text()
  alert.get_by_role('button',name='OK').click();alert.wait_for(state='detached',timeout=60000);d=dialog(page,poll,252)
  out['saved']=native(page,EDITOR);expect_scene(out['saved']);assert out['saved']['page']==0,out
  # Leave through the supply shelf's Go To: 1000ca80 records the wizard state.
  out['leave']=travel(page,poll,tick,'global66ab54',0x3ca4,'Adoption Center');poll("()=>document.querySelector('[data-native-dialog-id]')===null")
  out['state']=native(page,STATE);assert out['state']['size']>0 and out['state']['page']==0 and out['state']['name']==NAME and out['state']['advanced']==1,out
  if custom:
   out['custom']=custom_scene(page,poll,tick,errors,out['saved'],out['state'],str(ROOT/f'local/editor-open/browser-editor-custom-{runtime}.png'))
   print(json.dumps({'stage':'editor-custom-scene-accepted','result':out}),flush=True);return out
  # Enter again: Restore1000cba0 reads the recorded state through1000d910.
  d,out['reentry']=enter(page,poll,tick);expect_scene(out['reentry']['state']);assert out['reentry']['state']['id']==out['saved']['id'],out
  assert {'text':NAME,'selected':True} in out['reentry']['list'],out
  out['opened']=open_from_list(page,poll,tick,d);assert out['opened']['opened']['id']==out['saved']['id'],out
  poll(COMMITTED,timeout=120);assert not errors,errors
  out['screenshot']=str(ROOT/f'local/editor-open/browser-editor-open-{runtime}.png');page.screenshot(path=out['screenshot'])
  # Reload: the registry state and the stored playscene survive.
  page.close();page,errors,poll=session(context);tick=lambda:page.evaluate(SNAPSHOT)['tick'];start(page,poll,runtime,origin)
  out['reloadState']=native(page,STATE);assert out['reloadState']['size']==out['state']['size'] and out['reloadState']['name']==NAME,out
  d,out['reloaded']=enter(page,poll,tick);expect_scene(out['reloaded']['state'])
  out['reopened']=open_from_list(page,poll,tick,d);assert not errors,errors
  print(json.dumps({'stage':'editor-open-accepted','result':out}),flush=True);return out
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker')
 parser.add_argument('--custom-scene',action='store_true',help='after leaving the Editor, enter the saved playscene from Go To > Custom Scenes and leave it');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.custom_scene)),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
