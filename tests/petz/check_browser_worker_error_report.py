"""Exercise module worker error transport and the mobile Profile canvas with authored resources."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

if __package__:
    from .web_probe import WebFiles, browser_channel, web_origin
else:
    from web_probe import WebFiles, browser_channel, web_origin

RUNTIME="""
export async function createBrowserNativeApplication(options){
 if(options.uiConfiguration.testPortrait){
  const {createPortraitRuntime}=await import('/authored-profile.js');
  return createPortraitRuntime(options);
 }
 const fault=()=>Object.assign(Error('Worker transport failure'),{name:'NativeFailure',nativeCode:options.uiConfiguration.testCode});
 return {initialize(){if(options.uiConfiguration.testCommand)throw fault();return true;},
 start(){setTimeout(()=>options.onFailure(fault()),0);},stop(){},close:async()=>true,gameSpeed:{subscribe(){}},
 snapshot:()=>({state:'initialized',scene:'Family Room',tick:7})};
}
"""

class WorkerProbeFiles(WebFiles):
    fixtures = {
        '/': ('text/html', '<div id="game"></div>'),
        '/authored-profile.js': ('text/javascript',
                                 Path(__file__).with_name('browser-profile-portrait-fixture.mjs').read_text(encoding='utf-8')),
        # This transport fixture never paints a creature. Fail if it reaches the native renderer.
        '/petz/browser-ballz-pose-frames.js': ('text/javascript', 'const unused=()=>{throw Error("Unexpected pose drawing");}; export {unused as createBrowserBallzPoseFrames,unused as ballzPoseStepArea};'),
        '/petz/browser-native-application.js': ('text/javascript', RUNTIME),
        '/petz/browser-native-pet-storage.js': ('text/javascript', 'export async function openBrowserNativePetStorage(){return {};}'),
        '/petz/browser-native-playscene-storage.js': ('text/javascript', 'export async function openBrowserNativePlaysceneStorage(){return {};}'),
        '/shared/browser-native-photo-storage.js': ('text/javascript', 'export async function openBrowserNativePhotoStorage(){return {};}'),
        '/petz/browser-native-upload-storage.js': ('text/javascript', 'export async function openBrowserNativeUploadStorage(){return {};}'),
        '/petz/native-asset-store.js': ('text/javascript', 'export async function withNativeApplicationAssets(options, construct){return construct({payload:{},assets:null});}'),
    }

    def end_headers(self):
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
        super().end_headers()

    def do_GET(self):
        fixture = self.fixtures.get(urlsplit(self.path).path)
        if fixture is None:
            return super().do_GET()
        mime, text = fixture
        body = text.encode()
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def run_mobile_profile(browser, origin):
    context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    try:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(origin)
        page.set_content('''<meta name="viewport" content="width=device-width,initial-scale=1">
            <main id="page" style="padding:16px;max-width:1056px;box-sizing:border-box;margin:auto">
            <div id="viewport" style="position:relative;width:100%">
            <div id="game" style="position:relative;width:1024px;height:768px"></div></div></main>''')
        page.evaluate("""async()=>{
          const {createBrowserNativeApplicationWorker}=await import('/petz/browser-native-application-host.js');
          const {createBrowserMobileLayout}=await import('/shared/browser-mobile-layout.js');
          const workspace=document.querySelector('#game');
          document.body.style.margin='0';
          window.audio=new AudioContext();
          window.layout=createBrowserMobileLayout({page:document.querySelector('#page'),
            viewport:document.querySelector('#viewport'),workspace});
          window.workerFailure=null;
          window.runtime=await createBrowserNativeApplicationWorker({container:workspace,optionStorage:localStorage,
            audioContext:audio,viewport:()=>({left:0,top:0,right:1024,bottom:768}),
            onFailure:error=>{window.workerFailure=error.message;},
            uiConfiguration:{testPortrait:true,frameInterpolation:'none'}});
          await runtime.initialize();
        }""")
        dialog = page.locator('[data-native-dialog-id="183"]')
        dialog.wait_for(state='visible', timeout=15000)
        page.wait_for_function("""() => {
          const canvas=document.querySelector('[data-native-dialog-id="183"] canvas');
          if(workerFailure)throw Error(workerFailure);
          if(getComputedStyle(canvas).objectFit!=='none')return false;
          const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
          return pixels.some((value,index)=>index%4===3&&value===255);
        }""", timeout=15000)
        result = dialog.evaluate("""dialog=>{
          const picture=dialog.querySelector('[data-native-control-id="1182"]');
          const canvas=picture.parentElement.querySelector(':scope > canvas'),context=canvas.getContext('2d');
          const [x,y]=getComputedStyle(canvas).objectPosition.split(' ').map(n=>-parseFloat(n));
          const cx=x+Math.floor((picture.offsetWidth-7)/2)+3,cy=y+Math.floor((picture.offsetHeight-7)/2)+3;
          const pixel=(px,py)=>Array.from(context.getImageData(px,py,1,1).data);
          const edges=node=>{const r=node.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom];};
          return {runtime:runtime.runtime,opaque:pixel(cx-1,cy),navy:pixel(cx,cy),clear:pixel(cx-2,cy),
            crop:[x,y],canvasWidth:canvas.width,cssWidth:canvas.getBoundingClientRect().width,
            canvasBox:edges(canvas),pictureBox:edges(picture)};
        }""")
        assert result['runtime'] == 'worker' and len(page.workers) == 1, result
        assert result['opaque'] == [224, 96, 32, 255] and result['navy'] == [0, 0, 128, 255], result
        assert result['clear'] == [0, 0, 0, 0] and min(result['crop']) > 0, result
        assert 0 < result['cssWidth'] < result['canvasWidth'], result
        assert all(abs(a - b) < 1 for a, b in zip(result['canvasBox'], result['pictureBox'], strict=True)), result
        dialog.locator('.nd-close').tap()
        dialog.wait_for(state='detached', timeout=15000)
        assert page.evaluate("""async()=>{
          const closed=await runtime.close();layout.dispose();await audio.close();return closed;
        }""") is True
        assert not errors and page.evaluate('workerFailure') is None, errors
        print('Mobile Profile through the actual worker bridge preserved the CSS crop, transparent backdrop and opaque detail.')
    finally:
        context.close()


def main():
 channel=browser_channel(__doc__)
 with web_origin(WorkerProbeFiles) as origin, sync_playwright() as p:
  browser=p.chromium.launch(channel=channel,headless=True)
  try:
   page=browser.new_page();page.goto(origin)
   results=page.evaluate("""async()=>{
    const {createBrowserNativeApplicationWorker}=await import('/petz/browser-native-application-host.js');
    const {createBrowserErrorReport}=await import('/petz/browser-error-report.js');
    const audio=new AudioContext(),results=[];
    try{for(const testCommand of [true,false])for(const testCode of [-1073741819,'not a native code']){
     let receive;const failed=new Promise(resolve=>receive=resolve);
     const runtime=await createBrowserNativeApplicationWorker({container:document.getElementById('game'),optionStorage:localStorage,audioContext:audio,viewport:()=>({left:0,top:0,right:1024,bottom:768}),uiConfiguration:{testCommand,testCode},onFailure:receive});
     try{let error;if(testCommand){try{await runtime.initialize();throw Error('Expected command rejection');}catch(reason){error=reason;}}
      else{await runtime.initialize();runtime.start();error=await failed;}
      const report=createBrowserErrorReport(error,{runtime:runtime.runtime,snapshot:runtime.snapshot()});
      results.push({testCommand,testCode,message:error.message,name:error.name,stack:error.stack,nativeCode:error.nativeCode,hasNativeCode:Object.hasOwn(error,'nativeCode'),text:report.text});
     }finally{await runtime.close();}
    }}finally{await audio.close();}return results;
   }""")
   assert len(results)==4
   for item in results:
    assert item['message']=='Worker transport failure' and item['name']=='NativeFailure',item
    assert '/petz/browser-native-application.js' in item['stack'] and 'Runtime: worker' in item['text'],item
    if isinstance(item['testCode'],int):assert item['nativeCode']==item['testCode'] and 'Native code: 0xC0000005' in item['text'],item
    else:assert not item['hasNativeCode'] and 'Native code:' not in item['text'],item
   print('Actual worker/host command rejection and fatal callback preserve message, name, stack, and optional integer nativeCode: 4 cases passed.')
   run_mobile_profile(browser, origin)
  finally:browser.close()


if __name__=='__main__':main()
