"""A failure of the neglect cheats check names the runtime it ran on, in the failure itself.

The check runs the main runtime and then the worker. The failing assertion's text (a roster, a
file list) does not say which of the two it was, so main() marks the failure before passing it on:
a line on standard output and a note on the exception, which the traceback prints after its message.
"""
import contextlib, io, sys, traceback, unittest
from unittest import mock
from tests.petz import check_browser_cheat_neglect as check
from tests.petz.built_pets import names


def roster():
    """A failing assertion's roster: three cats' names (tests/petz/test-pets.js ADOPTION_NAMES)."""
    return [names()[role] for role in ('adopted', 'secondAdopted', 'thirdAdopted')]


class Browser:
    def close(self): pass


class Playwright:
    def __enter__(self): return type('P', (), {'chromium': type('C', (), {'launch': staticmethod(lambda **options: Browser())})()})()
    def __exit__(self, *error): return False


class Server:
    def shutdown(self): pass


class CheatNeglectNamesItsRuntime(unittest.TestCase):
    def fail_on(self, failing, arguments, error=None):
        ran = []
        def run(browser, origin, runtime):
            ran.append(runtime)
            if runtime == failing: raise error or AssertionError(roster())
            return {'runtime': runtime}
        out = io.StringIO()
        with mock.patch.object(check, 'run', run), mock.patch.object(check, 'serve', lambda: (Server(), 'http://127.0.0.1:0')), \
             mock.patch.object(check, 'sync_playwright', Playwright), mock.patch.object(sys, 'argv', ['check', *arguments]), contextlib.redirect_stdout(out):
            try: check.main()
            except BaseException as caught: return ran, out.getvalue(), ''.join(traceback.format_exception(caught)), caught
        self.fail('the failure was swallowed')

    def test_a_failure_on_either_runtime_says_which_in_its_traceback_and_on_standard_output(self):
        for failing, arguments, expected in (('main', [], ['main']), ('worker', [], ['main', 'worker']), ('worker', ['--runtime', 'worker'], ['worker']), ('main', ['--runtime', 'main'], ['main'])):
            ran, printed, text, caught = self.fail_on(failing, arguments)
            self.assertEqual(ran, expected, 'the first failure ends the check')
            self.assertIsInstance(caught, AssertionError); self.assertIn(roster()[0], text, 'the failure itself is kept')
            self.assertIn(f'{failing} runtime', text.splitlines()[-1], 'the last line of the traceback names the runtime')
            self.assertIn(f'"runtime": "{failing}", "status": "failed"', printed.splitlines()[-1])
            other = 'worker' if failing == 'main' else 'main'
            self.assertNotIn(f'{other} runtime', text)

    def test_a_timeout_or_an_interrupt_is_named_too(self):
        for error in (TimeoutError('Timeout 30000ms exceeded.'), KeyboardInterrupt()):
            _, printed, text, caught = self.fail_on('worker', [], error)
            self.assertIs(caught, error); self.assertIn('worker runtime', text); self.assertIn('"runtime": "worker"', printed)


if __name__ == '__main__':
    unittest.main()
