"""Compare fixed-tick Family Room or restored Back Yard gameplay on two loopback release servers.

Start both with room_performance_server.py --release, using the same test harness.
The gate builds a fresh male/female cat pair and one shared, four-breed application
bundle. Each lane uses a new browser context and a fixed clock and UUID sequence.
"""
import argparse
import base64
import hashlib
import json
import math
import re
import subprocess
import tempfile
import time
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen

from playwright.sync_api import sync_playwright
from server.petz.asset_root import ASSET_ROOT
from server.petz.import_assets import load_project_assets
from server.petz.native_application_bundle import export_application_bundle
from server.petz.native_application_resources import application_startup_payload
from server.petz.native_font_transport import load_native_font_packet
from tests.petz.built_pets import build_pets, pet_id
from tests.petz.room_performance_server import runtime_evidence

FIRST_MEASURED = 112
YARD = 'restored-yard-8'
LARGE_YARD = 'restored-yard-12'
FAMILY_ROLES = ('maleCat', 'femaleCat')
YARD_ROLES = FAMILY_ROLES + ('olderMaleCat', 'youngMaleCat', 'secondMaleCat', 'femaleShorthair', 'maleDog', 'femaleDog')


YARD_HOUSEHOLDS = {YARD: YARD_ROLES, LARGE_YARD: YARD_ROLES + ('secondFemaleCat', 'newCalico', 'newScottie', 'lazyCat')}


def first_measured(workload):
    # One arrival every 38 ticks, one last interval before travel, then 72 yard ticks.
    return 3 + 38*len(YARD_HOUSEHOLDS[workload]) + 72 if workload in YARD_HOUSEHOLDS else FIRST_MEASURED



BUNDLE = '/tests/petz/replay-assets/'
START = """({worker,files,end,workload,firstMeasured,allocations,endpointTiming})=>{
 window.replayStatus=null;
 (async()=>{
  const {loadNativeApplicationPayload}=await import('/petz/native-application-loader.js');
  const payload=await loadNativeApplicationPayload({manifestUrl:'/tests/petz/replay-assets/manifest.json'});
  const wasm=await import('/petz/native-wasm-kernels.js');await wasm.nativeWasmKernelsLoaded;
  if(!wasm.nativeWasmKernels.ready)throw Error('Replay requires the shipped WASM kernels.');
  const container=document.querySelector('#game'),audioContext=new AudioContext();
  Object.assign(container.style,{width:'1024px',height:'768px',position:'relative'});
  if(container.clientWidth!==1024||container.clientHeight!==768)throw Error('Unexpected replay workspace dimensions.');
  const options={virtualTime:true,seededUuids:true,replayFiles:files,updateCount:end,trace:100000,closeAfterRun:true};
  options.replayWorkload=workload;options.firstMeasured=firstMeasured;
  if(endpointTiming)options.replayEndpointsOnly=true;
  if(workload==='restored-yard-8'||workload==='restored-yard-12'){
   const {loadRestoredRoomSet}=await import('/petz/browser-restored-room-set.js');
   options.restoredRoomSet=await loadRestoredRoomSet(window.fetch.bind(window));
   options.travel={at:firstMeasured-72,scene:new TextEncoder().encode('Back Yard'+String.fromCharCode(0))};
  }
  if(!worker){
   const {runApplicationStartupCase}=await import('/tests/petz/browser-application-startup-fixture.mjs');
   return await runApplicationStartupCase(payload,container,{...options,optionStorage:sessionStorage,audioContext});
  }
  const {connectBrowserPageWorker}=await import('/petz/browser-native-application-host.js');
  const thread=new Worker('/tests/petz/browser-application-startup-worker.js',{type:'module'});
  try{
   await new Promise((resolve,reject)=>{thread.onmessage=({data})=>{if(data.k==='ready')data.error?reject(Error(data.error)):resolve();};
    thread.onerror=e=>reject(Error(e.message));});
   return await new Promise((resolve,reject)=>{
    const bridge=connectBrowserPageWorker({view:window,worker:thread,roots:{container,optionStorage:sessionStorage,audioContext},
     onMessage:data=>{if(data.k==='done')data.error?reject(Error(data.error)):resolve(data.result);}});
    thread.onerror=e=>reject(Error(e.message));
    const transfer=[];
    if(allocations){
     const {port1,port2}=new MessageChannel();
     window.replayAllocationBoundary=null;
     port1.onmessage=({data})=>{window.replayAllocationBoundary=data;};
     window.resumeReplayAllocation=boundary=>{
      if(boundary.phase!==window.replayAllocationBoundary?.phase||boundary.update!==window.replayAllocationBoundary?.update)
       throw Error('Stale replay allocation boundary.');
      window.replayAllocationBoundary=null;port1.postMessage(boundary);
     };
     options.allocationPort=port2;transfer.push(port2);
    }
    thread.postMessage({k:'run',buffer:bridge.buffer,roots:bridge.roots,payload,...options},transfer);
   });
  }finally{thread.terminate();}
 })().then(result=>window.replayStatus={result},e=>window.replayStatus={error:String(e.stack??e)});
}"""


def check_digest(data, field, location):
    value = data.get(field) if isinstance(data, dict) else None
    if type(value) is not int or not 0 <= value <= 0xffffffff:
        raise ValueError(f'{location}.{field} requires an unsigned 32-bit fingerprint.')


def check_rng(data, location):
    check_digest(data, 'hash', location)
    if type(data.get('draws')) is not int or data['draws'] < 0:
        raise ValueError(f'{location}.draws requires a nonnegative integer.')


def check_fingerprints(row):
    for sample in row['functionalTrace']:
        label = f'update {sample["update"]}'
        for key in ('hash', 'canonical'):
            check_digest(sample.get('actors'), key, label + ' actors')
        check_digest(sample.get('display'), 'hash', label + ' display')
        check_rng(sample.get('random'), label + ' random')
    for key in ('initialDisplay', 'finalDisplay'):
        check_digest(row.get(key), 'hash', key)
    check_rng(row.get('random'), 'final random')
    for pet in row['replay']['saved']:
        digest = pet.get('sha256')
        if not isinstance(digest, str) or not re.fullmatch('[0-9a-f]{64}', digest):
            raise ValueError(f'Saved pet {pet.get("command")} requires a lowercase SHA-256 fingerprint.')


def identity(row, end, workload='family'):
    first = first_measured(workload)
    trace = row['functionalTrace']
    if [s['update'] for s in trace] != list(range(first, end + 1)) or row['updates'] != end:
        raise ValueError('Missing measured update boundaries.')
    check_fingerprints(row)
    if (any(not s['actors']['bytes'] or s['display']['colors'] < 2 for s in trace)
            or not trace[-1]['random']['draws'] or not row['publications'] or trace[-1]['tick'] <= trace[0]['tick']):
        raise ValueError('Missing actor, rendered pixel or RNG observations.')
    admissions, saved = row['replay']['admissions'], row['replay']['saved']
    yard = workload in YARD_HOUSEHOLDS
    count = len(YARD_HOUSEHOLDS.get(workload, FAMILY_ROLES))
    effective = dict(petCount=count, room='Back Yard' if yard else 'Family Room', roomSet='restored' if yard else 'classic')
    if row['replay']['effective'] != effective:
        raise ValueError(f'Unexpected effective replay scene or pet count: {row["replay"]["effective"]}')
    if ([a['update'] for a in admissions] != [3 + 38*i for i in range(count)]
            or sorted(a['slot'] for a in admissions) != list(range(count)) or len({a['command'] for a in admissions}) != count
            or [s['command'] for s in saved] != [a['command'] for a in admissions]
            or any(s['writes'] < 1 for s in saved)):
        raise ValueError('All Case admissions and saved pets are required.')
    if row['closed']['state'] != 'closed':
        raise ValueError('Native Close did not complete.')
    return {key: row[key] for key in ('functionalTrace', 'initialTick', 'finalTick', 'random', 'initialDisplay',
                                      'finalDisplay', 'publications', 'replay')}


def compare(first, other, label):
    for key in first:
        if first[key] == other[key]:
            continue
        if key == 'functionalTrace':
            for a, b in zip(first[key], other[key]):
                if a != b:
                    fields = [k for k in a if a[k] != b[k]]
                    raise ValueError(f'{label}: update {a["update"]} differs in {fields}.')
        raise ValueError(f'{label}: {key} differs.')


def endpoint_identity(row, reference, first, end):
    """Check both complete boundaries and every inexpensive tick/RNG observation against the full lane."""
    trace = reference['functionalTrace']
    if row['updates'] != end or row['closed']['state'] != 'closed' or [s['update'] for s in row['functionalTrace']] != [first, end]:
        raise ValueError('Endpoint lane requires two boundary fingerprints and successful Close.')
    check_fingerprints(row)
    for sample in row['replayTicks']:
        check_rng(sample.get('random'), f'endpoint update {sample["update"]} random')
    expected_ticks = [{k: s[k] for k in ('update', 'tick', 'random')} for s in trace]
    if row['replayTicks'] != expected_ticks:
        raise ValueError('Endpoint lane tick or RNG history differs from full replay.')
    expected = dict(reference, functionalTrace=[trace[0], trace[-1]])
    actual = {k: row[k] for k in expected}
    compare(expected, actual, 'endpoint lane vs full replay')
    return actual


def timing_summary(values):
    ordered = sorted(values)
    return {'p50Ms': ordered[math.ceil(len(values) * .5) - 1],
            'p95Ms': ordered[math.ceil(len(values) * .95) - 1], 'totalMs': math.fsum(values)}


def measured_durations(row, end, first=FIRST_MEASURED):
    # Array index zero is update 1. The fingerprint at FIRST_MEASURED is the
    # starting boundary; the timed transitions end on the following updates.
    values = row['updateDurationsMilliseconds']
    if (row['updates'] != end or len(values) != end or end <= first
            or any(type(v) not in (int, float) or not math.isfinite(v) or v < 0 for v in values)):
        raise ValueError('Expected one finite nonnegative duration for each completed native update.')
    return values[first:end]


def matched_timings(lanes, abba, first_update=FIRST_MEASURED):
    # Called only after all fingerprints, including both runtimes, compare equal.
    pairs = [('A1', 'B1'), ('A2', 'B2')] if abba else [('A1', 'B'), ('A2', 'B')]
    summaries = {k: timing_summary(v) for k, v in lanes.items()}
    deltas = {}
    for first, second in pairs:
        for runtime in ('main', 'worker'):
            a, b = first + '-' + runtime, second + '-' + runtime
            tick_deltas = [y - x for x, y in zip(lanes[a], lanes[b], strict=True)]
            deltas[b + ' minus ' + a] = {
                'summaryDelta': {k: summaries[b][k] - value for k, value in summaries[a].items()},
                'matchedUpdateDelta': timing_summary(tick_deltas)}
    return {'firstUpdate': first_update + 1, 'lastUpdate': first_update + len(next(iter(lanes.values()))),
            'scope': 'Elapsed native update time includes the RNG draw observer. Actor hashing and canvas readback/pixel hashing occur after the timer stops.',
            'percentile': 'nearest rank', 'perUpdateMs': lanes, 'summaries': summaries, 'comparisons': deltas}


def prepare(directory, workload='family'):
    files = []
    try:
        roles = [dict(role=role, reserveHouseholdIds=True) for role in YARD_HOUSEHOLDS[workload]] if workload in YARD_HOUSEHOLDS else FAMILY_ROLES
        household = build_pets(directory / 'pets', *roles)
    except subprocess.CalledProcessError as error:
        detail = (error.stderr or error.stdout or str(error)).strip()
        raise RuntimeError(f'Could not prepare the replay household: {detail[-1500:]}') from error
    for row in household:
        file = row['file']
        files.append({'name': file.name, 'command': pet_id(file), 'stat': row['stat'],
                      'encoded': base64.b64encode(file.read_bytes()).decode('ascii')})
    assets = load_project_assets()
    breeds = {v[1].name: k for k, v in assets.breeds.items()}
    required = ['Alley Cat.cat', 'Dalmatian.dog', 'B+W Shorthair.cat', 'Siamese.cat']
    if workload in YARD_HOUSEHOLDS:
        required.append('Scottie.dog')
    if workload == LARGE_YARD:
        required.extend(('Calico.cat', 'Persian.cat'))
    ids = [breeds[name] for name in required]
    bundle = directory / 'bundle'
    export_application_bundle(application_startup_payload(assets, breed_ids=ids,
                              fonts=load_native_font_packet(ASSET_ROOT / 'native-application-fonts.json')), bundle)
    return files, bundle


def release_evidence(origin):
    evidence = runtime_evidence(origin, True)
    evidence['replayModules'] = {}
    for name in ('controlled-room-replay.mjs', 'browser-application-startup-fixture.mjs', 'browser-application-startup-worker.js'):
        with urlopen(origin + '/tests/petz/' + name, timeout=15) as response:
            if response.headers.get_content_type() != 'text/javascript':
                raise ValueError(f'Replay module {name} was not served as JavaScript.')
            evidence['replayModules'][name] = hashlib.sha256(response.read()).hexdigest()
    return evidence


def wait_allocation_end(page, start, end, timeout):
    deadline = time.monotonic() + timeout
    while True:
        # Direct evaluation also works under the release CSP. Return only the
        # boundary or terminal status, rather than cloning the game's trace.
        state = page.evaluate("""() => ({boundary: window.replayAllocationBoundary,
            terminal: window.replayStatus?.error || (window.replayStatus ? 'replay completed' : null)})""")
        boundary = state['boundary']
        if boundary and boundary.get('phase') == 'stop' and boundary.get('update') == end and not state['terminal']:
            return boundary
        detail = f"expected stop at update {end} after {start}; observed {state}"
        if boundary or state['terminal']:
            raise RuntimeError(f'Worker allocation end boundary missing: {detail}')
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError(f'Worker allocation window exceeded {timeout}s: {detail}')
        page.wait_for_timeout(min(50, remaining * 1000))


def sample_replay_worker(browser, page, origin, raw, start, first, end):
    from tests.petz.check_browser_native_application_persistence import cleanup_preserving_error
    from tests.petz.room_allocation_profile import sample_room_allocations
    from tests.petz.worker_profile_session import WorkerProfileSession

    if start['phase'] != 'start' or start['update'] != first or end - first != 60:
        raise ValueError(f'Unexpected worker allocation start: {start}')
    class Window:
        runtime = 'worker'
        boundary = start

        def tick(self):
            return self.boundary['tick']

        def wait(self, count, timeout):
            if first + count != end:
                raise ValueError('Unexpected worker allocation update count.')
            page.evaluate('boundary=>window.resumeReplayAllocation(boundary)', start)
            self.boundary = wait_allocation_end(page, start, end, timeout)

    window = Window()
    cdp = browser.new_browser_cdp_session()
    try:
        session = WorkerProfileSession(cdp, origin + '/tests/petz/browser-application-startup-worker.js', page.wait_for_timeout)
    except BaseException:
        cleanup_preserving_error(cdp.detach, 'Replay worker target discovery')
        raise
    result = sample_room_allocations(session, window, raw, end-first, 20,
                                     lane={'workload': LARGE_YARD, 'firstMeasuredUpdate': first+1, 'lastMeasuredUpdate': end,
                                           'scope': 'Worker native updates and per-update fingerprinting, before final snapshot and Save/Close.'})
    page.evaluate('boundary=>window.resumeReplayAllocation(boundary)', window.boundary)
    if not result['samples'] or not result['attributedBytes']:
        raise ValueError('Worker allocation sample contained no attributed allocations.')
    return result


def run_lane(browser, origin, worker, files, bundle, end, seconds, workload='family', allocation_path=None, endpoint_reference=None):
    with closing(browser.new_context(viewport={'width': 1200, 'height': 900}, timezone_id='UTC', locale='en-US')) as context:
        def serve(route):
            name = urlsplit(route.request.url).path.removeprefix(BUNDLE)
            if not re.fullmatch(r'manifest\.json|[0-9a-f]{64}\.(?:bin|json)', name):
                route.abort()
                return
            route.fulfill(path=bundle / name, content_type='application/json' if name.endswith('.json') else 'application/octet-stream')
        context.route(origin + BUNDLE + '*', serve)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('crash', lambda _: errors.append('Replay page crashed.'))
        page.goto(origin + '/tests/petz/controlled-room-replay.html')
        page.evaluate(START, {'worker': worker, 'files': files, 'end': end, 'workload': workload,
                              'firstMeasured': first_measured(workload), 'allocations': allocation_path is not None,
                              'endpointTiming': endpoint_reference is not None})
        allocation = None
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            if errors:
                raise RuntimeError(errors[0])
            if allocation_path is not None and allocation is None:
                boundary = page.evaluate('window.replayAllocationBoundary || null')
                if boundary:
                    allocation = sample_replay_worker(browser, page, origin, allocation_path, boundary, first_measured(workload), end)
            if page.evaluate('window.replayStatus !== null'):
                status = page.evaluate('window.replayStatus')
                if 'error' in status:
                    raise RuntimeError(status['error'])
                row = status['result']
                if allocation_path is not None and allocation is None:
                    raise ValueError('Missing worker allocation sample.')
                first = first_measured(workload)
                fingerprint = identity(row, end, workload) if endpoint_reference is None else endpoint_identity(row, endpoint_reference, first, end)
                return fingerprint, measured_durations(row, end, first), allocation
            # Initialization and native Save/Close may present a warning. The native
            # timer is stopped at these boundaries; no real pointer input enters the game.
            box = page.locator('dialog[role=alertdialog][open]').last
            if box.count():
                button = box.get_by_role('button', name=re.compile('^(OK|Yes)$'))
                if button.count() != 1:
                    raise RuntimeError('Unexpected replay dialog: ' + box.inner_text()[:250])
                button.evaluate('(button)=>button.click()')
            page.wait_for_timeout(100)
        raise TimeoutError(f'Replay lane exceeded {seconds} seconds.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('before', 'after'):
        parser.add_argument('--' + name, required=True, help='loopback release server origin')
    parser.add_argument('--updates', type=int, choices=range(2, 121), default=12, metavar='2..120')
    parser.add_argument('--workload', choices=('family', *YARD_HOUSEHOLDS), default='family')
    parser.add_argument('--abba', action='store_true', help='repeat both release builds in A1/B1/B2/A2 order in both runtimes')
    parser.add_argument('--worker-allocations', action='store_true', help='after timing, sample a fresh 60-update restored-yard-12 replay on each Application worker')
    parser.add_argument('--worker-endpoint-timing', action='store_true',
                        help='time two fresh fixed-12 worker lanes with actor/pixel hashes only at both boundaries')
    parser.add_argument('--seconds', type=int, choices=range(30, 301), default=180, metavar='30..300')
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    if args.worker_allocations and (args.workload != LARGE_YARD or args.updates != 60):
        parser.error('--worker-allocations requires --workload restored-yard-12 --updates 60.')
    if args.worker_endpoint_timing and (args.workload != LARGE_YARD or args.updates != 60):
        parser.error('--worker-endpoint-timing requires --workload restored-yard-12 --updates 60.')
    for origin in (args.before, args.after):
        url = urlsplit(origin)
        if url.scheme != 'http' or url.hostname != '127.0.0.1' or not url.port or url.username or url.password or url.path or url.query or url.fragment:
            parser.error('Provide a loopback server as http://127.0.0.1:PORT.')
    if args.before == args.after:
        parser.error('Use separate before and after release servers.')
    args.out.mkdir(parents=True, exist_ok=False)
    report = {'status': 'running', 'workload': args.workload, 'measuredUpdates': args.updates, 'lanes': []}
    def record():
        (args.out / 'result.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    record()
    try:
        report['served'] = {key: release_evidence(url) for key, url in [('before', args.before), ('after', args.after)]}
        if report['served']['before']['replayModules'] != report['served']['after']['replayModules']:
            raise ValueError('Before and after must serve identical replay modules.')
        with tempfile.TemporaryDirectory() as scratch, sync_playwright() as playwright:
            files, bundle = prepare(Path(scratch), args.workload)
            report['petSha256'] = [hashlib.sha256(base64.b64decode(f['encoded'])).hexdigest() for f in files]
            report['manifestSha256'] = hashlib.sha256((bundle / 'manifest.json').read_bytes()).hexdigest()
            browser = playwright.chromium.launch(headless=True)
            reference = None
            durations = {}
            try:
                order = ('A1', 'B1', 'B2', 'A2') if args.abba else ('A1', 'A2', 'B')
                for label in order:
                    origin = args.before if label.startswith('A') else args.after
                    for runtime in ('main', 'worker'):
                        name = label + '-' + runtime
                        report['activeLane'] = name
                        record()
                        fingerprint, elapsed, _ = run_lane(browser, origin, runtime == 'worker', files, bundle,
                                                        first_measured(args.workload) + args.updates, args.seconds, args.workload)
                        (args.out / (name + '.json')).write_text(json.dumps(fingerprint, indent=1), encoding='utf-8')
                        if reference is not None:
                            compare(reference, fingerprint, name)
                        else:
                            reference = fingerprint
                            report['effective'] = fingerprint['replay']['effective']
                        durations[name] = elapsed
                        report['lanes'].append(name)
                        record()
                first = first_measured(args.workload)
                report['timing'] = matched_timings(durations, args.abba, first)
                record()
                if args.worker_endpoint_timing:
                    low = report['workerEndpointTiming'] = {
                        'scope': 'Fresh before/after worker contexts. Actor and pixel hashes at the two endpoints. Native tick and cumulative RNG checked at every boundary. Durations cover the native update, including its RNG observer.',
                        'firstUpdate': first+1, 'lastUpdate': first+args.updates, 'lanes': {}}
                    for name, origin in [('before', args.before), ('after', args.after)]:
                        report['activeLane'] = name + '-worker-endpoints'
                        record()
                        fingerprint, elapsed, _ = run_lane(browser, origin, True, files, bundle, first+args.updates,
                                                           args.seconds, args.workload, endpoint_reference=reference)
                        (args.out / (report['activeLane'] + '.json')).write_text(json.dumps(fingerprint, indent=1), encoding='utf-8')
                        low['lanes'][name] = dict(endpointIdentityMatched=True, perUpdateMs=elapsed,
                                                  over50Ms=sum(v > 50 for v in elapsed), **timing_summary(elapsed))
                        record()
                    low['matchedUpdateDeltaMs'] = timing_summary([b-a for a, b in zip(
                        low['lanes']['before']['perUpdateMs'], low['lanes']['after']['perUpdateMs'], strict=True)])
                    record()
                if args.worker_allocations:
                    report['workerAllocations'] = {}
                    for name, origin in [('before', args.before), ('after', args.after)]:
                        report['activeLane'] = name + '-worker-allocation'
                        record()
                        fingerprint, _, allocation = run_lane(browser, origin, True, files, bundle, first + args.updates,
                                                              args.seconds, args.workload, args.out / (name + '-worker.heapprofile'))
                        compare(reference, fingerprint, report['activeLane'])
                        report['workerAllocations'][name] = dict(identityMatched=True, **allocation)
                        record()
            finally:
                browser.close()
        report['status'] = 'passed'
    except BaseException as error:
        report.update(status='failed', error=str(error)[:2000])
        raise
    finally:
        record()


if __name__ == '__main__':
    main()
