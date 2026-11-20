import struct
from tests.petz.native_arabia_contained_oracle import decode_row,i16,FIELDS
from tests.petz.native_checkpoint_options import checkpoint_option

GIFTS=('Striped Circus Ball','Red and Yellow Circus Ball')
# Source request spells 'and'; the canonical imported module uses 'And'.
MODULES={'Striped Circus Ball':'Toyz/Striped Circus Ball.toy','Red and Yellow Circus Ball':'Toyz/Red And Yellow Circus Ball.toy'}

def selected(control):
    assert control and not control['fault'] and control['removed'] and not control['owned'],control
    name=control['name'];assert name in GIFTS,name
    a=control['attempt'];assert a and a['completed'] and not a.get('error') and a['hostCreated'],a
    assert [x['name'] for x in a['rolls']]==['goal','gift']
    for r in a['rolls']:assert 0<=r['roll']<100 and r['natural']==(r['roll']<(30 if r['name']=='goal' else 20)) and r['effective']
    c=a['choice'];assert c['rolled']==c['draw']&1 and c['selected']==GIFTS.index(name)
    g=a['attachment'];assert g['module']==MODULES[name] and g['ball']>=0 and g['hostBall']==g['ball'] and g['giftBall']==-1
    assert all(g[k] for k in ['root','forward','reciprocal','ballReference','inHost','registered','saveable']) and not(g['flags']&0x200),g
    goal=a['goalRequest'];assert goal=={'id':42,'priority':99,'firstIsGift':True,'secondIsCursor':True},goal
    return g

def exited(control):
    selected(control);r=control['exit'];assert r and r['completed'] and not r.get('error'),r
    assert all(r[k] for k in ['sameGiftOwner','sameHostOwner','sameAreaOwner','hostLinked','hostCleared','detached','registered']),r
    assert r['giftParent']==r['currentArea'],r
    return r

def committed(proof,expected_token,area):
    assert not proof['fault'] and not proof['overflow'],proof
    c=proof['commit'];assert c and c['stored'] and c['gift']['token']==expected_token and c['gift']['host']==area,c
    gift=c['gift'];assert gift['registered'] and gift['saveable'] and not(gift['flags']&0x200)
    raw=checkpoint_option(c['stored'],f"Host {c['namespace']}'s AlpoInfo") or b''
    count=checkpoint_option(c['stored'],f"Host {c['namespace']}'s ListSize");assert count and len(raw)==struct.unpack('<i',count)[0]*692
    rows=[raw[i:i+692] for i in range(0,len(raw),692)]
    matches=[r for r in rows if decode_row(r)=={k:gift[k] for k in FIELDS}];assert len(matches)==1,(matches,gift)
    return matches[0],c['namespace']

def restored(proof,raw,namespace,live):
    assert not proof['fault'] and not proof['overflow'],proof
    matches=[r for r in proof['rows'] if r['raw']==list(raw) and r['namespace']==namespace];assert len(matches)==1,matches
    r=matches[0];assert r['completed'];frame=proof['loads'][r['load']]
    while True:
        assert frame['completed'],frame
        if frame['parent'] is None:break
        frame=proof['loads'][frame['parent']]
    saved=decode_row(raw);identity=r['identity'];resolved=next(x for x in r['stages'] if x['name']=='resolved');pre=next(x for x in r['stages'] if x['name']=='beforeInit')
    assert identity['before']==saved['id']
    if identity['collision'] or i16(saved['id'])<100:
        a=identity['allocated'];assert a['start']==max(i16(saved['id']),i16(identity['minimum'])) and resolved['id']==a['value']
    else:assert 'allocated' not in identity and resolved['id']==saved['id']
    assert pre['id']==resolved['id'] and all(pre[k]==saved[k] for k in ['module','selector','properties','rect'])
    assert pre['owner']==r['initial']['owner']==r['beforeParent']['owner']==r['afterParent']['owner']
    assert r['afterParent']['host']==r['parentHost']
    assert live and live['owner']==pre['owner'] and live['token']==pre['token'] and live['id']==resolved['id'] and live['host']==r['parentHost'] and live['registered']
    assert live['module']==saved['module'] and live['selector']==saved['selector']
    return r
