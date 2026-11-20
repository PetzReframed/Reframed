import copy,unittest
from tests.petz.check_browser_native_room_daynight import settled_area_fade,observe_media_source,ROOT
class RoomDaynightObserver(unittest.TestCase):
 def test_zero_requires_exact_successful_cloud_branch(self):
  state=dict(cloud=0,pending=0,media=2,fade=0,fadeIn=0,fadeOut=0,rendererFade=1)
  before=dict(state,cloud=4,pending=3,fade=1)
  media=dict(state,lastTransition=dict(before=before,after=dict(state)))
  self.assertTrue(settled_area_fade(media))
  for field,value in [('lastTransition',None),('fadeIn',1),('fadeOut',1),('rendererFade',0),('media',3)]:
   changed=copy.deepcopy(media);changed[field]=value;self.assertFalse(settled_area_fade(changed),field)
  for field,value in [('cloud',0),('pending',0),('rendererFade',0)]:
   changed=copy.deepcopy(media);changed['lastTransition']['before'][field]=value;self.assertFalse(settled_area_fade(changed),field)
  self.assertTrue(settled_area_fade(dict(state,fade=1)))
 def test_observer_is_guarded_and_calls_original_once(self):
  source=(ROOT/'web/petz/native-area-media-transition.js').read_text(encoding='utf-8')
  observed=observe_media_source(source)
  self.assertEqual(observed.count('result=observedUpdateNativeAreaMediaTransition(area,world)'),1)
  self.assertIn('trace.rows.length>128',observed)
  with self.assertRaises(AssertionError):observe_media_source(observed)
