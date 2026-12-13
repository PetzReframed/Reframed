"""Populated public Snow Globe use, throughput, Case retirement and natural drain.

Run one browser at a time. Use an external 600-second process watchdog: native
worker evaluation can block beyond a Python phase deadline. No timers, RNG,
actor fields, ownership, or clocks are overridden. Performance is a broad
regression floor, not a hardware-independent promise of 20 TPS.
"""
import argparse
import hashlib
import json
import os
import sys
import threading
import time
from pathlib import Path

def autosave_snapshot(page):
 return page.evaluate("()=>entryModule.applicationSession.snapshot().application.autosave")

def disable_autosave_public(page):
 from tests.petz.check_browser_native_options import open_general,DIALOG
 opening=autosave_snapshot(page)
 assert opening is not None,'Runtime autosave diagnostics unavailable'
 open_general(page)
 checkbox=page.locator('[data-port-general-options]').get_by_label('Automatically Save Active Pets',exact=True)
 checkbox.wait_for(state='visible')
 until=time.monotonic()+15
 while not checkbox.is_enabled() or checkbox.is_checked()!=opening['enabled']:
  assert time.monotonic()<until,'Autosave General control did not hydrate'
  page.wait_for_timeout(50)
 checkbox.set_checked(False)
 page.locator(DIALOG).get_by_label('Close window',exact=True).click()
 page.locator(DIALOG).wait_for(state='detached')
 page.wait_for_function("()=>{const a=entryModule.applicationSession.snapshot().application.autosave;return a&&!a.enabled&&a.state!=='saving';}")
 committed=autosave_snapshot(page)
 assert committed['intervalSeconds']==opening['intervalSeconds'],(opening,committed)
 return {'opening':opening,'committed':committed}

def assert_autosave_unchanged(before,after):
 assert before is not None and after is not None,(before,after)
 assert not before['enabled'] and not after['enabled'],(before,after)
 assert before['state']!='saving' and after['state']!='saving',(before,after)
 assert after['attempts']==before['attempts'],(before,after)
 assert after['intervalSeconds']==before['intervalSeconds'],(before,after)

from playwright.sync_api import sync_playwright
from server.petz.asset_root import ASSET_ROOT
from tests.petz.room_performance_server import room_server, runtime_evidence
from tests.petz.check_browser_native_legacy_snow_globe import STATE
from tests.petz.check_browser_native_options import start, menu, unlock_supported_toys
from tests.petz.check_browser_native_goto import AREA, travel
from tests.petz.check_browser_case_search import STATE as SEARCH_CASE
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet_out
from tests.petz.check_browser_native_family_mode_upgrade import close_game
from tests.petz.built_pets import names, pet_files

ROOT=Path(__file__).parents[2]
MIN_TPS=4
MIN_BASELINE_FRACTION=.25


def check_throughput(baseline,active):
    assert baseline>=MIN_TPS,('Baseline too slow for this regression',baseline)
    assert active>=max(MIN_TPS,baseline*MIN_BASELINE_FRACTION),(baseline,active)


def run(browser,origin,runtime,out,served):
    context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
    result={'status':'running','runtime':runtime,'served':served,'samples':[]}
    page=None;closed=False;started=time.monotonic()
    def save(stage,**extra):
        result.update(stage=stage,**extra)
        (out/'evidence.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        print(json.dumps({'stage':stage,**extra}),flush=True)
    try:
        page,errors,poll,tick=start(context,origin,runtime)
        pet=pet_files('maleCat')['maleCat'];pet_bytes=pet.read_bytes();pet_hash=hashlib.sha256(pet_bytes).hexdigest()
        page.locator('input[type=file][accept=".pet"]').set_input_files({'name':(names()['maleCat']+'.pet'),'mimeType':'application/octet-stream','buffer':pet_bytes})
        page.get_by_role('status').filter(has_text='Pet imported. Reload this page').wait_for(timeout=30000)
        close_game(page,poll);page.close();page,errors,poll,tick=start(context,origin,runtime)
        assert bool(application_worker(page))==(runtime=='worker')
        result['autosaveConfiguration']=disable_autosave_public(page)
        state=lambda:native(page,STATE)
        def wait(n):poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+n,timeout=60)
        def sample(label):
            assert time.monotonic()-started<540,'Scenario wall budget exceeded'
            s=state();snapshot=page.evaluate('entryModule.applicationSession.snapshot()')
            assert not errors and not snapshot.get('error'),(errors,snapshot)
            row={'label':label,'wall':time.monotonic(),'state':s}
            result['samples'].append(row);save(label,tick=s['tick'],particles=len(s['particles']))
            return row
        def move(x,y,steps=8):
            t=state()['transform'];page.mouse.move(t['left']+x*t['sx'],t['top']+y*t['sy'],steps=steps);wait(2)
        def globe():
            rows=[r for r in state()['toys'] if r['inArea'] and r['module']=='Toyz/Snow Globe.toy']
            assert len(rows)==1,rows
            return rows[0]
        def pickup(token):
            # A pet can move the Globe between attempts in a populated room.
            for fx,fy in [(.5,.5),(.4,.7),(.6,.7),(.3,.5),(.7,.5),(.5,.8),(.5,.3)]:
                toy=globe()
                assert toy['token']==token,toy
                l,t,r,b=toy['rect']
                move(l+(r-l)*fx,t+(b-t)*fy);page.mouse.down();wait(3)
                held=globe()
                assert held['token']==token,held
                if held['held']:return
                page.mouse.up();wait(3)
            raise AssertionError({'pickup':globe(),'wanted':token})
        def phase(label,updates,seconds,require_snow=False):
            autosave_before=autosave_snapshot(page)
            begin=sample(label+'-start');end=begin;deadline=time.monotonic()+seconds
            if label in ('baseline','after-drain'):assert not begin['state']['particles'] and not begin['state']['toys'],begin
            while end['state']['tick']-begin['state']['tick']<updates:
                assert time.monotonic()<deadline,(label,'phase wall budget exceeded')
                page.wait_for_timeout(1000);end=sample(label)
                if label in ('baseline','after-drain'):assert not end['state']['particles'] and not end['state']['toys'],end
                if require_snow:
                    assert end['state']['particles'],end
                    assert any(r['active'] for r in end['state']['toys']),end
            tps=(end['state']['tick']-begin['state']['tick'])/(end['wall']-begin['wall'])
            autosave_after=autosave_snapshot(page);assert_autosave_unchanged(autosave_before,autosave_after)
            result.setdefault('autosaveWindows',[]).append({'phase':label,'before':autosave_before,'after':autosave_after})
            save(label+'-complete',throughput={'phase':label,'tps':tps})
            return tps
        menu(page,'^Cheat Options');panel=page.locator('[data-browser-options="cheat"]');panel.wait_for(state='visible')
        poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        unlock_supported_toys(panel)
        poll("()=>document.querySelector('[data-browser-options=cheat] [role=dialog]')?.getAttribute('aria-busy')==='false'")
        assert panel.locator('[role=alert]').inner_text()==''
        panel.get_by_role('button',name='Close window',exact=True).click()
        current=native(page,AREA)
        travel(page,poll,tick,'global66aacc' if current=='Adoption Center' else 'global66ab54',0x3c90 if current=='Adoption Center' else 0x3ca4,'Back Yard')
        admit_native_case_pet_out(page,poll);wait(20);assert state()['roster']==1
        # Measure the populated room before acquisition can leave delayed shake history.
        baseline=phase('baseline',200,60)
        page.locator('[data-case-search-button=true]').click()
        page.locator('[data-case-search-field=true] input').fill('Snow Globe');wait(5)
        case=native(page,SEARCH_CASE)
        cells=[i for i,index in enumerate(case['shown']) if index>=0 and case['paths'][index].replace(chr(92),'/').lower().endswith('/snow globe.toy')]
        assert len(cells)==1,case
        move(*case['cells'][cells[0]]);page.mouse.down();wait(3);assert globe()['held']
        move(850,420);page.mouse.up();wait(10)
        assert not globe()['held'] and not state()['particles']
        pickup(globe()['token']);move(500,180);assert globe()['held']
        # Bounded real-input shake; all reached random decisions remain native.
        shake_started=time.monotonic()
        for attempt in range(16):
            assert time.monotonic()-shake_started<90,'Shake wall budget exceeded'
            t=state()['transform']
            for j in range(40):
                page.mouse.move(t['left']+(500+(j%2)*40)*t['sx'],t['top']+(180+(j%2)*30)*t['sy']);page.wait_for_timeout(60)
            observed=sample('shaking');assert globe()['held']
            if globe()['active'] and len(observed['state']['particles'])>=3:
                owners={p['parent'] for p in observed['state']['particles']}
                assert owners=={observed['state']['toys'][0]['token']},observed
                break
        else:raise AssertionError('No snow within bounded public shake')
        remembered=native(page,"""async(R,C,G)=>{const{nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');const{manager:m,heap:h}=R.owners;const rows=m.actors.slice(0,m.actorCount).filter(a=>a&&nativeFamilyRoomToyKind(a.execution.field0)==='legacyglobe');if(rows.length!==1)throw Error('Expected one Globe');G.__snowPerformanceOwner=rows[0];return h.token(rows[0]);}""")
        page.mouse.up();wait(3)
        active=phase('active-snowfall',125,60,True);check_throughput(baseline,active)
        pickup(remembered)
        case=native(page,"R=>{const s=R.owners.world.global66ab54.execution;return[s.field140,s.field144,s.field148,s.field14c];}")
        l,t,r,b=case;move((l+r)/2,(t+b)/2);page.mouse.up();wait(10)
        drain_autosave_before=autosave_snapshot(page)
        returned=sample('case-return')
        assert not returned['state']['toys'] and returned['state']['particles'],returned
        assert all(p['parent']==0 for p in returned['state']['particles']),returned
        retired=native(page,"(R,C,G)=>{try{R.owners.heap.bytes(G.__snowPerformanceOwner);return false;}catch(e){if(!/has not been freed/.test(e.message))throw e;return true;}}")
        assert retired,'Case return did not retire the captured Globe'
        deadline=time.monotonic()+120;drained=returned
        while drained['state']['particles']:
            assert time.monotonic()<deadline,'Particles did not drain after Case return'
            page.wait_for_timeout(1000);drained=sample('draining')
            assert not drained['state']['toys'] and all(p['parent']==0 for p in drained['state']['particles']),drained
        drain_autosave_after=autosave_snapshot(page);assert_autosave_unchanged(drain_autosave_before,drain_autosave_after)
        result.setdefault('autosaveWindows',[]).append({'phase':'draining','before':drain_autosave_before,'after':drain_autosave_after})
        drain_ticks=drained['state']['tick']-returned['state']['tick']
        if drain_ticks>=20:
            drain_tps=drain_ticks/(drained['wall']-returned['wall']);check_throughput(baseline,drain_tps)
            save('drain-complete',drain={'ticks':drain_ticks,'tps':drain_tps})
        after=phase('after-drain',100,60);check_throughput(baseline,after)
        save('performance-verified',rates={'baseline':baseline,'active':active,'afterDrain':after})
        closed_state=close_game(page,poll);closed=True
        assert hashlib.sha256(pet.read_bytes()).hexdigest()==pet_hash
        save('accepted',status='accepted',closed=closed_state)
    except Exception as error:
        save('failed',status='failed',error=str(error))
        if page is not None:
            try:page.screenshot(path=str(out/'failure.png'))
            except Exception as detail:result['screenshotError']=str(detail)
            if not closed:
                try:result['closed']=close_game(page,poll);closed=True
                except Exception as detail:result['closeError']=str(detail)
        raise
    finally:
        context.close();save('terminal',contextClosed=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime',choices=['main','worker'],default='worker')
    parser.add_argument('--channel',choices=['msedge','chromium'],default='msedge',
                        help='chromium uses the headless shell installed by Playwright')
    parser.add_argument('--release',action='store_true',help='serve and verify release-transformed game modules')
    parser.add_argument('--evidence-prefix',required=True)
    args=parser.parse_args();out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    # The adoption fixture uses this interpreter for its prepared resource packets.
    os.environ.setdefault('PETZ_TEST_PYTHON',sys.executable)
    paths=sorted((ROOT/'web').rglob('*.js'))+[Path(__file__),ROOT/'tests/petz/check_browser_native_legacy_snow_globe.py',ROOT/'tests/petz/check_browser_case_search.py',ROOT/'tests/petz/native_case_admission_browser.py',ROOT/'tests/petz/native_application_context.py',ROOT/'tests/petz/check_browser_native_family_mode_upgrade.py',ROOT/'tests/petz/check_browser_native_options.py',ROOT/'tests/petz/check_browser_native_goto.py',ROOT/'tests/petz/built_pets.py',ROOT/'tests/petz/room_performance_server.py',ROOT/'server/shared/server.py',ASSET_ROOT/'native-application/manifest.json',pet_files('maleCat')['maleCat']]
    hashes=lambda:{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
    proof={'before':hashes()};(out/'provenance.json').write_text(json.dumps(proof,indent=2))
    server=room_server(0,args.release,{'hidden':[],'disabled':[],'skipPregame':True})
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f'http://127.0.0.1:{server.server_port}'
    try:
        served=runtime_evidence(origin,args.release)
        with sync_playwright() as p:
            browser=p.chromium.launch(channel=None if args.channel=='chromium' else args.channel,headless=True)
            try:run(browser,origin,args.runtime,out,served)
            finally:browser.close()
        assert hashes()==proof['before'],'Source changed during regression'
    finally:
        server.shutdown();server.server_close();proof['after']=hashes();proof['changedSource']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v]
        (out/'provenance.json').write_text(json.dumps(proof,indent=2))

if __name__=='__main__':main()
