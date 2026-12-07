import unittest,re,json,subprocess
from tests.petz import native_south_seas_gift_completion_source as source
from tests.petz.native_south_seas_gift_completion_oracle import selected
from tests.petz.test_native_arabia_host_gift_oracle import control
class Source(unittest.TestCase):
 def test_original_gift_order_and_unique_forwarding(self):
  original=(source.ROOT/'web/petz/native-south-seas-lifecycle.js').read_text(encoding='utf8')
  names=json.loads(re.search(r"const GIFTS=(\[[^;]+?\])\.map",original).group(1).replace("'",'"'))
  self.assertEqual(tuple(names),source.GIFTS)
  out=source.lifecycle(original);self.assertEqual(out.count('const goalRoll=rand()%100'),1);self.assertEqual(out.count('const giftRoll=rand()%100'),1)
  self.assertIn('goalRoll<50',out);self.assertIn('giftRoll<10',out);self.assertIn('const draw=rand()>>>0;toy=giveGift(host,GIFTS[giftChoice(world,draw,draw%7)])',out)
  self.assertIn('if(slot===0x7c)return giftExit(world,area,()=>{createWideSouthSeasWaveContact(world).retire(area);invoke(area,area.field0,0x13c);return createNativeFamilyRoomLifecycle(world).exit(area);});',out)
  self.assertNotIn('goal.field8,first,second]',out)
  with self.assertRaises(AssertionError):source.lifecycle(original.replace('function makeHost(area)','function changed(area)'))
 def test_seven_selected_names_reject_wrong_module_and_thresholds(self):
  for i,name in enumerate(source.GIFTS):
   c=control();c['name']=name;c['attempt']['choice'].update(draw=20,rolled=6,selected=i);c['attempt']['attachment']['module']='Toyz/'+name+'.toy';c['attempt']['rolls'][0].update(roll=49,natural=True);c['attempt']['rolls'][1].update(roll=9,natural=True);selected(c)
   c['attempt']['choice']['selected']=(i+1)%7
   with self.assertRaises(AssertionError):selected(c)
   c['attempt']['choice']['selected']=i;c['attempt']['rolls'][1]['natural']=False
   with self.assertRaises(AssertionError):selected(c)
 def test_generated_closure_and_public_bounds(self):
  bodies=source.sources();self.assertEqual(len(bodies),6);self.assertNotIn('native-arabia-lifecycle.js',bodies)
  self.assertIn(repr(list(source.GIFTS)),bodies['__arabiaGift/control.mjs'])
  text=(source.HERE/'native_south_seas_gift_completion_gameplay.py').read_text(encoding='utf8');self.assertIn("go('South Seas')",text);self.assertNotIn("go('Arabia')",text)
  self.assertIn("r['freed'] and not r['registered']",text);self.assertIn("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')",text)
