"""The room gate must work before Salon's catalog has been initialized."""
import unittest
from unittest.mock import Mock, patch

from tests.petz import check_browser_native_salon_controls as controls
from tests.petz.check_browser_native_goto import AREA


class SalonEntryTests(unittest.TestCase):
    def test_other_room_reads_only_area_then_travels(self):
        session = Mock()

        def native(page, expression):
            self.assertIs(page, session.page)
            self.assertEqual(expression, AREA, 'Do not inspect the uninitialized Salon catalog')
            return 'Family Room'

        with patch.object(controls, 'native', side_effect=native) as read:
            controls.enter_salon(session)
        read.assert_called_once_with(session.page, AREA)
        session.go.assert_called_once_with('Salon')

    def test_reloaded_salon_does_not_click_disabled_current_room(self):
        session = Mock()
        with patch.object(controls, 'native', return_value='Salon') as read:
            controls.enter_salon(session)
        read.assert_called_once_with(session.page, AREA)
        session.go.assert_not_called()


if __name__ == '__main__':
    unittest.main()
