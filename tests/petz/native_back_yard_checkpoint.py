"""Lossless AlpoInfo decoding and exact Back Yard stock/Hole checkpoint oracle."""
import struct
from tests.petz.native_checkpoint_options import checkpoint_option

FIELDS=('rawPath','name','id','selector','rect','properties')

def decode_alpo_info(checkpoint,host):
    payload=checkpoint_option(checkpoint,f"Host {host}'s AlpoInfo")
    count=checkpoint_option(checkpoint,f"Host {host}'s ListSize")
    assert payload is not None and count is not None, 'Missing saved Host rows/count'
    assert len(count)==4 and len(payload)%0x2b4==0, 'Malformed saved Host bytes'
    assert struct.unpack('<i',count)[0]==len(payload)//0x2b4, 'ListSize disagrees with AlpoInfo'
    rows=[]
    for offset in range(0,len(payload),0x2b4):
        raw=payload[offset:offset+0x2b4]
        def text(start):
            value=raw[start:start+260]
            assert b'\0' in value, 'Unterminated AlpoInfo text'
            return value.split(b'\0',1)[0].decode('latin1')
        rows.append({'rawPath':text(0),'name':text(0x104),'bytes':list(raw),
                     'id':struct.unpack_from('<H',raw,0x20c)[0],
                     'selector':struct.unpack_from('<i',raw,0x208)[0],
                     'rect':list(struct.unpack_from('<4i',raw,0x210)),
                     'properties':list(struct.unpack_from('<37i',raw,0x220))})
    return rows

def assert_saved_bijection(saved,stock,holes):
    """Every row must match one live actor; unknown/duplicate rows fail."""
    assert all(h['canonicalHole'] and h['registered'] and h['inArea'] and h['saveable']
               and h['name']=='Hole' for h in holes), holes
    expected=stock+holes
    assert all(r['registered'] and r['inArea'] and r['saveable'] for r in expected),expected
    assert len({r['id'] for r in expected})==len(expected),expected
    assert len(saved)==len(expected),(saved,expected)
    pending=[{k:r[k] for k in FIELDS} for r in expected]
    for row in saved:
        actual={k:row[k] for k in FIELDS}
        assert actual in pending,('Unexpected saved row',row,pending)
        pending.remove(actual)
    assert not pending,pending
