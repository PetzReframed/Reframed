def acceptance(trace):
 assert not trace['error'] and not trace['nativeFault'] and not trace['overflow'],trace
 rows=trace['rows']
 requests=[r for r in rows if r['kind']=='input' and r['completed'] and r['before']['pending']==0 and r['after']['pending']==1 and r['before']['debounce']>=15 and r['after']['debounce']==0]
 assert len(requests)==2,trace
 opened=next((r for r in rows if r['kind']=='update' and r['completed'] and r['id']>requests[0]['id'] and r['before']['open']==0 and r['after']['open']==1 and 'OpenA' in r.get('groups',[])),None)
 assert opened,trace
 named=[r for r in rows if r['kind']=='named' and r['parent']==opened['id'] and r['completed']]
 sounds=[r for r in rows if r['kind']=='sound' and r['parent']==opened['id'] and r['completed']]
 assert len(named)==1 and [(r['sound'],r['loop']) for r in sounds]==[(4,0)],trace
 song=named[0];handle=song['handle'];assert song['loop']==1 and handle[2]&255 and song['path'] and song['path']==trace['expectedSong'] and sounds[0]['id']<song['id'],trace
 assert song['after']['song']['handle']==handle and (handle[4]&0xffffffff)==song['after']['mixer'],trace
 spinning=next((r for r in rows if r['kind']=='update' and r['completed'] and opened['id']<r['id']<requests[1]['id'] and 'SpinA' in r.get('groups',[])),None)
 assert spinning,trace
 closed=next((r for r in rows if r['kind']=='update' and r['completed'] and r['id']>requests[1]['id'] and r['before']['open']==1 and r['after']['open']==0 and 'CloseA' in r.get('groups',[])),None)
 assert closed,trace
 stops=[r for r in rows if r['kind']=='stop' and r['parent']==closed['id'] and r['completed']]
 sounds=[r for r in rows if r['kind']=='sound' and r['parent']==closed['id'] and r['completed']]
 assert len(stops)==1 and [(r['sound'],r['loop']) for r in sounds]==[(1,0)] and stops[0]['id']<sounds[0]['id'],trace
 stop=stops[0];assert stop['before']['song']['handle']==handle==stop['after']['song']['handle'],trace
 buffer=song['after']['song']['buffer']
 assert [(r['slot'],r['result']) for r in stop.get('buffers',[]) if r['token']==buffer]==[(0x48,0),(0x34,0)],trace
 assert any(r['kind']=='update' and r['completed'] and r['id']>closed['id'] and r['after']['open']==0 and 'RestA' in r.get('groups',[]) for r in rows),trace
 return {'open':opened,'song':song,'spin':spinning,'close':closed,'stop':stop}
