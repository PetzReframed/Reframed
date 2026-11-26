"""Run fresh original Adoption worlds through native startup, activation and Canvas publication."""
import argparse,json,base64,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
ROOT=Path(__file__).parents[2]
if str(ROOT) not in sys.path:sys.path.insert(0,str(ROOT))
if __package__:
 from .native_adoption_world_inputs import inputs
else:
 from native_adoption_world_inputs import inputs
ROOT=Path(__file__).parents[2]
HELPERS={'native-startup-fixture.js','native-adoption-world-fixture.js','native-fixture-assert.js','native-adoption-audio-fixture.js'}
# The helpers import the game's modules as ../../web/<path>; the server serves them at /<path>. The import map gives
# them those addresses, so the browser itself requests each module from the server, within its connection limit per
# host. Fetching each module in the route instead opens one connection per module at once from the Playwright driver,
# beyond the 64 requests the server serves at a time; it resets the rest (PetzHTTPServer, server/shared/server.py).
IMPORT_MAP='<script type="importmap">{"imports":{"/web/":"/"}}</script>'
def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--url',default='http://127.0.0.1:8017');parser.add_argument('--modes',default='0,1,2');parser.add_argument('--screenshot');parser.add_argument('--ticks',type=int,choices=(1,20),default=20);args=parser.parse_args();origin=args.url.rstrip('/')
 native=inputs();platform={'options':native['options'],'metrics':{str(k):v for k,v in native['metrics'].items()}}
 with sync_playwright() as playwright:
  browser=playwright.chromium.launch(channel='msedge',headless=True,args=['--autoplay-policy=no-user-gesture-required'])
  try:
   results=[]
   for mode in map(int,args.modes.split(',')):
    page=browser.new_page();page.add_init_script("globalThis.adoptionAudioContext=new AudioContext();");errors,failed=[],[];page.on('pageerror',lambda error:errors.append(str(error)))
    # A module that fails to load rejects the page's import at once; these name it.
    def note(text):print(text,flush=True);failed.append(text)
    page.on('response',lambda response:note(f'HTTP {response.status} {response.url}') if response.status>=400 else None);page.on('requestfailed',lambda request:note(f'FAILED {request.url} {request.failure}'))
    def route(request):
     try:
      path=request.request.url.removeprefix(origin).split('?',1)[0]
      if path=='/tests/native-adoption-browser':request.fulfill(content_type='text/html',body=IMPORT_MAP+'<div id="window"><canvas width="640" height="480"></canvas></div>')
      elif path.removeprefix('/tests/petz/') in HELPERS:request.fulfill(content_type='text/javascript',body=(ROOT/'tests'/'petz'/path.removeprefix('/tests/petz/')).read_text('utf-8'))
      else:request.continue_()
     except Exception as error:note(f'ROUTE {request.request.url} {error!r}');request.abort() # a request left unanswered would hold the page's import without end
    page.route(origin+'/**',route);page.goto(origin+'/tests/native-adoption-browser')
    try:
     result=page.evaluate(r"""async({platform,mode,ticks})=>{
     const [{runNativeStartupFixture},{runNativeAdoptionWorldFixture},{fixtureAssert:assert},{readBrowserSystemColors}]=await Promise.all([import('/tests/petz/native-startup-fixture.js'),import('/tests/petz/native-adoption-world-fixture.js'),import('/tests/petz/native-fixture-assert.js'),import('/shared/browser-palette-platform.js')]);
     const get=async path=>{const r=await fetch(path);if(!r.ok)throw Error(`${path}: ${r.status}`);return r.json();};
     const [startup,names,adoption,scripts,palette,toys,fonts]=await Promise.all([get('/api/native-startup-resources/cat-767cdc04a0d124a6'),get('/api/native-state-name-sources'),get('/api/native-adoption-resources'),get('/api/scripts/cat-767cdc04a0d124a6'),get('/api/native-palette-sources'),get('/api/native-toy-resources'),get('/api/native-font-resources')]);
     const {createAdoptionAudioFixture}=await import('/tests/petz/native-adoption-audio-fixture.js');await adoptionAudioContext.resume();const audio=createAdoptionAudioFixture(adoptionAudioContext,await Promise.all(['common','dog','cat'].map(kind=>get('/api/native-sound-resources/'+kind))));const source={startup,names,adoption,commands:scripts.commands},digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
     const context={skip(message){throw Error(`Unexpected skipped fixture: ${message}`);}},canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');let visiblePixels=0;
     const result=await runNativeAdoptionWorldFixture({context,assert,mode,topLevelTicks:ticks,installAudioPlatform:audio.install,runAlley:(_context,full,adpt,after,mode,before,installAudioPlatform)=>runNativeStartupFixture({source,assert,digest,installAudioPlatform},full,adpt,after,mode,before),inputs:{...platform,toys,fonts,palette:{packet:palette,colors:readBrowserSystemColors(document)}},windowElement:document.querySelector('#window'),createDisplayContext:publish=>({canvas,createImageData:(...args)=>ctx.createImageData(...args),putImageData(image,x,y){ctx.putImageData(image,x,y);publish(image,x,y);const rgba=ctx.getImageData(0,0,640,480).data;for(let i=0;i<rgba.length;i+=4)if(rgba[i]||rgba[i+1]||rgba[i+2])visiblePixels++;}})});
     assert.equal(result.topLevelTicks,ticks);assert.equal(result.nativeTick,ticks);assert.equal(result.admissionCountdown,ticks===20?(mode===0?80:120):19);assert.equal(result.adoptedDescriptors,0);assert.equal(result.petInActiveArea,false);assert.equal(result.petAreaUnchanged,true);assert.equal(result.activeChildren,mode===2?328:326);assert.ok(visiblePixels>0);assert.equal(audio.outstandingLoads,0);assert.equal(audio.played,mode===0?0:ticks===20?2:1,JSON.stringify(audio.details));if(mode){const pans=ticks===20?[-6360,851]:[-6360];assert.deepEqual(audio.details.lookups.map(x=>x.id),ticks===20?[247,243]:[247]);assert.deepEqual(audio.details.uploads.map(x=>x.bytes),ticks===20?[40064,14080]:[40064]);assert.ok(audio.details.uploads.every(x=>x.nonzero));assert.deepEqual(audio.details.panResults,pans.map(pan=>({pan,result:0})));assert.deepEqual(audio.details.frequencyResults,pans.map(()=>({frequency:0,result:0})));}return{...result,visiblePixels,audioPlayed:audio.played,audio:audio.details,canvas:[canvas.width,canvas.height]};
    }""",{'platform':platform,'mode':mode,'ticks':args.ticks})
    except Exception as error:
     if failed:raise AssertionError({'failedRequests':failed,'page':str(error)}) from error
     raise
    assert not errors,errors;assert result['particles']==320 and result['visiblePixels']>0,result
    if args.screenshot:Path(args.screenshot.replace('.png',f'-mode{mode}.png')).write_bytes(base64.b64decode(page.locator('canvas').evaluate("c=>c.toDataURL('image/png').split(',')[1]")))
    results.append(result);page.close()
   print(json.dumps(results));print('Fresh Edge original Adoption worlds publish native scene pixels; real browser AudioContext handles original ambient playback.')
  finally:browser.close()
if __name__=='__main__':main()
