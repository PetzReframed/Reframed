import struct
from tests.petz.native_arabia_contained_oracle import decode_row,i16,FIELDS
from tests.petz.native_checkpoint_options import checkpoint_option

GIFTS=('Ruby','Diamond','Emerald','Sapphire','DoubloonA','DoubloonB','DoubloonC')

def selected(control):
    assert control and not control['fault'] and control['removed'] and not control['owned'],control
    name=control['name'];assert name in GIFTS,name
    a=control['attempt'];assert a and a['completed'] and not a.get('error') and a['hostCreated'],a
    assert [x['name'] for x in a['rolls']]==['goal','gift']
    for r in a['rolls']:assert 0<=r['roll']<100 and r['natural']==(r['roll']<(50 if r['name']=='goal' else 10)) and r['effective']
    c=a['choice'];assert c['rolled']==c['draw']%7 and c['selected']==GIFTS.index(name)
    g=a['attachment'];assert g['module']==f'Toyz/{name}.toy' and g['ball']>=0 and g['hostBall']==g['ball'] and g['giftBall']==-1
    assert all(g[k] for k in ['root','forward','reciprocal','ballReference','inHost','registered','saveable']) and not(g['flags']&0x200),g
    goal=a['goalRequest'];assert goal=={'id':42,'priority':99,'firstIsGift':True,'secondIsCursor':True},goal
    return g

def exited(control):
    selected(control);r=control['exit'];assert r and r['completed'] and not r.get('error'),r
    assert all(r[k] for k in ['sameGiftOwner','sameHostOwner','sameAreaOwner','hostLinked','hostCleared','detached','registered']),r
    assert r['giftParent']==r['currentArea'],r
    return r

from tests.petz.native_arabia_host_gift_oracle import committed,restored
