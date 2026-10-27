"""Deployment controls in the served entry and real browser window/menu DOM."""
import threading
from playwright.sync_api import sync_playwright, expect
from petz.server import handler_for, PetzHTTPServer
from tests.test_server import TestStore


def main():
    config = {'hidden': ['toolbar.import_pet', 'menu.web', 'window.minimize'],
              'disabled': ['toolbar.start', 'menu.options', 'window.close', 'command.20003']}
    base = handler_for(TestStore(), runtime_config=config)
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
                    page.goto(origin)
                    expect(page.get_by_role('button', name='Run', exact=True)).to_be_disabled()
                    expect(page.locator('h1')).to_have_count(0)
                    expect(page.get_by_role('button', name='Import pet')).to_have_count(0)
                    assert not any('/api/native-application' in url for url in requests)
                    await_result = page.evaluate('''async()=>{
                      const {createNativeRuntimeMemory}=await import('/native-runtime-memory.js');
                      const {createBrowserWindowPlatform}=await import('/browser-window-platform.js');
                      const {createBrowserMessagePlatform}=await import('/browser-message-platform.js');
                      const {createBrowserApplicationWindowPlatform}=await import('/browser-application-window-platform.js');
                      const {createBrowserApplicationMenuPlatform}=await import('/browser-application-menu-platform.js');
                      const {createNativeApplicationHiddenWindow,NATIVE_APPLICATION_WINDOW_CLASS}=await import('/native-application-hidden-window.js');
                      const {createNativeApplicationStorage}=await import('/native-application-construction.js');
                      const {guardUiCommands}=await import('/ui-availability.js');
                      const config=await(await fetch('/api/runtime-config')).json(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
                      const container=document.createElement('div');container.style.height='600px';document.body.append(container);
                      const message=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),windowPlatform=createBrowserWindowPlatform(heap);
                      const root={},file={},options={},web={},module={},shell={field518:module},calls=[];
                      const importFrom={},trees=new Map([[root,[{text:'&File',children:file,flags:0},{text:'&Options',children:options,flags:0},{text:'&Web',children:web,flags:0}]],[file,[{text:'&Import From',children:importFrom,flags:0},{text:'E&xit',id:20003,flags:0}]],[importFrom,[{text:'&Petz 3...',id:20039,flags:0}]],[options,[{text:'General Options...',id:20010,flags:0}]],[web,[{text:'Website',id:20048,flags:0}]]]);
                      let platform;
                      const menus=createBrowserApplicationMenuPlatform({menuItems:h=>trees.get(h)},{uiConfiguration:config,importPet:()=>{},sendMessage:(...args)=>platform.sendMessage(...args)});
                      platform=createBrowserApplicationWindowPlatform(heap,{uiConfiguration:config,container,windowPlatform,messagePlatform:message,menuPlatform:menus,viewport:()=>({left:0,top:0,right:800,bottom:600}),resolveProcedure:()=>guardUiCommands((...args)=>{calls.push(args);return args[1]===36?0:platform.hostServices.defWindowProcA(...args);},menus,config)});
                      const app=createNativeApplicationStorage(heap.registerStaticStorage(new Uint8Array(0x48)));
                      createNativeApplicationHiddenWindow({...platform.hostServices,getShlGlobals:()=>shell,loadIconA:()=>null,loadCursorA:()=>null}).initialize(app);
                      const h=platform.hostServices.createWindowExA(0,NATIVE_APPLICATION_WINDOW_CLASS,'Petz',0x02cf0000,0,0,500,400,null,root,module,null);
                      windowPlatform.hostServices.nativeAreaShowWindow(h,5);
                      const count=calls.length;
                      for(const id of[20003,0x10000+20003,20010,20048])platform.sendMessage(h,0x111,id,0);
                      platform.sendMessage(h,0x112,0xf060,0);
                      return {blocked:calls.length===count};
                    }''')
                    assert await_result['blocked']
                    expect(page.locator('[data-ui-control="menu.web"]')).to_have_count(0)
                    expect(page.locator('[data-ui-control="menu.options"]')).to_be_disabled()
                    expect(page.locator('[data-ui-control="window.minimize"]')).to_be_hidden()
                    expect(page.locator('[data-ui-control="window.close"]')).to_be_disabled()
                    expect(page.locator('[data-ui-control="window.maximize"]')).to_be_enabled()
                    page.locator('[data-ui-control="menu.file"]').click()
                    expect(page.locator('[data-ui-command="20003"]')).to_be_visible()
                    expect(page.locator('[data-ui-command="20003"]')).to_be_disabled()
                    # toolbar.import_pet still hides the import, now File > Import From > Petz 5 Pet.
                    page.locator('[data-ui-control="menu.file.import_from"]').click()
                    expect(page.locator('[data-ui-command="20039"]')).to_be_visible()
                    expect(page.locator('[data-port-command="import-pet"]')).to_have_count(0)
                    assert not errors, errors
                    page.route('**/api/runtime-config', lambda route: route.fulfill(status=503, body='unavailable'))
                    page.goto(origin)
                    expect(page.locator('body')).to_have_text('The game could not load. Check the server configuration and reload.')
                    expect(page.get_by_role('button')).to_have_count(0)
                    print('PASS: served configuration, Run overlay, import alias, toolbar, menus, window buttons, shortcuts and fail-closed entry')
                finally:
                    browser.close()
        finally:
            server.shutdown()
            thread.join()

if __name__ == '__main__':
    main()
