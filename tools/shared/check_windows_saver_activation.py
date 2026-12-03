"""Exercise File > Activate Screen Saver Now twice in the packaged Windows game."""
import argparse
import ctypes
from ctypes import wintypes
import json
import mmap
import os
from pathlib import Path
import socket
import subprocess
import tempfile
import time
from urllib.request import urlopen
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

SWITCH = '--desktop-saver-activation-test'


def window_geometry(pid):
    """Return this process's visible main HWND bounds and its monitor's physical bounds."""
    user = ctypes.WinDLL('user32', use_last_error=True)
    user.SetThreadDpiAwarenessContext.argtypes = [wintypes.HANDLE]
    user.SetThreadDpiAwarenessContext(ctypes.c_void_p(-4))
    callback = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    user.EnumWindows.argtypes = [callback, wintypes.LPARAM]
    user.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
    user.GetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
    user.IsWindowVisible.argtypes = [wintypes.HWND]
    user.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
    user.MonitorFromWindow.argtypes = [wintypes.HWND, wintypes.DWORD]
    user.MonitorFromWindow.restype = wintypes.HANDLE

    class MonitorInfo(ctypes.Structure):
        _fields_ = [('size', wintypes.DWORD), ('monitor', wintypes.RECT), ('work', wintypes.RECT), ('flags', wintypes.DWORD)]

    user.GetMonitorInfoW.argtypes = [wintypes.HANDLE, ctypes.POINTER(MonitorInfo)]
    windows = []

    @callback
    def visit(hwnd, _):
        owner = wintypes.DWORD()
        user.GetWindowThreadProcessId(hwnd, ctypes.byref(owner))
        if owner.value == pid and user.IsWindowVisible(hwnd):
            title = ctypes.create_unicode_buffer(256)
            user.GetWindowTextW(hwnd, title, len(title))
            if title.value == "Petz Reframed":
                windows.append(hwnd)
        return True

    user.EnumWindows(visit, 0)
    assert len(windows) == 1, ('expected one visible Petz game window', len(windows))
    hwnd = windows[0]
    box, info = wintypes.RECT(), MonitorInfo(size=ctypes.sizeof(MonitorInfo))
    if not user.GetWindowRect(hwnd, ctypes.byref(box)) or not user.GetMonitorInfoW(user.MonitorFromWindow(hwnd, 2), ctypes.byref(info)):
        raise ctypes.WinError(ctypes.get_last_error())
    bounds = lambda r: (r.left, r.top, r.right, r.bottom)
    return hwnd, bounds(box), bounds(info.monitor)


def wait_for_game(page):
    page.evaluate("""async()=>{window.saverProbeGame=await import(document.querySelector('script[type=module][src]').src);}""")
    page.wait_for_function("""()=>{
      const s=window.saverProbeGame.applicationSession?.snapshot();
      if(s?.error)throw Error(s.error.message??s.error);
      if(s?.phase==='initializing'){
        const dialog=[...document.querySelectorAll('[data-native-dialog-id]')].findLast(
          d=>['2000','2006','2007'].includes(d.dataset.nativeDialogId)&&d.getClientRects().length);
        const button=['10002','10001'].map(id=>dialog?.querySelector('[data-native-control-id="'+id+'"]'))
          .find(b=>b&&!b.disabled&&b.getClientRects().length);
        button?.click();
      }
      return s?.phase==='playing'&&s.application.tick>1;
    }""", timeout=120000)


def verify_saver_layout(frame, showcase=True):
    selector = '[data-desktop-client] canvas:not([data-name-tags])' if showcase else 'body > canvas'
    layout = frame.evaluate("""selector=>{
      const canvas=document.querySelector(selector);
      const rect=element=>{
        const r=element.getBoundingClientRect();
        return [r.left,r.top,r.right,r.bottom];
      };
      const chrome=['[data-desktop-caption]','[data-desktop-menu]','[role=menubar]','[role=menu]',
                    '[data-petz-menu-toggle]','[data-rate-overlay]','[data-touch-bar] button',
                    '[data-native-taskbar-button]','[data-game-controls] button','[data-game-status]'];
      function visible(element){
        if(!element.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))return false;
        const [left,top,right,bottom]=rect(element);
        let x0=Math.max(0,left),y0=Math.max(0,top),x1=Math.min(innerWidth,right),y1=Math.min(innerHeight,bottom);
        for(let parent=element.parentElement;parent;parent=parent.parentElement){
          const style=getComputedStyle(parent),[l,t,r,b]=rect(parent);
          if(style.overflowX!=='visible'){x0=Math.max(x0,l);x1=Math.min(x1,r);}
          if(style.overflowY!=='visible'){y0=Math.max(y0,t);y1=Math.min(y1,b);}
        }
        return x1>x0&&y1>y0;
      }
      const host=window.frameElement;
      return {viewport:[0,0,innerWidth,innerHeight],canvas:canvas&&visible(canvas)?rect(canvas):null,
              backing:canvas?[canvas.width,canvas.height]:null,
              chrome:chrome.filter(selector=>Array.from(document.querySelectorAll(selector)).some(visible)),
              host:host?rect(host):null,parent:host?[0,0,window.parent.innerWidth,window.parent.innerHeight]:null};
    }""",selector)

    def fills(rect, viewport):
        return rect is not None and all(abs(a-b)<=1 for a,b in zip(rect,viewport))

    assert fills(layout['canvas'],layout['viewport']), ('Saver canvas does not fill its viewport',layout)
    assert layout['backing']==layout['viewport'][2:], ('Saver canvas backing size differs from its viewport',layout)
    assert not layout['chrome'], ('Game controls visible in the screen saver',layout)
    if layout['host'] is not None:
        assert fills(layout['host'],layout['parent']), ('Saver iframe does not fill the game window',layout)
    return layout


def verify_showcase(frame, subject):
    def diagnostics():
        if frame.is_detached():
            return {"frame": "dismissed before Escape"}
        return frame.evaluate("""()=>{
          const s=window.saverProbeGame?.applicationSession?.snapshot();
          return {phase:s?.phase??null,loading:s?.loading??null,error:s?.error?.stack??s?.error?.message??s?.error??null,
                  bootstrap:document.querySelector('#bootstrap-status')?.textContent,
                  alerts:[...document.querySelectorAll('[role=alert],[role=alertdialog],dialog[open]')].map(e=>e.innerText.slice(0,1000)),
                  dialogs:[...document.querySelectorAll('[data-native-dialog-id]')].filter(e=>e.getClientRects().length).map(e=>e.dataset.nativeDialogId),
                  slideShow:!!document.querySelector('body > canvas'),gameCanvas:!!document.querySelector('[data-petz-main-window] canvas')};
        }""")
    try:
        frame.evaluate("""async()=>{window.saverProbeGame=await import(document.querySelector('script[type=module][src]').src);}""")
        frame.wait_for_function("""()=>{
          const s=window.saverProbeGame.applicationSession?.snapshot();
          if(s?.error)throw Error(s.error.stack??s.error.message??s.error);
          const error=document.querySelector('#bootstrap-status[role=alert],dialog[open][role=alertdialog]');
          if(error)throw Error(error.textContent);
          return s?.phase==='playing'&&s.application.tick>=4;
        }""",timeout=75000)
        def visible_clone():
            # The Showcase uses a temporary actor ID and keeps the adopted source
            # in the away roster. Match its source ID and actual scene membership.
            for worker in frame.page.workers:
                if not worker.url.endswith('/browser-native-application-worker.js'):
                    continue
                clone = worker.evaluate("""name=>{
                  const owners=self.nativeApplicationRuntime?.owners;
                  if(!owners||owners.world.getShlGlobals().flag2b!==1)return null;
                  const {world,manager}=owners;
                  for(const actor of manager.actors.slice(0,manager.actorCount)){
                    if(!actor)continue;
                    const s=actor.execution;
                    if(!(s.field39a8&0x200)||s.field3b64!==world.global66a820)continue;
                    const bytes=s.field3696;
                    const end=bytes.indexOf(0);
                    if(new TextDecoder('windows-1252').decode(bytes.subarray(0,end<0?bytes.length:end))!==name)continue;
                    const source=s.field3e16&0xffff;
                    if(source<3000||source>=4000)continue;
                    return {source,actor:s.field3694,bounds:[s.field140,s.field144,s.field148,s.field14c]};
                  }
                  return null;
                }""",subject)
                if clone:
                    return clone
            return None

        def rendered_pet():
            deadline = time.monotonic() + 20
            while time.monotonic() < deadline:
                clone = visible_clone()
                result = frame.evaluate("""bounds=>{
                  const state=saverProbeGame.applicationSession.snapshot();
                  if(state.error)throw Error(state.error.stack??state.error.message??state.error);
                  const c=document.querySelector('[data-petz-main-window] canvas');
                  if(!bounds||!c||!c.getClientRects().length)return null;
                  const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
                  let foreground=0;
                  const colours=new Set();
                  for(let y=Math.max(0,bounds[1]);y<Math.min(c.height,bounds[3]);y++){
                    for(let x=Math.max(0,bounds[0]);x<Math.min(c.width,bounds[2]);x+=4){
                      const i=(y*c.width+x)*4;
                      if(!data[i+3]||(data[i]===data[0]&&data[i+1]===data[1]&&data[i+2]===data[2]))continue;
                      foreground++;
                      colours.add((data[i]<<16)|(data[i+1]<<8)|data[i+2]);
                    }
                  }
                  return foreground>=20&&colours.size>=4?{tick:state.application.tick,foreground,colours:colours.size}:null;
                }""",clone['bounds'] if clone else None)
                if result:
                    return {**clone,**result}
                frame.page.wait_for_timeout(150)
            raise RuntimeError(f'No visible Showcase clone for {subject}: {clone}; workers={[w.url for w in frame.page.workers]}')

        first = rendered_pet()
        frame.wait_for_function("""start=>{
          const state=saverProbeGame.applicationSession.snapshot();
          if(state.error)throw Error(state.error.stack??state.error.message??state.error);
          return state.phase==='playing'&&state.application.tick>=start+100;
        }""",arg=first['tick'],timeout=45000)
        last = rendered_pet()
        assert last['source']==first['source'] and last['tick']>=first['tick']+100, (first,last)
        print(f'Showcase rendered {subject}: {first} -> {last}', flush=True)
    except Exception as error:
        raise RuntimeError(f'Showcase failed: {diagnostics()}') from error


def verify(executable, showcase=False):
    # Older packages ignore the switch and would start a normal game on the player's port.
    with executable.open('rb') as stream, mmap.mmap(stream.fileno(), 0, access=mmap.ACCESS_READ) as binary:
        if binary.find(b"Saver activation test requires Petz and a temporary absolute WEBVIEW2_USER_DATA_FOLDER") < 0:
            raise RuntimeError('This executable predates the isolated screen saver activation test mode')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    endpoint = f'http://127.0.0.1:{port}'
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
        pet = None
        if showcase:
            from tests.petz.built_pets import build_pets
            fixture_dir = Path(os.environ.get('PETZ_TEST_PETS_DIR', directory)) / 'maleCat'
            pet = build_pets(fixture_dir, 'maleCat', reuse=True)[0]
        env = {**os.environ, 'WEBVIEW2_USER_DATA_FOLDER': directory,
               'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS': f'--remote-debugging-port={port}'}
        process = subprocess.Popen([str(executable.resolve()), SWITCH], env=env)
        try:
            deadline = time.monotonic() + 45
            while time.monotonic() < deadline:
                if process.poll() is not None:
                    raise RuntimeError(f'Packaged game exited with code {process.returncode}')
                try:
                    with urlopen(endpoint + '/json/list', timeout=1) as response:
                        if any(urlsplit(t.get('url', '')).path == '/petz/' for t in json.load(response)):
                            break
                except OSError:
                    pass
                time.sleep(0.1)
            else:
                raise RuntimeError('The isolated Petz WebView did not start')
            with sync_playwright() as pw:
                browser = pw.chromium.connect_over_cdp(endpoint, timeout=15000)
                context = browser.contexts[0]
                page = context.pages[0] if context.pages else context.wait_for_event('page', timeout=15000)
                page.wait_for_url('**/petz/', wait_until='domcontentloaded', timeout=15000)
                origin = urlsplit(page.url)
                assert origin.hostname == '127.0.0.1' and origin.port != 47551, 'Expected an isolated game origin'
                wait_for_game(page)
                subject = None
                # Ordinary gameplay may show an FPS readout. The saver must suppress it
                # even when this player preference is enabled.
                page.evaluate("()=>localStorage.setItem('petz-port.fps-overlay','true')")
                if showcase:
                    subject = pet['name']
                    page.locator('input[type=file]').set_input_files(str(pet['file']))
                    page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=20000)
                    page.reload()
                    wait_for_game(page)
                    roster = page.evaluate('async()=>saverProbeGame.applicationSession.runtime.cheatOptions.snapshot()')
                    assert any(row['name'] == subject for row in roster['pets'] + roster['awayPets']), 'Authored pet missing from parent roster'
                    page.evaluate('()=>saverProbeGame.applicationSession.savePets()')
                    settings = page.evaluate(r"""()=>{
                      const ns='petz-native.application.v1';
                      const checkpoint=JSON.parse(localStorage.getItem(ns+':world-checkpoint.v1')??'{"entries":[]}');
                      const key=ns+':80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00';
                      const row=JSON.parse(new Map(checkpoint.entries).get(key)??localStorage.getItem(key)??'{"values":[]}').values;
                      const get=name=>row.find(r=>r.name===name)?.bytes[0]??null;
                      return {override:localStorage.getItem('petz-native.desktop.screensaver.v1'),
                              mode:get('SSV MODE'),adopted:get('SSV NUM ADOPTED')};
                    }""")
                    print('Saved Showcase settings:', settings, flush=True)
                    assert settings['override'] is None and settings['mode'] in (0,None) and settings['adopted']==1, settings
                else:
                    page.evaluate("""()=>localStorage.setItem('petz-native.desktop.screensaver.v1',JSON.stringify({mode:1,delay:20}))""")
                normal = window_geometry(process.pid)
                assert normal[1] != normal[2], normal
                for attempt in (1, 2):
                    page.locator('[role="menubar"] button[data-ui-control="menu.file"]:visible').click(timeout=15000)
                    page.locator('button[data-ui-command="20001"]:visible').click(timeout=15000)
                    host = page.locator('iframe[data-petz-screen-saver]')
                    host.wait_for(state='visible', timeout=15000)
                    frame = host.element_handle().content_frame()
                    assert frame is not None
                    frame.wait_for_url('**/petz/?screensaver=1', timeout=15000)
                    if showcase:
                        verify_showcase(frame, subject)
                    else:
                        frame.wait_for_function("""()=>{
                          const canvas=document.querySelector('body > canvas');
                          if(!canvas||canvas.width!==innerWidth||canvas.height!==innerHeight)return false;
                          const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
                          for(let i=0;i<data.length;i+=16)if(data[i+3]&&Math.max(data[i],data[i+1],data[i+2])>64)return true;
                          return false;
                        }""", timeout=25000)
                    verify_saver_layout(frame,showcase)
                    hwnd, active, monitor = window_geometry(process.pid)
                    assert hwnd == normal[0] and active == monitor, (attempt, active, monitor)
                    frame.evaluate('()=>focus()')
                    page.keyboard.press('Escape')
                    host.wait_for(state='detached', timeout=15000)
                    page.wait_for_function('()=>outerHeight<screen.height||outerWidth<screen.width', timeout=10000)
                    assert window_geometry(process.pid)[:2] == normal[:2]
                    tick = page.evaluate('()=>saverProbeGame.applicationSession.snapshot().application.tick')
                    page.wait_for_function('t=>saverProbeGame.applicationSession.snapshot().application.tick>t', arg=tick, timeout=15000)
                print('Activate Screen Saver Now opened two full-screen ' + ('Showcase sessions with the adopted pet' if showcase else 'slideshows') + ', dismissed each with Escape, '
                      'restored the original game HWND, and resumed gameplay.')
        finally:
            if process.poll() is None:
                process.terminate()
            process.wait(timeout=10)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('executable', type=Path)
    parser.add_argument('--showcase', action='store_true', help='import an authored pet and exercise the default Showcase mode')
    args = parser.parse_args()
    verify(args.executable, args.showcase)
