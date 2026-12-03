"""Rank Chrome .cpuprofile sample locations offline. No browser or third-party dependencies."""
import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path


def site(frame):
    return (frame['functionName'], frame.get('url', ''), str(frame.get('scriptId', '')),
            frame.get('lineNumber', -1), frame.get('columnNumber', -1))


def analyze(profile, stack=None, cutoff_us=2500):
    if cutoff_us <= 0:
        raise ValueError('Positive interval cutoff required.')
    nodes = profile['nodes']
    sites = {n['id']: site(n['callFrame']) for n in nodes}
    if len(sites) != len(nodes):
        raise ValueError('Duplicate profile node id.')
    children = {n['id']: n.get('children', ()) for n in nodes}
    descendants = {c for group in children.values() for c in group}
    if descendants - sites.keys():
        raise ValueError('Unknown child node.')
    active = {}
    pending = [(root, False) for root in sites.keys() - descendants]
    while pending:
        node, inherited = pending.pop()
        if node in active:
            raise ValueError('Multiple parents in profile tree.')
        name = sites[node][0]
        matches = not stack or stack in name or (stack == 'nativeUpdate' and 'updateNativeApplication402f30Task' in name)
        active[node] = inherited or matches
        pending.extend((child, active[node]) for child in children[node])
    if len(active) != len(sites):
        raise ValueError('Cycle in profile tree.')

    samples, deltas = profile['samples'], profile['timeDeltas']
    if len(samples) != len(deltas):
        raise ValueError('Need one preceding timeDelta per sample.')
    rows = defaultdict(Counter)
    gaps, totals = [], Counter()
    elapsed = 0
    previous = None
    for index, (node, delta) in enumerate(zip(samples, deltas)):
        if node not in sites:
            raise ValueError(f'Unknown sampled node id {node}.')
        elapsed += delta  # CDP deltas are signed; preserve the original timeline.
        location = sites[node]
        if active[node]:
            entry = rows[location]
            entry['count'] += 1
            entry['raw'] += delta
            if delta > cutoff_us:
                entry['long'] += 1
                gaps.append((delta, index, elapsed, previous, location))
            elif index and delta > 0:
                entry['short'] += delta
            if delta < 0:
                totals['negativeCount'] += 1
                totals['negativeUs'] += delta
            if index == 0:
                totals['firstUs'] = delta
        previous = location
    for values in rows.values():
        totals.update(values)
    return dict(rows=rows, totals=totals, gaps=gaps, sampleCount=len(samples), deltaSumUs=elapsed,
                profileDurationUs=profile['endTime']-profile['startTime'], cutoffUs=cutoff_us)


def label(location):
    if location is None:
        return '<profile start>'
    name, url, script, line, column = location
    pos = f':{line+1}:{column+1}' if line >= 0 and column >= 0 else ''
    return f'{name or "(anonymous)"} [{script}] {url or "(VM)"}{pos}'


def show(path, args):
    result = analyze(json.loads(path.read_text(encoding='utf-8')), args.stack, args.cutoff_us)
    t = result['totals']
    print(f'{path} | stack={args.stack or "(all)"} | {t["count"]}/{result["sampleCount"]} self samples')
    print(f'Profile {result["profileDurationUs"]/1000:.3f} ms; all signed deltas {result["deltaSumUs"]/1000:.3f} ms. '
          f'Selected preceding intervals: raw {t["raw"]/1000:.3f} ms, short {t["short"]/1000:.3f} ms.')
    print(f'Short excludes the profile-start interval, nonpositive deltas and gaps > {args.cutoff_us} us. '
          f'{len(result["gaps"])} selected long gaps ({sum(g[0] for g in result["gaps"])/1000:.3f} ms); '
          f'{t["negativeCount"]} negative ({t["negativeUs"]} us). Intervals are elapsed time, not CPU attribution.')
    print('self    share   rawPrevMs  shortPrevMs  gaps  function [script] URL:line:column')
    ranked = sorted(result['rows'].items(), key=lambda pair: (-pair[1]['count'], pair[0]))
    for location, r in ranked[:args.top]:
        print(f'{r["count"]:5}  {100*r["count"]/t["count"]:5.1f}%  {r["raw"]/1000:9.3f}  '
              f'{r["short"]/1000:11.3f}  {r["long"]:4}  {label(location)}')
    for delta, index, elapsed, prev, following in sorted(result['gaps'], key=lambda g: -g[0])[:args.gaps]:
        print(f'Gap {delta} us before sample[{index}] at +{elapsed} us: {label(prev)} -> {label(following)}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('profiles', nargs='+', type=Path)
    parser.add_argument('--stack', help='case-sensitive function-name substring anywhere in the stack; nativeUpdate also matches updateNativeApplication402f30Task')
    parser.add_argument('--cutoff-us', type=int, default=2500, help='omit longer preceding intervals from shortPrevMs (default 2500)')
    parser.add_argument('--top', type=int, default=12)
    parser.add_argument('--gaps', type=int, default=3, help='show the largest selected preceding gaps (zero suppresses details)')
    args = parser.parse_args()
    if args.top < 1 or args.gaps < 0 or args.cutoff_us < 1:
        parser.error('Require positive --top and --cutoff-us and nonnegative --gaps.')
    for path in args.profiles:
        show(path, args)


if __name__ == '__main__':
    main()
