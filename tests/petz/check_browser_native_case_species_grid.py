"""Actual Case selectors: four species, joined grid and live 20/40/60 FPS screenshots."""
import argparse,hashlib,json,threading
from pathlib import Path
from tests.petz.check_browser_native_menu_look import sample
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.check_browser_native_options import open_general,DIALOG,menu
from tests.petz.check_browser_native_goto import AREA
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.native_application_context import native
from tests.petz.built_pets import build_pets
ROOT=Path(__file__).resolve().parents[2]
GEOMETRY=r'''R=>{const {world,heap,windows}=R.owners,a=world.global66ab54,s=a.execution,client=windows.clientElement(world.getShlGlobals().field540),c=client.getBoundingClientRect(),rect=o=>{const b=heap.bytes(a,o,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(i=>d.getInt32(i,true));};return{case:rect(0x140),transform:[c.left,c.top,c.width/client.clientWidth,c.height/client.clientHeight],rows:[0,1].map(i=>{const pet=s[i?'field3da8':'field3d98'].fieldc;return{row:rect(0x3c74+i*16),icon:rect(0x3c74+(i+8)*16),id:pet?.execution.field3694??null};})};}'''
def main():
 p=argparse.ArgumentParser();p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--group',choices=['all','special','stock'],default='all');p.add_argument('--out',type=Path,required=True);args=p.parse_args();args.out.mkdir(parents=True,exist_ok=True)
 # Each group's two pets are built for the run under --out (tests/petz/test-pets.js): the boar and the buck, and the male
 # cat and the male dog. Each is built alone, so the page gives the second of a group its own ID when it loads them.
 groups=[(group,roles) for group,roles in [('special',['boar','buck']),('stock',['maleCat','maleDog'])] if args.group=='all' or group==args.group]
 groups=[(group,args.out/group,[build_pets(args.out/group,role)[0]['file'].name for role in roles]) for group,roles in groups]
 files=[ROOT/'web/petz/native-case-drawing.js',ROOT/'web/petz/native-pig-bunny-icons.js']+[folder/name for _,folder,names in groups for name in names]
 pins=lambda:{str(f):hashlib.sha256(f.read_bytes()).hexdigest() for f in files};before=pins();result={'pinsBefore':before,'groups':[]}
 def save(): (args.out/'evidence.json').write_text(json.dumps(result,indent=2))
 base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'pigsBunnies':True,'fps':20,'frameInterpolation':'pose'})
 class Handler(base):
  def log_message(self,*args):pass
 server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    for group,folder,names in groups:
     row={'group':group,'names':names,'captures':[]};result['groups'].append(row);session=None;closed=False
     try:
      print(json.dumps({'stage':'starting','group':group}),flush=True);soak.ADOPTED=folder
      session=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,names,print)
      if native(session.page,AREA)!='Family Room':session.go('Family Room')
      page=session.page;open_general(page);door=page.locator(DIALOG+' [data-native-control-id="1028"]')
      if door.get_attribute('aria-checked')!='true':door.click()
      page.locator(DIALOG).get_by_label('Close window',exact=True).click();page.locator(DIALOG).wait_for(state='detached')
      session.admit_all(2);row['doorLockedForVisualSampling']=True
      for fps in [20,40,60]:
       open_general(page);page.locator('[data-port-general-options]').get_by_label('Presentation FPS',exact=True).select_option(str(fps));page.locator(DIALOG).get_by_label('Close window',exact=True).click();page.locator(DIALOG).wait_for(state='detached');session.wait(3)
       menu(page,r'^Debug Options');debug=page.locator('[data-browser-options=debug]');debug.get_by_role('button',name='Pause',exact=True).click();debug.get_by_role('button',name='Close window',exact=True).click();debug.wait_for(state='detached');page.wait_for_timeout(200)
       g=native(page,GEOMETRY);assert all(r['id'] for r in g['rows']),g
       name=f'{group}-{fps}';path=args.out/(name+'.png');png=page.screenshot(path=str(path));l,t,sx,sy=g['transform'];assert sx==sy==1,g
       points=[]
       for r in g['rows']:
        x,y,right,bottom=r['row'];points.extend((x,yy) for yy in range(y,bottom));points.extend((xx,y) for xx in range(r['icon'][0],right))
       colors=sample(png,page,[(l+x,t+y) for x,y in points]);pixels=dict(zip(points,colors));pixel=lambda x,y:pixels[(x,y)]
       checks=[]
       for r in g['rows']:
        x,y,right,bottom=r['row'];left=r['icon'][0];edge=pixel(x,y)
        assert all(pixel(x,yy)==edge for yy in range(y,bottom)),(name,'divider',r)
        assert all(pixel(xx,y)==edge for xx in range(left,right)),(name,'top',r)
        checks.append({'id':r['id'],'divider':edge,'height':bottom-y})
       box=g['case'];page.screenshot(path=str(args.out/(name+'-case.png')),clip={'x':l+box[0],'y':t+box[1],'width':box[2]-box[0],'height':box[3]-box[1]})
       row['captures'].append({'fps':fps,'geometry':g,'checks':checks});save();print(json.dumps({'stage':'captured','group':group,'fps':fps}),flush=True)
       menu(page,r'^Debug Options');debug=page.locator('[data-browser-options=debug]');debug.get_by_role('button',name='Resume',exact=True).click();debug.get_by_role('button',name='Close window',exact=True).click();debug.wait_for(state='detached')
      icon=g['rows'][0]['icon'];page.mouse.move(l+(icon[0]+icon[2])/2,t+(icon[1]+icon[3])/2);page.mouse.down();session.wait(2)
      page.screenshot(path=str(args.out/(group+'-pressed-case.png')),clip={'x':l+box[0],'y':t+box[1],'width':box[2]-box[0],'height':box[3]-box[1]})
      page.mouse.move(l+box[2]+20,t+box[1]);page.mouse.up();session.wait(2)
      close_observed(page,session.poll,lambda value:row.update(close=value));closed=True;save()
     except BaseException:
      if session:session.page.screenshot(path=str(args.out/(group+'-failure.png')))
      raise
     finally:
      if session:
       if not closed:
        try:close_observed(session.page,session.poll,lambda value:row.update(failureClose=value));save()
        except Exception as e:row['closeError']=str(e);save()
       session.close()
   finally:browser.close()
 finally:
  server.shutdown();server.server_close();result['pinsAfter']=pins();save();assert before==result['pinsAfter']
 print(json.dumps({'stage':'passed','runtime':args.runtime}),flush=True)
if __name__=='__main__':main()
