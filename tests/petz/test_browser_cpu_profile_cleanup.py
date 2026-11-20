import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from tests.petz.check_browser_native_application_persistence import cleanup_preserving_error, save_cpu_profile


class Session:
 def __init__(self,stop_error=None,detach_error=None):
  self.events=[];self.stop_error=stop_error;self.detach_error=detach_error
 def send(self,command):
  self.events.append(command)
  if self.stop_error:raise self.stop_error
  return {'profile':{'samples':[1,2]}}
 def detach(self):
  self.events.append('detach')
  if self.detach_error:raise self.detach_error


class ProfileCleanupTests(unittest.TestCase):
 def test_profile_written_after_stop_and_detach(self):
  with tempfile.TemporaryDirectory() as directory:
   target=Path(directory)/'profile.cpuprofile';session=Session()
   with contextlib.redirect_stdout(io.StringIO()):save_cpu_profile(session,target)
   self.assertEqual(json.loads(target.read_text(encoding='utf-8')),{'samples':[1,2]})
   self.assertEqual(session.events,['Profiler.stop','detach'])

 def test_stop_error_wins_over_detach_error_and_detach_is_attempted(self):
  stop=RuntimeError('stop failed');session=Session(stop,ValueError('detach failed'));log=io.StringIO()
  with contextlib.redirect_stdout(log),self.assertRaises(RuntimeError) as caught:
   save_cpu_profile(session,Path('unused.cpuprofile'))
  self.assertIs(caught.exception,stop);self.assertEqual(session.events,['Profiler.stop','detach'])
  self.assertIn('detach failed',log.getvalue())

 def test_detach_failure_without_primary_is_reported_as_failure(self):
  error=RuntimeError('detach failed');session=Session(detach_error=error)
  with self.assertRaises(RuntimeError) as caught:save_cpu_profile(session,Path('unused.cpuprofile'))
  self.assertIs(caught.exception,error)

 def test_gameplay_error_survives_profile_and_browser_cleanup_failures(self):
  original=AssertionError('gameplay failed');session=Session(RuntimeError('page crashed'));events=[];log=io.StringIO()
  def close():events.append('close');raise RuntimeError('browser close failed')
  with contextlib.redirect_stdout(log),self.assertRaises(AssertionError) as caught:
   try:raise original
   finally:
    try:cleanup_preserving_error(lambda:save_cpu_profile(session,Path('unused.cpuprofile')),'CPU profile')
    finally:cleanup_preserving_error(close,'Browser')
  self.assertIs(caught.exception,original);self.assertEqual(session.events,['Profiler.stop','detach']);self.assertEqual(events,['close'])
  self.assertIn('page crashed',log.getvalue());self.assertIn('browser close failed',log.getvalue())

 def test_artifact_write_failure_keeps_primary_and_detaches(self):
  with tempfile.TemporaryDirectory() as directory:
   session=Session();original=AssertionError('original');log=io.StringIO()
   with contextlib.redirect_stdout(log),self.assertRaises(AssertionError) as caught:
    try:raise original
    finally:cleanup_preserving_error(lambda:save_cpu_profile(session,Path(directory)),'CPU profile')
   self.assertIs(caught.exception,original);self.assertEqual(session.events,['Profiler.stop','detach']);self.assertIn('CPU profile cleanup failed',log.getvalue())
