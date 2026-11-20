from tests.petz.native_salon_precipitation_source import visible_weather_draw
from tests.petz.native_checkpoint_options import checkpoint_option

def canonical(row):
 assert row['canonical']==['salonweather','salonweather','saloncloudy'],row
 assert len(row['liveWeather'])==3 and all(x['direct'] for x in row['liveWeather']),row
 assert {x['token'] for x in row['liveWeather']}=={x['token'] for x in row['inventory']['fixtures']},row
 assert row['controller'] and not row['checkpointError'] and not row['weather']['observerError'],row

def assert_checkpoint(capture):
 row=capture['row'];canonical(row)
 assert row['weather']['weatherEnabled']==1 and row['media']['mode']==3 and row['media']['night']==1,row
 assert sum(row['media']['weather'])==1,row
 assert [x['visible']for x in row['media']['props']]==[bool(row['media']['weather'][1]),bool(row['media']['weather'][0])]
 assert all(not x['day']for x in row['media']['props']) and visible_weather_draw(row),row
 assert checkpoint_option(capture['stored'],'Weather Enabled')==bytes([1])
 assert int.from_bytes(checkpoint_option(capture['stored'],'Day-Night Mode'),'little',signed=True)==3
 # Original Host::Save rows: AlpoInfo contains name/path, never controller/film memory.
 count=checkpoint_option(capture['stored'],f"Host {row['hostName']}'s ListSize")
 rows=checkpoint_option(capture['stored'],f"Host {row['hostName']}'s AlpoInfo")
 if count is None:
  assert rows is None,'Empty native Host must omit both keys'
  return True
 assert len(count)==4
 n=int.from_bytes(count,'little',signed=True);assert n>=0
 if not n:
  assert rows in (None,b''),'Zero rows cannot carry serialized actors'
  return True
 if n:
  assert rows is not None and len(rows)==n*0x2b4
  for i in range(n):
   raw=rows[i*0x2b4:(i+1)*0x2b4]
   actor_id=int.from_bytes(raw[0x20c:0x20e],'little',signed=True)&65535
   assert actor_id not in {x['id']&65535 for x in row['inventory']['fixtures']},'Transient weather actor serialized'
   name=raw[:0x208].lower()
   assert not any(x in name for x in [b'atweather',b'salonsnow',b'salonrain',b'daytocloudy']),raw.hex()
 return True

def assert_fresh(capture,row):
 canonical(row)
 assert row['epoch']!=capture['row']['epoch'],'Same runtime reused'
 assert row['weather']['weatherEnabled']==1 and row['media']['mode']==3 and row['media']['night']==1,row
 assert row['weather']['constructionMinute']==59,row
 assert 0<=row['weather']['scheduledMinute']<60,row
 # Token values may repeat in a fresh heap. Neither the prior kind nor its film frame is restored.
 return True
