"""Real Web Audio suspension: native graphs retain the browser clock and ownership."""
import hashlib,json
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
ORIGIN='http://127.0.0.1:49328'
def main():
 out=ROOT/'local/audio-suspension';out.mkdir(parents=True,exist_ok=True)
 files=['web/petz/browser-audio-platform.js','tests/petz/browser-audio-fixture.mjs']
 pins={p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in files}
 def route(r):
  path=r.request.url.removeprefix(ORIGIN).split('?')[0]
  if path=='/':r.fulfill(content_type='text/html',body='<button>Resume audio</button>');return
  file=ROOT/path.lstrip('/')
  if path.startswith(('/web/','/tests/')) and file.is_file():r.fulfill(content_type='text/javascript',body=file.read_text('utf-8'))
  else:r.fulfill(status=404,body='Missing resource')
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True,args=['--autoplay-policy=document-user-activation-required'])
  try:
   page=browser.new_page();page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
   page.evaluate("""async()=>{const {setupAudio}=await import('/tests/petz/browser-audio-fixture.mjs');window.ctx=new AudioContext();window.make=()=>setupAudio(ctx,{samples:Array.from({length:2205},(_,i)=>Math.round(3000*Math.sin(i*.1)))});document.querySelector('button').onclick=()=>{void ctx.resume();};}""")
   page.click('button');page.wait_for_function("ctx.state==='running'")
   before=page.evaluate("""async()=>{window.f=make();window.analyser=ctx.createAnalyser();analyser.connect(ctx.destination);f.platform.setDestination(f.buffer,analyser);await ctx.suspend();const time=ctx.currentTime;f.invoke(f.buffer,0x30,0,0,1);return{time,state:ctx.state,playing:f.platform.inspect(f.buffer).playing,position:f.platform.inspect(f.buffer).position};}""")
   page.wait_for_timeout(120)
   frozen=page.evaluate("({time:ctx.currentTime,position:f.platform.inspect(f.buffer).position,state:ctx.state})")
   assert before['playing'] and frozen['time']==before['time'] and frozen['position']==before['position'],(before,frozen)
   page.click('button');page.wait_for_function("ctx.state==='running'")
   page.wait_for_function("()=>{const a=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(a);return a.some(x=>Math.abs(x)>.001)}")
   resumed=page.evaluate("({time:ctx.currentTime,state:ctx.state,playing:f.platform.inspect(f.buffer).playing})")
   assert resumed['time']>frozen['time'] and resumed['playing'],resumed
   stopped=page.evaluate("""async()=>{await ctx.suspend();const t=ctx.currentTime;f.invoke(f.buffer,0x48);const playing=f.platform.inspect(f.buffer).playing;f.cleanup();analyser.disconnect();window.g=make();g.invoke(g.buffer,0x30,0,0,1);g.cleanup();return{playing,time:t,state:ctx.state,first:f.platform.diagnostics(),second:g.platform.diagnostics(),heap1:f.heap.diagnostics().allocatedBytes,heap2:g.heap.diagnostics().allocatedBytes};}""")
   assert not stopped['playing'] and stopped['state']=='suspended',stopped
   assert stopped['first']==stopped['second']=={'interfaces':0,'comInitializations':0} and stopped['heap1']==stopped['heap2']==0,stopped
   closed=page.evaluate("""async()=>{const h=make();await ctx.close();let error;try{h.invoke(h.buffer,0x30,0,0,0);}catch(e){error=String(e);}h.cleanup();return{error,state:ctx.state,owners:h.platform.diagnostics()};}""")
   assert closed['state']=='closed' and 'open AudioContext' in closed['error'] and closed['owners']=={'interfaces':0,'comInitializations':0},closed
   result={'status':'passed','before':before,'frozen':frozen,'resumed':resumed,'stopped':stopped,'closed':closed,'pins':pins}
   (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result),flush=True)
  finally:browser.close()
 assert all(hashlib.sha256((ROOT/p).read_bytes()).hexdigest()==h for p,h in pins.items())
if __name__=='__main__':main()
