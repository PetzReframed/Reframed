"""Tiny in-memory preparse tests: no server, stress loads or game startup."""
import json
import unittest
from unittest.mock import patch

from server.shared.crash_reports import validate_crash_report_json


class CrashReportJsonBudgetTests(unittest.TestCase):
    def test_browser_envelopes_preserve_unicode_escapes_and_attachment_strings(self):
        payload = {'code': 'RF-1234ABCD',
                   'report': 'Unicode חתול 🐈; braces{} arrays[] colons::: quote" slash\\',
                   'attachments': {'screenshot': 'aA==', 'savedData': 'UEs='}}
        for ensure_ascii in (True, False):
            raw = json.dumps(payload, ensure_ascii=ensure_ascii).encode('utf-8')
            for prefix in (b'', b'\xef\xbb\xbf'):
                with self.subTest(ensure_ascii=ensure_ascii, prefix=prefix):
                    validate_crash_report_json(prefix + raw)
                    self.assertEqual(json.loads(prefix + raw), payload)
        legacy = {'code': 'RF-1234ABCD', 'report': 'original report-only envelope'}
        raw = json.dumps(legacy).encode()
        validate_crash_report_json(raw)
        self.assertEqual(json.loads(raw), legacy)

    def test_escaped_keys_and_backslash_parity_are_not_structure(self):
        raw = br'{"co\u0064e":"RF-1234ABCD","report":"\\\"{}[]:::::\\\\","attach\u006dents":{"savedData":"x"}}'
        validate_crash_report_json(raw)
        decoded = json.loads(raw)
        self.assertEqual(decoded['code'], 'RF-1234ABCD')
        self.assertEqual(decoded['attachments'], {'savedData': 'x'})
        self.assertIn('{}[]:::::', decoded['report'])

    def test_amplified_shapes_reject_without_calling_json_decoder(self):
        cases = [b'[]', b'null', b'{"report":[' + b','.join([b'{}'] * 64) + b']}',
                 b'{"x":{"y":{}}}', b'{"x":{},"y":{}}',
                 b'{' + b','.join(b'"x%d":0' % n for n in range(6)) + b'}']
        for raw in cases:
            with self.subTest(raw=raw[:40]), patch('json.loads') as decoder:
                with self.assertRaises(ValueError):
                    validate_crash_report_json(raw)
                    json.loads(raw)
                decoder.assert_not_called()

    def test_browser_transport_is_utf8_not_utf16_or_utf32(self):
        source = '{"code":"RF-1234ABCD","report":"hello"}'
        for encoding in ('utf-16', 'utf-16-le', 'utf-16-be', 'utf-32', 'utf-32-le', 'utf-32-be'):
            with self.subTest(encoding=encoding), self.assertRaises(ValueError):
                validate_crash_report_json(source.encode(encoding))

    def test_full_syntax_and_duplicate_key_validation_remain_downstream(self):
        raw = b'{"report":"unfinished'
        validate_crash_report_json(raw)
        with self.assertRaises(json.JSONDecodeError):
            json.loads(raw)
        # Escaped duplicate names must still reach the existing decoded-key hook.
        raw = br'{"code":"a","co\u0064e":"b"}'
        validate_crash_report_json(raw)
        rows = json.loads(raw, object_pairs_hook=lambda pairs: pairs)
        self.assertEqual([key for key, _ in rows], ['code', 'code'])


if __name__ == '__main__':
    unittest.main()
