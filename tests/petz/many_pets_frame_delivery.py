"""Page-side frame delivery and update counters for one populated-room measurement."""
PAGE_COUNTERS = """()=>{const runtime=entryModule.applicationSession.runtime;
 const {published,presented,skipped,phaseScratch}=runtime.presentation(true),{ticks,frames}=runtime.rateCounters();
 return {ms:performance.now(),published,presented,skipped,ticks,frames,...(phaseScratch?{phaseScratch}:{})};}"""


# Count each opportunity the display had to show a different game frame.
# A main-thread stall can advance several game frames between two browser paints.
OBSERVE_PAINTS = """()=>{
 const runtime=entryModule.applicationSession.runtime;
 const counters=READ_COUNTERS,before=counters();
 let previousCount=before.frames,previousPaint=null,handle;
 let observations=0,coalesced=0,hidden=document.hidden,first=null,last=null,restarted=false;
 const gaps=[];
 function visibility(){hidden||=document.hidden;}
 function paint(timestamp){
  const count=runtime.rateCounters().frames;
  if(count!==previousCount){
   if(count<previousCount){restarted=true;return;}
   coalesced+=count-previousCount-1;
   if(previousPaint!==null&&gaps.length<32768)gaps.push(timestamp-previousPaint);
   first??=timestamp;last=timestamp;
   previousPaint=timestamp;previousCount=count;observations++;
  }
  handle=requestAnimationFrame(paint);
 }
 document.addEventListener('visibilitychange',visibility);
 handle=requestAnimationFrame(paint);
 return ()=>{cancelAnimationFrame(handle);document.removeEventListener('visibilitychange',visibility);
  return {before,after:counters(),gaps,observations,coalesced,hidden,first,last,restarted};};
}""".replace('READ_COUNTERS', PAGE_COUNTERS)


def visible_frame_pacing(sample):
    """Intervals between browser animation callbacks which observed new game content."""
    from math import ceil, isclose, isfinite

    gaps = sample['gaps']
    if sample['hidden'] or sample['restarted'] or len(gaps) != max(0, sample['observations'] - 1):
        raise ValueError('Visible frame sampling was interrupted or exhausted its capacity.')
    if any(not isfinite(gap) or gap <= 0 for gap in gaps):
        raise ValueError('Visible frames need increasing browser timestamps.')
    if gaps and not isclose(sum(gaps), sample['last'] - sample['first'], abs_tol=0.01):
        raise ValueError('The visible frame intervals do not cover the observation window.')
    ordered = sorted(gaps)

    def percentile(fraction):
        return round(ordered[ceil(len(ordered) * fraction) - 1], 2) if ordered else None

    return {'observations': sample['observations'], 'coalesced': sample['coalesced'],
            'p50Ms': percentile(0.5), 'p95Ms': percentile(0.95), 'p99Ms': percentile(0.99),
            'maxMs': round(ordered[-1], 2) if ordered else None,
            'over50Ms': sum(gap > 50 for gap in gaps), 'over100Ms': sum(gap > 100 for gap in gaps)}


def update_budget(durations, publication):
    """Time in synchronous frame publication and everything else on each update."""
    if not durations or len(durations) != len(publication):
        raise ValueError('Expected one publication time per completed update.')
    outside = []
    for total, frame in zip(durations, publication):
        if not 0 <= frame <= total:
            raise ValueError('Frame publication must fit inside its update.')
        outside.append(total - frame)

    def summary(values):
        times = sorted(values)
        return dict(medianMs=round(times[len(times) // 2], 1),
                    p95Ms=round(times[int(len(times) * .95)], 1),
                    over50Ms=sum(ms > 50 for ms in times))

    index = max(range(len(durations)), key=durations.__getitem__)
    slowest = dict(index=index, totalMs=round(durations[index], 1), publicationMs=round(publication[index], 1),
                   outsidePublicationMs=round(outside[index], 1))
    return dict(publication=summary(publication), outsidePublication=summary(outside), slowest=slowest)


def frame_delivery(before, after):
    seconds = (after['ms'] - before['ms']) / 1000
    if seconds <= 0:
        raise ValueError('The measurement needs positive elapsed page time.')
    deltas = {key: after[key] - before[key] for key in ('ticks', 'frames', 'published', 'presented', 'skipped')}
    if any(count < 0 for count in deltas.values()):
        raise ValueError('A measurement counter restarted inside the sample.')
    extra = {}
    if 'phaseScratch' in before and 'phaseScratch' in after:
        scratch = {k: after['phaseScratch'][k] - value for k, value in before['phaseScratch'].items()}
        if any(n < 0 for n in scratch.values()) or not scratch['pooled'] <= scratch['cpuIntermediate'] <= scratch['intermediate']:
            raise ValueError('Inconsistent motion phase counters.')
        extra['phaseScratch'] = scratch
    return {**extra, 'wall': seconds, 'fps': round(deltas['frames'] / seconds, 2), 'tps': round(deltas['ticks'] / seconds, 2),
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
        old, new = (rows[lane] for rows in indexed)
        if all('overBudgetUpdates' in row and row['updates'] > 0 for row in (old, new)):
            first, second = (100 * r['overBudgetUpdates'] / r['updates'] for r in (old, new))
            pair['overBudgetPct'] = {'before': round(first, 2), 'after': round(second, 2),
                                     'delta': round(second - first, 2)}
        old, new = (rows[lane].get('visibleFramePacing') for rows in indexed)
        if (old is None) != (new is None):
            raise ValueError('Only one revision recorded visible frame pacing.')
        if old is not None:
            pair['visibleFramePacing'] = {'before': old, 'after': new}
        scratch = {label: rows[lane]['phaseScratch'] for label, rows in zip(('before', 'after'), indexed)
                   if 'phaseScratch' in rows[lane]}
        if scratch:
            pair['phaseScratch'] = scratch
        pairs.append(pair)
    return {'status': 'passed', **{k: before[k] for k in keys}, 'rows': pairs,
            'served': {'before': before['served'], 'after': after['served']}}
