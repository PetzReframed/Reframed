import unittest
from tests.petz.native_salon_weather_refresh_startup import enter_restored_salon
class StartupFlow(unittest.TestCase):
 def test_empty_roster_original_override_uses_adoption_case(self):
  calls=[];row={'area':'Adoption Center','registryCount':0}
  self.assertIs(enter_restored_salon(lambda:row,lambda *a:calls.append(a)),row)
  self.assertEqual(calls,[('global66aacc',0x3c90,'Salon')]);self.assertEqual(row,{'area':'Adoption Center','registryCount':0})
 def test_other_startup_uses_regular_case(self):
  calls=[];enter_restored_salon(lambda:{'area':'Family Room','registryCount':1},lambda *a:calls.append(a));self.assertEqual(calls,[('global66ab54',0x3ca4,'Salon')])
 def test_already_salon_does_not_click_disabled_current_room(self):
  enter_restored_salon(lambda:{'area':'Salon','registryCount':1},lambda *a:self.fail('Unexpected travel'))
if __name__=='__main__':unittest.main()
