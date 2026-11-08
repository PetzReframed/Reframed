def clean(trace):
    assert not trace['error'] and not trace['nativeFault'] and not trace['overflow'],trace

def assert_cycle(trace):
    clean(trace)
    rows=trace['rows']
    starts=[r for r in rows if r['kind']=='click' and r['completed'] and r['before']['mode']==0 and r['after']['mode']==1]
    assert len(starts)==1,trace
    start=starts[0]
    assert start.get('groups')==['StartA'],trace
    run=next((r for r in rows if r['id']>start['id'] and r['kind']=='update' and r['completed'] and r['before']['mode']==1 and r['after']['mode']==2),None)
    assert run,trace
    assert run.get('groups')==['TurnA'],trace
    sounds=[r for r in rows if r['kind']=='sound' and r['parent']==run['id'] and r['completed']]
    assert [(r['sound'],r['loop']) for r in sounds]==[(0,0),(1,1)],trace
    assert len(sounds[1]['handle'])==5,trace
    assert sounds[1]['handle'][2]&255 and sounds[1]['after']['loop']['buffer'],trace
    assert sounds[1]['after']['loop']['handle']==sounds[1]['handle'],trace
    click=next((r for r in rows if r['id']>run['id'] and r['kind']=='click' and r['completed'] and r['before']['mode']==2 and r['after']['mode']==3),None)
    assert click,trace
    assert click.get('groups')==['EndA'],trace
    end=next((r for r in rows if r['id']>click['id'] and r['kind']=='update' and r['completed'] and r['before']['mode']==3 and r['after']['mode']==0),None)
    assert end,trace
    stop=[r for r in rows if r['parent']==end['id'] and r['kind']=='stop' and r['completed']]
    finish=[r for r in rows if r['parent']==end['id'] and r['kind']=='sound' and r['completed']]
    assert len(stop)==1 and [(r['sound'],r['loop']) for r in finish]==[(3,0)] and stop[0]['id']<finish[0]['id'],trace
    assert stop[0]['before']['loop']['handle']==stop[0]['after']['loop']['handle'],trace
    assert stop[0]['before']['loop']['handle']==sounds[1]['handle'],trace
    buffer=sounds[1]['after']['loop']['buffer']
    assert [(r['slot'],r['result']) for r in stop[0].get('buffers',[]) if r['token']==buffer]==[(0x48,0),(0x34,0)],trace

def assert_retirement(trace):
    clean(trace)
    rows=[r for r in trace['rows'] if r['kind']=='destroy']
    assert trace['retired'] and trace['current'] is None and len(rows)==1 and rows[0]['completed'],trace
    assert rows[0]['before']['mode']==2,trace
    assert {r['kind'] for r in rows[0]['retired']}=={'actor','film','mixer'},trace
    assert all(r['freed'] for r in rows[0]['retired']),trace
