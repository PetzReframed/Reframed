import unittest
from tests.petz.native_arabia_contained_target_pickup import pickup_point
class TargetPickup(unittest.TestCase):
 def test_genie_handle_not_body_center_and_strict_intersection(self):
  r={'kind':'glmp','module':'Toyz/Genie Lamp.toy','rect':[224,590,358,645],'genieHandle':{'rect':[236,598,256,618]}}
  self.assertEqual(pickup_point(r),[245,607]);self.assertNotEqual(pickup_point(r),[291,617])
  r['genieHandle']['rect']=[357,644,380,670];self.assertEqual(pickup_point(r),[357,644])
  r['genieHandle']['rect']=[358,590,380,600];self.assertIsNone(pickup_point(r))
 def test_olive_exposed_parent_unchanged(self):
  r={'kind':'tbox','rect':[119,526,161,575],'childGrabs':[{'grab':[119,526,161,551]}]}
  self.assertEqual(pickup_point(r),[140.0,563.0]);r['childGrabs'][0]['grab']=[119,526,161,575];self.assertIsNone(pickup_point(r))
if __name__=='__main__':unittest.main()
