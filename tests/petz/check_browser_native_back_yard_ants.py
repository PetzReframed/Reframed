"""Observe Back Yard ants in one fresh browser profile and one room size.

Go To uses real UI input. Synthetic setup places a real Plate of Leftovers or
Cheese crumb through Host::InitFillToyz. The spray scenario also places a real
Water Spray Bottle and invokes its native release, letting its mist animation
deliver the contact during normal updates. It does not test mouse aiming.
No ant is created, moved, advanced, frightened, or drawn by the check.

The observer forwards each update and drawing pass once and keeps bounded
evidence. Screenshots still require visual inspection of the actual scene.
Run one scenario per invocation on an approved gameplay test machine.
"""
import argparse
import json
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_options import start, open_general, close_general, DIALOG
from tests.petz.check_browser_native_goto import AREA, SNAPSHOT, travel

ROOT = Path(__file__).resolve().parents[2]

SETUP = r"""async(R,C,G,scenario)=>{
 const {createNativeHostToyInitialization}=await import('/petz/native-host-toy-initialization.js');
 const {isNativeBackyardAntCarried}=await import('/petz/native-backyard-ant-food.js');
 const {nativeFamilyRoomToyKind}=await import('/petz/native-family-room-toy-construction.js');
 const {world,heap}=R.owners,area=world.global66a820,api=world.nativeBackyardAnts,shell=world.getShlGlobals();
 if(!api||api.ants.length||G.antAcceptance)throw Error('Expected a fresh ant-free Back Yard.');
 const raw=heap.bytes(shell,0x2ac,16),d=new DataView(raw.buffer,raw.byteOffset,16);
 const bounds=[0,4,8,12].map(offset=>d.getInt32(offset,true));
 const rect=actor=>{const s=actor.execution;return[s.field140,s.field144,s.field148,s.field14c];};
 const pose=()=>api.ants.map(({id,x,y,mode,direction})=>({id,x,y,mode,direction}));
 const inside=ants=>ants.length===4&&ants.every(a=>a.x>=bounds[0]&&a.x<bounds[2]);
 const name=scenario==='small'?'Cheese':'Plate of Leftovers',selector=scenario==='small'?1:0;
 const x=bounds[0]+Math.min(300,(bounds[2]-bounds[0])/3),y=bounds[3]-160;
 const toy=createNativeHostToyInitialization(world).initialize(area,new TextEncoder().encode(name+'\0'),selector,{field0:x,field4:y});
 if(!toy)throw Error('Native food setup returned no toy.');
 const original={update:api.update,beginDraw:api.beginDraw,spray:api.spray};
 const evidence={scenario,bounds,foodToken:heap.token(toy),foodClass:nativeFamilyRoomToyKind(toy.execution.field0),
  rendererToken:heap.token(world.global668e30),updates:0,draws:0,spawn:null,entered:null,firstMove:null,departed:null,hit:null,
  lineSamples:0,lineSpread:0,movedBeforeEntry:false,plateMovedWithoutFour:false,done:false};
 const row=()=>({tick:shell.field368,ants:pose(),rect:rect(toy),carried:isNativeBackyardAntCarried(toy),
  inArea:toy.execution.field3b64===area,deleting:!!toy.execution.flag1c8});
 function observe(){
  if(evidence.departed)return null;
  const value=row();evidence.last=value;return value;
 }
 api.update=function(...args){
  const before=evidence.departed?null:rect(toy),result=original.update.apply(this,args);
  evidence.updates++;const ants=pose();
  if(ants.length&&!evidence.spawn)evidence.spawn={tick:shell.field368,updates:evidence.updates,ants};
  if(ants.some(a=>a.mode==='enter')){
   evidence.lineSamples++;evidence.lineSpread=Math.max(evidence.lineSpread,Math.max(...ants.map(a=>a.y))-Math.min(...ants.map(a=>a.y)));
  }
  if(!evidence.entered&&inside(ants)&&ants.every(a=>a.mode!=='enter'))evidence.entered={tick:shell.field368,ants};
  const value=observe();
  if(value&&before.some((v,i)=>v!==value.rect[i])){
   if(!evidence.firstMove)evidence.firstMove=value;
   if(!evidence.entered)evidence.movedBeforeEntry=true;
   if(scenario!=='small'&&!evidence.hit&&value.inArea&&!value.deleting&&ants.filter(a=>a.mode==='carry').length!==4)evidence.plateMovedWithoutFour=true;
  }
  if(value&&(value.rect[2]<bounds[0]||value.rect[0]>bounds[2]))evidence.departed=value;
  if(evidence.spawn&&!ants.length)evidence.done=true;
  return result;
 };
 api.beginDraw=function(...args){
  const pass=original.beginDraw.apply(this,args);if(!pass)return pass;
  return{...pass,finish(){const result=pass.finish();evidence.draws++;return result;}};
 };
 api.spray=function(source,contact){
  const result=original.spray.call(this,source,contact);
  if(result&&!evidence.hit)evidence.hit={...row(),source:source.execution.field0.module.container,
   sourceFrame:source.execution.field3c24.field112&65535,contact:{...contact}};
  return result;
 };
 G.antAcceptance={toy,area,api,evidence,original,read:()=>({...evidence,ants:pose(),
  areaRetained:world.global66a820===area,rendererRetained:heap.token(world.global668e30)===evidence.rendererToken,
  food:evidence.departed??row(),runtime:R.snapshot()})};
 return evidence;
}"""

READ = "(R,C,G)=>G.antAcceptance.read()"
SPRAY = r"""async(R,C,G)=>{
 const {createNativeHostToyInitialization}=await import('/petz/native-host-toy-initialization.js');
 const {createNativeSpriteSpray}=await import('/petz/native-sprite-spray.js');
 const {createNativeAlpoDrawPoint}=await import('/petz/native-alpo-draw-point.js');
 const {world}=R.owners,o=G.antAcceptance,ant=o.api.ants.find(a=>a.mode==='carry');
 if(!ant)throw Error('No carrying ant remains for the native spray.');
 const bottle=createNativeHostToyInitialization(world).initialize(o.area,new TextEncoder().encode('Water Spray Bottle\0'),0,
  {field0:ant.x+68,field4:ant.y+23});
 if(!bottle?.execution.field3c68)throw Error('Native bottle has no mist.');
 const mist=bottle.execution.field3c68.execution;
 createNativeAlpoDrawPoint(bottle,world).setDrawPoint({},Math.round(ant.x-mist.field3c70+15),Math.round(ant.y-mist.field3c74));
 createNativeSpriteSpray(world).dropped(bottle,0,0);
 o.evidence.syntheticNativeBottleRelease=true;
 return{target:ant.id,module:bottle.execution.field0.module.container};
}"""


def run(browser, origin, args, out):
    context = browser.new_context(viewport={'width': 1920, 'height': 1200})
    context.add_init_script("localStorage.setItem('petz-port.widescreen-playrooms','false')")
    page = None
    evidence = {'runtime': args.runtime, 'room': args.room, 'scenario': args.scenario,
                'synthetic': 'Native food placement; spray additionally invokes native bottle release.',
                'status': 'running', 'visualAcceptance': 'not established'}
    try:
        page, errors, poll, tick = start(context, origin, args.runtime)
        assert ('worker' if application_worker(page) else 'main') == args.runtime
        assert native(page, AREA) == 'Adoption Center'
        travel(page, poll, tick, 'global66aacc', 0x3c90, 'Back Yard')
        if args.room == 'extended':
            open_general(page)
            page.locator(DIALOG).get_by_role('checkbox', name='Widescreen playrooms', exact=True).set_checked(True)
            close_general(page)
            page.locator(DIALOG).wait_for(state='hidden')
        poll("wide=>!!document.querySelector('[data-wide-room=true]')===wide", args.room == 'extended')
        deadline = time.monotonic() + args.timeout

        def healthy():
            snapshot = page.evaluate(SNAPSHOT)
            assert not errors and not snapshot['error'], {'page': errors, 'runtime': snapshot}
            assert time.monotonic() < deadline, {'timeout': args.timeout, 'evidence': evidence.get('last')}

        while native(page, 'R=>!!R.owners.world.holdWideRoomFrame?.()'):
            healthy(); page.wait_for_timeout(100)
        evidence['setup'] = native(page, SETUP, args.scenario)
        width = evidence['setup']['bounds'][2] - evidence['setup']['bounds'][0]
        assert (width == 1920) if args.room == 'extended' else (width <= 1024), width

        def until(predicate):
            while True:
                healthy()
                state = native(page, READ)
                evidence['last'] = state
                assert state['areaRetained'] and state['rendererRetained'], state
                assert not state['movedBeforeEntry'] and not state['plateMovedWithoutFour'], state
                if predicate(state):
                    return state
                page.wait_for_timeout(50)

        until(lambda s: s['spawn'] is not None and any(a['x'] >= s['bounds'][0] and a['x'] < s['bounds'][2] for a in s['ants']))
        page.screenshot(path=str(out / 'entry.png'))
        state = until(lambda s: s['entered'] is not None and s['draws'] > 0)
        assert len(state['spawn']['ants']) == 4 and state['spawn']['updates'] >= 101, state
        assert state['lineSamples'] > 0 and state['lineSpread'] < 1, state
        page.screenshot(path=str(out / 'approach.png'))
        state = until(lambda s: s['firstMove'] is not None and s['food']['carried'])
        assert sum(a['mode'] == 'carry' for a in state['firstMove']['ants']) == (1 if args.scenario == 'small' else 4), state
        page.screenshot(path=str(out / 'carry.png'))
        if args.scenario == 'spray':
            evidence['spray'] = native(page, SPRAY)
            state = until(lambda s: s['hit'] is not None)
            assert state['hit']['sourceFrame'] == 2, state
            assert len(state['hit']['ants']) == 4 and all(a['mode'] == 'exit' for a in state['hit']['ants']), state
            assert not state['hit']['carried'], state
            page.screenshot(path=str(out / 'escape.png'))
            state = until(lambda s: s['done'])
            assert state['departed'] is None and state['food']['inArea'] and not state['food']['deleting'], state
            assert not state['food']['carried'], state
        else:
            state = until(lambda s: s['departed'] is not None and s['done'])
            assert state['departed']['deleting'] or not state['departed']['inArea'], state
        page.screenshot(path=str(out / 'final.png'))
        evidence.update(status='mechanical checks passed', result=state)
    except Exception as error:
        evidence.update(status='failed', error=str(error))
        if page is not None:
            try:
                page.screenshot(path=str(out / 'failure.png'))
            except Exception:
                pass
        raise
    finally:
        (out / 'evidence.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['main', 'worker'], default='worker')
    parser.add_argument('--room', choices=['normal', 'extended'], default='normal')
    parser.add_argument('--scenario', choices=['plate', 'small', 'spray'], required=True)
    parser.add_argument('--out', required=True)
    parser.add_argument('--timeout', type=int, default=150, help='Maximum observation seconds after room entry.')
    args = parser.parse_args()
    if not 30 <= args.timeout <= 300:
        parser.error('--timeout must be between 30 and 300 seconds')
    out = ROOT / args.out
    out.mkdir(parents=True, exist_ok=False)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *args):
            pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                run(browser, f'http://127.0.0.1:{server.server_port}', args, out)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
