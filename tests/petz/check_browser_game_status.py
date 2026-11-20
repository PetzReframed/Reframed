"""Actual empty-roster File > Save Petz notice inside the game, desktop and mobile; no synthetic status injection."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,subprocess,threading,time,traceback
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_salon_towel import activated_start,finish_page,close_context
from tests.petz.native_application_context import application_worker
from tests.petz.native_manual_save import save_petz
GEOMETRY="""()=>{const n=document.querySelector('[data-game-status]'),v=n.parentElement,w=document.querySelector('[aria-label="Petz game"]'),r=n.getBoundingClientRect(),g=v.getBoundingClientRect(),s=getComputedStyle(n);return{text:n.textContent,hidden:n.hidden,role:n.getAttribute('role'),live:n.getAttribute('aria-live'),rect:{left:r.left,top:r.top,right:r.right,bottom:r.bottom},game:{left:g.left,top:g.top,right:g.right,bottom:g.bottom},viewport:{width:innerWidth,height:innerHeight},style:{background:s.backgroundColor,color:s.color,borderRadius:s.borderRadius,fontSize:s.fontSize,pointerEvents:s.pointerEvents},workspacePresent:!!w,workspaceSibling:w?.parentElement===v,insideNativeWorkspace:!!w?.contains(n),canvas:[...v.querySelectorAll('canvas')].map(c=>[c.width,c.height])};}"""
def child(a):
 out=a.out;result={'status':'running','scope':__doc__,'runtime':a.runtime};paths=[*ROOT.joinpath('web').rglob('*.js'),*ROOT.joinpath('web').rglob('*.wasm'),*ROOT.joinpath('web/content').rglob('*.json'),*ROOT.joinpath('server').rglob('*.py'),*ROOT.joinpath('tests').glob('*.py'),Path(__file__).resolve()]
 pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths};proof={'before':pins()};(out/'checker.py').write_bytes(Path(__file__).read_bytes())
 def save():
  (out/'evidence.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf8');(out/'pins.json').write_text(json.dumps(proof,indent=2),encoding='utf8')
 server=PetzHTTPServer(('127.0.0.1',0),handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True}));threading.Thread(target=server.serve_forever,daemon=True).start();save()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True);context=browser.new_context(viewport={'width':1200,'height':900});page=None;poll=None
   try:
    page,errors,poll,tick=activated_start(context,f'http://127.0.0.1:{server.server_port}',a.runtime)
    result['actualRuntime']='worker'if application_worker(page)else'main';assert result['actualRuntime']==a.runtime
    result['samples']=[]
    for name,size in [('desktop',{'width':1200,'height':900}),('portrait',{'width':390,'height':844}),('landscape',{'width':844,'height':390})]:
     page.set_viewport_size(size);page.wait_for_timeout(200)
     before=page.evaluate(GEOMETRY)
     save_petz(page)
     notice=page.locator('[data-game-status]');notice.wait_for(state='visible',timeout=15000);page.wait_for_function("document.querySelector('[data-game-status]').textContent==='No pets are ready to save.'")
     row=page.evaluate(GEOMETRY);row['name']=name;result['samples'].append(row);save()
     assert not row['hidden'] and row['role']=='status' and row['live']=='polite',row
     r,g=row['rect'],row['game'];assert r['left']>=max(0,g['left']) and r['right']<=min(size['width'],g['right'])+1,row
     assert r['top']>=max(0,g['top']) and r['bottom']<=min(size['height'],g['bottom'])+1,row
     assert row['workspacePresent'] and row['workspaceSibling'] and not row['insideNativeWorkspace'],row
     assert row['canvas'] and row['canvas']==before['canvas'],row
     assert row['style']['background']=='rgb(212, 208, 200)' and row['style']['color']=='rgb(0, 0, 0)' and row['style']['borderRadius']=='0px',row
     assert row['style']['pointerEvents']=='none' and float(row['style']['fontSize'].replace('px',''))>=16,row
     page.screenshot(path=str(out/(name+'.png')))
     notice.wait_for(state='hidden',timeout=9000)
    assert not errors,errors;result['errors']=errors;result['status']='passed'
   except BaseException as error:
    result.update(status='failed',error=repr(error),traceback=traceback.format_exc())
    if page:
     try:page.screenshot(path=str(out/'failure.png'))
     except Exception as secondary:result['screenshotError']=repr(secondary)
   finally:
    if page and not page.is_closed() and poll:
     try:page.set_viewport_size({'width':1200,'height':900});finish_page(page,poll,result,out)
     except Exception as error:result.update(status='failed',cleanupError=repr(error))
    else:result.update(status='failed',nativeCloseUnproved=True)
    close_context(context,result,out)
    try:browser.close()
    except Exception as error:result.update(status='failed',browserCloseError=repr(error))
 finally:
  server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v]
  if proof['changed']:result['status']='failed'
  save()
 return 0 if result['status']=='passed'else 1
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--runtime',choices=['main','worker'],default='worker');p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--runtime',a.runtime,'--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  (a.out/'process.json').write_text(json.dumps({'pid':proc.pid,'watchdogSeconds':300}))
  try:code=proc.wait(timeout=300)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
