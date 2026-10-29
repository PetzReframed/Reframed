"""Check Salon content, shower input and reentry on the production page.

All travel and interaction use real mouse input. A passive world-dispatch
observer records first-seen toy placement and shower stages; it never changes
native fields, RNG or decisions. The empty adopted roster isolates room content.
"""
import argparse
from collections import Counter
import hashlib
import json
import os
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.native_application_context import native, application_worker
from tests.check_browser_native_goto import AREA, SNAPSHOT, travel
from tests.check_browser_native_kitchen_interaction import POINT

ROOT = Path(__file__).parents[1]
ORIGINAL = Path(os.environ.get('PETZ_GAME_DIR', 'D:/Others/Petz 5')) / 'Petz 5.exe'
TOYS = ['Toyz/Sponge.toy', 'Toyz/Towel.toy', 'Toyz/Wood Cat Brush.toy']
EXPECTED = Counter({'salonclosetcase': 1, 'salondoor': 2, 'salonweather': 2,
                    'saloncloudy': 1, 'salonhead': 1, 'salonsuds': 1,
                    'salonbubbles': 1, 'salonhandle': 1, 'salontub': 1})

OBSERVE = """(R,C,G)=>{
 const {world,heap}=R.owners,original=world.dispatchWorldSpriteUpdateTask;
 const names=new Set(['Toyz/Sponge.toy','Toyz/Towel.toy','Toyz/Wood Cat Brush.toy']);
 const seen=new WeakSet(),o=G.salonObservation={placements:[],stages:[],visits:0};
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){
  const area=world.global66a820;
  if(text(area.field32a)==='Salon'){
   const s=actor?.execution,module=s?.field0?.module?.container;
   if(s&&s.field3b64===area&&names.has(module)&&!seen.has(actor)){
    seen.add(actor);const rect=[s.field140,s.field144,s.field148,s.field14c];
    const read=(p,offset)=>{const b=heap.bytes(p,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
    const shell=world.getShlGlobals(),left=read(shell,0x2ac),right=read(shell,0x2b4),bottom=read(shell,0x2b8),map=area.fieldc28;
    const horizon=read(heap.readPointer(map,0x18),Math.trunc(Math.trunc((left+right)/2)/read(map,0x14))*4);
    o.placements.push({visit:o.visits,tick:R.snapshot().tick,phase,module,token:heap.token(actor),rect,point:[Math.trunc(((rect[0]+rect[2])|0)/2),Math.trunc(((rect[1]+rect[3])|0)/2)],placementScope:module==='Toyz/Wood Cat Brush.toy'?'startup-created; first observed on entry':'entry-created',fillBounds:module==='Toyz/Wood Cat Brush.toy'?null:[left+50,Math.max(bottom-250,horizon)+50,right-50,bottom-50]});
   }
   const sh=area.fieldc90;
   if(sh){const stage=sh.field8;if(o.stages.at(-1)?.stage!==stage)o.stages.push({tick:R.snapshot().tick,stage,on:sh.flag4});}
  }
  return yield*original.call(this,actor,receiver,phase,...args);
 };return true;
}"""

STATE = """async(R,C,G)=>{
 const {nativeKitchenPropKind}=await import('/native-kitchen-prop-tables.js');
 const {world,heap,manager}=R.owners,area=world.global66a820;
 const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const row=a=>{const s=a.execution;return{token:heap.token(a),kind:nativeKitchenPropKind(s.field0),module:s.field0?.module?.container??null,name:text(s.field3696),id:s.field3694&65535,inArea:s.field3b64===area,rect:[s.field140,s.field144,s.field148,s.field14c],layer:s.field3b6c};};
 const all=manager.actors.slice(0,manager.actorCount).filter(Boolean),current=all.filter(a=>a.execution.field3b64===area);
 const slots=[0xc6c,0xc70,0xc7c,0xc80,0xc84,0xc88,0xc8c].map(offset=>({offset,...row(area['field'+offset.toString(16)])}));
 const sh=area.fieldc90,parts=[sh.fieldc,sh.field10,sh.field14,sh.field18,sh.field1c];
 const fixtures=current.filter(a=>nativeKitchenPropKind(a.execution.field0)?.startsWith('salon'));
 const toys=current.filter(a=>a.execution.field0?.module?.container?.startsWith('Toyz/'));
 const previous=G.salonTemporary??null;
 G.salonTemporary=[...slots.map(s=>area['field'+s.offset.toString(16)]),...parts];
 const ledge=heap.readPointer(area.field658,area.field664*4);
 const shell=world.getShlGlobals(),ledgeBytes=heap.bytes(ledge,12,16),ledgeData=new DataView(ledgeBytes.buffer,ledgeBytes.byteOffset,16),shellBytes=heap.bytes(shell,0x2ac,16),shellData=new DataView(shellBytes.buffer,shellBytes.byteOffset,16);
 return{tick:R.snapshot().tick,area:text(area.field32a),roster:world.global66aa04,slots,parts:parts.map(row),fixtures:fixtures.map(row),toys:toys.map(row),unused:[area.fieldc74,area.fieldc78].map(x=>x===null||x===0),
  closet:{...row(world.global66ab98),cells:world.global66ab98.execution.field3d00.field4},
  ledge:{index:area.field664,rect:[0,4,8,12].map(o=>ledgeData.getInt32(o,true))},
  shellRect:[0,4,8,12].map(o=>shellData.getInt32(o,true)),
  shower:{on:sh.flag4,stage:sh.field8},observation:G.salonObservation,
  previousTemporaryStillRegistered:previous?previous.filter(a=>all.includes(a)).length:null,
  runtime:R.snapshot()};
}"""
EXIT_STATE = """(R,C,G)=>{
 const {manager}=R.owners,all=manager.actors.slice(0,manager.actorCount);
 return{temporaryStillRegistered:G.salonTemporary.filter(a=>all.includes(a)).length,runtime:R.snapshot()};
}"""


def assert_inventory(state):
    assert state['area'] == 'Salon' and state['roster'] == 0, state
    assert Counter(row['kind'] for row in state['fixtures']) == EXPECTED, state
    assert Counter(row['module'] for row in state['toys']) == Counter(TOYS), state
    assert len(state['slots']) == 7 and len(state['parts']) == 5
    assert [row['module'] for row in state['slots'][:2]] == TOYS[:2], state
    assert [row['kind'] for row in state['slots'][2:]] == ['salondoor', 'salondoor', 'salonweather', 'salonweather', 'saloncloudy'], state
    assert [row['kind'] for row in state['parts']] == ['salonhead', 'salonsuds', 'salonbubbles', 'salonhandle', 'salontub'], state
    assert all(row['inArea'] for row in state['slots'] + state['parts']), state
    assert state['unused'] == [True, True], state
    assert state['closet']['inArea'] and state['closet']['cells'] == 15, state
    assert state['ledge']['rect'] == [110, 385, 400, 405], state
    assert len(set(row['token'] for row in state['slots'] + state['parts'])) == 12, state
    assert state['runtime']['stack'] == {'frames': 0, 'bytes': 0}, state
    assert state['runtime']['display']['leases'] == 0 and state['runtime']['intro']['paints'] == 0, state
    for placement in state['observation']['placements']:
        # Brush first-fill runs during startup, before final client geometry.
        # Its later first-dispatch position cannot establish that earlier box.
        if placement['fillBounds'] is None: continue
        x, y = placement['point']; left, top, right, bottom = placement['fillBounds']
        assert left <= x < right and top <= y < bottom, placement


def run(browser, origin, runtime, inspect=None):
    original_hash = hashlib.sha256(ORIGINAL.read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and not m.text.startswith('Failed to load resource:') else None)
        page.on('response', lambda r: errors.append(f'HTTP {r.status}: {r.url}') if r.status >= 400 and not r.url.endswith('/favicon.ico') else None)
        def poll(expression, arg=None, timeout=300, where='page'):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                status = page.evaluate(SNAPSHOT)
                if status['error'] or errors:
                    print(json.dumps({'stage': 'room-inventory-failure', 'status': status, 'errors': errors}), flush=True)
                    raise RuntimeError(status['error'] or str(errors))
                if (native(page, expression, arg) if where == 'native' else page.evaluate(expression, arg)): return
                page.wait_for_timeout(75)
            raise AssertionError({'timeout': expression, 'status': page.evaluate(SNAPSHOT)})
        page.goto(origin + ('/?runtime=main' if runtime == 'main' else '/'))
        page.evaluate("async()=>{window.entryModule=await import('/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        assert ('worker' if application_worker(page) else 'main') == runtime
        assert native(page, AREA) == 'Adoption Center'
        native(page, OBSERVE)
        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        native(page, '(R,C,G)=>++G.salonObservation.visits')
        entry = travel(page, poll, tick, 'global66aacc', 0x3c90, 'Salon')
        first = native(page, STATE); print(json.dumps({'stage': 'salon-first-entry', 'state': first}), flush=True)
        assert_inventory(first)
        if inspect is not None: inspect(page, first)
        placements = first['observation']['placements']
        assert Counter(p['module'] for p in placements) == Counter(TOYS), placements
        assert first['shower'] == {'on': 0, 'stage': 0}, first
        def click_shower():
            point = native(page, POINT, [150, 150])
            page.mouse.move(point['x'], point['y']); page.mouse.down()
            poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + 2)
            page.mouse.up()
        click_shower()
        poll('R=>{const s=R.owners.world.global66a820.fieldc90;return s.flag4===1&&s.field8===4;}', where='native')
        on = native(page, '(R,C,G)=>({tick:R.snapshot().tick,on:R.owners.world.global66a820.fieldc90.flag4,stage:R.owners.world.global66a820.fieldc90.field8,stages:G.salonObservation.stages})')
        page.screenshot(path=str(ROOT / f'local/browser-salon-{runtime}-on.png'))
        click_shower()
        poll('R=>{const s=R.owners.world.global66a820.fieldc90;return s.flag4===0&&s.field8===0;}', where='native')
        off = native(page, '(R,C,G)=>({tick:R.snapshot().tick,on:R.owners.world.global66a820.fieldc90.flag4,stage:R.owners.world.global66a820.fieldc90.field8,stages:G.salonObservation.stages})')
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room')
        exited = native(page, EXIT_STATE)
        assert exited['temporaryStillRegistered'] == 0, exited
        native(page, '(R,C,G)=>++G.salonObservation.visits')
        reentry = travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Salon')
        second = native(page, STATE); assert_inventory(second)
        assert second['closet']['token'] == first['closet']['token'], second
        assert second['previousTemporaryStillRegistered'] == 0, second
        assert second['shower'] == {'on': 0, 'stage': 0}, second
        assert not errors, errors
        assert hashlib.sha256(ORIGINAL.read_bytes()).hexdigest() == original_hash
        screenshot = ROOT / f'local/browser-salon-{runtime}.png'; page.screenshot(path=str(screenshot))
        result = {'runtime': runtime, 'entry': entry, 'first': first, 'showerOn': on, 'showerOff': off,
                  'exit': exited, 'reentry': reentry, 'second': second, 'originalHash': original_hash, 'screenshot': str(screenshot)}
        print(json.dumps({'stage': 'salon-inventory-accepted', 'result': result}), flush=True)
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try: run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)
            finally: browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__': main()
