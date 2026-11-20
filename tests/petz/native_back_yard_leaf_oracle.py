def episode(trace):
    assert not trace['error'] and not trace['nativeFault'] and not trace['overflow']
    if trace['ambiguous']:return None
    starts=[r for r in trace['rows'] if r['kind']=='play']
    if len(starts)!=1 or not starts[0]['completed']:return None
    start=starts[0];draws=[r for r in trace['rows'] if r['kind']=='draw' and r['completed'] and r['before']['tick']>=start['after']['tick'] and r['before']['frame']==r['after']['frame']]
    def intersects(a,b):return a and b and a[0]<b[2] and a[2]>b[0] and a[1]<b[3] and a[3]>b[1]
    visible=[r for r in draws if intersects(r['arg']['bounds'],r['arg']['clip']) and intersects(r['arg']['bounds'],r['arg']['viewport'])]
    current=trace['current']
    if not current or not current['inArea'] or current['tick']<=start['after']['tick'] or current['position']<current['queue']:return None
    if len({r['before']['frame'] for r in visible})<2:return None
    return {'startTick':start['after']['tick'],'completedTick':current['tick'],'count':start['arg'],'draws':len(visible),'frames':sorted({r['before']['frame'] for r in visible})}
