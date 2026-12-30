"""Public Case drag at20/40/60FPS, full presented panel pixels and search alignment.
Empty roster, both drag directions, main or worker. Read-only page presenter
observer only; no native state writes. Owned600-second process watchdog.
"""
import argparse,base64,hashlib,json,os,subprocess,sys,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.shared.server import handler_for,PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.native_case_motion_observer import instrument,accept,accept_native20,PANEL
from tests.petz.check_browser_native_scene_soak import Session
from tests.petz.check_browser_native_case_camera_bar import STATE,centre,hashes
from tests.petz.check_browser_native_options import open_general
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.check_browser_native_pig_environment import strict_close
from tests.petz.native_application_context import native
ROOT=Path(__file__).resolve().parents[2]

def source_hashes():
    result = hashes()
    for name in ('web/petz/browser-frame-display.js', 'tests/petz/native_case_motion_observer.py',
                 'tests/petz/browser-case-motion-observer.js'):
        path = ROOT / name
        result[str(path)] = hashlib.sha256(path.read_bytes()).hexdigest()
    return result

def child(a):
    out=ROOT/a.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    proof={'before':source_hashes()};result={'status':'running','runtime':a.runtime,'rates':[]};s=None
    source=instrument((ROOT/'web/petz/browser-frame-display.js').read_text(encoding='utf-8')).encode('utf-8');served={'/petz/browser-frame-display.js':source};base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False,'maxPets':10})
    class Handler(base):
     def log_message(self,*x):pass
     def do_GET(self):
      if self.path.split('?')[0] in served:self.send_data(200,served[self.path.split('?')[0]],'text/javascript');return
      super().do_GET()
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
     with sync_playwright() as pw:
      browser=pw.chromium.launch(channel='msedge',headless=True)
      try:
       s=Session(browser,f'http://127.0.0.1:{server.server_port}',a.runtime,[],lambda *x:None)
       result['actualRuntime']=s.runtime;assert s.runtime==a.runtime,(s.runtime,a.runtime)
       s.page.evaluate((ROOT/'tests/petz/browser-case-motion-observer.js').read_text(encoding='utf-8-sig'))
       def setup(label):
        item={'setup':label,'scene':native(s.page,AREA),'tick':s.tick()};result.setdefault('setup',[]).append(item);print(json.dumps(item),flush=True);(out/'setup.json').write_text(json.dumps(result['setup'],indent=2))
       setup('started')
       scene=native(s.page,AREA)
       if scene=='Adoption Center':
        setup('before-adoption-goto');travel(s.page,s.poll,s.tick,'global66ab54', 0x3ca4,'Family Room')
       elif scene!='Family Room':
        setup('before-case-goto');s.go('Family Room')
       setup('arrived');assert native(s.page,AREA)=='Family Room';s.wait(5)
       state=lambda:native(s.page,STATE)
       if state()['size']!=1:
        s.move(*centre(state()['buttons'][5]['rect']));s.page.mouse.down();s.wait(2);s.page.mouse.up();s.wait(6)
       assert state()['size']==1;setup('case-open')
       s.poll("()=>{const r=document.querySelector('[data-case-search=true]');return r&&!r.hidden&&r.getClientRects().length>0;}")
       setup('search-visible');s.rest();s.wait(3)
       for fps in (20,40,60):
        open_general(s.page);s.page.get_by_label('Presentation FPS',exact=True).select_option(str(fps))
        assert s.page.get_by_label('Presentation FPS',exact=True).input_value()==str(fps)
        # OK keeps the choice; Cancel would restore the rate the dialog opened with (PETZ_FPS, 20 by default).
        s.page.locator('[data-native-dialog-id="128"]').get_by_label('Close window',exact=True).click();s.page.locator('[data-native-dialog-id="128"]').wait_for(state='detached');s.wait(5)
        stored=s.page.evaluate('()=>localStorage.getItem("petz-port.frame-rate")');assert stored==str(fps) or (fps==20 and stored is None),('Presentation FPS not kept',fps,stored)
        v=state();controls=v['buttons'][3]['rect'];end=v['buttons'][5]['rect']
        pos=s.page.evaluate("()=>{const r=document.querySelector('[data-case-search=true]');return{hidden:r.hidden};}")
        assert not pos['hidden']
        s.page.evaluate('c=>{globalThis.__caseMotion=[];globalThis.__caseMotionConfig=c;}',{'fps':fps,'leg':0})
        template=s.page.evaluate('''([r,w,h,button])=>{const c=globalThis.__caseLastCanvas;if(!c)throw Error('No presented canvas');const root=document.querySelector('[data-case-search=true]');const x=parseFloat(root.style.left),y=parseFloat(root.style.top);if(r[2]-r[0]!==w||r[3]-r[1]!==h)throw Error('Unexpected control block '+JSON.stringify(r));const pixels=Array.from(c.getContext('2d').getImageData(r[0],r[1],w,h).data);globalThis.__casePanelTemplate={ox:r[0]-x,oy:r[1]-y,width:w,height:h,pixels,camera:[button[0]-r[0],button[1]-r[1],button[2]-button[0],button[3]-button[1]]};globalThis.__caseFirstMismatch=null;globalThis.__caseMotion=[];const crop=document.createElement('canvas');crop.width=w;crop.height=h;crop.getContext('2d').drawImage(c,r[0],r[1],w,h,0,0,w,h);return{rect:r,image:crop.toDataURL('image/png')};}''',[[controls[0],controls[1],end[2],v['buttons'][1]['rect'][3]],*PANEL,v['buttons'][2]['rect']])
        (out/f'template-{fps}.png').write_bytes(base64.b64decode(template['image'].split(',')[1]))
        for leg,direction in enumerate((1,-1)):
         s.page.evaluate('v=>globalThis.__caseMotionConfig.leg=v',leg)
         v=state();hx,hy=centre(v['handle']);s.move(hx,hy);s.page.mouse.down();s.wait(2);assert state()['held']
         for i in range(1,25):
          s.move(hx+direction*i*3,hy-direction*i,ticks=0,steps=1);s.page.wait_for_timeout(60)
         s.page.mouse.up();s.wait(5);assert not state()['held']
         s.page.screenshot(path=str(out/f'{fps}-leg{leg}.png'))
        s.page.evaluate('()=>globalThis.__caseMotionConfig=null')
        rows=s.page.evaluate('()=>globalThis.__caseMotion');(out/f'frames-{fps}.json').write_text(json.dumps(rows))
        if fps==20:
         pixels=s.page.evaluate('()=>globalThis.__caseNative20');(out/'native20.json').write_text(json.dumps(pixels))
        failure=s.page.evaluate('()=>globalThis.__caseFirstMismatch')
        if failure:
         for name in ('whole','crop'):(out/f'first-mismatch-{fps}-{name}.png').write_bytes(base64.b64decode(failure.pop(name).split(',')[1]))
         (out/f'first-mismatch-{fps}.json').write_text(json.dumps(failure,indent=2))
        verdict={'fps':fps,'observations':len(rows),'status':'passed'}
        try:
         accept(rows,fps)
         if fps==20:accept_native20(pixels)
        except AssertionError as error:verdict.update(status='failed',error=repr(error))
        result['rates'].append(verdict)
        print(json.dumps(result['rates'][-1]),flush=True)
       result['status']='passed' if all(r['status']=='passed' for r in result['rates']) else 'failed'
      finally:
       if s:
        s.page.mouse.up()
        try:result['closed']=close_game(s.page,s.poll);strict_close(result['closed']);result['errors']=s.errors;assert not s.errors
        except BaseException as e:result['closeError']=repr(e);result['status']='failed';raise
        finally:s.close()
       browser.close()
    except BaseException as e:result['status']='failed';result['error']=repr(e)
    finally:
     server.shutdown();server.server_close();proof['after']=source_hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v]
     if proof['changedSource']:result['status']='failed'
     proof['served']={k:hashlib.sha256(v).hexdigest() for k,v in served.items()};proof['observerSha256']=hashlib.sha256((ROOT/'tests/petz/browser-case-motion-observer.js').read_bytes()).hexdigest()
     (out/'provenance.json').write_text(json.dumps(proof,indent=2));(out/'result.json').write_text(json.dumps(result,indent=2))
    return 0 if result['status']=='passed' else 1

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',required=True,choices=['main','worker'])
    parser.add_argument('--evidence-prefix',required=True)
    parser.add_argument('--child',action='store_true')
    args=parser.parse_args()
    if args.child:return child(args)
    out=ROOT/args.evidence_prefix;assert not out.exists();out.mkdir(parents=True)
    env=dict(os.environ,PYTHONUTF8='1',PYTHONIOENCODING='utf-8');started=time.monotonic()
    with (out/'stdout.log').open('xb') as stdout,(out/'stderr.log').open('xb') as stderr:
        process=subprocess.Popen([sys.executable,'-m','tests.petz.check_browser_native_case_motion','--child','--runtime',args.runtime,'--evidence-prefix',str(out/'evidence')],cwd=ROOT,env=env,stdout=stdout,stderr=stderr,creationflags=subprocess.CREATE_NO_WINDOW)
        (out/'start.json').write_text(json.dumps({'pid':process.pid,'timeout':600}))
        timeout=False
        try:code=process.wait(timeout=600)
        except subprocess.TimeoutExpired:
            timeout=True;subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],capture_output=True);code=process.wait(timeout=30)
    terminal={'pid':process.pid,'exitCode':code,'timedOut':timeout,'seconds':time.monotonic()-started}
    (out/'terminal.json').write_text(json.dumps(terminal,indent=2));print(json.dumps(terminal),flush=True)
    return 124 if timeout else code

if __name__=='__main__':raise SystemExit(main())
