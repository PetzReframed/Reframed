import base64,copy,subprocess,unittest
from tests.petz.native_salon_precipitation_source import ROOT,observe_weather_draw_source,visible_weather_draw

class TemplePrecipitationObserver(unittest.TestCase):
 def test_actual_factory_routes_to_common_draw_and_observer_preserves_return_and_fault(self):
  source=observe_weather_draw_source((ROOT/'web/petz/native-toy-drawing.js').read_text(encoding='utf-8'))
  def module_url(text):
   text=text.replace("from './","from '"+(ROOT/'web'/'petz').as_uri()+"/").replace("from '../shared/","from '"+(ROOT/'web'/'shared').as_uri()+"/").replace('from "./','from "'+(ROOT/'web').as_uri()+'/')
   return 'data:text/javascript;base64,'+base64.b64encode(text.encode('utf-8')).decode('ascii')
  url=module_url(source)
  kitchen=(ROOT/'web/petz/native-kitchen-prop-phases.js').read_text(encoding='utf-8')
  needle="from './native-toy-drawing.js'";self.assertEqual(kitchen.count(needle),1)
  kitchen_url=module_url(kitchen.replace(needle,"from '"+url+"'"))
  factory=(ROOT/'web/petz/native-world-frame-actor-drawing.js').read_text(encoding='utf-8')
  needle="from './native-kitchen-prop-phases.js'";self.assertEqual(factory.count(needle),1)
  factory_url=module_url(factory.replace(needle,"from '"+kitchen_url+"'"))
  import json
  code="import {check} from "+json.dumps((ROOT/'tests/petz/salon-weather-draw-observer-fixture.mjs').as_uri())+";await check("+json.dumps(url)+","+json.dumps(factory_url)+");"
  completed=subprocess.run([str(ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'),'--input-type=module','-'],input=code,cwd=ROOT,capture_output=True,text=True,encoding='utf-8')
  self.assertEqual(completed.returncode,0,completed.stderr)
 def test_draw_observer_preserves_one_original_call_and_hidden_guard(self):
  source=(ROOT/'web/petz/native-toy-drawing.js').read_text(encoding='utf-8')
  observed=observe_weather_draw_source(source)
  self.assertEqual(observed.count('const result=textures.draw(view,view.field112,destination,bounds,clip,253);'),1)
  self.assertEqual(observed.count('textures=createNativeTextureDrawing(world);'),1)
  self.assertIn('!(s.flag3c60&255))return;return drawAlpo',observed)
  self.assertIn('if(rows.length>128)rows.shift()',observed)
  with self.assertRaises(AssertionError):observe_weather_draw_source(observed)
 def test_visible_weather_requires_current_owner_group_draw_and_screen_intersection(self):
  row={'media':{'weather':[0,1],'night':0},'inventory':{'tick':100,'fixtures':[{'token':7,'rect':[10,20,100,200]},{'token':8}]},'weather':{'screen':[0,0,1024,768],'draws':[{'token':7,'group':'SnowD','tick':99,'frame':3,'clip':[10,20,100,200],'bounds':[10,20,100,200]}]}}
  self.assertEqual(len(visible_weather_draw(row)),1)
  for key,value in [('token',8),('group','SnowN'),('group','RainD'),('tick',90)]:
   bad=copy.deepcopy(row);bad['weather']['draws'][0][key]=value;self.assertEqual(visible_weather_draw(bad),[])
  bad=copy.deepcopy(row);bad['inventory']['fixtures'][0]['rect']=[2000,0,2100,100];self.assertEqual(visible_weather_draw(bad),[])

class Bounds(unittest.TestCase):
 def test_success_budget_includes_final_off_updates(self):
  from tests.petz.check_browser_native_salon_precipitation import within_budget
  self.assertTrue(within_budget(240,900,90))
  for values in [(241,900,90),(240,901,90),(240,900,90.001),(225+20,300,20)]:self.assertFalse(within_budget(*values))
if __name__=='__main__':unittest.main()
