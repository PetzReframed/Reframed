"""Public Hosts Options, About Host visibility and persisted worker policy, with Most hosts at once and Hosts visit even
with many pets out (their lines, each change applied at once, no OK, Close and Escape keeping, and reload)."""
import argparse, hashlib, json, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start, menu, open_general, DIALOG
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.native_application_context import native, wait_native
from tests.petz.check_browser_native_snow_decoration import close_observed

POLICY='R=>R.owners.world.nativeHostOptions.snapshot()'
PANEL='[data-browser-options="hosts"]'
# Most hosts at once and Hosts visit even with many pets out as the game reads them.
VISITS='R=>({limit:R.owners.world.nativeHostLimit,manyPets:R.owners.world.nativeHostsWithManyPets})'
# Their two lines: right below Disable all hosts, one each, each label beside its control.
LAYOUT="""()=>{const p=document.querySelector('[data-browser-options=hosts]'),box=p.querySelector('input[aria-label="Disable All Hosts"]'),most=p.querySelector('select[aria-label="Most Hosts At Once"]'),many=p.querySelector('input[aria-label="Hosts Visit Even With Many Pets Out"]');
 const line=e=>e.closest('label'),r=e=>e.getBoundingClientRect(),text=e=>line(e).querySelector('span'),level=(a,b)=>Math.max(r(a).top,r(b).top)<Math.min(r(a).bottom,r(b).bottom);
 return{order:[line(box).nextElementSibling===line(most),line(most).nextElementSibling===line(many)],mostBeside:level(text(most),most)&&r(text(most)).right<=r(most).left,manyBeside:level(text(many),many)&&r(many).right<=r(text(many)).left,
  below:r(line(most)).top>=r(line(box)).bottom-1&&r(line(many)).top>=r(line(most)).bottom-1};}"""

def run(browser, origin, runtime, out):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    evidence={'runtime':runtime,'stages':[]};page=None;closed=False
    def save(stage, **data):
        evidence['stages'].append({'stage':stage,**data})
        (out/'evidence.json').write_text(json.dumps(evidence,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,'runtime':runtime}),flush=True)
    try:
        save('starting')
        page,errors,poll,tick=start(context,origin,runtime)
        save('ready',policy=native(page,POLICY))
        open_general(page)
        assert not page.locator(DIALOG+' [data-native-control-id="1017"]').is_visible()
        page.locator(DIALOG+' [data-native-control-id="2"]').click()
        page.locator(DIALOG).wait_for(state='detached')
        def opened():
            menu(page,r'^Hosts Options')
            panel=page.locator(PANEL);panel.wait_for()
            page.wait_for_function("()=>{const s=document.querySelector('[data-host-room=wildWest]');return s&&!s.disabled}")
            return panel,panel.locator('[data-host-room="wildWest"]')
        panel,select=opened()
        assert panel.locator('select[data-host-room]').count()==10
        assert panel.locator('option[value="modded"]:disabled').count()==10
        assert panel.get_by_text('No hosts are assigned to this room.',exact=True).count()==0
        page.screenshot(path=str(out/'hosts-options.png'))
        select.select_option('none')
        wait_native(page,"R=>R.owners.world.nativeHostOptions.get('wildWest')==='none'")
        # No OK and no Cancel: the change applied at once, and Close only closes.
        assert panel.get_by_role('button',name='OK',exact=True).count()==0 and panel.get_by_role('button',name='Cancel',exact=True).count()==0
        panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached')
        assert native(page,POLICY)['wildWest']=='none'
        # Escape keeps a change too.
        panel,select=opened();select.select_option('all');wait_native(page,"R=>R.owners.world.nativeHostOptions.get('wildWest')==='all'");page.keyboard.press('Escape');panel.wait_for(state='detached')
        assert native(page,POLICY)['wildWest']=='all'
        panel,select=opened();assert select.input_value()=='all';select.select_option('original');wait_native(page,"R=>R.owners.world.nativeHostOptions.get('wildWest')==='original'");panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached')
        assert native(page,POLICY)['wildWest']=='original'
        # Most hosts at once and Hosts visit even with many pets out: the game has each change at once, and closing
        # keeps what was chosen last.
        panel,select=opened();most,many=panel.get_by_label('Most Hosts At Once',exact=True),panel.get_by_label('Hosts Visit Even With Many Pets Out',exact=True)
        layout=page.evaluate(LAYOUT);visits={'most':most.input_value(),'manyPets':many.is_checked(),'game':native(page,VISITS)}
        assert layout=={'order':[True,True],'mostBeside':True,'manyBeside':True,'below':True} and visits=={'most':'1','manyPets':False,'game':{'limit':1,'manyPets':False}},(layout,visits)
        most.select_option('2');many.check();wait_native(page,"R=>R.owners.world.nativeHostLimit===2&&R.owners.world.nativeHostsWithManyPets===true")
        page.screenshot(path=str(out/'hosts-options-visits.png'))
        most.select_option('1');many.uncheck();wait_native(page,"R=>R.owners.world.nativeHostLimit===1&&R.owners.world.nativeHostsWithManyPets===false")
        panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached')
        assert native(page,VISITS)=={'limit':1,'manyPets':False}
        panel,select=opened();panel.get_by_label('Hosts Visit Even With Many Pets Out',exact=True).check();wait_native(page,"R=>R.owners.world.nativeHostsWithManyPets===true");page.keyboard.press('Escape');panel.wait_for(state='detached')
        assert native(page,VISITS)=={'limit':1,'manyPets':True}
        save('visits',layout=layout,visits=visits)
        panel,select=opened();assert panel.get_by_label('Hosts Visit Even With Many Pets Out',exact=True).is_checked();panel.get_by_label('Hosts Visit Even With Many Pets Out',exact=True).uncheck()
        select.select_option('none');panel.get_by_label('Most Hosts At Once',exact=True).select_option('2')
        wait_native(page,"R=>R.owners.world.nativeHostOptions.get('wildWest')==='none'&&R.owners.world.nativeHostLimit===2&&R.owners.world.nativeHostsWithManyPets===false")
        panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached')
        assert native(page,POLICY)['wildWest']=='none' and native(page,VISITS)=={'limit':2,'manyPets':False}
        save('preferences',policy=native(page,POLICY))
        for room,has_about in [('Wild West',True),('Fantasy Castle',False),('AsianTemple',False),('Haunted Mansion',False)]:
            current=native(page,AREA)
            travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,room)
            notice=page.get_by_role('alertdialog')
            if notice.count():
                text=notice.inner_text();assert 'to play the mini-game.' in text,text
                notice.get_by_role('button',name='OK',exact=True).click();notice.wait_for(state='hidden')
            page.get_by_role('menubar').get_by_role('menuitem',name='Help',exact=True).click()
            item=page.get_by_role('menuitem',name=re.compile(r'^About Host'))
            assert (item.count()>0)==has_about,(room,item.count())
            if has_about:
                item.click();about=page.locator('[data-host-about=true]');about.wait_for()
                text=about.inner_text();assert 'Chihuahua' in text and 'Alley Cat' in text,text
                page.screenshot(path=str(out/'about-wild-west.png'));page.keyboard.press('Escape');about.wait_for(state='detached')
            else:page.keyboard.press('Escape')
            save('room',room=room,about=has_about)
        close_observed(page,poll,lambda result:save('close',counters=result));closed=True;page.close()
        page,errors,poll,tick=start(context,origin,runtime);closed=False
        assert native(page,POLICY)['wildWest']=='none' and native(page,VISITS)=={'limit':2,'manyPets':False}
        panel,select=opened();assert select.input_value()=='none' and panel.get_by_label('Most Hosts At Once',exact=True).input_value()=='2';page.screenshot(path=str(out/'hosts-reloaded.png'))
        panel.get_by_role('button',name='Close',exact=True).click();panel.wait_for(state='detached')
        close_observed(page,poll,lambda result:save('reload-close',counters=result));closed=True
        save('passed')
    except BaseException:
        if page and not page.is_closed():page.screenshot(path=str(out/'failure.png'))
        raise
    finally:
        if page and not page.is_closed() and not closed:
            try:
                notice=page.get_by_role('alertdialog')
                if notice.count() and 'to play the mini-game.' in notice.inner_text():notice.get_by_role('button',name='OK',exact=True).click()
                close_observed(page,poll,lambda result:save('failure-close',counters=result))
            except Exception as error:save('cleanup-error',error=str(error))
        context.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--runtime',choices=['main','worker'],default='worker');parser.add_argument('--out',type=Path,required=True);args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=True)
    files=list(Path('web').rglob('*host*.js'))+[Path('web/petz/browser-options-panels.js'),Path('web/petz/native-application-page.js'),Path('web/petz/browser-native-application.js')]
    pins=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    before=pins();(args.out/'pins-before.json').write_text(json.dumps(before,indent=2))
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True,'fps':20})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:run(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,args.out)
            finally:browser.close()
    finally:
        server.shutdown();server.server_close();after=pins();(args.out/'pins-after.json').write_text(json.dumps(after,indent=2));assert before==after,'Production sources changed during acceptance'
if __name__=='__main__':main()
