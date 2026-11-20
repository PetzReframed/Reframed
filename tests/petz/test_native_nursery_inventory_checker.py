import ast,unittest
from pathlib import Path
from types import SimpleNamespace
from tests.petz import check_browser_native_nursery_inventory as checker
class NurseryChecker(unittest.TestCase):
 def test_real_adapted_poll_activates_audio_then_checks_native_failure(self):
  tree=ast.parse(Path(checker.__file__).read_text(encoding='utf8'));run=next(x for x in tree.body if isinstance(x,ast.FunctionDef)and x.name=='run');poll=next(x for x in ast.walk(run)if isinstance(x,ast.FunctionDef)and x.name=='poll')
  class Page:
   def __init__(self,error):self.calls=[];self.error=error;self.phase='awaiting-audio'
   def evaluate(self,expression,arg=None):
    self.calls.append(expression)
    if expression=='entryModule.applicationSession.snapshot()':return {'phase':self.phase}
    if expression=='SNAPSHOT':return {'error':self.error}
    return True
   def wait_for_timeout(self,n):pass
   def locator(self,s):return SimpleNamespace(count=lambda:0)
  for error in[None,'native fault']:
   page=Page(error);activated=[]
   def activate(p,s):activated.append(s['phase']);p.phase='playing'
   scope={'page':page,'errors':[],'SNAPSHOT':'SNAPSHOT','activate_if_waiting':activate,'time':SimpleNamespace(monotonic=lambda:0)}
   exec(compile(ast.Module(body=[poll],type_ignores=[]),'poll.py','exec'),scope)
   if error:
    with self.assertRaisesRegex(RuntimeError,'native fault'):scope['poll']('done')
    self.assertNotIn('done',page.calls)
   else:scope['poll']('done');self.assertEqual(page.calls[-1],'done')
   self.assertEqual(activated,['awaiting-audio'])
if __name__=='__main__':unittest.main()
