import asyncio,unittest
from tests.petz.bounded_browser_probe import BoundedBrowserProbe
class Owner:
 def __init__(self,callback):self._impl_obj=self;self.callback=callback;self.calls=[]
 def _sync(self,coroutine):return asyncio.run(coroutine)
 async def evaluate(self,expression,arg):self.calls.append((expression,arg));return await self.callback()
 async def close(self,reason):return await self.callback()
class ProbeTests(unittest.TestCase):
 def test_value_arguments_and_this_receiver(self):
  async def result():return {'count':3}
  page=Owner(result);probe=BoundedBrowserProbe(page)
  self.assertEqual(probe.evaluate('fn',{'a':1}),{'count':3});self.assertEqual(page.calls,[('fn',{'a':1})]);self.assertIsNone(probe.failure)
 def test_timeout_cancels_and_suppresses_final_retry(self):
  cancelled=[]
  async def blocked():
   try:await asyncio.sleep(10)
   finally:cancelled.append(True)
  page=Owner(blocked);probe=BoundedBrowserProbe(page,.01)
  with self.assertRaises(TimeoutError):probe.evaluate('blocked')
  self.assertEqual(cancelled,[True])
  with self.assertRaisesRegex(RuntimeError,'unavailable'):probe.evaluate('finally')
  self.assertEqual(len(page.calls),1)
 def test_crash_and_disconnect_preserve_first_failure(self):
  probe=BoundedBrowserProbe(None);probe.unavailable('page crash');probe.unavailable('disconnected')
  with self.assertRaisesRegex(RuntimeError,'page crash'):probe.evaluate('never')
 def test_close_has_independent_deadline(self):
  async def blocked():await asyncio.sleep(10)
  probe=BoundedBrowserProbe(None,.01);probe.unavailable('renderer lost')
  with self.assertRaises(TimeoutError):probe.close(Owner(blocked))


# Opt-in standalone page only: does not load the game or imported resources.
import os
@unittest.skipUnless(os.environ.get('PETZ_PROBE_EDGE_CHECK')=='1','requires standalone Edge check')
class InstalledBridgeTests(unittest.TestCase):
 def test_actual_installed_bridge_and_bounded_close(self):
  from playwright.sync_api import sync_playwright
  with sync_playwright() as playwright:
   browser=playwright.chromium.launch(channel='msedge',headless=True)
   probe=BoundedBrowserProbe(browser.new_page(),.25);probe.capture_browser(browser)
   try:
    self.assertEqual(probe.evaluate('x=>x+1',41),42)
    with self.assertRaises(TimeoutError):probe.evaluate('()=>new Promise(()=>{})')
    with self.assertRaisesRegex(RuntimeError,'unavailable'):probe.evaluate('()=>99')
   finally:
    probe.seconds=5
    probe.close(browser)


class OwnedBrowserFallbackTests(unittest.TestCase):
 def test_changed_identity_is_not_terminated(self):
  from unittest.mock import patch
  from types import SimpleNamespace
  probe=BoundedBrowserProbe(None);probe.browser_identity={'ProcessId':42,'ParentProcessId':7,'CreationDate':'a','CommandLine':'owned profile'}
  with patch('tests.petz.bounded_browser_probe.subprocess.run',return_value=SimpleNamespace(stdout='{"ProcessId":42,"ParentProcessId":8}')) as run:
   with self.assertRaisesRegex(RuntimeError,'identity changed'):probe.force_close_owned_browser()
   self.assertEqual(run.call_count,1)
 def test_only_verified_owned_pid_is_terminated(self):
  from unittest.mock import patch
  from types import SimpleNamespace
  import json
  probe=BoundedBrowserProbe(None);probe.browser_identity={'ProcessId':42,'ParentProcessId':7,'CreationDate':'a','CommandLine':'owned profile'}
  with patch('tests.petz.bounded_browser_probe.subprocess.run',side_effect=[SimpleNamespace(stdout=json.dumps(probe.browser_identity)),SimpleNamespace(stdout='')]) as run:
   probe.force_close_owned_browser();self.assertEqual(run.call_args.args[0][-1],'Stop-Process -Id 42')
