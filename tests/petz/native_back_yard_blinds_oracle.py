def visible(r):
    rectangles=[r.get('arg',{}).get(k) for k in ['clip','bounds','viewport']]
    if not all(rectangles):return False
    return max(v[0] for v in rectangles)<min(v[2] for v in rectangles) and max(v[1] for v in rectangles)<min(v[3] for v in rectangles)
def episode(trace):
    assert not trace['error'] and not trace['nativeFault'] and not trace['overflow'],trace
    rows=trace['rows']
    starts=[r for r in rows if r['kind']=='start' and r['completed'] and r['before']['host']=='Crib' and r['after']['host']=='Back Yard']
    if not starts:return None
    start=starts[0]
    assert start['arg']==1 and 200<=start['after']['hold']<=799 and start['after']['variant']==0 and start['after']['finishing']==0,start
    resets=[r for r in rows if r['id']>start['id'] and r['kind']=='reset' and r['completed']]
    if not resets:return None
    reset=resets[0];parent=rows[reset['parent']] if reset['parent'] is not None else None
    assert parent and parent['kind']=='update' and parent['completed'],reset
    assert reset['before']['host']=='Back Yard' and reset['after']['host']=='Crib',reset
    middle=rows[start['id']+1:reset['id']]
    assert not any(r['kind']=='delete' for r in middle)
    opening=[r for r in middle if r['kind']=='draw' and r['completed'] and visible(r) and r['before']['finishing']==0]
    closing=[r for r in middle if r['kind']=='draw' and r['completed'] and visible(r) and r['before']['finishing']==1]
    assert len({r['before']['frame'] for r in opening})>=2,'Opening did not visibly advance'
    assert len({r['before']['frame'] for r in closing})>=2,'Closing did not visibly advance'
    updates=[r for r in middle if r['kind']=='update' and r['completed']]
    assert any(r['before']['hold']>r['after']['hold'] for r in updates),'No natural hold countdown'
    assert any(r['before']['hold']==0 and r['after']['finishing']==1 for r in updates),'No original closing transition'
    return {'start':start['id'],'reset':reset['id'],'startTick':start['after']['tick'],'endTick':reset['after']['tick'],'hold':start['after']['hold']}
