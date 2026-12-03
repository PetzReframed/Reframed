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


def paired_frame_delivery(before, after):
    """Match live lanes with the same saved pet bytes, roster and admission order."""
    keys = ('counts', 'runtimes', 'presentationFps', 'settle', 'updates', 'seconds', 'householdIds', 'petsByCount', 'roomOptions')
    if before.get('status') != 'passed' or after.get('status') != 'passed' or any(before[k] != after[k] for k in keys):
        raise ValueError('The room measurements did not complete with the same household and configuration.')
    if before['served']['modules'] != after['served']['modules']:
        raise ValueError('The room measurements must serve the same module mode on both revisions.')
    fields = ('runtime', 'presentationFps', 'pets')
    lanes = [(r, f, n) for r in before['runtimes'] for f in before['presentationFps'] for n in before['counts']]
    indexed = []
    for run in (before, after):
        rows = {tuple(row[k] for k in fields): row for row in run['rows']}
        if len(rows) != len(run['rows']) or set(rows) != set(lanes):
            raise ValueError('Each requested room lane must occur exactly once.')
        indexed.append(rows)
    pairs = []
    for lane in lanes:
        pair = dict(zip(fields, lane))
        for metric in ('fps', 'tps', 'updateP95', 'intervalP95'):
            first, second = (rows[lane][metric] for rows in indexed)
            pair[metric] = {'before': first, 'after': second,
                            'delta': round(second - first, 2) if first is not None and second is not None else None}
        pairs.append(pair)
    return {'status': 'passed', **{k: before[k] for k in keys}, 'rows': pairs,
            'served': {'before': before['served'], 'after': after['served']}}
