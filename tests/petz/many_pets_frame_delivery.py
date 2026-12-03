"""Page-side frame delivery and update counters for one populated-room measurement."""
PAGE_COUNTERS = """()=>{const runtime=entryModule.applicationSession.runtime;
 const {published,presented,skipped}=runtime.presentation(),{ticks,frames}=runtime.rateCounters();
 return {ms:performance.now(),published,presented,skipped,ticks,frames};}"""


def frame_delivery(before, after):
    seconds = (after['ms'] - before['ms']) / 1000
    if seconds <= 0:
        raise ValueError('The measurement needs positive elapsed page time.')
    deltas = {key: after[key] - before[key] for key in ('ticks', 'frames', 'published', 'presented', 'skipped')}
    if any(count < 0 for count in deltas.values()):
        raise ValueError('A measurement counter restarted inside the sample.')
    return {'wall': seconds, 'fps': round(deltas['frames'] / seconds, 2), 'tps': round(deltas['ticks'] / seconds, 2),
            'ticks': deltas['ticks'], 'frames': deltas['frames'],
            'delivery': {key: deltas[key] for key in ('published', 'presented', 'skipped')}}
