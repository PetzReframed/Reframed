"""Real browser tasks drive the native shell timer; this is not game startup."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT = Path(__file__).parents[2]
ORIGIN = 'http://127.0.0.1:49319'


def main():
    def route(request):
        path = request.request.url.removeprefix(ORIGIN).split('?', 1)[0]
        if path == '/':
            request.fulfill(content_type='text/html', body='<main>Native timer test</main>')
        elif re.fullmatch(r'/(?:vendor|petz|shared)/[a-z0-9-]+\.js', path) and (ROOT / 'web' / path[1:]).is_file():
            request.fulfill(content_type='text/javascript', body=(ROOT / 'web' / path[1:]).read_text('utf-8'))
        else:
            request.fulfill(status=404, body='No test resource')

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='msedge', headless=True)
        page = browser.new_page()
        page.route(ORIGIN + '/**', route)
        page.goto(ORIGIN)
        result = page.evaluate("""async()=>{
          const {createBrowserMessagePlatform}=await import('/petz/browser-message-platform.js');
          const {createNativeRuntimeMemory}=await import('/shared/native-runtime-memory.js');
          const {createNativeShellTimer}=await import('/petz/native-shell-timer.js');
          const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
          const platform=createBrowserMessagePlatform(memory,{getCursorPosition:()=>({x:0,y:0})});
          const shell={flag29:0,flag3e6:0,flagb:1},options={field34:0,flag29:0};
          const app={flag11:0,field4:0,field24:0,field0:[]},events=[];let delivered=0,updates=0;
          const world={...platform.hostServices,getShlGlobals:()=>shell,getPetLifecycleGlobals:()=>options,
            getNativeTimerMessageScratch:()=>new Uint8Array(28),updateNativeApplication402f30:()=>updates++};
          const timer=createNativeShellTimer(world);
          await new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error('Native browser timer did not finish')),5000);
            shell.field544=platform.createWindow(message=>{
              if(message.message!==0x113||message.wParam!==1003)throw Error('Wrong timer message');
              const count=++delivered;events.push('timer'+count);
              if(count===3){shell.flagb=0;timer.stop();}
              timer.dispatch(app);
              queueMicrotask(()=>{events.push('microtask'+count);if(count===3){clearTimeout(timeout);resolve();}});
            });
            timer.start();
          });
          const beforeDispose=platform.diagnostics();platform.dispose();
          return {events,delivered,updates,beforeDispose,afterDispose:platform.diagnostics(),stack:memory.stackDiagnostics()};
        }""")
        assert result['events'] == ['timer1', 'microtask1', 'timer2', 'microtask2', 'timer3', 'microtask3'], result
        assert result['delivered'] == result['updates'] == 3, result
        assert result['beforeDispose'] == dict(windows=1, timers=0, queued=0, scheduled=False, faulted=False), result
        assert result['afterDispose'] == dict(windows=0, timers=0, queued=0, scheduled=False, faulted=False), result
        assert result['stack'] == dict(frames=0, bytes=0), result
        browser.close()
        print('Browser messages: native50ms registration and asynchronous fast-mode delivery passed in Edge; timers and queue released.')


if __name__ == '__main__':
    main()
