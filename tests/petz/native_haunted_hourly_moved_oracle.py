import struct
from tests.petz.native_checkpoint_options import checkpoint_option

def healthy(s):
    assert not s.get('error') and not s.get('nativeFault') and not s.get('overflow'),s

def retained(trace,picked,dropped):
    healthy(trace)
    first=[r for r in trace['rows'] if r['complete'] and not r['before']['slotToken'] and r['after']['slotToken']]
    assert first,'No completed ordinary spawn';spawn=first[0]['after']['gift']
    for row in [spawn,picked,dropped,trace['gift']]:
        assert row['alive'] and row['sameOwner'] and row['token']==spawn['token'] and row['module']==spawn['module']
    assert picked['held'] and not dropped['held'] and dropped['inArea']
    points=[p for p in trace['points'] if p['minute']==1]
    assert len(points)==1,'One original minute1 semantic point required'
    point=points[0];assert point['point']!=[140,550] and point['gift']['sameOwner'] and point['gift']['token']==spawn['token']
    endings=[r for r in trace['rows'] if r['complete'] and r['before']['slotToken']==spawn['token'] and r['after']['slotToken']==0 and r['after']['minute']==1]
    assert len(endings)==1 and endings[0]['after']['tick']==point['tick']
    final=endings[0]['after']['gift'];assert final['alive'] and final['sameOwner'] and final['inArea'] and not final['held'] and not final['pending']
    return {'spawnTick':first[0]['after']['tick'],'retainedTick':point['tick'],'point':point['point'],'module':spawn['module']}

def committed_rows(capture):
    healthy(capture);row=capture['row'];assert row['alive'] and row['sameOwner'] and row['inArea'] and not row['held'] and not row['pending']
    stored=capture['stored'];host=capture['hostName'];size=checkpoint_option(stored,f"Host {host}'s ListSize");blob=checkpoint_option(stored,f"Host {host}'s AlpoInfo")
    assert size is not None and len(size)==4 and blob is not None
    n=struct.unpack('<i',size)[0];assert 0<n<=256 and len(blob)==n*0x2b4
    rows=[]
    for i in range(n):
        b=blob[i*0x2b4:(i+1)*0x2b4];rows.append({'module':'Toyz/'+b[:260].split(b'\0')[0].decode('latin1').split('\\')[-1],'id':struct.unpack_from('<H',b,0x20c)[0],'selector':struct.unpack_from('<i',b,0x208)[0],'rect':list(struct.unpack_from('<4i',b,0x210)),'properties':list(struct.unpack_from('<37i',b,0x220))})
    matches=[r for r in rows if r['id']==row['id'] and r['module']==row['module']];assert len(matches)==1
    assert matches[0]=={k:row[k] for k in matches[0]},'Actual committed gift bytes differ'
    return rows


def restored_rows(saved,state):
    """Exact HostLoad bytes before InitToy; subsequent live animation may change RECT."""
    healthy(state);traces=state['restoreTrace'];assert len(traces)==len(saved)
    for row,trace in zip(saved,traces):
        assert trace['module']==row['module'] and trace['saved']==row['id']
        collision=any(not p['self'] and p['id']==row['id'] for p in trace['occupied'])
        expected=row['id'];signed=expected if expected<32768 else expected-65536
        if collision or signed<100:
            occupied={p['id'] for p in trace['occupied'] if not p['unavailable']}|set(trace['reserved'])
            expected=max(signed,trace['minimum']);attempts=0
            while (expected&65535) in occupied:
                expected+=1;attempts+=1;assert attempts<65536
            expected&=65535
        assert trace['assigned']==expected
        assert trace['beforeInit']=={**row,'id':expected},'Exact pre-Init serialization differs'
        live=[p for p in state['toys'] if p['module']==row['module'] and p['id']==expected]
        assert len(live)==1
        for key in ('id','module','selector','properties'):
            assert live[0][key]=={**row,'id':expected}[key],key
        assert live[0]['inArea'] and not live[0]['pending']
        l,t,r,b=live[0]['rect'];assert r>l and b>t,'Live restored geometry not drawable'
