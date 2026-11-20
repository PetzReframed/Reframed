import unittest
from tests.petz import native_arabia_gift_delivery_source as source
class Source(unittest.TestCase):
 def test_original_bodies_and_random_skip_preserved(self):
  s=source.sources();self.assertEqual(len(s),11)
  self.assertIn("if(token.field3c===0&&(draw()%100)<50)token.field3c=3",s['native-goal-batch-3.js'])
  self.assertIn("return yield* observeDeliveryTask('state',world,input,null,()=>originalExecuteTask(input,enter,exit))",s['native-pet-state-drop-sprite.js'])
  self.assertIn("if(s.field3068&(1<<3)){deliveryBranch('event3',world,actor);",s['native-pet-state-drop-sprite.js'])
  self.assertIn("deliveryBranch('action78',world,actor);(yield* vTask(0x678,78,0));",s['native-plan-drop-zone.js'])
  self.assertLess(s['native-pet-state-drop-sprite.js'].index('if(low(exit)||low(v(0x4a0,result)))return;'),s['native-pet-state-drop-sprite.js'].index("deliveryBranch('event3'"))
  self.assertIn('function copyGoalToken(destination, source) {deliveryReplaced(destination,source);',s['native-petting-cleanup.js'])
  self.assertIn('function initializeGoal(token) {deliveryReplaced(token);',s['native-petting-cleanup.js'])
  self.assertIn('b.attempt.completed=true;startDelivery();',s['__arabiaGift/control.mjs'])
 def test_runner_stays_public_and_bounded(self):
  text=(source.HERE/'native_arabia_gift_delivery_gameplay.py').read_text(encoding='utf8')
  self.assertIn('tick()-observe_start>=2400',text);self.assertIn('time.monotonic()+120',text)
  self.assertNotIn("go('Family Room')",text);self.assertNotIn('page.reload(',text)
  self.assertIn('finally:page.mouse.up()',text)
