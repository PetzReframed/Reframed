"""Real Circus Pump balloon retrieval and drag into Case, with ordinary retirement."""
import argparse,hashlib,json,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.check_browser_native_circus_inventory import enter
from tests.petz.check_browser_native_circus_interactions import INSTALL,Inputs,row,pickup_point,centre
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_snow_decoration import close_observed
CASE="R=>{const s=R.owners.world.global66ab54.execution;return{count:s.field3dcc,putAway:[s.field3de8,s.field3dec,s.field3df0,s.field3df4]};}"
def main():
 p=argparse.ArgumentParser();p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--out',type=Path,required=True);args=p.parse_args();args.out.mkdir(parents=True,exist_ok=True)
 files=[Path('web')/'petz'/n for n in ['native-case-host-add.js','native-case-drop-target.js','native-balloon.js','native-circus-pump.js']];pins=lambda:{str(f):hashlib.sha256(f.read_bytes()).hexdigest() for f in files};before=pins();result={'runtime':args.runtime,'pinsBefore':before,'attempts':[]}
 def save(): (args.out/'evidence.json').write_text(json.dumps(result,indent=2))
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':20})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();passed=False
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    for attempt in range(3):
     context=browser.new_context(viewport={'width':1200,'height':900});record={'attempt':attempt};result['attempts'].append(record);page=None;closed=False;installed=False
     try:
      print(json.dumps({'stage':'starting','attempt':attempt}),flush=True)
      page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',args.runtime);entry=enter(page,poll,tick);record['layout']=entry['layout']
      if entry['layout']=='machine':
       native(page,INSTALL);installed=True;inputs=Inputs(page,errors,poll,tick);s=inputs.read();balloon=next(r for r in s['rows'] if r['live'] and r['last']['kind']=='balloon' and r['last']['machine']);token=balloon['token'];record['module']=balloon['last']['module'];record['beforeCase']=native(page,CASE)
       inputs.click(centre(s['pump']['rect']));ready=inputs.wait(lambda s:row(s,token)['last']['state']==3,'inflate original balloon')
       point=pickup_point(row(ready,token)['last']);inputs.clear_case(point);inputs.move(point);page.mouse.down();inputs.ticks(3);held=inputs.read();assert row(held,token)['last']['held']==held['cursor'] and not row(held,token)['last']['machine'],held
       target=centre(native(page,CASE)['putAway']);inputs.drag(target);page.screenshot(path=str(args.out/'held-over-case.png'));page.mouse.up();inputs.ticks(4)
       gone=inputs.wait(lambda s:not row(s,token)['live'],'balloon Case removal');replacement=inputs.wait(lambda s:any(r['live'] and r['token']!=token and r['last']['kind']=='balloon' and r['last']['machine'] for r in s['rows']),'Cart replacement remains attached')
       record['removed']=row(gone,token);record['replacement']=[r for r in replacement['rows'] if r['live'] and r['last']['kind']=='balloon'];record['afterCase']=native(page,CASE);assert record['afterCase']['count']==record['beforeCase']['count'];page.screenshot(path=str(args.out/'after-case-removal.png'));passed=True
       native(page,'(R,C,G)=>G.circusInteractionObservation.restore()');installed=False
      close_observed(page,poll,lambda value:record.update(close=value));closed=True;save()
     except BaseException:
      if page:page.screenshot(path=str(args.out/f'failure-{attempt}.png'))
      raise
     finally:
      if page and not closed:
       if installed:
        try:native(page,'(R,C,G)=>G.circusInteractionObservation.restore()')
        except Exception:pass
       try:close_observed(page,poll,lambda value:record.update(failureClose=value));save()
       except Exception as e:record['closeError']=str(e);save()
      context.close()
     if passed:break
   finally:browser.close()
  assert passed,'Natural bounded sample did not select Balloon Cart'
 finally:
  server.shutdown();server.server_close();result['pinsAfter']=pins();save();assert before==result['pinsAfter']
 print(json.dumps({'stage':'passed','runtime':args.runtime}),flush=True)
if __name__=='__main__':main()
