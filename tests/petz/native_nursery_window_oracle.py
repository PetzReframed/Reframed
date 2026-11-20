def within_stage(elapsed):
    assert elapsed<=10, 'Window stage exceeded10seconds'

def restored_group(trace, expected, key, elapsed):
    within_stage(elapsed)
    assert not trace['error'] and not trace['nativeFault'] and not trace['overflow'],trace
    assert trace['current']['key']==key, 'Restored Window option name/signed-ID changed'
    return trace['current']['open']==expected and any(r['kind']=='update' and r['completed'] and r.get('after')==expected and r.get('group')==('OpenA' if expected else 'ClosedA') for r in trace['rows'])

def restored_box(loaded, committed_epoch, saved, live):
    assert not loaded['error'] and loaded['epoch']!=committed_epoch,loaded
    assert all(call['completed'] and not call.get('nativeFault') for call in loaded['loads']),loaded
    rows=[r for call in loaded['loads'] for r in call['rows'] if r['id']==saved['id'] and r['module']==saved['module']]
    assert len(rows)==1,(loaded,saved)
    row=rows[0]
    assert {k:row[k] for k in saved}==saved,(saved,row)
    assert row['token']==live['token']
    assert {k:live[k] for k in saved if k!='rect'}=={k:v for k,v in saved.items() if k!='rect'},(saved,live)
    return row
