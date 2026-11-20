import unittest,json,re
from pathlib import Path
from tests.petz import native_arabia_host_gift_source as source
class Source(unittest.TestCase):
 def test_exact_unique_original(self):
  original=(source.ROOT/'web/petz/native-arabia-lifecycle.js').read_text(encoding='utf8');out=source.lifecycle(original)
  self.assertIn('function makeHostOriginal(area)',out);self.assertIn('function exitOriginal(area)',out)
  self.assertIn('if((area.flagc84&255)&&rand()%100<80)return;',out)
  self.assertIn('for(const ref of[plan.fielde4,plan.fieldd0,plan.fieldc0,plan.field18,plan.field8,goal.field18,goal.field8])',out)
  self.assertEqual(out.count('const goalRoll=rand()%100'),1);self.assertEqual(out.count('const gemRoll=rand()%100'),1)
  self.assertIn('const draw=rand()>>>0;toy=giveGem(host,GEMS[giftChoice(world,draw,draw%6)])',out)
  self.assertRaises(AssertionError,source.lifecycle,original.replace('function makeHost(area)','function renamed(area)'))
 def test_gift_order_matches_original_source_and_control(self):
  from tests.petz.native_arabia_host_gift_oracle import GIFTS
  original=(source.ROOT/'web/petz/native-arabia-lifecycle.js').read_text(encoding='utf8')
  control=(source.HERE/'native-arabia-host-gift-control.mjs').read_text(encoding='utf8')
  for text,pattern in [(original,r'const GEMS=(\[[^;]+\]);'),(control,r'const GIFTS=Object.freeze\((\[[^;]+\])\);')]:
   self.assertEqual(tuple(json.loads(re.search(pattern,text).group(1).replace("'",'"'))),GIFTS)
 def test_sources_generated(self):
  out=source.sources();self.assertEqual(len(out),6)
  self.assertIn('arabiaCheckpoint(world,()=>optionStorage.getItem',out['browser-native-application.js'])
  self.assertNotIn('forceNativeArabiaThemedToy',out['__arabiaGift/control.mjs'])
if __name__=='__main__':unittest.main()
