import unittest
from tests.petz.check_browser_native_back_yard_butterfly import ROOT,BUDGET,observer_source,checkpoint_observer,within_budget

class BackYardButterflyObserver(unittest.TestCase):
 def test_exact_original_decisions_and_calls_are_retained_once(self):
  source=(ROOT/'web/petz/native-back-yard-lifecycle.js').read_text(encoding='utf-8')
  observed=observer_source(source)
  for statement in ["area.fieldca8=(shell().field368+Math.imul(rand2(30,200),20))|0;if(rand()%100<5)flowers(area,h,raw);",
   "if(!(count<rand2(2,3)))return;",
   "toyVirtual(0x2d8,1,0);toyVirtual(0x38,createNativeHeapRecordViews(h,raw).record(0x54,8),x,y);",
   "createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1);"]:
   self.assertEqual(source.count(statement),1)
   self.assertEqual(observed.count(statement),1)
  self.assertLess(observed.index('const obs=globalThis.__yardRoomButterfly',observed.index('function flowers')),observed.index('const loaded=',observed.index('function flowers')))
  self.assertLess(observed.index('createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1);'),observed.index('obs.spawns.push'))
  with self.assertRaises(AssertionError):observer_source(observed)
 def test_fixed_budget_and_public_speed_contract(self):
  self.assertEqual(BUDGET,{'opportunities':24,'updates':60000,'wallSeconds':1200})
  source=(ROOT/'web/shared/browser-game-speed.js').read_text(encoding='utf-8')
  self.assertIn('Object.freeze([0,0.5,1,1.5,2,2.5,3])',(ROOT/'web/shared/browser-game-speed-slider.js').read_text(encoding='utf-8'))
  self.assertIn('delay:ms=>ms/rate',source)
  self.assertIn('calendar clock (time, localtime, GetLocalTime, GetSystemTime) stays real',source)

 def test_no_late_success_and_fresh_checkpoint_forwarding(self):
  self.assertTrue(within_budget(60000,1199,24,60100,100))
  for args in [(60001,1199,24,60100,100),(60000,1200,24,60100,100),(60000,1199,25,60100,100),(60000,1199,24,60101,100)]:
   self.assertFalse(within_budget(*args))
  source=(ROOT/'web/petz/browser-native-application.js').read_text(encoding='utf-8')
  out=checkpoint_observer(source)
  self.assertEqual(out.count('const committed=optionCheckpoint.commit();const rows='),1)
  self.assertIn("checkpoint:optionStorage.getItem(storageNamespace+':world-checkpoint.v1')",out)
  self.assertIn('if(rows)globalThis.__yardCheckpoint=',out)
  self.assertEqual(out.count('optionCheckpoint.commit()'),source.count('optionCheckpoint.commit()'))
  with self.assertRaises(AssertionError):checkpoint_observer(out)
