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
--alternate N runs N pairs of pages instead, 2 processors then --cores each time, for comparing the two rules.
--scene refused|dressed runs one page with the worker allowed instead:
- refused: with the cat and the dog out and drawn by the worker, one of them is put back into the Case (the removal
  virtual, as check_browser_native_max_pets does; noted) and comes out again. A pet coming out of the Case is clipped
  at its edge (the clip effect), which the worker does not draw: the worker must report it unsupported, the pet must
  be captured for the game's thread while it is held back and for the worker again afterwards, the other pet's jobs
  must go on, and no self-check may fail. The pet goes in and out again (eight times at most) until a job of it left
  while it was clipped: that takes two captured updates in a row within about a second;
- dressed: a Chinchilla Persian that wears the breed's bow (an added clothing row of its LnZ; its LnZ seed is chosen
  at its load, world.loadPetLnzMember, as the Node fixture's lnzSeed does; a session in which she has no bow all
  the same is started again, six at most) and a cat of the catalog's first cat breed, without clothes. (The dog of the other modes wears a flat row of its breed's own.) Both must be
  drawn by the worker with every self-check passing; then the bow is taken off in place (Clothing::RemoveItemFromPet
  42a650, what a press on the bow reaches in the Salon, called here without making the garment for the cursor; noted)
  and two more self-checks must pass with none failing.
Both record, for each pet, the draws captured for the worker and for the game's thread, the poses the game's thread
drew, and the page's published, presented and skipped frames."""
import argparse, ctypes, json, sys, tempfile, threading, time
from pathlib import Path
sys.path.insert(0, '.')
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.runtime_config import load_runtime_config
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_many_pets import Game
from tests.petz.check_browser_native_max_pets import PUT_BACK
from tests.petz.check_browser_native_family_mode_upgrade import close_game

ROWS = """R=>{const {world:w,heap:h}=R.owners,out={};for(let i=0;i<w.global66a59c;i++){const b=h.bytes(w.global66a598,i*0x430+0x202,0x100),t=String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const m=/\\\\Resource\\\\(Catz|Dogz)\\\\/i.exec(t);if(m&&out[m[1].toLowerCase()]===undefined)out[m[1].toLowerCase()]=i;}return out;}"""
# Read-only timing where the game runs: the update (402f30) and the capture rule's decision at every publication.
HOOK = r"""async(R,C,G)=>{const w=R.owners.world,U=await import('/petz/native-application-update.js');
 if(!G.pw){const u=U.createNativeApplicationUpdate(w),P=w.nativeBallzPoseFrames,pw=G.pw={rows:[],on:[],pets:{},rendered:0,cur:null,live:false},now=()=>performance.now(),last=new WeakMap();
  w.updateNativeApplication402f30Task=function*(app){const t=now();if(pw.live)pw.cur={start:t,capture:0};yield* u.updateNativeApplication402f30Task(app);if(pw.live&&pw.cur){pw.cur.duration=now()-t;pw.rows.push(pw.cur);pw.cur=null;}};
  if(P){const observe=P.observe,drawn=P.drawn,set=P.setCapturing,render=P.render;
   P.observe=(...a)=>{const t=now();try{return observe(...a);}finally{if(pw.cur)pw.cur.capture+=now()-t;}};
   P.drawn=(...a)=>{const t=now(),part=P.snapshots(a[0])?.current?.replica!=null;try{return drawn(...a);}finally{if(pw.cur)pw.cur.capture+=now()-t;
    // A draw that was captured: for the worker (no copy of the Ballz was kept here; a continuous step's job left
    // with it) or for this thread.
    const s=P.snapshots(a[0])?.current;if(pw.live&&s&&last.get(a[0])!==s){last.set(a[0],s);const row=pw.pets[a[0].execution.field3694&65535]??={away:0,here:0,jobs:0};row[s.ballzBefore?'here':'away']++;if(part&&s.native)row.jobs++;}}};
   P.render=(...a)=>{const out=render(...a);if(pw.live&&out)pw.rendered++;return out;};
   P.setCapturing=on=>{if(pw.live)pw.on.push(on?1:0);return set(on);};}}
 G.pw.rows.length=0;G.pw.on.length=0;G.pw.pets={};G.pw.rendered=0;G.pw.live=true;return true;}"""
STOP = "(R,C,G)=>{G.pw.live=false;return{rows:G.pw.rows,on:G.pw.on,pets:G.pw.pets,rendered:G.pw.rendered};}"
GAME = "R=>R.owners.world.nativeBallzPoseFrames?.stats?.()??null"
PAGE = "()=>{const r=entryModule.applicationSession.runtime,s=r.presentation();return{time:performance.now(),...r.rateCounters(),poses:s.poses??null,published:s.published,presented:s.presented,skipped:s.skipped};}"
POSE_WORKER = 'browser-ballz-pose-worker.js'
# The WM_COMMAND a Pick A Pet row posts (check_browser_many_pets ADMIT), for the original Case of two slots.
ADMIT = """(R,C,G,id)=>{const {world:w,messages}=R.owners,s=w.global66ab54.execution,k=[0,1].findIndex(i=>s[i?'field3da8':'field3d98'].fieldc===null);if(k<0)return -1;
 s.field3dc0=k;if(!messages.hostServices.postMessageA(w.getShlGlobals().field540,273,id,0))throw Error('WM_COMMAND not posted');return k;}"""
# Whether a pet out is drawn with the clip effect (PetSprite +32a0, BallState +e8), or null when it is not out.
CLIPPED = "(R,C,G,id)=>{const {manager}=R.owners,a=manager.actors.slice(0,manager.actorCount).find(x=>{try{return x&&(x.execution.field3694&65535)===id;}catch{return false;}});try{return a?a.execution.flag32a0&255:null;}catch{return null;}}"
# The catalog row of a cat breed by its file name.
BREED = r"""(R,C,G,name)=>{const {world:w,heap:h}=R.owners;for(let i=0;i<w.global66a59c;i++){const b=h.bytes(w.global66a598,i*0x430+0x202,0x100),t=String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 if(t.toLowerCase().endsWith('\\catz\\'+name.toLowerCase()+'.cat'))return i;}return null;}"""
# check_browser_many_pets' INSERT with the first slot's pet given LnZ seed 18 at its load (470390's argument): that
# Chinchilla Persian wears the breed's bow.
SEEDED = """async(R,C,G,[slot,row])=>{const {createNativeLnzLoading}=await import('/petz/native-lnz-loading.js'),w=R.owners.world,a=w.global66aacc,s=a.execution;if(s['field'+(0x3cf0+slot*16).toString(16)]!==null)return false;s.field3d04=slot;
 let first=slot===0;if(first)w.loadPetLnzMember=(_pet,lnz,path,reference,seed)=>{createNativeLnzLoading(w).load(lnz,path,reference,first?18:seed);first=false;};
 try{return w.insertNativeAdoptionPet4ddfe0(a,3000+row,1,1);}finally{delete w.loadPetLnzMember;}}"""
# The clothing of every pet out: flat rows (textures on the pet's own balls) and added rows (balls of their own).
CLOTHES = """async R=>{const {nativeLnzClothingAllocationView}=await import('/petz/native-lnz-clothing-construction.js'),{manager}=R.owners,out={};
 for(const a of manager.actors.slice(0,manager.actorCount)){try{const s=a.execution,id=s.field3694&65535;if(id<3000||id>=4000)continue;const c=nativeLnzClothingAllocationView(s.field4b64.field462c);out[id]={flat:c.field4,added:c.field10};}catch{}}
 return out;}"""
# Clothing::RemoveItemFromPet 42a650 for the first ball of the pet's last added row.
TAKE_OFF = """async(R,C,G,id)=>{const {createNativeClothingSlots}=await import('/petz/native-clothing-slots.js'),{nativeLnzClothingAllocationView,createNativeLnzClothingConstruction}=await import('/petz/native-lnz-clothing-construction.js'),{world,manager}=R.owners;
 const pet=manager.actors.slice(0,manager.actorCount).find(a=>a&&(a.execution.field3694&65535)===id),s=pet.execution,c=nativeLnzClothingAllocationView(s.field4b64.field462c),row=createNativeLnzClothingConstruction(world).vectorEntry(c,0xc,'added',c.field10-1);
 return createNativeClothingSlots(world).removeItemFromPet(s.field4b64.field462c,pet,s.field3080.fieldc.field184.field8+row.field10c,new Uint8Array(0xc4));}"""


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


class Undressed(Exception):
    """The adopted Chinchilla Persian came out without the breed's bow."""


def scene(browser, origin, runtime, cores, kind, settle, updates, log):
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    context.add_init_script("Object.defineProperty(Navigator.prototype,'hardwareConcurrency',{get:()=>%d,configurable:true});" % cores)
    try:
        g = Game(browser, context, origin, runtime, log); rows = g.native(ROWS); result = {'runtime': runtime, 'cores': cores, 'scene': kind}

        def reach(done, what, seconds=600):
            until = time.monotonic() + seconds
            while True:
                g.check(); stats = g.native(GAME)
                if stats and stats.get('worker', {}).get('live') and done(stats['worker']): return stats['worker']
                assert time.monotonic() < until, (what, stats, [w.url for w in g.page.workers])
                g.page.wait_for_timeout(500)

        def window(name, run):
            g.native(HOOK); page0 = g.page.evaluate(PAGE); game0 = g.native(GAME)['worker']; cpu0 = cpu_times(); run()
            data = g.native(STOP); page1 = g.page.evaluate(PAGE); game1 = g.native(GAME)['worker']; cpu1 = cpu_times()
            row = {'updates': len(data['rows']), 'cpuBusy': round(1 - (cpu1[0] - cpu0[0]) / max(1, cpu1[1] - cpu0[1]), 3), 'capturing': {'publications': len(data['on']), 'on': sum(data['on'])},
                   'pets': data['pets'], 'posesDrawnOnGameThread': data['rendered'], 'game': game1, 'gameBefore': game0, 'pagePoses': page1['poses'], 'pagePosesBefore': page0['poses'],
                   'frames': {k: page1[k] - page0[k] for k in ('published', 'presented', 'skipped')}}
            result[name] = row; log(name, json.dumps(row))
            assert game1['live'] and game1['mismatches'] == 0 and game1['jobs'] > game0['jobs'], (game0, game1)
            first = page0['poses'] or {'joined': 0}
            assert page1['poses'] and page1['poses']['joined'] > first['joined'], (first, page1['poses'])
            # A frame in flight at either end of the window is neither presented nor skipped yet.
            assert abs(row['frames']['published'] - row['frames']['presented'] - row['frames']['skipped']) <= 2, row['frames']
            return row

        if kind == 'refused':
            g.adopt(2, [rows['catz'], rows['dogz']]); g.help_boxes()
            assert g.area() == 'Family Room' and len(g.out()) == 2, (g.area(), g.out())
            reach(lambda w: w['jobs'] >= 20, 'the pose worker did not start drawing'); g.wait(settle)
            back, other = g.out()

            def come_out():
                # The clip effect lasts about a second and a job needs two captured updates in a row, so on a busy
                # machine the pet may be out before the worker has seen it clipped: it then goes in and comes out again.
                trips = result['trips'] = []
                while not (trips and trips[-1]['refused']):
                    assert len(trips) < 8, ('the pet that came out of the Case was not refused', trips)
                    before = g.native(GAME)['worker']; g.native(PUT_BACK, back); until = time.monotonic() + 60
                    while back in g.out():
                        assert time.monotonic() < until, ('the pet did not go back into the Case', g.state()); g.page.wait_for_timeout(100)
                    g.wait(10); assert g.native(ADMIT, back) >= 0, g.state(); until = time.monotonic() + 120; clipped = 0
                    while time.monotonic() < until:
                        g.check(); g.help_boxes(); clip = g.native(CLIPPED, back); clipped += bool(clip)
                        if back in g.out() and not clip and clipped: break
                        g.page.wait_for_timeout(50)
                    assert back in g.out() and clipped, ('the pet did not come out of the Case clipped', clipped, g.state())
                    g.wait(20); now = g.native(GAME)['worker']
                    trips.append({'clippedReads': clipped, 'refused': now['unsupported'] > before['unsupported'], 'jobs': now['jobs'] - before['jobs']})
                g.wait(updates)

            row = window('refused', come_out); pets = row['pets']
            assert row['game']['unsupported'] > row['gameBefore']['unsupported'], row
            assert pets.get(str(back), {}).get('here', 0) > 0 and pets[str(back)]['away'] > 0, pets
            assert pets.get(str(other), {}).get('jobs', 0) > 0, pets
        else:
            bow = g.native(BREED, 'Chinchilla Persian'); assert bow is not None
            g.adopt(2, [bow, rows['catz']], insert=SEEDED); g.help_boxes()
            assert g.area() == 'Family Room' and len(g.out()) == 2, (g.area(), g.out())
            worn = result['clothes'] = g.native(CLOTHES); dressed = [k for k, v in worn.items() if v['added'] and not v['flat']]; plain = [k for k, v in worn.items() if not v['added'] and not v['flat']]
            if not dressed: raise Undressed(worn)  # the seed does not settle the bow in every session
            assert len(dressed) == 1 and len(plain) == 1 and sorted(int(k) for k in worn) == sorted(g.out()), worn
            reach(lambda w: w['jobs'] >= 20 and w['verified'] >= 2, 'the pose worker did not start drawing'); g.wait(settle)
            row = window('dressed', lambda: g.wait(updates))
            assert all(row['pets'].get(k, {}).get('jobs', 0) > 0 for k in dressed + plain), row['pets']

            def undress():
                before = g.native(GAME)['worker']; assert g.native(TAKE_OFF, int(dressed[0])) is True
                after = result['clothesAfter'] = g.native(CLOTHES); assert after[dressed[0]] == {'flat': 0, 'added': 0}, after
                reach(lambda w: w['verified'] >= before['verified'] + 2, 'no self-check after the bow came off', 180); g.wait(updates // 2)

            row = window('undressed', undress)
            assert row['game']['verified'] >= row['gameBefore']['verified'] + 2, row
            assert all(row['pets'].get(k, {}).get('jobs', 0) > 0 for k in dressed + plain), row['pets']
        result['workers'] = [w.url.split('/')[-1].split('?')[0] for w in g.page.workers]; assert POSE_WORKER in result['workers'], result['workers']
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
    parser.add_argument('--scene', default=None, choices=('refused', 'dressed'), help='instead: one page with a pet the worker refuses, or with a dressed pet')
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
                while a.scene and not result['sessions']:
                    try: result['sessions'].append(scene(browser, origin, a.runtime, a.cores, a.scene, a.settle, a.updates, log))
                    except Undressed as error:
                        result.setdefault('undressed', []).append(error.args[0]); log('no bow', error.args[0])
                        assert len(result['undressed']) < 6, 'No Chinchilla Persian with a bow in six sessions'
                for cores in [] if a.scene else [2, a.cores] * a.alternate if a.alternate else [a.cores] + ([] if a.skip_small else [2]):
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
