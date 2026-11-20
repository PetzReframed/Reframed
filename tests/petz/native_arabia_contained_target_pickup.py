"""Public first-press point; Genie handle and Olive parent body are distinct."""
from tests.petz.native_haunted_hourly_moved_setup import pickup_point as ordinary_pickup_point

def pickup_point(row):
    if row.get('kind')!='glmp':return ordinary_pickup_point(row)
    assert row['module']=='Toyz/Genie Lamp.toy','Unrecognized Genie table/module pair'
    body=row['rect'];handle=row['genieHandle']['rect'];l=max(body[0],handle[0]);t=max(body[1],handle[1]);r=min(body[2],handle[2]);b=min(body[3],handle[3])
    if l>=r or t>=b:return None
    return [(l+r-1)//2,(t+b-1)//2]
