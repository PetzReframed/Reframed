import contextlib,io,json,runpy,subprocess,sys,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
HERE=Path(__file__).resolve().parent
class Watchdog(unittest.TestCase):
 def test_kill_and_final_wait_failures_still_write_terminal_nonpass(self):
  class Process:
   pid=99
   def wait(self,timeout):raise subprocess.TimeoutExpired('owned child',timeout)
   def poll(self):return None
  with tempfile.TemporaryDirectory() as d:
   out=Path(d)/'proof'
   # The owned runner uses Windows process flags; this test never starts it.
   with patch.object(subprocess,'CREATE_NO_WINDOW',0,create=True),patch.object(sys,'argv',[str(HERE/'check_browser_mod_music_storage.py'),'--out',str(out)]),patch.object(subprocess,'Popen',return_value=Process()),patch.object(subprocess,'run',side_effect=subprocess.TimeoutExpired('taskkill',15)),patch.object(sys,'path',[str(HERE),*sys.path]),contextlib.redirect_stdout(io.StringIO()) as printed:
    # The script imports its launch guard from its own folder, as when started by path; the result line it prints is read here.
    with self.assertRaises(SystemExit) as raised:runpy.run_path(str(HERE/'check_browser_mod_music_storage.py'),run_name='__main__')
   self.assertNotEqual(raised.exception.code,0);self.assertTrue(json.loads(printed.getvalue())['timedOut'])
   result=json.loads((out/'terminal.json').read_text());self.assertTrue(result['timedOut']);self.assertTrue(result['childStillRunning']);self.assertEqual(len(result['cleanupErrors']),2)
if __name__=='__main__':unittest.main()
