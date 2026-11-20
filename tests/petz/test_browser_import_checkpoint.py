import ast,time,unittest
from pathlib import Path
from unittest.mock import Mock
HERE=Path(__file__).resolve().parent
class ImportCheckpoint(unittest.TestCase):
 def setup_session(self):
  source=HERE/'check_browser_native_scene_soak.py'
  tree=ast.parse(source.read_text(encoding='utf-8'));cls=next(x for x in tree.body if isinstance(x,ast.ClassDef) and x.name=='Session');cls.body=[x for x in cls.body if isinstance(x,ast.FunctionDef) and x.name=='__init__'];ns={'ADOPTED':Path('/fixtures'),'time':time,'application_worker':lambda _:None};exec(compile(ast.Module(body=[cls],type_ignores=[]),str(source),'exec'),ns);Session=ns['Session'];Session.check=lambda _: {'phase':'playing','tick':20};Session.poll=lambda *a:None
  events=[];browser=Mock();context=browser.new_context.return_value;page=context.new_page.return_value
  page.locator.return_value.set_input_files.side_effect=lambda name:events.append(('input',name))
  page.wait_for_function.side_effect=lambda *a,**k:events.append(('committed',k['arg']))
  page.get_by_role.return_value.click.side_effect=lambda:events.append(('Run',))
  return Session,browser,context,events
 def test_after_every_commit_before_run(self):
  S,b,c,e=self.setup_session();S(b,'http://test','main',['a.pet','b.pet'],print,on_imported=lambda s:e.append(('capture',s.page is c.new_page.return_value)));self.assertEqual([x[0] for x in e],['input','committed','input','committed','capture','Run']);self.assertTrue(e[-2][1])
 def test_default_unchanged(self):
  S,b,c,e=self.setup_session();S(b,'http://test','main',['a.pet'],print);self.assertEqual([x[0] for x in e],['input','committed','Run']);c.close.assert_not_called()
 def test_mismatch_stops_run_closes_and_preserves_original_error(self):
  S,b,c,e=self.setup_session();failure=ValueError('wrong committed hash');c.close.side_effect=RuntimeError('secondary cleanup')
  def reject(s):raise failure
  with self.assertRaises(ValueError) as found:S(b,'http://test','main',['a.pet'],print,on_imported=reject)
  self.assertIs(found.exception,failure);self.assertFalse(any(x[0]=='Run' for x in e));c.close.assert_called_once()
if __name__=='__main__':unittest.main()
