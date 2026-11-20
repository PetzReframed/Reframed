"""Fresh Edge verifies original EXE icon decoding and contained system cursors."""
import os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)
from petz.assets import AssetStore
from petz.native_application_icon_resources import native_application_icon_sources
from petz.native_font_resources import native_font_resource_packet
from petz.native_application_splash_resources import native_application_splash_sources
from petz.native_application_ui_resources import native_application_ui_sources
ROOT=Path(__file__).parents[2];ORIGIN='http://127.0.0.1:49331'
def main():
 assets=AssetStore(Path(os.environ['PETZ_GAME_DIR']));packet={'icon':native_application_icon_sources(assets),'ui':native_application_ui_sources(assets),'splash':native_application_splash_sources(assets),'fonts':native_font_resource_packet(sizes=(),styles=(),splash=True)}
 def route(request):
  path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
  if path=='/':request.fulfill(content_type='text/html',body='<div id="game"></div>')
  elif re.fullmatch(r'/(web|tests)/[a-z0-9-]+\.(js|mjs)',path) and (ROOT/path[1:]).is_file():request.fulfill(content_type='text/javascript',body=(ROOT/path[1:]).read_text('utf-8'))
  else:request.fulfill(status=404,body='No test resource')
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True);page=browser.new_page();page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
  result=page.evaluate('''async packet=>{const payload=packet.icon;
   const {createNativeApplicationIconResources}=await import('/web/native-application-icon-resources.js'),{createBrowserCursorPlatform}=await import('/web/browser-cursor-platform.js'),module={},api=await createNativeApplicationIconResources({payload,module}),icon=api.hostServices.loadIconA(module,100),image=new Image();image.src=icon.url;await image.decode();
   if(image.naturalWidth!==32||image.naturalHeight!==32)throw Error('Wrong original large icon dimensions');
   const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);const rgba=ctx.getImageData(0,0,32,32).data,alpha=Array.from({length:1024},(_,i)=>rgba[i*4+3]);if(!alpha.includes(0)||!alpha.includes(255))throw Error('Missing original icon transparency or pixels');
   const game=document.querySelector('#game'),cursor=createBrowserCursorPlatform(game).hostServices;cursor.setCursor(cursor.loadCursorA(null,32512));if(getComputedStyle(game).cursor!=='default')throw Error('Arrow cursor missing');cursor.setCursor(cursor.loadCursorA(null,32514));if(getComputedStyle(game).cursor!=='wait')throw Error('Wait cursor missing');if(getComputedStyle(document.body).cursor!=='auto')throw Error('Cursor escaped game container');api.dispose();const {createApplicationHiddenWindowCase}=await import('/tests/petz/browser-application-hidden-window-fixture.mjs');const hidden=await createApplicationHiddenWindowCase(payload,game,packet.ui);const {createNativeApplicationSplashResources}=await import('/web/native-application-splash-resources.js'),{createNativeApplicationSplashBitmap}=await import('/web/native-application-splash-bitmap.js'),{createNativeRuntimeMemory}=await import('/web/native-runtime-memory.js'),{createBrowserSurfacePlatform}=await import('/web/browser-surface-platform.js');const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),surface=createBrowserSurfacePlatform(heap),source=await createNativeApplicationSplashResources({module,payload:packet.splash,memory:heap});surface.bindWindow(game,canvas);surface.setDesktopWindow(game);const world={...surface.hostServices,...source.hostServices,...cursor,getNativeRuntimeMemory:()=>heap,getNativeApplicationSplashBitmapStackBytes:n=>new Uint8Array(n)};const loader=createNativeApplicationSplashBitmap(world),splash=[];for(const id of[501,502,503]){const bitmap=loader.load(module,id,null),info=surface.describeBitmap(bitmap);if(info.width!==406||info.height!==396||info.bitsPerPixel!==24)throw Error('Original splash geometry differs');const dc=surface.createMemoryContext(),target=surface.hostServices.createCompatibleBitmap(surface.createDisplayContext(),406,396),old=world.selectObject(dc,target);if(!loader.draw(dc,0,0,bitmap,0xcc0020))throw Error('Splash draw failed');const a=surface.bitmapPixels(bitmap),b=surface.bitmapPixels(target);if(!a.every((n,i)=>n===b[i]))throw Error('Splash pixels changed in native draw');world.selectObject(dc,old);world.deleteObject(target);world.deleteDC(dc);world.deleteObject(bitmap);splash.push(info);}if(source.diagnostics().leases!==0||heap.stackDiagnostics().frames!==0)throw Error('Splash resource or scratch leak');const {runApplicationSplashCase}=await import('/tests/petz/browser-application-splash-fixture.mjs');const splashDialog=await runApplicationSplashCase(packet.splash,packet.fonts,game);return{splashDialog,splash,hidden,width:image.naturalWidth,height:image.naturalHeight,opaque:alpha.filter(n=>n===255).length,transparent:alpha.filter(n=>n===0).length};
  }''',packet);print(result);browser.close()
if __name__=='__main__':main()
