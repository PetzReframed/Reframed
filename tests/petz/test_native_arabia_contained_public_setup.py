"""Pure mocked DOM contracts, no browser launch."""
import unittest
from unittest.mock import Mock
from tests.petz.native_arabia_contained_public_setup import dismiss_tip,TIP,close_owned_panels

def fixture(text=TIP,count=1,buttons=1):
    page=Mock();dialogs=page.locator.return_value;dialogs.count.return_value=count
    dialog=dialogs.first;dialog.locator.return_value.inner_text.return_value=text
    button=dialog.get_by_role.return_value;button.count.return_value=buttons
    return page,dialog,button

class Tip(unittest.TestCase):
    def test_exact_authored_tip_only_public_ok(self):
        page,dialog,button=fixture();record=Mock()
        self.assertTrue(dismiss_tip(page,record));button.click.assert_called_once_with(timeout=5000)
        dialog.wait_for.assert_called_once_with(state='detached',timeout=5000)
        record.assert_called_once_with({'text':TIP,'input':'public OK'})
    def test_unknown_ambiguous_or_missing_ok_remains_untouched(self):
        for kwargs in [dict(text='Native crash'),dict(text=TIP+' extra'),dict(count=2),dict(buttons=2),dict(buttons=0)]:
            page,dialog,button=fixture(**kwargs)
            with self.subTest(kwargs=kwargs),self.assertRaises(AssertionError):dismiss_tip(page,Mock())
            button.click.assert_not_called()
    def test_no_dialog_is_noop(self):
        page,dialog,button=fixture(count=0);self.assertFalse(dismiss_tip(page,Mock()));button.click.assert_not_called()
    def test_public_unlock_button_receives_the_click_timeout(self):
        from tests.petz.check_browser_native_options import unlock_supported_toys
        button=Mock();button.is_disabled.return_value=False
        always=Mock();always.is_checked.return_value=True
        panel=Mock();panel.get_by_role.side_effect=lambda role,**kw:button if role=='button' else always
        unlock_supported_toys(panel,timeout=5000)
        panel.get_by_role.assert_called_once_with('button',name='Unlock All',exact=True)
        button.click.assert_called_once_with(timeout=5000)
        button.reset_mock();panel.reset_mock();button.is_disabled.return_value=True
        unlock_supported_toys(panel,timeout=5000)
        button.click.assert_not_called()
    def test_cleanup_only_known_owned_panels(self):
        page=Mock();panel=page.locator.return_value;panel.count.return_value=1;panel.get_by_role.return_value.count.return_value=1
        owned={'cheat'};record=Mock();close_owned_panels(page,owned,record)
        page.locator.assert_called_once_with('[data-browser-options="cheat"]:visible')
        panel.get_by_role.return_value.click.assert_called_once_with(timeout=5000);self.assertEqual(owned,set())
        page.reset_mock();close_owned_panels(page,set(),record);page.locator.assert_not_called()
if __name__=='__main__':unittest.main()
