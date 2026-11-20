"""Strict sampled stationary hold acceptance; no inference about unsampled updates."""
import math

def stationary_window(rows, *, token, rva, mouse, samples=12):
 assert len(rows)==samples and samples>=2, 'exact bounded stationary sample count'
 previous=None; heading=None; film=None; directions=None
 for row in rows:
  tick=row['tick'];assert isinstance(tick,int) and (previous is None or tick>previous),'distinct increasing native ticks';previous=tick
  a=row['tortoise'];assert a['sameOriginalOwner'] is True,'original native allocation must remain registered'
  assert (a['token'],a['module'],a['rva'])==(token,'Toyz/Desert Tortoise.toy',rva),'exact canonical actor identity'
  assert a['held'] is True,'original cursor-held ownership'
  assert list(row['mouse'])==list(mouse),'native cursor must stay at settled public position'
  viewport=row['viewport'];assert len(viewport)==4
  if isinstance(viewport[0],dict):
   rect=viewport[0];v=[rect[k] for k in ['left','top','right','bottom']]
   assert v[1:]==viewport[1:],'canonical RECT aliases must agree'
  else:v=viewport
  assert all(isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x) for x in v+a['rect']),'finite numeric geometry'
  left,top,right,bottom=v;x,y,end,down=a['rect']
  assert left<right and top<bottom and x<end and y<down,'nonempty viewport and actor rectangles'
  assert x<right and y<bottom and end>left and down>top,'strict native rectangle intersection; exact edge misses are outside'
  assert math.isfinite(a['heading']),'finite facing'
  assert a['left']!=a['right'] and a['film'] in [a['left'],a['right']],'canonical directional film'
  if heading is None:heading=a['heading'];film=a['film'];directions=(a['left'],a['right'])
  assert a['heading']==heading and a['film']==film,'stationary heading and film must both remain constant'
  assert (a['left'],a['right'])==directions,'same original directional films'
 return {'samples':samples,'firstTick':rows[0]['tick'],'lastTick':rows[-1]['tick'],'heading':heading,'film':film,'mouse':list(mouse),'scope':'sampled held still with strict viewport intersection'}
