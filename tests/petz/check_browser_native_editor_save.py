"""Create, edit and save a playscene in the original Editor with real page input,
then find it again after a page reload and after a ZIP backup restore.

Uses the ordinary skip-pregame configuration and no native state, biology,
randomness or procedure overrides. From the Adoption Center's Go To button the
check enters the Editor, turns Advanced on from its menu, uses the Goto menu to
reach Roll (page 9) and Grow (page 10) and ticks both checkboxes, writes the
description and author on page 19, presses Next to the final page, names the
playscene and presses Save (10010550). The original "Playscene Saved" message
is dismissed with OK and the wizard returns to page 0.

The saved file is then read back in the same session: its bytes through the
native ifstream (decoded with the original header and body layout) and the
custom-scene catalog rebuilt by UserAreaFindFiles::Find, which Go To lists.
When the message appears, the browser playscene store already holds the same
bytes. The page is reloaded: the Go To popup lists the playscene, and in the
Editor the startup catalog holds it and the native ifstream reads the exact
saved bytes. Last, the store's ZIP backup is exported, a fresh browser context
(empty storage) restores it before the game starts, and the same Go To,
catalog and byte checks pass there.
"""
import argparse
import json
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_goto import AREA,SNAPSHOT,ROWS,travel,press,arrive

ROOT=Path(__file__).parents[2]
NAME='Browser Garden'
EDITOR="""R=>{const{world,heap}=R.owners,a=world.global66a820,ptr=o=>heap.readPointer(a,o),s=p=>p?String.fromCharCode(...heap.bytes(p).subarray(0,heap.bytes(p).indexOf(0))):null,b=heap.bytes(a);return{scene:String.fromCharCode(...a.field32a.subarray(0,a.field32a.indexOf(0))),page:a.fielddd4,dialog:ptr(0xf60)!==null&&ptr(0xf60)!==0,advanced:world.getNativeEditorModuleStaticBytes(a.field0.module,0x24ed4,1)[0],rollable:b[0xc8c],growable:b[0xc8d],saved:b[0xce4],name:s(ptr(0xdbc)),description:s(ptr(0xca8)),author:s(ptr(0xcac)),id:new DataView(b.buffer,b.byteOffset).getInt32(0xcd4,true),stack:heap.stackDiagnostics(),runtime:R.snapshot()};}"""
# Reads the saved file back through the native ifstream and decodes the original header/body layout.
FILE="""(R,C,G,name)=>{const{world,heap}=R.owners,path='C:\\\\Petz\\\\Resource\\\\Area\\\\'+name+'.env',z=s=>Uint8Array.from(s+'\\0',c=>c.charCodeAt(0)),protection=world.getNativePetSaveFileOpenProtection();
 const input=world.constructNativePetSaveFileInput(z(path),0xa1,protection,1);if(input.fileDescriptor===-1){world.destroyNativePetSaveFileInput(input);return null;}const bytes=Array.from(input.copyOriginal());world.closeNativePetSaveFileInput(input);world.destroyNativePetSaveFileInput(input);
 const s=(o)=>{const d=new DataView(Uint8Array.from(bytes).buffer);return d.getInt32(o,true);},text=(o)=>{const n=s(o);return[String.fromCharCode(...bytes.slice(o+4,o+4+n)),o+4+n];};
 const out={length:bytes.length,bytes,magic:bytes.slice(0,4)};let o=4,v1;[v1,o]=text(o);out.signature=v1;out.passwordFlag=bytes[o];o+=1;[v1,o]=text(o);out.field0=v1;[v1,o]=text(o);out.author=v1;out.iconFlag=bytes[o];o+=1;[v1,o]=text(o);out.description=v1;[v1,o]=text(o);out.name=v1;out.id=s(o);o+=4;
 out.saved=bytes[o];o+=1;[v1,o]=text(o);out.icon=v1;[v1,o]=text(o);out.bitmap=v1;out.footprint=s(o);out.hole=s(o+4);out.rollable=bytes[o+8];out.growable=bytes[o+9];out.bounciness=s(o+10);
 out.tail=String.fromCharCode(...bytes.slice(-8));return out;}"""
CATALOG="""R=>{const{world,heap}=R.owners,list=world.global66a360,count=new DataView(heap.bytes(list,8,4).buffer,heap.bytes(list,8,4).byteOffset,4).getInt32(0,true),rows=heap.readPointer(list,4),names=[];for(let i=0;i<count;i++){const b=heap.bytes(rows,i*0x208,0x208);names.push(String.fromCharCode(...b.subarray(0,b.indexOf(0))));}return{count,names,goto:world.global66a368};}"""
# The page's playscene store (a second IndexedDB connection beside the game's).
STORE="""async([operation,value])=>{const {openBrowserNativePlaysceneStorage}=await import('/petz/browser-native-playscene-storage.js'),store=await openBrowserNativePlaysceneStorage();
 try{if(operation==='list')return(await store.loadFiles()).map(f=>({name:f.name,path:f.path,stat:f.stat,bytes:Array.from(f.bytes)}));
  if(operation==='export'){const zip=await store.exportBackup();return{name:zip.name,bytes:Array.from(new Uint8Array(await zip.arrayBuffer()))};}
  return await store.restoreBackup(new File([Uint8Array.from(value)],'petz-playscenes.zip',{type:'application/zip'}));}finally{store.close();}}"""

def session(context):
 page=context.new_page();errors=[]
 page.on('pageerror',lambda e:errors.append(getattr(e,'stack',None) or str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not m.text.startswith('Failed to load resource:') else None)
 page.on('requestfailed',lambda r:errors.append(r.url+': '+str(r.failure)))
 page.on('response',lambda r:errors.append(f'HTTP {r.status}: {r.url}') if r.status>=400 and not r.url.endswith('/favicon.ico') else None)
 page.on('console',lambda m:print('console',m.type,m.text[:400],flush=True) if m.type in('warning','error') else None)
 page.on('worker',lambda w:w.on('console',lambda m:errors.append(m.text) if m.type=='error' else None))
 def poll(expression,arg=None,timeout=240):
  until=time.monotonic()+timeout
  while time.monotonic()<until:
   state=page.evaluate(SNAPSHOT)
   if state['error'] or errors:
    print(json.dumps({'stage':'editor-save-failure','snapshot':state,'errors':errors}),flush=True)
    try:print(json.dumps({'native':native(page,EDITOR)}),flush=True)
    except Exception as error:print('Editor observation: '+str(error),flush=True)
    raise RuntimeError(state['error'] or str(errors))
   if page.evaluate(expression,arg):return
   page.wait_for_timeout(50)
  raise AssertionError({'timeout':expression,'snapshot':page.evaluate(SNAPSHOT)})
 return page,errors,poll

def start(page,poll,runtime,origin):
 page.goto(origin+('/petz/?runtime=main' if runtime=='main' else '/petz/'));page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
 poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
 assert ('worker' if application_worker(page) else 'main')==runtime
 assert native(page,AREA)=='Adoption Center'

def find_again(page,poll,saved):
 """Go To > Custom Scenes lists the playscene; in the Editor the startup catalog holds it and its bytes are exact."""
 tick=lambda:page.evaluate(SNAPSHOT)['tick']
 press(page,poll,tick,'global66ab54', 0x3ca4);poll("()=>document.querySelector('[data-native-track-popup=true]')!==null")
 page.locator('[data-native-track-popup="true"] [data-native-submenu="Custom Scenes"]').click()
 poll("()=>document.querySelector('[data-native-submenu-panel=true]')!==null")
 custom=page.evaluate("()=>[...document.querySelectorAll('[data-native-submenu-panel] [role=menuitem]')].map(e=>({text:e.textContent,disabled:e.disabled}))")
 page.locator('[data-native-track-popup="true"] [role=menuitem]:text-is("Editor")').click()
 poll("()=>document.querySelector('[data-native-track-popup=true]')===null");arrive(page,poll,tick,'Editor')
 poll("()=>document.querySelector('[data-native-dialog-id=\"252\"]')!==null")
 out={'customScenes':custom,'catalog':native(page,CATALOG),'file':native(page,FILE,NAME)}
 assert {'text':NAME,'disabled':False} in custom,out
 assert NAME+'.env' in out['catalog']['names'] or NAME in out['catalog']['names'],out
 assert out['file'] and out['file']['bytes']==saved,out
 out['editor']=native(page,EDITOR);assert out['editor']['page']==0 and out['editor']['stack']=={'frames':0,'bytes':0},out
 del out['file']['bytes'];return out

def run(browser,origin,runtime):
 context=browser.new_context(viewport={'width':1200,'height':900});out={'runtime':runtime}
 try:
  page,errors,poll=session(context)
  tick=lambda:page.evaluate(SNAPSHOT)['tick']
  def dialog(n):
   poll(f"()=>document.querySelector('[data-native-dialog-id=\"{n}\"]')!==null");return page.locator(f'[data-native-dialog-id="{n}"]')
  def menu(d,top,row):
   d.get_by_role('menuitem',name=top,exact=True).click();d.locator('[role=menu] button',has_text=row).first.click()
  start(page,poll,runtime,origin)
  out['storedBefore']=page.evaluate(STORE,['list',None]);assert out['storedBefore']==[],out
  out['entry']=travel(page,poll,tick,'global66ab54', 0x3ca4,'Editor');out['customScenesBefore']=[r for r in out['entry']['rows'] if r['text']=='Custom Scenes']
  d=dialog(252);out['initial']=native(page,EDITOR);assert out['initial']['page']==0 and out['initial']['name']=='',out
  menu(d,'Advanced','Advanced Options On');poll("()=>document.querySelector('[data-native-dialog-id=\"252\"] [role=menu]')===null")
  out['advanced']=native(page,EDITOR)['advanced'];assert out['advanced']==1,out
  menu(d,'Goto','Roll');d=dialog(261);d.locator('[data-native-control-id="1234"]').click()
  menu(d,'Goto','Grow');d=dialog(262);d.locator('[data-native-control-id="1254"]').click()
  state=native(page,EDITOR);assert (state['page'],state['rollable'],state['growable'])==(10,1,1),state
  menu(d,'Goto','Write About Your Playscene');d=dialog(271)
  out['page19']=native(page,EDITOR);d.locator('[data-native-control-id="1269"]').fill('A sunny garden made in the browser.');d.locator('[data-native-control-id="1211"]').fill('Tester')
  d.locator('[data-native-control-id="10001"]').click();d=dialog(272)
  state=native(page,EDITOR);assert state['page']==20 and state['description']=='A sunny garden made in the browser.' and state['author']=='Tester',state
  d.locator('[data-native-control-id="1269"]').fill(NAME);d.locator('[data-native-control-id="10001"]').click()
  alert=page.get_by_role('alertdialog')
  try:alert.wait_for(state='visible',timeout=120000)
  except Exception:
   print(json.dumps({'stage':'editor-save-no-message','errors':errors,'snapshot':page.evaluate(SNAPSHOT),'native':native(page,EDITOR),'dialogs':page.locator('[data-native-dialog-id]').evaluate_all('(nodes)=>nodes.map(n=>n.dataset.nativeDialogId)')}),flush=True);raise
  out['message']=alert.inner_text()
  assert f"Your playscene '{NAME}' has been saved." in out['message'],out
  # The message waits for the durable commit: the store already holds the file.
  stored=page.evaluate(STORE,['list',None])
  alert.get_by_role('button',name='OK').click();alert.wait_for(state='detached',timeout=60000)
  d=dialog(252);out['saved']=native(page,EDITOR)
  assert out['saved']['page']==0 and out['saved']['saved']==1 and out['saved']['name']==NAME and out['saved']['stack']=={'frames':0,'bytes':0},out
  out['title']=d.inner_text().split('\n')[0]
  out['file']=native(page,FILE,NAME);f=out['file'];saved=f.pop('bytes')
  assert f and f['magic']==[0,0,0,5] and f['signature']=='Playscene Editor (c) 2002 Ubi Soft Inc.' and f['name']==NAME and f['author']=='Tester',out
  assert f['description']=='A sunny garden made in the browser.' and f['rollable']==1 and f['growable']==1 and f['saved']==0 and f['id']==out['saved']['id'] and f['tail'].endswith('done'),out
  assert len(stored)==1 and stored[0]['name']==NAME+'.env' and stored[0]['path']=='C:\\Petz\\Resource\\Area\\'+NAME+'.env' and stored[0]['bytes']==saved and stored[0]['stat']['ctime']==stored[0]['stat']['mtime'],stored
  out['stored']={'path':stored[0]['path'],'stat':stored[0]['stat'],'length':len(saved)}
  out['catalog']=native(page,CATALOG);assert NAME+'.env' in out['catalog']['names'] or NAME in out['catalog']['names'],out
  baseline=tick();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',baseline+20)
  out['continued']=native(page,EDITOR);assert out['continued']['page']==0 and out['continued']['runtime']['display']['leases']==0,out
  out['screenshot']=str(ROOT/f'local/editor-workflows/browser-editor-save-{runtime}.png');page.screenshot(path=out['screenshot']);assert not errors,errors
  # Reload: the stored playscene is restored before startup.
  page.close();page,errors,poll=session(context);start(page,poll,runtime,origin)
  out['reloaded']=find_again(page,poll,saved);assert not errors,errors
  backup=page.evaluate(STORE,['export',None]);out['backup']={'name':backup['name'],'length':len(backup['bytes'])}
  assert backup['name']=='petz-playscenes.zip',out
  # ZIP restore into a fresh browser context (empty storage), before the game starts.
  fresh=browser.new_context(viewport={'width':1200,'height':900})
  try:
   page,errors,poll=session(fresh);page.goto(origin+'/petz/browser-native-playscene-storage.js')
   assert page.evaluate(STORE,['list',None])==[],'fresh context storage is empty'
   out['restore']=page.evaluate(STORE,['restore',backup['bytes']]);assert out['restore']=={'imported':1,'duplicates':0,'kept':0,'total':1},out
   restored=page.evaluate(STORE,['list',None]);assert len(restored)==1 and restored[0]['bytes']==saved and restored[0]['stat']==stored[0]['stat'],restored
   start(page,poll,runtime,origin);out['restored']=find_again(page,poll,saved);assert not errors,errors
  finally:fresh.close()
  print(json.dumps({'stage':'editor-save-accepted','result':out}),flush=True);return out
 finally:context.close()

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['worker','main'],default='worker');args=parser.parse_args()
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
