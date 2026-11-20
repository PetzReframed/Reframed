"""Fresh Edge: converted GDI assets -> real native text coordinator -> owned bitmap."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from server.petz.native_font_resources import native_font_resource_packet
ROOT=Path(__file__).parents[2];ORIGIN='http://127.0.0.1:49329'
def main():
 packet=native_font_resource_packet((0,1),(1,))
 def route(request):
  path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
  if path=='/':request.fulfill(content_type='text/html',body='<canvas id="output"></canvas>')
  elif re.fullmatch(r'/(web|tests)/[a-z0-9-]+\.(js|mjs)',path) and (ROOT/path[1:]).is_file():request.fulfill(content_type='text/javascript',body=(ROOT/path[1:]).read_text('utf-8'))
  else:request.fulfill(status=404,body='No test resource')
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True);page=browser.new_page();page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
  result=page.evaluate('''async payload=>{
   const {renderFontCase}=await import('/tests/petz/browser-font-fixture.mjs');const cases=[];
   for(const size of [0,1])for(const foreground of [0xffffff,0x2165c9,0]){
    const options={size,style:1,foreground,background:101,text:Array.from(new TextEncoder().encode('1 of 2'))},direct=renderFontCase(payload,options),native=renderFontCase(payload,{...options,native:true});
    if(JSON.stringify(direct.pixels)!==JSON.stringify(native.pixels)||JSON.stringify(direct.extent)!==JSON.stringify(native.extent))throw Error('Native label pixels/metrics differ');
    if(native.pixels.every(v=>v===101))throw Error('No actual text pixels');cases.push(native.extent);
   }
   const fitted=renderFontCase(payload,{size:1,style:1,foreground:0xffffff,background:0,text:Array.from(new TextEncoder().encode('12345678901234567890')) ,native:true,fitWidth:40});
   if(!new TextDecoder().decode(Uint8Array.from(fitted.text)).includes('..'))throw Error('Native fit did not append actual ellipsis');
   return {cases:cases.length,ellipsis:true};
  }''',packet);print(result);browser.close()
if __name__=='__main__':main()
