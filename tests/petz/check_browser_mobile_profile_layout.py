"""Original Profile template and real adapter; presentation/commands, not native profile behavior."""
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
import argparse,hashlib,json,os,threading,time,traceback,subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import pefile
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

def child(a):
 original=Path(os.environ.get('PETZ_GAME_DIR') or sys.exit('Set PETZ_GAME_DIR to the original Petz 5 folder.'))/'Petz 5.exe';pe=pefile.PE(str(original));entry=next(x for t in pe.DIRECTORY_ENTRY_RESOURCE.entries if t.id==5 for n in t.directory.entries if n.id==183 for x in n.directory.entries);raw=pe.get_data(entry.data.struct.OffsetToData,entry.data.struct.Size)
 paths=[*ROOT.joinpath('web').rglob('*.js'),ROOT/'tests/petz/browser-mobile-profile-fixture.mjs',Path(__file__),original];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest()for p in paths};proof={'before':pins()};result={'status':'running','scope':__doc__}
 (a.out/'checker.py').write_bytes(Path(__file__).read_bytes());(a.out/'fixture.mjs').write_bytes((ROOT/'tests/petz/browser-mobile-profile-fixture.mjs').read_bytes())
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
    page.evaluate("async raw=>{window.f=(await import('/tests/petz/browser-mobile-profile-fixture.mjs')).profileCase(raw);}",list(raw));page.wait_for_timeout(150)
    def measure(label):
     v=page.evaluate("""()=>{const d=f.dialog,r=d.getBoundingClientRect(),b=d.querySelector('[data-native-control-id="2"]'),q=b.getBoundingClientRect(),e=d.querySelector('[data-native-control-id="1184"]');return{box:{left:r.left,top:r.top,right:r.right,bottom:r.bottom},font:parseFloat(getComputedStyle(e).fontSize)*e.getBoundingClientRect().width/e.offsetWidth,buttonHeight:q.height,viewport:[innerWidth,innerHeight],client:[f.client.clientWidth,f.client.scrollWidth],sameNodes:f.originalNodes.every(n=>f.client.contains(n))};}""");result[label]=v;page.screenshot(path=str(a.out/(label+'.png')));return v
    before=measure('portrait');assert before['font']>=15.9 and before['buttonHeight']>=43.9,before
    picture=page.locator('[data-native-control-id="1182"]');box=picture.bounding_box();pixel=page.evaluate('''async({bytes,x,y})=>{const bitmap=await createImageBitmap(new Blob([Uint8Array.from(bytes)],{type:'image/png'}));try{const c=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0);return [...ctx.getImageData(x,y,1,1).data].slice(0,3);}finally{bitmap.close();}}''',{'bytes':list(page.screenshot()),'x':int(box['x']+box['width']/2),'y':int(box['y']+box['height']/2)});assert pixel==[240,180,53],pixel
    assert page.evaluate('()=>{const pixels=f.canvas.getContext("2d").getImageData(0,0,f.canvas.width,f.canvas.height).data;return f.pixels.every((v,i)=>v===pixels[i]);}')
    client=page.evaluate('()=>{const r=f.client.getBoundingClientRect();return{x:r.left+3,start:r.bottom-20,end:Math.max(r.top+20,r.bottom-240)};}');touch=page.context.new_cdp_session(page)
    point=lambda y:[{'id':1,'x':client['x'],'y':y,'radiusX':1,'radiusY':1,'force':1}]
    touch.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':point(client['start'])})
    for step in range(1,9):touch.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':point(client['start']+(client['end']-client['start'])*step/8)});page.wait_for_timeout(20)
    touch.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.wait_for_timeout(150);result['swipeScrollTop']=page.evaluate('f.client.scrollTop');assert result['swipeScrollTop']>40,result['swipeScrollTop'];touch.detach();page.evaluate('f.client.scrollTop=0')
    edit=page.locator('[data-native-control-id="1184"]');edit.fill('Edited comment');edit.focus();edit.evaluate('e=>{window.edit=e;e.setSelectionRange(2,5)}')
    for label,size in [('landscape',{'width':844,'height':390}),('keyboard',{'width':390,'height':360}),('portraitAgain',{'width':390,'height':844})]:
     page.set_viewport_size(size);page.wait_for_timeout(100);v=measure(label);assert v['font']>=15.9 and v['buttonHeight']>=43.9 and v['sameNodes'],v;assert v['client'][1]<=v['client'][0]+1,v
     assert page.evaluate("document.querySelector('[data-native-control-id=\"1184\"]')===edit&&edit.value==='Edited comment'&&edit.selectionStart===2&&edit.selectionEnd===5")
     visible=edit.evaluate('e=>{const r=e.getBoundingClientRect(),c=e.parentElement.getBoundingClientRect();return{top:r.top,bottom:r.bottom,clientTop:c.top,clientBottom:c.bottom,focused:document.activeElement===e};}');result[label]['editVisible']=visible;assert visible['focused'] and visible['top']>=visible['clientTop']-1 and visible['bottom']<=visible['clientBottom']+1,visible
    # Original controls and their native IDs survive reflow and scrolling.
    for id in [1186,1187,1315,1316,1317,1318,1268,9]:page.locator(f'[data-native-control-id="{id}"]').tap()
    result['commands']=page.evaluate('f.commands');assert result['commands']==[1186,1187,1315,1316,1317,1318,1268,9],result['commands']
    page.set_viewport_size({'width':1200,'height':900});page.wait_for_timeout(100);desktop=measure('desktop');assert desktop['font']==11 and desktop['buttonHeight']==23,desktop
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(100);page.locator('[data-native-control-id="2"]').tap();page.wait_for_function('f.status().result===2');result['closed']=page.evaluate('f.status()');assert result['closed']['dialogs']=={'dialogs':0,'controls':0,'paints':0} and result['closed']['stack']=={'frames':0,'bytes':0},result
    assert not errors,errors;result['status']='passed';page.evaluate('f.dispose()')
   finally:browser.close()
 except BaseException as e:result.update(status='failed',error=repr(e),traceback=traceback.format_exc())
 finally:
  server.shutdown();server.server_close();proof['after']=pins();proof['changed']=[k for k,v in proof['before'].items()if proof['after'].get(k)!=v];(a.out/'provenance.json').write_text(json.dumps(proof,indent=2),encoding='utf-8');(a.out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
 return 0 if result['status']=='passed'and not proof['changed']else 1
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('--child',action='store_true');a=p.parse_args();a.out=a.out.resolve()
 if a.child:raise SystemExit(child(a))
 a.out.mkdir(parents=True,exist_ok=False);began=time.monotonic();timed=False
 with(a.out/'run.log').open('wb')as log:
  proc=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(a.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
  try:code=proc.wait(timeout=90)
  except subprocess.TimeoutExpired:timed=True;subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True);code=proc.wait(timeout=30)
 (a.out/'terminal.json').write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-began}));raise SystemExit(code)
