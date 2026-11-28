"""Deployment controls in the served entry and in real browser window and menu DOM.

The served configuration hides the Petz 5 import (toolbar.import_pet), the Web menu, Options > Hosts Options..., the
menu bar's download icon (menu.back_up_now) and the minimize command, and disables Run (toolbar.start), the Help menu,
General Options..., File > Exit (command.20003), the save icon (menu.save_now), File > Local Files..., the close
command and the restore button of a minimized window; it also asks the page to start by itself (skipPregame).
- The page shows Run disabled and does not start: its session stays idle and nothing asks for the game.
- A main window made with the page's own window and menu modules under that configuration refuses the commands of
  hidden or disabled menus and rows, also as accelerators, and the minimize and close system commands, while an
  allowed row, maximize and restore still reach it. It draws no caption control (the page shows no caption strip);
  minimized by the game, it shows its restore button greyed.
- Its menu bar has no Web, a disabled Help, no download icon and a greyed save icon. Options: General Options...
  disabled, Sound Options..., no Hosts Options.... File: Local Files... cannot be opened, so Select Skinz... and
  Import From are in it (Petz 3... and Petz 4..., not the hidden Petz 5...); the save icon cannot be used, so Save
  Petz is in it and asks the page to save; Back Up... stays (menu.back_up_now alone leaves it); Exit is disabled.
- The same menus without restrictions: both icons, and the save icon asks the page to save; File has Local Files...
  in Select Skinz...'s place and neither Import From nor Save Petz; Options lists Hosts Options....
- A runtime configuration the server cannot give leaves the bootstrap error with its diagnostics link, and no button."""
import threading
from playwright.sync_api import sync_playwright, expect
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.test_server import TestStore

# Run shows once the page has loaded its modules (about 1,260): 9-10 s on a busy machine, over a minute when it is also
# short of memory.
LOAD = 180000
CONFIG = {'hidden': ['toolbar.import_pet', 'menu.web', 'menu.options.hosts_options', 'menu.back_up_now', 'window.minimize'],
          'disabled': ['toolbar.start', 'menu.help', 'menu.options.general_options', 'command.20003', 'menu.save_now',
                       'menu.file.local_files', 'window.close', 'window.restore_minimized'],
          'skipPregame': True}
# A main window under the served configuration (inside data-check=served) and the same menus with none (data-check=open),
# made with the page's own modules. The menus follow the original's File (Import From, Select Skinz..., Exit), Options,
# Web and Help; what a row or an icon asks of the page (playerFiles, Local Files, an Options window) is only recorded.
WINDOW = r'''async()=>{
 const {createNativeRuntimeMemory}=await import('/shared/native-runtime-memory.js');
 const {createBrowserWindowPlatform}=await import('/petz/browser-window-platform.js');
 const {createBrowserMessagePlatform}=await import('/petz/browser-message-platform.js');
 const {createBrowserApplicationWindowPlatform}=await import('/petz/browser-application-window-platform.js');
 const {createBrowserApplicationMenuPlatform}=await import('/shared/browser-application-menu-platform.js');
 const {createNativeApplicationHiddenWindow,NATIVE_APPLICATION_WINDOW_CLASS}=await import('/petz/native-application-hidden-window.js');
 const {createNativeApplicationStorage}=await import('/petz/native-application-construction.js');
 const {guardUiCommands}=await import('/shared/ui-availability.js');
 const config=await(await fetch('/api/runtime-config')).json(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const box=name=>{const e=document.createElement('div');e.dataset.check=name;Object.assign(e.style,{position:'relative',height:'420px'});document.body.append(e);return e;};
 const container=box('served'),openBar=box('open').appendChild(document.createElement('div'));
 const message=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),windowPlatform=createBrowserWindowPlatform(heap),show=windowPlatform.hostServices;
 const root={},file={},importFrom={},options={},web={},help={},module={},shell={field518:module},calls=[];
 const trees=new Map([[root,[{text:'&File',children:file,flags:0},{text:'&Options',children:options,flags:0},{text:'&Web',children:web,flags:0},{text:'&Help',children:help,flags:0}]],[file,[{text:'&Import From',children:importFrom,flags:0},{text:'Select &Skinz...',id:20114,flags:0},{text:'E&xit',id:20003,flags:0}]],[importFrom,[{text:'&Petz 3...',id:20039,flags:0}]],[options,[{text:'General Options...',id:20010,flags:0}]],[web,[{text:'Website',id:20048,flags:0}]],[help,[{text:'&Help...',id:20020,flags:0}]]]);
 const resources={menuItems:h=>trees.get(h)},asked=window.checkAsked=[],ask=name=>()=>{asked.push(name);};
 const parts={importPet:ask('import-pet'),playerFiles:kind=>{asked.push(kind);},optionsPanels:{sound:ask('sound'),hosts:ask('hosts'),localFiles:ask('local-files')}};
 let platform;
 const menus=createBrowserApplicationMenuPlatform(resources,{uiConfiguration:config,sendMessage:(...args)=>platform.sendMessage(...args),...parts});
 platform=createBrowserApplicationWindowPlatform(heap,{uiConfiguration:config,container,windowPlatform,messagePlatform:message,menuPlatform:menus,viewport:()=>({left:0,top:0,right:800,bottom:420}),resolveProcedure:()=>guardUiCommands((...args)=>{calls.push(args);return args[1]===36||args[1]===0x111?0:platform.hostServices.defWindowProcA(...args);},menus,config)});
 const app=createNativeApplicationStorage(heap.registerStaticStorage(new Uint8Array(0x48)));
 createNativeApplicationHiddenWindow({...platform.hostServices,getShlGlobals:()=>shell,loadIconA:()=>null,loadCursorA:()=>null}).initialize(app);
 const h=platform.hostServices.createWindowExA(0,NATIVE_APPLICATION_WINDOW_CLASS,'Petz',0x02cf0000,0,0,500,400,null,root,module,null);
 show.nativeAreaShowWindow(h,5);const caption=container.querySelectorAll('[data-ui-control^="window."]').length;
 // Exit (also as its accelerator), General Options..., Website (Web hidden), Help... (Help disabled), Petz 3...; minimize, close.
 const sent=calls.length;
 for(const id of[20003,0x10000+20003,20010,20048,20020,20039])platform.sendMessage(h,0x111,id,0);
 for(const command of[0xf020,0xf060])platform.sendMessage(h,0x112,command,0);
 const kept=platform.hostServices.isWindow(h)&&!show.isIconic(h);
 platform.sendMessage(h,0x112,0xf030,0);const zoomed=show.isZoomed(h);platform.sendMessage(h,0x112,0xf120,0);
 const reached=calls.slice(sent).filter(c=>c[1]===0x111||c[1]===0x112).map(c=>[c[1],c[2]]);
 // The game minimizing its window shows the restore button; restoring the window hides it.
 const restore=()=>{const b=container.querySelector('[data-native-taskbar-button]');return b&&{control:b.dataset.uiControl,shown:!b.hidden&&b.getClientRects().length>0,disabled:b.disabled};};
 show.nativeAreaShowWindow(h,6);const minimized={iconic:show.isIconic(h),restore:restore()};
 show.nativeAreaShowWindow(h,9);const restored={iconic:show.isIconic(h),restore:restore()};
 createBrowserApplicationMenuPlatform(resources,{sendMessage:()=>0,...parts}).attachMenu(root,openBar,0x7fff,{main:true});
 return{caption,reached,kept,zoomed,unzoomed:!show.isZoomed(h),minimized,restored};
}'''


def main():
    base = handler_for(TestStore(), runtime_config=CONFIG)
    class Handler(base):
        def log_message(self, *args): pass
    with PetzHTTPServer(('127.0.0.1', 0), Handler) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel='msedge', headless=True)
                try:
                    page = browser.new_page()
                    requests, errors = [], []
                    page.on('request', lambda request: requests.append(request.url))
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    origin = f'http://127.0.0.1:{server.server_port}'
                    page.goto(origin + '/petz/')
                    expect(page.get_by_role('button', name='Run', exact=True)).to_be_disabled(timeout=LOAD)
                    session = page.evaluate("async()=>(await import('/petz/app.js')).applicationSession.snapshot()")
                    assert session['phase'] == 'idle' and session['loading'] is None and session['application'] is None, session
                    expect(page.locator('h1')).to_have_count(0)
                    expect(page.get_by_role('button', name='Import pet')).to_have_count(0)
                    assert not any('/api/native-application' in url for url in requests), requests
                    window = page.evaluate(WINDOW)
                    restore = {'control': 'window.restore_minimized', 'disabled': True}
                    assert window == {'caption': 0, 'reached': [[0x111, 20039], [0x112, 0xf030], [0x112, 0xf120]], 'kept': True, 'zoomed': True,
                                      'unzoomed': True, 'minimized': {'iconic': True, 'restore': {**restore, 'shown': True}},
                                      'restored': {'iconic': False, 'restore': {**restore, 'shown': False}}}, window
                    served, unrestricted = page.locator('[data-check="served"]'), page.locator('[data-check="open"]')
                    key = lambda scope, name: scope.locator(f'[data-ui-control="{name}"]')
                    command = lambda scope, id: scope.locator(f'[data-ui-command="{id}"]')
                    port = lambda scope, kind: scope.locator(f'[data-port-command="{kind}"]')
                    asked = lambda: page.evaluate('()=>checkAsked')
                    # The served menu bar: no Web, Help greyed, no download icon, the save icon greyed.
                    expect(key(served, 'menu.web')).to_have_count(0)
                    expect(key(served, 'menu.help')).to_be_disabled()
                    expect(key(served, 'menu.back_up_now')).to_have_count(0)
                    expect(key(served, 'menu.save_now')).to_be_visible()
                    expect(key(served, 'menu.save_now')).to_be_disabled()
                    key(served, 'menu.options').click()
                    expect(command(served, 20010)).to_be_disabled()
                    expect(port(served, 'sound-options')).to_be_enabled()
                    expect(port(served, 'hosts-options')).to_have_count(0)
                    # File: Local Files... (61403) cannot be opened, so Select Skinz... (20114) and Import From are in it;
                    # the save icon cannot be used, so Save Petz (61402) is in it and saves. Back Up... (61400), Exit.
                    key(served, 'menu.file').click()
                    expect(command(served, 61403)).to_be_disabled()
                    expect(command(served, 20114)).to_be_enabled()
                    expect(command(served, 20003)).to_be_disabled()
                    expect(command(served, 61400)).to_be_enabled()
                    expect(command(served, 61402)).to_be_enabled()
                    command(served, 61402).click()
                    assert asked() == ['save'], asked()
                    # toolbar.import_pet hides Import From's Petz 5... (61100); Petz 3... and Petz 4... (61101) stay.
                    key(served, 'menu.file').click()
                    key(served, 'menu.file.import_from').click()
                    expect(command(served, 20039)).to_be_visible()
                    expect(command(served, 61101)).to_be_visible()
                    expect(port(served, 'import-pet')).to_have_count(0)
                    # Without restrictions: both icons; Local Files... replaces Select Skinz... and Import From, the save
                    # icon replaces Save Petz; Hosts Options... is in Options.
                    expect(key(unrestricted, 'menu.back_up_now')).to_be_visible()
                    expect(key(unrestricted, 'menu.back_up_now')).to_be_enabled()
                    key(unrestricted, 'menu.file').click()
                    expect(command(unrestricted, 61403)).to_be_enabled()
                    for gone in (command(unrestricted, 20114), key(unrestricted, 'menu.file.import_from'), command(unrestricted, 61402)):
                        expect(gone).to_have_count(0)
                    expect(command(unrestricted, 61400)).to_be_enabled()
                    key(unrestricted, 'menu.options').click()
                    expect(port(unrestricted, 'hosts-options')).to_be_enabled()
                    key(unrestricted, 'menu.save_now').click()
                    assert asked() == ['save', 'save-now'], asked()
                    assert not errors, errors
                    page.route('**/api/runtime-config', lambda route: route.fulfill(status=503, body='unavailable'))
                    page.goto(origin + '/petz/')
                    status = page.get_by_role('alert')
                    expect(status).to_have_text('The game could not load. Check the server configuration and reload. Cannot load deployment settings. Browser diagnostics', timeout=LOAD)
                    expect(status.get_by_role('link', name='Browser diagnostics')).to_have_attribute('href', '/petz/diagnostics.html')
                    expect(page.get_by_role('button')).to_have_count(0)
                    print('PASS: Run disabled without a start, command and system command guard, restore button, menu bar, '
                          'Options, File and icons under the served settings and without any, fail-closed entry')
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()

if __name__ == '__main__':
    main()
