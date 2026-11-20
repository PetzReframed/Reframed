"""Snow decoration startup provenance and native Close failure retention."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from tests.petz import check_browser_native_snow_decoration as decoration


class StartupFailure(unittest.TestCase):
    def test_wrong_mode_fails_and_still_performs_native_close(self):
        for mode in (1, 2):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as directory:
                page, context, browser = Mock(), Mock(), Mock()
                browser.new_context.return_value = context
                context.new_page.return_value = page

                def evaluate(expression, *args):
                    if expression == decoration.SNAPSHOT:
                        return {'error': None, 'tick': 20}
                    if expression == 'entryModule.applicationSession.snapshot()':
                        return {'phase': 'playing'}
                    return True

                page.evaluate.side_effect = evaluate
                installation = Mock()
                installation.diagnostics.return_value = [{'mode': mode}]
                factory = Mock(return_value=installation)
                closed = {'state': 'closed'}
                close, check = Mock(return_value=closed), Mock()
                with patch.multiple(decoration, application_worker=lambda page: object(),
                                    native=lambda page, *args: 0,
                                    SpeciesInstallation=factory, close_game=close,
                                    strict_close=check):
                    with self.assertRaises(AssertionError):
                        decoration.run(browser, 'http://fixture', 'worker', Path(directory), {}, mode)
                if mode == 1:
                    factory.assert_called_once_with(context, 'http://fixture', 1)
                else:
                    factory.assert_not_called()
                close.assert_called_once()
                check.assert_called_once_with(closed)
                context.close.assert_called_once()
                result = json.loads((Path(directory) / 'evidence.json').read_text())
                self.assertEqual(result['status'], 'failed')
                startup = next(s for s in result['stages'] if s['stage'] == 'startup-mode')
                self.assertEqual(startup['actualMode'], 0)
                self.assertEqual(result['stages'][-1]['stage'], 'failure-native-close')


class ClosedLeak(unittest.TestCase):
    def test_closed_leak_is_retained_without_second_click(self):
        page = Mock()
        raw = {'state': 'closed', 'heap': {'heapAllocations': 4, 'allocatedBytes': 98}}
        phase = {'value': 'playing'}
        page.evaluate.side_effect = lambda expression: {'phase': phase['value'], 'application': raw}

        def close(*args):
            phase['value'] = 'closed'
            raise AssertionError('native Close leak')

        closer = Mock(side_effect=close)
        records = []
        with patch.object(decoration, 'close_game', closer), patch.object(
                decoration, 'strict_close', side_effect=AssertionError('retained leak')):
            with self.assertRaisesRegex(AssertionError, 'native Close leak'):
                decoration.close_observed(page, None, records.append)
            self.assertEqual(records, [raw])
            with self.assertRaisesRegex(AssertionError, 'retained leak'):
                decoration.close_observed(page, None, records.append)
        closer.assert_called_once()
        self.assertEqual(records, [raw, raw])
        self.assertEqual(records[0]['heap']['allocatedBytes'], 98)


if __name__ == '__main__':
    unittest.main()
