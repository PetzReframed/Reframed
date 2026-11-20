import unittest,json,copy
from tests.petz.native_salon_weather_refresh_oracle import assert_checkpoint,assert_fresh
KEY='x:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00'
def sample():
 row={'hostName':'Salon','epoch':'old','controller':1,'checkpointError':None,'canonical':['salonweather','salonweather','saloncloudy'],'liveWeather':[{'token':i,'direct':True} for i in [2,3,4]],'inventory':{'fixtures':[{'token':i} for i in [2,3,4]]},'weather':{'observerError':None,'weatherEnabled':1,'constructionMinute':59,'scheduledMinute':7},'media':{'mode':3,'night':1,'weather':[1,0]}}
 values=[{'name':'WEATHER ENABLED','type':3,'bytes':[1]},{'name':'DAY-NIGHT MODE','type':3,'bytes':[3,0,0,0]}]
 row['inventory']['tick']=100
 row['weather']['screen']=[0,0,100,100]
 row['weather']['draws']=[{'token':3,'group':'RainN','tick':100,'frame':2,'clip':[0,0,100,100],'bounds':[0,0,100,100]}]
 row['media']['props']=[{'visible':False,'day':False},{'visible':True,'day':False}]
 for x in row['inventory']['fixtures']:x.update(id=x['token'],rect=[0,0,100,100])
 return {'row':row,'stored':json.dumps({'version':1,'entries':[[KEY,json.dumps({'values':values})]]})}
class Oracle(unittest.TestCase):
 def test_actual_preferences_empty_host_and_dry_fresh_valid(self):
  c=sample();self.assertTrue(assert_checkpoint(c));r=copy.deepcopy(c['row']);r['epoch']='fresh';r['media']['weather']=[0,0];self.assertTrue(assert_fresh(c,r))
 def test_wrong_preferences_and_same_runtime_rejected(self):
  c=sample();self.assertRaises(AssertionError,assert_fresh,c,c['row']);r=copy.deepcopy(c['row']);r['epoch']='new';r['media']['mode']=0;self.assertRaises(AssertionError,assert_fresh,c,r)
 def test_duplicate_or_wrong_owner_rejected(self):
  c=sample();c['row']['liveWeather'].append({'token':5,'direct':True});self.assertRaises(AssertionError,assert_checkpoint,c)
 def test_serialized_weather_rejected(self):
  c=sample();rec=json.loads(c['stored']);values=json.loads(rec['entries'][0][1]);raw=bytearray(0x2b4);raw[:9]=b'ATWeather';values['values'] += [{'name':"HOST SALON'S LISTSIZE",'type':3,'bytes':[1,0,0,0]},{'name':"HOST SALON'S ALPOINFO",'type':3,'bytes':list(raw)}];rec['entries'][0][1]=json.dumps(values);c['stored']=json.dumps(rec);self.assertRaises(AssertionError,assert_checkpoint,c)
 def test_exact_id_rejects_plain_rain_name(self):
  c=sample();rec=json.loads(c['stored']);values=json.loads(rec['entries'][0][1]);raw=bytearray(0x2b4);raw[:4]=b'Rain';raw[0x20c:0x20e]=(3).to_bytes(2,'little');values['values'] += [{'name':"HOST SALON'S LISTSIZE",'type':3,'bytes':[1,0,0,0]},{'name':"HOST SALON'S ALPOINFO",'type':3,'bytes':list(raw)}];rec['entries'][0][1]=json.dumps(values);c['stored']=json.dumps(rec);self.assertRaises(AssertionError,assert_checkpoint,c)
 def test_stale_draw_and_wrong_prop_rejected(self):
  c=sample();c['row']['weather']['draws'][0]['tick']=94;self.assertRaises(AssertionError,assert_checkpoint,c)
  c=sample();c['row']['media']['props'][1]['visible']=False;self.assertRaises(AssertionError,assert_checkpoint,c)
 def test_zero_rows_accepts_only_empty_payload(self):
  c=sample();rec=json.loads(c['stored']);v=json.loads(rec['entries'][0][1]);v['values'] += [{'name':"HOST SALON'S LISTSIZE",'type':3,'bytes':[0,0,0,0]},{'name':"HOST SALON'S ALPOINFO",'type':3,'bytes':[]}];rec['entries'][0][1]=json.dumps(v);c['stored']=json.dumps(rec);self.assertTrue(assert_checkpoint(c));v['values'][-1]['bytes']=[1];rec['entries'][0][1]=json.dumps(v);c['stored']=json.dumps(rec);self.assertRaises(AssertionError,assert_checkpoint,c)
if __name__=='__main__':unittest.main()
