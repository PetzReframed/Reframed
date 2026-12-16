"""Real native pledge164 + browser GDI fit and bitmap ownership; no adoption/save proof."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,base64,hashlib,json,os,subprocess,threading,time,traceback
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import pefile
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
FIXTURE=Path(__file__).with_name('browser-mobile-pledge-fixture.mjs')

def child(a):
 exe=Path(os.environ.get('PETZ_GAME_DIR') or sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.'))/'Petz 5.exe';pe=pefile.PE(str(exe))
 def resource(kind,id):
  d=next(n for t in pe.DIRECTORY_ENTRY_RESOURCE.entries if t.id==kind for n in t.directory.entries if n.id==id).directory.entries[0].data.struct
  return pe.get_data(d.OffsetToData,d.Size)
 raw,dib=list(resource(5,164)),base64.b64encode(resource(2,511)).decode('ascii')
 paths=[*ROOT.joinpath('web').rglob('*.js'),FIXTURE,FIXTURE.with_name('test-pets.js'),Path(__file__),exe];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths};proof={'before':pins()};result={'status':'running','scope':__doc__,'cases':[]}
 (a.out/'checker.py').write_bytes(Path(__file__).read_bytes());(a.out/'fixture.mjs').write_bytes(FIXTURE.read_bytes())
 def save(): (a.out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 class Handler(SimpleHTTPRequestHandler):
  extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.js':'text/javascript'}
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright()as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{server.server_port}/')
    cdp=page.context.new_cdp_session(page)
    page.evaluate("()=>{const m=document.createElement('meta');m.name='viewport';m.content='width=device-width, initial-scale=1';document.head.append(m);}")
    def touch(kind,points):cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
    def tap(x,y):touch('touchStart',[{'x':x,'y':y,'id':1}]);touch('touchEnd',[])
    def sheet_state():
     return page.evaluate("""()=>{const c=document.querySelector('[data-native-dialog-id="164"] canvas'),s=c.parentElement,r=s.getBoundingClientRect(),cr=c.getBoundingClientRect();return{canvasBox:[cr.left,cr.top,cr.right,cr.bottom],buttons:[1,2].map(id=>{const e=document.querySelector('[data-native-control-id="'+id+'"]'),q=e.getBoundingClientRect(),points=[[(q.left+q.right)/2,(q.top+q.bottom)/2],[q.left+3,q.top+3],[q.right-3,q.top+3],[q.left+3,q.bottom-3],[q.right-3,q.bottom-3]];return{box:[q.left,q.top,q.right,q.bottom],hit:points.every(([x,y])=>{const n=document.elementFromPoint(x,y);return n===e||e.contains(n);})};}),x:s.scrollLeft,y:s.scrollTop,maxX:s.scrollWidth-s.clientWidth,maxY:s.scrollHeight-s.clientHeight,box:[r.left,r.top,r.right,r.bottom]};}""")
    def fitted_sheet(size):
     view=sheet_state()
     l,t,r,b=view['canvasBox']
     left,top,right,bottom=view['box']
     assert left-1<=l<r<=right+1 and top-1<=t<b<=bottom+1,view
     assert abs((r-l)*size[1]/size[0]-(b-t))<1,view
     # Either the available width or the space above the footer limits the fit.
     assert right-left-(r-l)<1 or bottom-t-(b-t)-56<1,view
     for button in view['buttons']:
      x,y,end,base=button['box']
      assert button['hit'] and y>=b and base-y>=43.9 and left<=x<end<=right and base<=bottom+1,view
     assert view['buttons'][0]['box'][2]<view['buttons'][1]['box'][0],view
     return view
    for command,expected in [(2,0),(1,1)]:
     case={'command':command,'views':[]};result['cases'].append(case)
     page.set_viewport_size({'width':390,'height':844});page.evaluate("async({raw,dib})=>{window.k=(await import('/tests/petz/browser-mobile-pledge-fixture.mjs')).createPledgeCase(raw,Uint8Array.from(atob(dib),c=>c.charCodeAt(0)));}",{'raw':raw,'dib':dib})
     page.wait_for_function('k.status().error!==null||k.draws.length>=10');assert page.evaluate('k.status().error')is None,page.evaluate('k.status()')
     for label,w,h in [('portrait',390,844),('landscape',844,390),('short',390,360),('desktop',1200,900),('portraitAgain',390,844)]:
      page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(120)
      state=page.evaluate("""async()=>{const d=document.querySelector('[data-native-dialog-id="164"]'),c=d.querySelector('canvas'),r=c.getBoundingClientRect(),b=d.getBoundingClientRect(),ctx=c.getContext('2d'),bytes=ctx.getImageData(0,0,c.width,c.height).data,hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');return{canvas:[c.width,c.height],pixelHash:hash,canvasBox:[r.left,r.top,r.right,r.bottom],dialogBox:[b.left,b.top,b.right,b.bottom],paintedFont:11*r.width/c.width,buttons:[1,2].map(id=>{const e=d.querySelector('[data-native-control-id="'+id+'"]'),q=e.getBoundingClientRect();const hit=document.elementFromPoint((q.left+q.right)/2,(q.top+q.bottom)/2);return{id,width:q.width,height:q.height,text:e.textContent,box:[q.left,q.top,q.right,q.bottom],reachable:hit===e||e.contains(hit)};}),geometry:k.geometry(),draws:k.draws,status:k.status()};}""")
      case['views'].append({'label':label,**state});
      if label!='desktop':
       case['views'][-1]['fit']=fitted_sheet(state['canvas']);assert page.evaluate('k.geometry()')==state['geometry'];assert all(b['reachable']and b['box'][0]>=-1 and b['box'][1]>=-1 and b['box'][2]<=w+1 and b['box'][3]<=h+1 for b in state['buttons']),state
      page.screenshot(path=str(a.out/f'{command}-{label}.png'));save()
     first=case['views'][0]
     desktop=next(v for v in case['views']if v['label']=='desktop');assert abs(desktop['paintedFont']-11)<.01 and all(abs(b['height']-23)<.01 and abs(b['width']-75)<.01 for b in desktop['buttons']),desktop
     assert all(v['canvas']==first['canvas']and v['pixelHash']==first['pixelHash']and v['draws']==first['draws']and v['geometry']==first['geometry'] for v in case['views']),case
     assert all('11px' in r['font']for r in first['draws']if r['kind']=='text'),first
     assert [r['id']for r in first['draws']if r['kind']=='text']==[1118,1119,1120,1121,1122,1123,1204,1124],first
     assert [r['source']for r in first['draws']if r['kind']=='bitmap']==['original-511','borrowed-pet'],first
     button=page.locator(f'[data-native-control-id="{command}"]');button.scroll_into_view_if_needed();r=button.bounding_box();tap(r['x']+r['width']/2,r['y']+r['height']/2)
     page.wait_for_function('v=>k.status().result===v||k.status().error!==null',arg=expected);case['closed']=page.evaluate('k.status()');case['commands']=page.evaluate('k.commands');save()
     s=case['closed'];assert s['result']==expected and s['error']is None and s['backgroundCleared']and s['deletes']==['original-511'],s
     assert s['pet']['width']==108 and s['pet']['height']==80 and s['surface']['ownedBitmaps']==1,s
     assert s['dialogs']=={'dialogs':0,'controls':0,'paints':0}and s['stack']=={'frames':0,'bytes':0},s
     case['disposed']=page.evaluate('k.dispose()');assert all(v==0 for section in case['disposed'].values()for v in section.values()),case['disposed'];save()
    assert not errors,errors
    result['functionalPassed']=True
    result['status']='passed'
   finally:browser.close()
 except BaseException as e:result.update(status='failed',error=repr(e),traceback=traceback.format_exc())
 finally:
  server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v];(a.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8');save()
 return 0 if result['status']=='passed'and not proof['changed']else 1

if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('w',encoding='utf-8')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out)],stdout=log,stderr=subprocess.STDOUT)
  try:code=proc.wait(timeout=90)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],stdout=log,stderr=log);code=124
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}),encoding='utf-8');raise SystemExit(code)
