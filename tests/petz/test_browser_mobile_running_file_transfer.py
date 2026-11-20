import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('mobile_check',Path(__file__).with_name('check_browser_mobile_running_file_transfer.py'))
check=importlib.util.module_from_spec(spec);spec.loader.exec_module(check)

class Page:
 def __init__(self,states):self.states=iter(states);self.calls=[]
 def evaluate(self,source):
  self.calls.append(source)
  if 'async' in source:return None
  if source=='performance.timeOrigin':return 1234
  return next(self.states)
 def get_by_role(self,role,**kw):return (role,kw)
 def wait_for_timeout(self,ms):self.calls.append(ms)

class Checks(unittest.TestCase):
 def test_activation_before_readiness_and_again_after_reload(self):
  activations=[]
  for _ in range(2):
   page=Page([{'phase':'awaiting-audio'}, {'phase':'loading'}, {'phase':'playing','application':{'tick':19}}, {'phase':'playing','application':{'tick':20}}])
   with patch.object(check,'tap') as tap:
    check.wait_mobile_playing(page,[],activations)
    tap.assert_called_once_with(page,('button',{'name':'Start game','exact':True}))
  self.assertEqual(len(activations),2)
 def test_running_context_needs_no_activation(self):
  page=Page([{'phase':'playing','application':{'tick':20}}])
  with patch.object(check,'tap') as tap:
   check.wait_mobile_playing(page,[],[]);tap.assert_not_called()
 def test_native_failure_is_not_retried_as_audio(self):
  page=Page([{'phase':'failed','error':'native failure'}])
  with patch.object(check,'tap') as tap, self.assertRaises(AssertionError):check.wait_mobile_playing(page,[],[])
  tap.assert_not_called()
 def test_cleanup_accepts_retained_focus_but_rejects_live_owners(self):
  s={'state':'closed','heap':{'allocations':0},'watchers':{'count':0},'stack':{'frames':0,'bytes':0},'audio':{'interfaces':0,'comInitializations':0},'mixers':0,'windows':{'classes':0,'windows':0},'graphics':{'ownedBitmaps':0,'ownedBytes':0},'messages':{'windows':0,'timers':0,'queued':0,'faulted':False,'scheduled':False},'display':{'windows':0,'leases':0},'input':{'windows':0,'disposed':True,'active':False,'captured':False}}
  check.zero(s)
  check.zero({**s,'input':{**s['input'],'active':True}})
  for key,value in [('captured',True),('windows',1),('disposed',False)]:
   with self.subTest(key=key),self.assertRaises(AssertionError):check.zero({**s,'input':{**s['input'],key:value}})

 def test_failed_touch_cancel_and_mouse_release_still_close_without_masking_primary(self):
  calls=[]
  class Mouse:
   def up(self,button):
    calls.append(button)
    if button=='left':raise RuntimeError('left release failed')
  class TestPage:mouse=Mouse()
  class Session:
   def send(self,*args):calls.append('cancel');raise RuntimeError('no active touch')
  page=TestPage();result={'status':'failed','error':'original viewport failure'}
  def close(p):calls.append('close');return {'state':'closed'}
  with patch.dict(check.TOUCH,{page:Session()}),patch.object(check,'close_touch',side_effect=close):
   check.failure_close(page,result,'restore')
  self.assertEqual(calls,['cancel','left','right','close'])
  self.assertEqual(result['error'],'original viewport failure')
  self.assertEqual(result['status'],'failed')
  self.assertEqual(result['restoreFailureClose'],{'state':'closed'})
  self.assertEqual([e['action'] for e in result['restoreCleanupErrors']],['touchCancel','leftMouseUp'])
 def test_native_cleanup_error_is_secondary(self):
  class Mouse:
   def up(self,**kwargs):pass
  class TestPage:mouse=Mouse()
  class Session:
   def send(self,*args):pass
  page=TestPage();result={'status':'failed','error':'primary'}
  with patch.dict(check.TOUCH,{page:Session()}),patch.object(check,'close_touch',side_effect=RuntimeError('close failed')):
   check.failure_close(page,result,'restore')
  self.assertEqual(result['error'],'primary')
  self.assertEqual(result['restoreCleanupErrors'][0]['action'],'nativeClose')

if __name__=='__main__':unittest.main()
