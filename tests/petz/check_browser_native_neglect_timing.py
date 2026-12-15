"""Real roster smoke for the browser-only neglect interval ledger.
Imports a male cat built for the run, admits it through the Case, then travels to the
Adoption Center to put it away. Uses real elapsed seconds, never a clock jump.
"""
import argparse, hashlib, json, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz import check_browser_native_scene_soak as soak
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_native_snow_decoration import close_observed
from tests.petz.native_application_context import native

ROOT = Path(__file__).resolve().parents[2]
PET = r'''async(R,C,G,name)=>{const {world,heap,manager}=R.owners,{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),reg=world.getNativePetRegistry(),rows=reg.descriptorRows().slice(0,world.global66aa04),i=rows.findIndex(r=>text(r.field2)===name);if(i<0)return null;const info=reg.infoRows()[i].fieldc,key=Array.from(rows[i].field320.subarray(0,16),x=>x.toString(16).padStart(2,'0')).join('');const actors=manager.actors.slice(0,manager.actorCount).filter(a=>a&&isNativeBreedVtable(a.execution?.field0)&&a.execution.field4b64===info);return{id:rows[i].field0,key,active:actors.some(a=>!(a.execution.flag1c8&255)&&a.execution.field3b58?.fieldc===world.global66a820),states:actors.map(a=>a.execution.field3d04)};}'''
LEDGER = "()=>{const key=Object.keys(localStorage).find(k=>k.endsWith(':neglect-timing'));return key?{key,...JSON.parse(localStorage.getItem(key))}:null;}"


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',choices=['main','worker'],default='worker')
    parser.add_argument('--out',type=Path,default=ROOT/'local/general-options-integrated')
    args=parser.parse_args();out=args.out/('neglect-'+args.runtime);out.mkdir(parents=True,exist_ok=True)
    pet=soak.build_session_pets(['maleCat'],out/'pets')[0]['file'] # the male cat is built for the run and imported from here
    sources=sorted((ROOT/'web').rglob('*.js'))+[pet,Path(__file__)]
    pin=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in sources}
    before=pin();evidence={'runtime':args.runtime,'pet':pet.name}
    def record(stage,**values):
        evidence.update(values);(out/'evidence.json').write_text(json.dumps(evidence,indent=2));print(json.dumps({'stage':stage,**values}),flush=True)
    base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':False})
    class Handler(base):
        def log_message(self,*args):pass
    server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
    session=None
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(channel='msedge',headless=True)
            try:
                session=soak.Session(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,[pet.name],lambda x:print(x,flush=True))
                page=session.page;name=pet.stem
                if native(page,AREA)!='Family Room':travel(page,session.poll,session.tick,'global66ab54',0x3ca4,'Family Room')
                deadline=time.monotonic()+90
                while time.monotonic()<deadline:
                    state=native(page,PET,name)
                    if state and state['active'] and not any(s in (13,15,16) for s in state['states']):break
                    if state and not state['states']:
                        slot=native(page,soak.CASE_SLOT)
                        if slot:
                            page.mouse.move(slot['x'],slot['y']);page.mouse.down();session.wait(2);page.mouse.up()
                            session.poll("()=>document.querySelector('[data-native-popup=true]')!==null",timeout=30)
                            page.locator(f'[data-native-popup=true] [data-command-id="{state["id"]}"]').click()
                    session.rest();page.wait_for_timeout(100)
                assert state and state['active'],state
                record('active',petState=state)
                # The switch is in Options > Behavior Options' Extra Options group (it was General Options' until 2026-11-22).
                from tests.petz.check_browser_native_options import menu
                menu(page,'^Behavior Options');panel=page.locator('[data-browser-options=behavior]');panel.locator('[data-behavior-switch="neglectPutAway"]:not([disabled])').wait_for(state='visible',timeout=60000)
                assert panel.get_by_label('Prevent Neglect While Put Away',exact=True).is_checked()
                panel.get_by_label('Prevent Neglect While Game Is Closed',exact=True).uncheck()
                assert not panel.get_by_label('Prevent Neglect While Game Is Closed',exact=True).is_checked()
                panel.get_by_role('button',name='Close window',exact=True).click();panel.wait_for(state='detached')
                session.poll("()=>localStorage.getItem('petz-port.neglect-offline')==='false'",timeout=30)
                native(page,'R=>R.owners.world.nativeNeglectProtection.checkpoint()')
                active_before=page.evaluate(LEDGER);assert active_before and state['key'] in active_before['pets'],active_before
                # A fixed real interval only checks the ledger's active classification.
                # Pause native actions so this pet cannot autonomously exit meanwhile.
                from tests.petz.check_browser_native_options import menu
                menu(page,'^Debug Options');debug=page.locator('[data-browser-options=debug]');debug.get_by_role('button',name='Pause',exact=True).click();debug.get_by_role('button',name='Close window',exact=True).click()
                page.wait_for_timeout(1200)
                native(page,'R=>R.owners.world.nativeNeglectProtection.checkpoint()')
                active_after=page.evaluate(LEDGER)
                assert native(page,PET,name)['active']
                assert active_after['pets'][state['key']]['spans']==active_before['pets'][state['key']]['spans'],(active_before,active_after)
                record('active-no-credit',activeBefore=active_before,activeAfter=active_after)
                menu(page,'^Debug Options');debug=page.locator('[data-browser-options=debug]');debug.get_by_role('button',name='Resume',exact=True).click();debug.get_by_role('button',name='Close window',exact=True).click()
                travel(page,session.poll,session.tick,'global66ab54',0x3ca4,'Adoption Center')
                assert not native(page,PET,name)['active']
                native(page,'R=>R.owners.world.nativeNeglectProtection.checkpoint()')
                away_before=page.evaluate(LEDGER)
                page.wait_for_timeout(1200)
                native(page,'R=>R.owners.world.nativeNeglectProtection.checkpoint()')
                away_after=page.evaluate(LEDGER)
                total=lambda value:sum(b-a for a,b in value['pets'][state['key']]['spans'])
                assert total(away_after)>total(away_before),(away_before,away_after)
                assert away_after['offline'] is False
                record('put-away-credit',awayBefore=away_before,awayAfter=away_after)
                page.screenshot(path=str(out/'put-away.png'))
                close_observed(page,session.poll,lambda value:record('closed',closed=value))
                record('passed',status='passed')
            except BaseException as error:
                record('failed',error=repr(error),status='failed')
                if session:
                    try:page.keyboard.press('Escape');close_observed(page,session.poll,lambda value:record('failure-closed',failureClosed=value))
                    except BaseException as close_error:record('close-error',closeError=repr(close_error))
                raise
            finally:
                if session:session.close()
                browser.close()
    finally:
        server.shutdown();server.server_close();after=pin();(out/'pins.json').write_text(json.dumps({'before':before,'after':after,'unchanged':before==after},indent=2));assert before==after


if __name__=='__main__':main()
