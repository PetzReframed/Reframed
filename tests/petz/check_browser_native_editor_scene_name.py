"""Real Editor Save naming dialogs: invalid names, retry, Cancel and rename in both runtimes."""
import argparse
import json
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_editor_save import session, start, EDITOR, FILE, STORE
from tests.petz.check_browser_native_goto import SNAPSHOT, travel
from tests.petz.native_application_context import native


def run(browser, origin, runtime):
 context=browser.new_context(viewport={'width':1200,'height':900})
 try:
  page,errors,poll=session(context)
  start(page,poll,runtime,origin)
  tick=lambda:page.evaluate(SNAPSHOT)['tick']
  travel(page,poll,tick,'global66ab54', 0x3ca4,'Editor')
  def dialog(n):
   locator=page.locator(f'[data-native-dialog-id="{n}"]');locator.wait_for(state='visible',timeout=120000);return locator
  def menu(d,top,row):
   d.get_by_role('menuitem',name=top,exact=True).click();d.locator('[role=menu] button',has_text=row).first.click()
  d=dialog(252)
  menu(d,'Advanced','Advanced Options On')
  menu(d,'File','Save Now');naming=dialog(209)
  assert naming.locator('[data-native-control-id="1269"]').input_value()==''
  naming.get_by_role('button',name='Cancel',exact=True).click();naming.wait_for(state='detached')
  assert page.evaluate(STORE,['list',None])==[]
  menu(d,'Goto','Write About Your Playscene');d=dialog(271)
  d.locator('[data-native-control-id="10001"]').click();d=dialog(272)
  d.locator('[data-native-control-id="1269"]').fill('Garden: Day')
  d.locator('[data-native-control-id="10001"]').click()
  naming=dialog(302);edit=naming.locator('[data-native-control-id="1269"]')
  assert edit.input_value()=='Garden: Day'
  assert "\\/:*?\"<>|" in naming.inner_text(),naming.inner_text()
  assert edit.evaluate('(e)=>document.activeElement===e&&e.selectionStart===0&&e.selectionEnd===e.value.length')
  naming.get_by_role('button',name='Cancel',exact=True).click();naming.wait_for(state='detached')
  state=native(page,EDITOR);assert state['name']=='' and state['page']==20,state
  assert page.evaluate(STORE,['list',None])==[]
  assert native(page,FILE,'Garden: Day') is None
  assert d.locator('[data-native-control-id="1269"]').input_value()=='Garden: Day'
  d.locator('[data-native-control-id="10001"]').click();naming=dialog(302)
  naming.locator('[data-native-control-id="1269"]').fill('Garden? Day')
  previous=naming.element_handle();naming.get_by_role('button',name='OK',exact=True).click()
  page.wait_for_function('(e)=>!e.isConnected',arg=previous)
  poll("()=>document.querySelector('[data-native-dialog-id=\"302\"] [data-native-control-id=\"1269\"]')?.value==='Garden? Day'")
  naming=dialog(302);naming.locator('[data-native-control-id="1269"]').fill('Garden Day')
  naming.get_by_role('button',name='OK',exact=True).click()
  alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=120000)
  assert "Your playscene 'Garden Day' has been saved." in alert.inner_text()
  stored=page.evaluate(STORE,['list',None]);assert len(stored)==1 and stored[0]['name']=='Garden Day.env',stored
  alert.get_by_role('button',name='OK',exact=True).click();dialog(252)
  saved=native(page,FILE,'Garden Day');assert saved['name']=='Garden Day' and saved['bytes']==stored[0]['bytes']
  assert native(page,FILE,'Garden? Day') is None
  baseline=tick();poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',baseline+20)
  state=native(page,EDITOR);assert state['name']=='Garden Day' and state['page']==0 and state['stack']=={'frames':0,'bytes':0},state
  assert not errors,errors
  return {'runtime':runtime,'cancelledName':'','savedName':saved['name'],'savedBytes':saved['length'],'continued':True,'errors':errors}
 finally:context.close()


def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--assets-dir',type=Path);parser.add_argument('--runtime',choices=['both','main','worker'],default='both');args=parser.parse_args()
 kwargs={'runtime_config':{'hidden':[],'disabled':[],'skipPregame':True}}
 if args.assets_dir:kwargs.update(application_bundle_root=args.assets_dir/'native-application',font_packet_path=args.assets_dir/'native-fonts.json')
 base=handler_for(load_project_assets(),**kwargs)
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    for runtime in (['main','worker'] if args.runtime=='both' else [args.runtime]):print(json.dumps(run(browser,f'http://127.0.0.1:{server.server_port}',runtime)),flush=True)
   finally:browser.close()
 finally:server.shutdown();server.server_close()

if __name__=='__main__':main()
