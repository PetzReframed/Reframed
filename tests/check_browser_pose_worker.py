"""The pose drawing worker (browser-ballz-pose-worker.js): in-between poses drawn off the game's thread.

Production page in headless Edge, empty browser storage, PETZ_SKIP_PREGAME, PETZ_FPS=60. The check makes its own pets:
a cat and a dog adopted in the Adoption Center (check_browser_many_pets' Game), which then walk about the Family Room.
With the worker allowed (the page sees --cores logical processors, 8 by default):
- the frame producer asks for the worker once updates leave room to capture, the page starts it
  (browser-ballz-pose-worker.js is among the page's workers) and it reports ready;
- jobs leave with the pets' native draws, the worker's questions are answered, and poses reach the page: the page
  presenter joins them to frames that are showing and shows in-between phases with them;
- every published pose the worker draws to check itself equals the native pixels (verified > 0, mismatches 0);
- no script error, and a clean native Close.
With the worker not allowed (a second page that sees 2 logical processors: a phone or a small machine) no pose worker
is started and the game's side reports no worker: in-between poses are drawn as without it.
The result (JSON) has, for each page: updates a second, the update's median and p95 and how many updates took more than 50 ms, the share of publications with
pose capture on, the capture's time per update, the worker's counters on both sides, the page's new-content frames a
second and the machine's CPU load. --updates N are measured after --settle. --runtime main|worker.
--alternate N runs N pairs of pages instead, 2 processors then --cores each time, for comparing the two rules."""
import argparse, ctypes, json, sys, tempfile, threading, time
from pathlib import Path
sys.path.insert(0, '.')
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.runtime_config import load_runtime_config
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_many_pets import Game
from tests.check_browser_native_family_mode_upgrade import close_game

ROWS = """R=>{const {world:w,heap:h}=R.owners,out={};for(let i=0;i<w.global66a59c;i++){const b=h.bytes(w.global66a598,i*0x430+0x202,0x100),t=String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const m=/\\\\Resource\\\\(Catz|Dogz)\\\\/i.exec(t);if(m&&out[m[1].toLowerCase()]===undefined)out[m[1].toLowerCase()]=i;}return out;}"""
# Read-only timing where the game runs: the update (402f30) and the capture rule's decision at every publication.
HOOK = r"""async(R,C,G)=>{const w=R.owners.world,U=await import('/native-application-update.js');
 if(!G.pw){const u=U.createNativeApplicationUpdate(w),P=w.nativeBallzPoseFrames,pw=G.pw={rows:[],on:[],cur:null,live:false},now=()=>performance.now();
  w.updateNativeApplication402f30Task=function*(app){const t=now();if(pw.live)pw.cur={start:t,capture:0};yield* u.updateNativeApplication402f30Task(app);if(pw.live&&pw.cur){pw.cur.duration=now()-t;pw.rows.push(pw.cur);pw.cur=null;}};
  if(P){const observe=P.observe,drawn=P.drawn,set=P.setCapturing;
   P.observe=(...a)=>{const t=now();try{return observe(...a);}finally{if(pw.cur)pw.cur.capture+=now()-t;}};
   P.drawn=(...a)=>{const t=now();try{return drawn(...a);}finally{if(pw.cur)pw.cur.capture+=now()-t;}};
   P.setCapturing=on=>{if(pw.live)pw.on.push(on?1:0);return set(on);};}}
 G.pw.rows.length=0;G.pw.on.length=0;G.pw.live=true;return true;}"""
STOP = "(R,C,G)=>{G.pw.live=false;return{rows:G.pw.rows,on:G.pw.on};}"
GAME = "R=>R.owners.world.nativeBallzPoseFrames?.stats?.()??null"
PAGE = "()=>{const r=entryModule.applicationSession.runtime,s=r.presentation();return{time:performance.now(),...r.rateCounters(),poses:s.poses??null};}"
POSE_WORKER = 'browser-ballz-pose-worker.js'


def config():
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / '.env'; path.write_text('PETZ_SKIP_PREGAME=true\nPETZ_FPS=60\n', encoding='utf-8')
        return load_runtime_config(path, {})


def cpu_times():
    idle, kernel, user = ctypes.c_ulonglong(), ctypes.c_ulonglong(), ctypes.c_ulonglong()
    ctypes.windll.kernel32.GetSystemTimes(ctypes.byref(idle), ctypes.byref(kernel), ctypes.byref(user))
    return idle.value, kernel.value + user.value


def q(values, p):
    s = sorted(values); return round(s[min(len(s) - 1, int(p * len(s)))], 2) if s else None


def session(browser, origin, runtime, cores, settle, updates, log):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    context.add_init_script("Object.defineProperty(Navigator.prototype,'hardwareConcurrency',{get:()=>%d,configurable:true});" % cores)
    g = None
    try:
        g = Game(browser, context, origin, runtime, log)
        assert g.page.evaluate('()=>navigator.hardwareConcurrency') == cores
        rows = g.native(ROWS); assert rows.get('catz') is not None and rows.get('dogz') is not None, rows
        g.adopt(2, [rows['catz'], rows['dogz']]); g.help_boxes()
        assert g.area() == 'Family Room' and len(g.out()) == 2, (g.area(), g.out())
        # The worker is asked for after publications with room, loads its modules and learns the two pets.
        until = time.monotonic() + 240
        while cores >= 4:
            g.check(); stats = g.native(GAME)
            if stats and stats.get('worker', {}).get('live') and stats['worker']['jobs'] >= 20: break
            assert time.monotonic() < until, ('the pose worker did not start drawing', stats, [w.url for w in g.page.workers])
            g.page.wait_for_timeout(500)
        g.wait(settle); g.native(HOOK); before = g.page.evaluate(PAGE); game0 = g.native(GAME); cpu0 = cpu_times()
        until = time.monotonic() + 180
        while g.native("(R,C,G)=>G.pw.rows.length") < updates:
            assert time.monotonic() < until, 'the measured updates did not run'
            g.check(); g.page.wait_for_timeout(250)
        data = g.native(STOP); after = g.page.evaluate(PAGE); game1 = g.native(GAME); cpu1 = cpu_times()
        rows = data['rows'][:updates]; d = [r['duration'] for r in rows]; starts = [r['start'] for r in rows]; el = (after['time'] - before['time']) / 1000
        workers = [w.url.split('/')[-1].split('?')[0] for w in g.page.workers]
        result = {'runtime': runtime, 'cores': cores, 'pets': len(g.out()), 'updates': len(rows), 'cpuBusy': round(1 - (cpu1[0] - cpu0[0]) / max(1, cpu1[1] - cpu0[1]), 3),
                  'tps': round((len(starts) - 1) / ((starts[-1] - starts[0]) / 1000), 2), 'update': {'median': q(d, 0.5), 'p95': q(d, 0.95), 'above50': sum(x > 50 for x in d)},
                  'durations': [round(x, 1) for x in d], 'captures': [round(r['capture'], 2) for r in rows],
                  'capturing': {'publications': len(data['on']), 'on': sum(data['on']), 'share': round(sum(data['on']) / max(1, len(data['on'])), 3)},
                  'capturePerUpdate': round(sum(r['capture'] for r in rows) / len(rows), 3), 'framesPerSecond': round((after['frames'] - before['frames']) / el, 2),
                  'game': game1, 'gameBefore': game0, 'pagePoses': after['poses'], 'pagePosesBefore': before['poses'], 'workers': workers}
        if cores >= 4:
            worker, earlier = game1['worker'], game0['worker']
            assert POSE_WORKER in workers, workers
            assert worker['live'] and worker['jobs'] > earlier['jobs'], (earlier, worker)
            assert worker['mismatches'] == 0 and worker['verified'] > 0, worker
            poses, first = after['poses'], before['poses'] or {'joined': 0, 'phases': 0}
            assert poses and poses['joined'] > first['joined'] and poses['phases'] > first['phases'], (first, poses)
        else:
            assert POSE_WORKER not in workers, workers
            assert not (game1 or {}).get('worker', {}).get('live') and not (game1 or {}).get('worker', {}).get('jobs'), game1
            assert after['poses'] is None, after['poses']
        g.reloading = True; result['closed'] = {k: v for k, v in close_game(g.page, g.poll).items() if k in ('heap', 'stack')}
        assert not g.errors, g.errors
        return result
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', default='worker', choices=('main', 'worker'))
    parser.add_argument('--cores', type=int, default=8, help='logical processors the first page sees (at least 4)')
    parser.add_argument('--settle', type=int, default=60); parser.add_argument('--updates', type=int, default=200)
    parser.add_argument('--skip-small', action='store_true', help='leave out the page with 2 logical processors')
    parser.add_argument('--alternate', type=int, default=0, help='instead: N pairs of pages, 2 processors then --cores, one after the other (a comparison of the two rules)')
    parser.add_argument('--out', default=None, help='a new folder for the JSON result')
    a = parser.parse_args(); assert a.cores >= 4
    out_dir = Path(a.out) if a.out else None
    if out_dir: out_dir.mkdir(parents=True, exist_ok=False)
    log = lambda *x: print(time.strftime('%X'), *x, flush=True)
    base = handler_for(load_project_assets(), runtime_config=config())

    class Handler(base):
        def log_message(self, *x): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'; result = {'runtime': a.runtime, 'sessions': []}
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                for cores in [2, a.cores] * a.alternate if a.alternate else [a.cores] + ([] if a.skip_small else [2]):
                    row = session(browser, origin, a.runtime, cores, a.settle, a.updates, log); result['sessions'].append(row)
                    log(json.dumps({k: v for k, v in row.items() if k not in ('durations', 'captures')}))
                    if out_dir: (out_dir / 'result.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
                result['status'] = 'passed'
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()
        if out_dir: (out_dir / 'result.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
    print(json.dumps(result), flush=True)


if __name__ == '__main__':
    main()
