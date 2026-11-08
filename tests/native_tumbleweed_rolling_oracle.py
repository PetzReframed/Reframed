def accepted(trace):
 if trace.get('error') or trace.get('overflow'):return False
 rows=trace.get('rows',[]); decisions=trace.get('decisions',[]); continuations=trace.get('continuations',[])
 for d in decisions:
  l,t,r,b=d['rect'];vl,vt,vr,vb=d['viewport'];inside=l<vr and t<vb and r>vl and b>vt
  if d['percent']!=(50 if inside else 20):raise AssertionError('Original rolling decision disagrees with numeric viewport')
 for d in decisions:
  if d['percent']!=50 or not int(d['value'])&255:continue
  if not any(c['token']==d['token'] and c['tick']==d['tick'] and c['physical']==0 and c.get('completed') is True for c in continuations):continue
  same=[r for r in rows if r['token']==d['token']]
  if len({r['tick'] for r in same})>=20 and len({tuple(r['rect']) for r in same})>1:return True
 return False
