"""Browser acceptance must preserve a native cleanup failure instead of timing out."""
import unittest
from tests.petz.check_browser_native_family_mode_upgrade import close_game


class FailedClosePage:
    def __init__(self, already_failed):
        self.failed = already_failed
        self.clicks = 0
        self.failure = {'phase': 'failed', 'error': 'Native cleanup sentinel\n at destroyHole',
                        'application': {'state': 'failed', 'stack': {'frames': 2, 'bytes': 288}}}

    def evaluate(self, expression):
        return self.failure if self.failed else {'phase': 'playing', 'error': None}

    def locator(self, selector):
        assert selector=='[role=menubar] [data-ui-control="menu.file"]:visible'
        return type('FileMenu',(),{'click':lambda _self:None})()

    def get_by_role(self, role, **kwargs):
        assert role == 'menuitem' and kwargs['name'].match('Exit')
        return self

    def click(self):
        self.clicks += 1
        self.failed = True

    def wait_for_timeout(self, milliseconds):
        raise AssertionError('A known native failure must not wait for the Close timeout')


class NativeCloseFailureTests(unittest.TestCase):
    def test_cleanup_failure_keeps_diagnostics_without_waiting_or_retrying(self):
        for already_failed in (False, True):
            with self.subTest(already_failed=already_failed):
                page = FailedClosePage(already_failed)
                with self.assertRaises(AssertionError) as caught:
                    close_game(page, None)
                self.assertEqual(caught.exception.args, (page.failure,))
                self.assertEqual(page.clicks, 0 if already_failed else 1)


if __name__ == '__main__':
    unittest.main()
