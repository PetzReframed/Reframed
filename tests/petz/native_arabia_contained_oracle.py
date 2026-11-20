def retained_exit(trace,token,area,container):
    assert not trace['fault'],trace
    rows=trace['rows'];assert rows,trace
    for row in rows:
        assert row['completed'] and not row.get('error'),row
        for state in (row['before'],row['after']):
            assert state['token']==token and state['area']==area and state['host']==container and state['linked'],row
        assert row['before']['id']==row['after']['id'],row
    return rows


import struct
FIELDS=('module','id','selector','properties','rect')
def decode_row(raw):
    b=bytes(raw);assert len(b)==0x2b4
    return dict(module='Toyz/'+b[:260].split(b'\0')[0].decode('latin1').replace('\\','/').split('/')[-1],id=struct.unpack_from('<H',b,0x20c)[0],selector=struct.unpack_from('<i',b,0x208)[0],rect=list(struct.unpack_from('<4i',b,0x210)),properties=list(struct.unpack_from('<37i',b,0x220)))
def i16(n):return ((n+0x8000)&0xffff)-0x8000

def i32(n):return ((n+0x80000000)&0xffffffff)-0x80000000

def clamp(rect,band):
    l,t,r,b=rect;left,top,right,bottom=band
    if l<left+20:d=i32(left-l+20);l+=d;r+=d
    if r>right-20:d=i32(right-r-20);l+=d;r+=d
    if t>bottom-20:d=i32(bottom-t-20);t+=d;b+=d
    if t<top:d=i32(top-t);t+=d;b+=d
    if b>bottom+10:d=i32(bottom+10-b);t+=d;b+=d
    return list(map(i32,[l,t,r,b]))
def committed(proof,parent_raw,child_raw):
    assert not proof['fault'] and not proof['overflow'],proof
    c=proof['commit'];assert c and c['child']['host']==c['parent']['ownHost']
    for name,raw in [('parent',parent_raw),('child',child_raw)]:
        row=c[name];assert row['registered'] and row['saveable'] and not(row['flags']&0x200)
        assert decode_row(raw)=={k:row[k] for k in FIELDS},(name,decode_row(raw),row)
    return c

def restored(proof,parent_raw,child_raw,parent_namespace,child_namespace,live):
    assert not proof['fault'] and not proof['overflow'],proof
    selected=[]
    for raw,namespace in [(parent_raw,parent_namespace),(child_raw,child_namespace)]:
        matches=[r for r in proof['rows'] if r['raw']==list(raw) and r['namespace']==namespace]
        assert len(matches)==1,(namespace,matches)
        row=matches[0];assert row['index']==0 and row['completed'];frame=proof['loads'][row['load']]
        while True:
            assert frame['completed'],frame
            if frame['parent'] is None:break
            frame=proof['loads'][frame['parent']]
        saved=decode_row(raw);identity=row['identity'];resolved=next(s for s in row['stages'] if s['name']=='resolved');pre=next(s for s in row['stages'] if s['name']=='beforeInit')
        assert identity['before']==saved['id']
        if identity['collision'] or i16(saved['id'])<100:
            allocated=identity['allocated'];assert allocated['start']==max(i16(saved['id']),i16(identity['minimum'])) and resolved['id']==allocated['value']
        else:assert 'allocated' not in identity and resolved['id']==saved['id']
        assert pre['id']==resolved['id']
        assert all(pre[k]==saved[k] for k in ('module','selector','properties','rect')),(saved,pre)
        assert pre['owner']==row['initial']['owner']==row['beforeParent']['owner']==row['afterParent']['owner']
        assert row['afterParent']['host']==row['parentHost']
        if 'basketBand' in row:assert row['afterParent']['rect']==clamp(row['beforeParent']['rect'],row['basketBand'])
        current=next(x for x in live if x and x['owner']==pre['owner']);assert current['token']==pre['token'] and current['id']==resolved['id'] and current['registered']
        assert current['module']==saved['module'] and current['selector']==saved['selector']
        assert current['rect'][0]<current['rect'][2] and current['rect'][1]<current['rect'][3]
        selected.append((row,current))
    parent,child=selected
    assert 'basketBand' in child[0] and child[1]['host']==parent[1]['ownHost'] and child[0]['parentHost']==parent[0]['afterParent']['ownHost']
    return selected
