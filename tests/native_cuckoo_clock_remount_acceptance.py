"""Cuckoo-specific durable bytes and completed drop acceptance; no runtime mutation."""
import struct
MODULE = r'\Resource\Toyz\Cuckoo Clock.toy'

def saved_clock(blob, physical, row):
    assert len(blob) % 0x2b4 == 0
    matches=[]
    for offset in range(0,len(blob),0x2b4):
        b=blob[offset:offset+0x2b4]
        module=b[:0x104].split(b'\0',1)[0].decode('latin1')
        identity=struct.unpack_from('<h',b,0x20c)[0]
        if module==MODULE and identity==row['id']:
            matches.append(b)
    assert len(matches)==1, 'exact saved clock must occur once'
    b=matches[0]
    assert physical==b'\0', 'mounted Physical must be durably zero'
    assert list(struct.unpack_from('<4i',b,0x210))==row['rect']
    assert list(struct.unpack_from('<37i',b,0x220))==row['properties']
    return True

def mounted(drop):
    assert drop['complete'] and not drop.get('error')
    assert drop['before']['token']==drop['after']['token']
    assert drop['after']['physical']==0 and drop['after']['depth']==-50000
    assert drop['after']['overlay']==0 and not drop['after']['held']
    return True

def restored(before,after):
    assert before['epoch']!=after['epoch']
    assert after['canonical'] and after['inArea'] and not after['held']
    for key in ('id','module','rect','properties'):
        assert before[key]==after[key], key
    assert after['physical']==0 and after['depth']==-50000
    return True
