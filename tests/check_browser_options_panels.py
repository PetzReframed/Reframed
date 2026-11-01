"""Use the production Options menu and real controls in an isolated browser.

Checks Sound Options against live native preferences and actual master/category gains,
General Options synchronization, unsupported Windows startup checkbox, and
Debug pause/one native tick/resume. Clipboard permission is deliberately absent
to exercise the visible manual-copy fallback without changing the OS clipboard.
Reset has a separate public acceptance check; this test never touches the
user's browser profile or original game files.
"""
import argparse
import json
from pathlib import Path
import threading
import time

from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start,menu,open_general,control,checked,DIALOG
from tests.native_application_context import native,application_worker

ROOT=Path(__file__).parents[1]
SOUND="""R=>{const {world,heap,soundOutput}=R.owners,s=world.getShlGlobals();return{settings:R.soundOptions.snapshot(),gain:soundOutput.context.destination.gain.value,channels:Object.fromEntries(['pets','effects','ambience','music','interface','miniGames'].map(id=>[id,soundOutput.destinationFor(id).gain.value])),flags:[0x3ec,0x3ed,0x3ee].map(o=>heap.bytes(s,o,1)[0]),runtime:R.snapshot()};}"""
CHANNELS=[('pets','petsVolume','Pets volume',11),('effects','effectsVolume','Toys and effects volume',22),('ambience','ambienceVolume','Ambience volume',33),('music','musicVolume','Music volume',44),('interface','interfaceVolume','Interface volume',55),('miniGames','miniGamesVolume','Mini-games volume',66)]
DEBUG='R=>R.debugOptions.status()'
PORT=DIALOG+' [data-port-general-options]'


def run(browser,origin,runtime):
    context=browser.new_context(viewport={'width':1200,'height':900})
    # An ordinary browser capability restriction, not a native/game-state hook.
    context.add_init_script("Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});")
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and not msg.location.get('url','').endswith('/favicon.ico') else None)
        assert ('worker' if application_worker(page) else 'main')==runtime
        result={'runtime':runtime,'initial':native(page,SOUND)}

        def panel(kind):
            menu(page,'^'+kind.title()+' Options')
            node=page.locator(f'[data-browser-options="{kind}"]')
            node.wait_for(state='visible',timeout=60000)
            poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'",kind)
            return node

        def settled(kind):
            poll("kind=>document.querySelector(`[data-browser-options=${kind}] [role=dialog]`)?.getAttribute('aria-busy')==='false'",kind)
            assert page.locator(f'[data-browser-options="{kind}"] [role=alert]').inner_text()==''

        def close(node):
            node.get_by_role('button',name='Close',exact=True).click();node.wait_for(state='detached')

        sound=panel('sound')
        assert sound.get_by_role('slider').count()==7
        for _,key,label,_ in CHANNELS:
            assert sound.get_by_label(label,exact=True).input_value()=='100' and result['initial']['settings'][key]==100
        # Editing a category and cancelling must neither persist nor change output.
        sound.get_by_label('Mini-games volume',exact=True).press('Home')
        sound.get_by_role('button',name='Cancel',exact=True).click();sound.wait_for(state='detached')
        assert native(page,SOUND)['settings']==result['initial']['settings']
        sound=panel('sound');assert sound.get_by_label('Mini-games volume',exact=True).input_value()=='100'
        volume=sound.get_by_label('Master volume',exact=True);volume.focus();volume.press('Home')
        for _ in range(37):volume.press('ArrowRight')
        assert volume.input_value()=='37'
        levels={}
        for _,key,label,value in CHANNELS:
            slider=sound.get_by_label(label,exact=True);slider.press('Home')
            for _ in range(value):slider.press('ArrowRight')
            assert slider.input_value()==str(value);levels[key]=value
            assert slider.locator('..').locator('output').inner_text()==f'{value}%'
        sound.get_by_label('Mute',exact=True).check()
        for label in ['Sound effects','Area sounds','Only sound when active']:sound.get_by_label(label,exact=True).uncheck()
        sound.get_by_role('button',name='Apply',exact=True).click();settled('sound')
        applied=native(page,SOUND);result['soundApplied']=applied
        assert applied['settings']=={'volume':37,**levels,'muted':True,'soundEffects':False,'areaSounds':False,'onlyWhenActive':False},applied
        assert applied['gain']==0 and applied['flags']==[0,0,0],applied
        for id,_,_,value in CHANNELS:assert abs(applied['channels'][id]-value/100)<1e-6,applied
        sound_image=ROOT/f'local/options-panels-{runtime}-sound.png';page.screenshot(path=str(sound_image));result['soundScreenshot']=str(sound_image)
        close(sound)

        open_general(page)
        assert not checked(page,0x3f8) and not checked(page,0x401) and not checked(page,0x403)
        startup=control(page,1023)
        assert startup.is_disabled() and not checked(page,1023)
        result['windowsStartup']={'disabled':startup.is_disabled(),'checked':checked(page,1023)}
        control(page,0x3f8).click();control(page,0x401).click();control(page,1).click()
        page.locator(DIALOG).wait_for(state='detached',timeout=60000)
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+10)
        sound=panel('sound')
        assert sound.get_by_label('Sound effects',exact=True).is_checked() and sound.get_by_label('Area sounds',exact=True).is_checked()
        assert not sound.get_by_label('Only sound when active',exact=True).is_checked()
        assert sound.get_by_label('Master volume',exact=True).input_value()=='37' and sound.get_by_label('Mute',exact=True).is_checked()
        for _,_,label,value in CHANNELS:assert sound.get_by_label(label,exact=True).input_value()==str(value)
        sound.get_by_label('Mute',exact=True).uncheck();sound.get_by_role('button',name='Apply',exact=True).click();settled('sound')
        changed=native(page,SOUND);result['afterGeneral']=changed
        assert changed['settings']=={'volume':37,**levels,'muted':False,'soundEffects':True,'areaSounds':True,'onlyWhenActive':False},changed
        assert abs(changed['gain']-.37)<1e-6 and changed['flags']==[1,1,0],changed
        close(sound)

        debug=panel('debug');debug.get_by_role('button',name='Pause',exact=True).click();settled('debug')
        paused=native(page,DEBUG);assert paused['paused'] and paused['canStep'] and not paused['running'],paused
        page.wait_for_timeout(1000);stable=native(page,DEBUG)
        assert stable['runtime']['tick']==paused['runtime']['tick'],(paused,stable)
        debug.get_by_role('button',name='Step one tick',exact=True).click();settled('debug');stepped=native(page,DEBUG)
        assert stepped['paused'] and stepped['runtime']['tick']==paused['runtime']['tick']+1,(paused,stepped)
        page.wait_for_timeout(500);assert native(page,DEBUG)['runtime']['tick']==stepped['runtime']['tick']
        assert debug.get_by_label('Presentation FPS',exact=True).count()==0   # it is in General Options now
        debug_image=ROOT/f'local/options-panels-{runtime}-debug.png';page.screenshot(path=str(debug_image));result['debugScreenshot']=str(debug_image)
        debug.get_by_role('button',name='Copy diagnostics',exact=True).click();settled('debug')
        assert 'Press Ctrl+C to copy' in debug.inner_text()
        diagnostics=debug.get_by_label('Diagnostics',exact=True)
        report=json.loads(diagnostics.input_value());assert report['paused'] and report['runtime']['tick']==stepped['runtime']['tick'],report
        selection=diagnostics.evaluate('(e)=>({start:e.selectionStart,end:e.selectionEnd,length:e.value.length})')
        assert selection=={'start':0,'end':selection['length'],'length':selection['length']},selection
        result['debug']={'pausedTick':paused['runtime']['tick'],'steppedTick':stepped['runtime']['tick'],'clipboardFallback':True}
        debug.get_by_role('button',name='Resume',exact=True).click();settled('debug')
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',stepped['runtime']['tick']+10)
        resumed=native(page,DEBUG);assert resumed['running'] and not resumed['paused'],resumed
        result['debug']['resumedTick']=resumed['runtime']['tick'];close(debug)
        # Presentation FPS: the port panel below General Options applies at once.
        open_general(page);page.locator(PORT).get_by_label('Presentation FPS',exact=True).select_option('40')
        poll("()=>localStorage.getItem('petz-port.frame-rate')==='40'");control(page,2).click();page.locator(DIALOG).wait_for(state='detached',timeout=60000)
        # Options has no port Frame Rate submenu any more: General Options is the one place to choose.
        page.get_by_role('menubar').get_by_role('menuitem',name='Options',exact=True).click()
        page.get_by_role('menubar').get_by_role('menuitem',name='Cleanup',exact=True).wait_for(state='visible')
        assert page.locator('[data-ui-control="menu.options.frame_rate"],[data-port-command="frame-rate"]').count()==0
        assert page.get_by_role('menubar').get_by_role('menuitem',name='Frame Rate',exact=True).count()==0
        page.keyboard.press('Escape')
        open_general(page);assert page.locator(PORT).get_by_label('Presentation FPS',exact=True).input_value()=='40';control(page,2).click();page.locator(DIALOG).wait_for(state='detached',timeout=60000)
        result['debug']['presentationFps']=40
        assert not errors,errors
        image=ROOT/f'local/options-panels-{runtime}.png';page.screenshot(path=str(image));result['screenshot']=str(image)

        # Normal native close saves original preferences, then a new Application
        # in this isolated browser context must read the same master/native state.
        page.get_by_role('button',name='Close game',exact=True).click()
        alert=page.get_by_role('alertdialog');alert.wait_for(state='visible',timeout=60000)
        alert.get_by_role('button',name='Yes',exact=True).click()
        poll("()=>entryModule.applicationSession.snapshot().phase==='closed'",timeout=120)
        result['closed']=page.evaluate('entryModule.applicationSession.snapshot().application')
        assert all(v==0 for v in result['closed']['heap'].values()),result['closed']
        assert result['closed']['stack']=={'frames':0,'bytes':0} and result['closed']['audio']=={'interfaces':0,'comInitializations':0},result['closed']
        print(json.dumps({'stage':'options-session-accepted','result':result}),flush=True)
        page.close();page,errors,poll,tick=start(context,origin,runtime)
        page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and not msg.location.get('url','').endswith('/favicon.ico') else None)
        reloaded=native(page,SOUND);result['reloaded']=reloaded
        assert reloaded['settings']==changed['settings'] and reloaded['flags']==changed['flags'],reloaded
        assert abs(reloaded['gain']-.37)<1e-6,reloaded
        for id,_,_,value in CHANNELS:assert abs(reloaded['channels'][id]-value/100)<1e-6,reloaded
        sound=panel('sound')
        for _,_,label,value in CHANNELS:assert sound.get_by_label(label,exact=True).input_value()==str(value)
        close(sound)
        # The Presentation FPS choice survives the reload.
        open_general(page);result['reloaded']['presentationFps']=page.locator(PORT).get_by_label('Presentation FPS',exact=True).input_value()
        assert result['reloaded']['presentationFps']=='40' and page.evaluate("()=>localStorage.getItem('petz-port.frame-rate')")=='40',result['reloaded']
        control(page,2).click();page.locator(DIALOG).wait_for(state='detached',timeout=60000)
        assert not errors and reloaded['runtime']['stack']=={'frames':0,'bytes':0},errors

        print(json.dumps({'stage':'options-panels-accepted','result':result}),flush=True)
        return result
    finally:context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');args=parser.parse_args()
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime)
            finally:browser.close()
    finally:server.shutdown();server.server_close()


if __name__=='__main__':main()
