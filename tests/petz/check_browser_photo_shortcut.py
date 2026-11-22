"""Real DOM photo shortcut routing; synthetic template, no assets/server/full game."""
import re
import struct
from pathlib import Path
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard

ROOT = Path(__file__).parents[2]
ORIGIN = 'http://127.0.0.1:49338'
SETUP = r"""async raw=>{
 const {createNativeRuntimeMemory}=await import('/shared/native-runtime-memory.js'),{createBrowserMessagePlatform}=await import('/petz/browser-message-platform.js'),{createBrowserSurfacePlatform}=await import('/petz/browser-surface-platform.js'),{createBrowserWindowPlatform}=await import('/petz/browser-window-platform.js'),{createBrowserIntroDialogPlatform}=await import('/petz/browser-intro-dialog-platform.js'),{createBrowserPhotoFormatSettings,createBrowserPhotoFormatExtension}=await import('/petz/browser-photo-format-settings.js'),{createBrowserKeybindSettings,BROWSER_KEYBIND_DEFAULTS}=await import('/petz/browser-keybind-settings.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),messages=createBrowserMessagePlatform(heap,{getCursorPosition:()=>({x:0,y:0})}),surface=createBrowserSurfacePlatform(heap),windows=createBrowserWindowPlatform(heap),resource=Uint8Array.from(raw),keybinds=createBrowserKeybindSettings(),photoFormat=createBrowserPhotoFormatSettings(),commands=[],captures=[];
 let api,hold=false,release=null;
 const procedure=(h,m,wp)=>m===0x110?1:0;
 const procedureAsync=async(h,m,wp)=>{if(m!==0x111)return procedure(h,m,wp);commands.push(wp&65535);if([0x41c,0x41d,0x41e].includes(wp&65535)){captures.push(wp&65535);if(hold)await new Promise(resolve=>{release=resolve;});}return 1;};
 const controls=[{id:0x41c,title:'Take Another Photo',type:1,x:15},{id:0x41d,title:'Take Other Petz Photo',type:0,x:130},{id:0x41e,title:'Take All Petz Photo',type:0,x:245}].map(c=>({...c,style:0x50010000|c.type,exStyle:0,y:110,width:105,height:20,className:{ordinal:128}}));
 controls.push({id:0x41f,title:'Background',style:0x50010003,exStyle:0,x:15,y:143,width:70,height:16,className:{ordinal:128}});
 const extension=createBrowserPhotoFormatExtension({photoFormat,keybinds,i18n:{t:k=>k}});
 api=createBrowserIntroDialogPlatform(heap,{container:document.querySelector('#workspace'),resourceServices:{findResource:()=>resource,loadResource:()=>resource,lockResource:()=>resource,freeResource:()=>true},messagePlatform:messages,surface,windowPlatform:windows,viewport:()=>({left:0,top:0,right:1024,bottom:768}),resolveProcedure:()=>({procedure,procedureAsync}),fallback:{...surface.hostServices,...windows.hostServices},templateOverride:({template})=>({...template,controls}),extension:({doc,units})=>extension(doc,{units})});
 const hwnd=api.hostServices.createDialogParamA({},135,null,{},0);
 window.photoCase={captures,commands,remap:()=>keybinds.apply({...BROWSER_KEYBIND_DEFAULTS,photo:'KeyP'}),mode:id=>api.hostServices.sendMessageA(hwnd,0x401,id,0),defaultId:()=>api.hostServices.sendMessageA(hwnd,0x400,0,0),hold:()=>{hold=true;},release:()=>{hold=false;release?.();release=null;},pending:()=>release!==null,state:()=>({background:api.hostServices.isDlgButtonChecked(hwnd,0x41f),toys:photoFormat.toys,transparent:photoFormat.transparent,dialogs:api.diagnostics().dialogs}),dispose:()=>{api.hostServices.destroyWindow(hwnd);messages.dispose();}};
}"""

def main():
    # A valid empty standard DLGTEMPLATE. The focused adapter fixture supplies controls.
    raw = struct.pack('<IIHhhhh', 0x90C80800, 0, 0, 0, 0, 370, 185) + b'\0\0' * 3
    def route(request):
        path = request.request.url.removeprefix(ORIGIN).split('?', 1)[0]
        if path == '/':
            request.fulfill(content_type='text/html', body='<div id="workspace" style="position:relative;width:1024px;height:768px"></div><input id="outside">')
        elif re.fullmatch(r'/(?:vendor|petz|shared)/[a-z0-9-]+\.js', path) and (ROOT / 'web' / path[1:]).is_file():
            request.fulfill(content_type='text/javascript', body=(ROOT / 'web' / path[1:]).read_text('utf-8'))
        elif path == '/content/ui-en.json':
            request.fulfill(content_type='application/json', body=(ROOT / 'web' / path[1:]).read_text('utf-8'))
        else:
            request.fulfill(status=404, body='No resource')
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='msedge', headless=True)
        try:
            page = browser.new_page(viewport={'width':1100,'height':850})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.route(ORIGIN + '/**', route)
            page.goto(ORIGIN)
            page.evaluate(SETUP, list(raw))
            background = page.locator('[data-native-control-id="1055"]')
            toys = page.locator('[data-photo-control="toys"] input')
            transparent = page.locator('[data-photo-control="transparent"] input')
            baseline = page.evaluate('photoCase.state()')
            count = 0
            for target in [background, toys, transparent, page.locator('[data-native-control-id="1053"]')]:
                target.focus()
                for _ in range(8):
                    page.keyboard.press('Space')
                    count += 1
                    page.wait_for_function('(n)=>photoCase.captures.length===n', arg=count)
                assert page.evaluate('photoCase.state()') == baseline
            assert page.evaluate('photoCase.captures.every(id=>id===0x41c)')
            page.evaluate('photoCase.mode(0x41d)')
            assert page.evaluate('photoCase.defaultId()') == 0x534b041d
            toys.focus()
            page.keyboard.press('Space')
            count += 1
            page.wait_for_function('(n)=>photoCase.captures.length===n', arg=count)
            assert page.evaluate('photoCase.captures.at(-1)') == 0x41d
            # Holding Space sends repeated keydowns, but only its fresh down captures.
            page.keyboard.down('Space')
            count += 1
            page.keyboard.down('Space')
            page.keyboard.up('Space')
            page.wait_for_function('(n)=>photoCase.captures.length===n', arg=count)
            page.evaluate('photoCase.hold()')
            page.keyboard.press('Space')
            count += 1
            page.wait_for_function('photoCase.pending()')
            for _ in range(5):
                page.keyboard.press('Space')
            assert page.evaluate('photoCase.captures.length') == count
            assert page.evaluate('photoCase.state()') == baseline
            page.evaluate('photoCase.release()')
            page.evaluate('photoCase.remap()')
            page.keyboard.press('p')
            count += 1
            page.wait_for_function('(n)=>photoCase.captures.length===n', arg=count)
            page.keyboard.press('Space')
            assert not toys.is_checked(), 'Unbound Space keeps ordinary checkbox activation'
            assert page.evaluate('photoCase.captures.length') == count
            page.locator('#outside').focus()
            page.keyboard.type('p p')
            assert page.locator('#outside').input_value() == 'p p'
            assert page.evaluate('photoCase.captures.length') == count
            assert not errors, errors
            page.evaluate('photoCase.dispose()')
            print('Photo shortcut DOM: repeated captures, current mode, checkbox isolation, held/busy keys, remapping and outside typing passed.')
        finally:
            browser.close()

if __name__ == '__main__':
    main()

