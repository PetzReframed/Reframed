"""Isolated native file/picture picker mobile layout and unchanged file transport."""
import json,threading,hashlib,time,traceback,subprocess,sys,argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
SETUP=r"""async()=>{
 const {createBrowserOpenFilePicker}=await import('/petz/browser-open-file-picker.js'),{createBrowserPicturePicker}=await import('/petz/browser-picture-picker.js');
 const previous=document.createElement('button');previous.textContent='Previous focus';document.body.append(previous);window.previous=previous;
 const generic=createBrowserOpenFilePicker({container:document.body}),picture=createBrowserPicturePicker({container:document.body});
 window.openPicker=kind=>{window.result=undefined;previous.focus();void(kind==='file'?generic.open({kind:'open-file',title:'Original native title',filter:'Pets\0*.pet\0\0'}):picture.open({kind:'open-picture'})).then(r=>result=r===null?null:kind==='file'?{name:r.name,bytes:[...r.bytes]}:[...r.picture]);};
 window.measure=()=>{const d=document.querySelector('dialog'),r=d.getBoundingClientRect(),input=d.querySelector('input'),p=d.querySelector('p');return{box:{x:r.x,y:r.y,width:r.width,height:r.height},font:parseFloat(getComputedStyle(p).fontSize),inputHeight:input.getBoundingClientRect().height,inputFont:parseFloat(getComputedStyle(input).fontSize),horizontalOverflow:d.scrollWidth>d.clientWidth,controlBoxes:[input,...d.querySelectorAll('.nd-msg-buttons button')].map(e=>{const b=e.getBoundingClientRect();return{x:b.x,y:b.y,width:b.width,height:b.height};}),status:p.textContent,buttons:[...d.querySelectorAll('.nd-msg-buttons button')].map(b=>({text:b.textContent,height:b.getBoundingClientRect().height,width:b.getBoundingClientRect().width,font:parseFloat(getComputedStyle(b).fontSize)}))};};
}"""
def bmp():
 import struct
 w,h=32,2;pixels=bytes([17,45,201])*(w*h);header=bytearray(54);struct.pack_into('<2sI',header,0,b'BM',54+len(pixels));struct.pack_into('<I',header,10,54);struct.pack_into('<IiiHHII',header,14,40,w,h,1,24,0,len(pixels));return bytes(header)+pixels

def bounds(m,w,h):
 r=m['box'];assert not m['horizontalOverflow'],m;assert all(b['x']>=0 and b['x']+b['width']<=w+1 for b in m['controlBoxes']),m;assert r['x']>=0 and r['y']>=0 and r['x']+r['width']<=w+1 and r['y']+r['height']<=h+1,r

def main():
 out=ARGS.out;assert not out.exists();out.mkdir(parents=True)
 class Handler(SimpleHTTPRequestHandler):
  def do_GET(self):
   if self.path=='/':
    data=b'<!doctype html><html><head><meta charset=utf-8></head><body></body></html>';self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(data)
   else:super().do_GET()
  def log_message(self,*args):pass
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT/'web')));threading.Thread(target=server.serve_forever,daemon=True).start();evidence={}
 try:
  with sync_playwright() as p:
   browser=p.chromium.launch(channel='msedge',headless=True)
   try:
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True);errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url));page.goto(f'http://127.0.0.1:{server.server_port}/');page.evaluate(SETUP)
    for kind,action in [('file','Open'),('picture','Use picture')]:
     page.set_viewport_size({'width':390,'height':844});page.evaluate('(k)=>openPicker(k)',kind);m=page.evaluate('measure()');evidence[kind]={'portrait':m};page.screenshot(path=str(out/(kind+'-portrait.png')));bounds(m,390,844)
     # Record both before failing the RED; functionality follows only with readable controls.
     if m['font']<16 or any(b['height']<44 or b['font']<16 for b in m['buttons']):
      page.keyboard.press('Escape');continue
     assert m['inputHeight']>=44 and m['inputFont']>=16,m
     input=page.locator('input[type=file]');assert input.get_attribute('accept')==('.pet' if kind=='file' else '.bmp,.png,.jxl,image/bmp,image/png,image/jxl')
     if kind=='picture':
      input.set_input_files({'name':'invalid.bmp','mimeType':'image/bmp','buffer':b'bad'});page.get_by_role('status').get_by_text('Choose a BMP, PNG or JPEG XL picture smaller than 16 MB.',exact=True).wait_for();assert page.get_by_role('button',name=action,exact=True).is_disabled()
     payload=bmp() if kind=='picture' else bytes([1,2,255]);name=('Authored_{name}_'+'longfilename'*8)+('.bmp' if kind=='picture' else '.pet')
     input.set_input_files({'name':name,'mimeType':'image/bmp' if kind=='picture' else 'application/octet-stream','buffer':payload});page.wait_for_function("()=>!document.querySelector('.nd-msg-buttons button').disabled")
     page.evaluate('window.savedInput=document.querySelector("input");window.savedFile=savedInput.files[0];window.savedDialog=document.querySelector("dialog")')
     page.set_viewport_size({'width':844,'height':390});page.get_by_role('button',name=action,exact=True).hover();m=page.evaluate('measure()');evidence[kind]['landscape']=m;assert m['status']==name,m;bounds(m,844,390);assert m['font']>=16 and all(b['height']>=44 and b['font']>=16 for b in m['buttons']);assert page.evaluate('document.querySelector("dialog")===savedDialog&&document.querySelector("input")===savedInput&&savedInput.files[0]===savedFile')
     page.screenshot(path=str(out/(kind+'-landscape.png')))
     page.set_viewport_size({'width':1200,'height':900});m=page.evaluate('measure()');evidence[kind]['selectedDesktop']=m;assert m['font']==11 and all(b['height']==23 and b['width']==75 for b in m['buttons']);assert page.evaluate('document.querySelector("dialog")===savedDialog&&document.querySelector("input")===savedInput&&savedInput.files[0]===savedFile')
     page.set_viewport_size({'width':844,'height':390});page.get_by_role('button',name=action,exact=True).tap();actual=page.evaluate('result');assert actual==(list(payload) if kind=='picture' else {'name':name,'bytes':list(payload)}),actual;assert page.evaluate('document.activeElement===previous');evidence[kind]['exactBytes']=True
     page.evaluate('(k)=>openPicker(k)',kind);page.get_by_role('button',name='Cancel',exact=True).tap();assert page.evaluate('result===null');page.evaluate('(k)=>openPicker(k)',kind);page.keyboard.press('Escape');assert page.evaluate('result===null')
     page.evaluate('(k)=>openPicker(k)',kind);page.set_viewport_size({'width':1200,'height':900});m=page.evaluate('measure()');evidence[kind]['desktop']=m;assert m['font']==11 and all(b['height']==23 and b['width']==75 for b in m['buttons']);page.keyboard.press('Escape')
    assert all(row['portrait']['font']>=16 and all(b['height']>=44 and b['font']>=16 for b in row['portrait']['buttons']) for row in evidence.values()),evidence
    assert errors==[],errors;assert not any('/petz/app.js' in u or 'browser-native-application-worker' in u or '/api/' in u for u in requests),requests;evidence.update(passed=True,errors=errors,requests=requests);(out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
   except BaseException as error:
    evidence.update(error=repr(error),traceback=traceback.format_exc());(out/'failure.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8');raise
   finally:browser.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--out',type=Path,required=True);parser.add_argument('--child',action='store_true');ARGS=parser.parse_args();ARGS.out=ARGS.out.resolve()
 if ARGS.child:main()
 else:
  base=ARGS.out.parent;label=ARGS.out.name;paths=[*sorted((ROOT/'web').rglob('*.js')),ROOT/'web/content/ui-en.json',Path(__file__)];pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths};before=pins();started=time.monotonic();timed=False
  with(base/(label+'.log')).open('wb') as log:
   process=subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),'--child','--out',str(ARGS.out)],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
   try:code=process.wait(timeout=90)
   except subprocess.TimeoutExpired:
    timed=True;subprocess.run(['taskkill','/PID',str(process.pid),'/T','/F'],capture_output=True);code=process.wait(timeout=30)
  after=pins();changed=[k for k,v in before.items() if after.get(k)!=v];(base/(label+'-pins.json')).write_text(json.dumps({'before':before,'after':after,'changed':changed},indent=2),encoding='utf-8');(base/(label+'-terminal.json')).write_text(json.dumps({'exitCode':code,'timedOut':timed,'seconds':time.monotonic()-started}),encoding='utf-8');sys.exit(code or int(bool(changed)))

