import sys,unittest
from pathlib import Path
from unittest.mock import Mock,patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from tests.petz import native_back_yard_blinds_travel as subject

class PublicTravel(unittest.TestCase):
    def test_actual_button_contract(self):
        source=(Path(__file__).resolve().parents[2]/'tests/petz/check_browser_native_goto.py').read_text()
        self.assertIn('Sprite_Adpt 0x3c60+i*16',source)
        self.assertIn('Sprite_Case 0x3c74+i*16',source)
        self.assertEqual(subject.route('Adoption Center'),('global66aacc',0x3c60+3*16))
        for room in ['Back Yard','Family Room']:
            self.assertEqual(subject.route(room),('global66ab54',0x3c74+3*16))
    def test_real_helper_selects_case_and_bounds_waits(self):
        page=Mock();poll=Mock();tick=lambda:100
        with patch.object(subject,'native',side_effect=['Back Yard','Family Room']),patch.object(subject,'press') as press:
            result=subject.travel_room(page,poll,tick,'Family Room')
        self.assertEqual(press.call_args.args[3:],('global66ab54',0x3ca4))
        self.assertTrue(all(0<c.kwargs['timeout']<=20 for c in poll.call_args_list))
        self.assertLessEqual(page.locator.return_value.click.call_args.kwargs['timeout'],20000)
        page.mouse.up.assert_called_once()
        self.assertEqual(result['origin'],'Back Yard')
    def test_failed_press_releases_and_preserves_error(self):
        page=Mock();failure=RuntimeError('press fault')
        with patch.object(subject,'native',return_value='Back Yard'),patch.object(subject,'press',side_effect=failure):
            with self.assertRaises(RuntimeError) as caught:subject.travel_room(page,Mock(),lambda:100,'Family Room')
        self.assertIs(caught.exception,failure);page.mouse.up.assert_called_once()

if __name__=='__main__':unittest.main()
