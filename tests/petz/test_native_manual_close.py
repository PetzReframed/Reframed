"""Public Exit requests preserve caller confirmation and trusted input selection."""
import unittest
from tests.petz.native_manual_close import request_close

class Control:
 def __init__(self,name,log):self.name=name;self.log=log
 def click(self):self.log.append(('click',self.name))
class Page:
 def __init__(self):self.log=[]
 def locator(self,selector):
  assert selector=='[role=menubar]:not([role=dialog] *) [data-ui-control="menu.file"]:visible'
  return Control('File',self.log)
 def get_by_role(self,role,**kw):
  assert role=='menuitem' and kw['name'].match('Exit\tAlt+F4') and kw['name'].match('Save Petz') is None
  return Control('Exit',self.log)
class PublicCloseTests(unittest.TestCase):
 def test_only_public_menu_actions_no_confirmation(self):
  p=Page();request_close(p);self.assertEqual(p.log,[('click','File'),('click','Exit')])
 def test_touch_callback_used_for_both_actions(self):
  p=Page();request_close(p,activate=lambda c:p.log.append(('touch',c.name)));self.assertEqual(p.log,[('touch','File'),('touch','Exit')])
 def test_first_activation_failure_preserved_without_second_action(self):
  p=Page();error=RuntimeError('menu unavailable')
  def fail(c):p.log.append(c.name);raise error
  with self.assertRaises(RuntimeError) as caught:request_close(p,activate=fail)
  self.assertIs(caught.exception,error);self.assertEqual(p.log,['File'])
if __name__=='__main__':unittest.main()
