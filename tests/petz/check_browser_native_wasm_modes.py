"""Four fixed startup conditions: exact behavior, not a timing benchmark.

Uses the existing bundle read-only and an empty adopted-pet roster. This covers
20 controlled startup updates, not populated gameplay, persistence or 60 FPS.
State/frame comparison uses existing 32-bit fingerprints, not byte-for-byte dumps.
Run under an external owned-process watchdog (900 seconds).
"""
import argparse
import hashlib
import itertools
import json
from pathlib import Path
import sys
import time

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tests'))
from tests.petz.check_browser_application_startup import run_startup

CONDITIONS = [('main', 'on'), ('main', 'off'), ('worker', 'on'), ('worker', 'off')]
# Runtime identity/readiness and elapsed timing intentionally are not semantics.
SEMANTIC_KEYS = [
    'phase', 'speed', 'random', 'resourcePackets', 'scenes', 'actors', 'mixers',
    'snowSceneRegistered', 'circusRegistered', 'updates', 'publications',
    'initialDisplay', 'finalDisplay', 'initialTick', 'finalTick', 'scriptResets',
    'stack', 'display', 'messages', 'functionalTrace',
]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--evidence-prefix', required=True)
    args = parser.parse_args()
    out = ROOT / args.evidence_prefix
    out.mkdir(parents=True, exist_ok=False)
    bundle = ROOT / 'build/resources/petz/native-application'
    paths = sorted(p for folder in ['web', 'build/resources/petz/native-application']
                   for p in (ROOT / folder).rglob('*') if p.is_file())
    paths += [ROOT / name for name in [
        'build/resources/petz/native-application-fonts.json',
        'tests/petz/check_browser_native_wasm_modes.py',
        'tests/petz/check_browser_application_startup.py',
        'tests/petz/browser-application-startup-fixture.mjs',
        'tests/petz/browser-application-startup-worker.js',
        'tests/petz/native_application_startup_payload.py',
    ]]
    def hashes():
        return {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest()
                for p in paths}
    proof = {'before': hashes(), 'petInputs': [],
             'petScope': 'Empty adopted roster; original resource data pinned in bundle.'}
    result = {'status': 'running', 'scope': __doc__, 'conditions': CONDITIONS,
              'timingUse': 'Diagnostic only; no ranking or speed gate.', 'rows': []}
    def save():
        (out / 'provenance.json').write_text(json.dumps(proof, indent=2), encoding='utf-8')
        (out / 'result.json').write_text(json.dumps(result, indent=2), encoding='utf-8')
    save()
    try:
        for runtime, mode in CONDITIONS:
            assert hashes() == proof['before'], 'Source changed before condition'
            print('CONDITION', runtime, mode, flush=True)
            began = time.monotonic()
            state = run_startup(20, True, runtime == 'worker', bundle,
                                wasm_mode=mode, close_after_run=True, trace=True)
            row = {'runtime': runtime, 'wasmMode': mode,
                   'wallSeconds': time.monotonic() - began, 'state': state}
            result['rows'].append(row)
            save()
            assert len(state['functionalTrace']) == 21
            assert [v['update'] for v in state['functionalTrace']] == list(range(21))
            assert state['closed']['state'] == 'closed'
            assert state['wasm']['mode'] == mode
            assert state['wasm']['main']['ready'] == (mode == 'on')
            if runtime == 'worker':
                assert state['wasm']['worker']['ready'] == (mode == 'on')
            else:
                assert state['wasm']['worker'] is None
            print('COMPLETED', runtime, mode, flush=True)
        comparisons = []
        for a, b in itertools.combinations(result['rows'], 2):
            unequal = [k for k in SEMANTIC_KEYS if a['state'][k] != b['state'][k]]
            comparisons.append({'pair': [a['runtime'] + '-' + a['wasmMode'],
                                         b['runtime'] + '-' + b['wasmMode']],
                                'unequal': unequal})
        result['comparisons'] = comparisons
        assert all(not row['unequal'] for row in comparisons), 'Exact functional parity failed'
        assert hashes() == proof['before'], 'Source changed during functional gate'
        result['status'] = 'passed'
    except BaseException as error:
        result['status'] = 'failed'
        result['error'] = repr(error)
        raise
    finally:
        proof['after'] = hashes()
        proof['changedSource'] = [k for k, v in proof['before'].items()
                                  if proof['after'].get(k) != v]
        if proof['changedSource']:
            result['status'] = 'failed'
            result['sourceError'] = 'Pinned files changed during run'
        save()


if __name__ == '__main__':
    main()
