"""Bounded V8 allocation sampling for one Chromium Application isolate."""
import json
import time
from collections import Counter

from tests.petz.check_browser_native_application_persistence import cleanup_preserving_error


INTERVAL = 128 * 1024
MAJOR = 'includeObjectsCollectedByMajorGC'
MINOR = 'includeObjectsCollectedByMinorGC'


def start_sampling(session):
    for flags in ((MAJOR, MINOR), (MAJOR,), (MINOR,), ()):
        try:
            session.send('HeapProfiler.startSampling', {'samplingInterval': INTERVAL, **dict.fromkeys(flags, True)})
            return list(flags)
        except Exception as error:
            reason = str(error).lower()
            if not flags or not any(s in reason for s in ('invalid parameters', '-32602', 'unknown parameter', 'unrecognized parameter')):
                raise


def allocation_totals(profile):
    # Each node's selfSize excludes its children. The individual samples are a
    # second representation of the profile; adding them would count bytes twice.
    functions, sources = Counter(), Counter()
    stack = [profile['head']]
    while stack:
        node = stack.pop()
        stack.extend(node.get('children', ()))
        size = node['selfSize']
        if size:
            frame = node['callFrame']
            key = (frame['url'], frame['functionName'], frame['lineNumber'], frame['columnNumber'])
            functions[key] += size
            sources[frame['url']] += size
    return {'attributedBytes': sum(sources.values()), 'sampleCount': len(profile['samples']),
            'sources': [{'url': url, 'bytes': size} for url, size in sources.most_common()],
            'functions': [{'url': url, 'name': name, 'line0': line, 'column0': column, 'bytes': size}
                          for (url, name, line, column), size in functions.most_common()]}


def sample_room_allocations(session, game, raw_path, updates, seconds, lane=None):
    """Own this dedicated CDP session from attachment to detach, including errors."""
    limit, timeout = min(updates, 60), min(seconds, 20)
    try:
        session.send('HeapProfiler.enable')
        try:
            flags = start_sampling(session)
            try:
                start = time.monotonic()
                first = game.tick()
                game.wait(limit, timeout=timeout)
                last = game.tick()
                elapsed = time.monotonic() - start
            finally:
                stopped = cleanup_preserving_error(lambda: session.send('HeapProfiler.stopSampling'), 'Room allocation sample stop')
        finally:
            cleanup_preserving_error(lambda: session.send('HeapProfiler.disable'), 'Room heap profiler disable')
    finally:
        cleanup_preserving_error(session.detach, 'Room allocation profiler detach')
    profile = stopped['profile']
    raw_path.write_text(json.dumps(profile, separators=(',', ':')), encoding='utf-8')
    summary = dict(lane=lane, runtime=game.runtime, isolate='Application dedicated worker' if game.runtime == 'worker' else 'Application page',
                   samplingIntervalBytes=INTERVAL, acceptedCollectionFlags=flags,
                   collectionScope='Flags accepted by the CDP backend; older implementations may ignore extra fields.',
                   bytesScope='Sampled V8 heap allocation estimates from selfSize. External backing storage and GC CPU time are separate measurements.',
                   targetUpdates=limit, timeoutSeconds=timeout, firstTick=first, lastTick=last, elapsedSeconds=elapsed,
                   rawProfile=raw_path.name, **allocation_totals(profile))
    summary_path = raw_path.with_suffix('.json')
    summary_path.write_text(json.dumps(summary, indent=1), encoding='utf-8')
    return {'profile': raw_path.name, 'summary': summary_path.name, 'attributedBytes': summary['attributedBytes'],
            'samples': summary['sampleCount']}
