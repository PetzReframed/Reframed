import unittest
from tests.petz.native_castle_notice import acknowledge,KNIGHT_NOTICE
class Element:
 def __init__(self,text='',visible=True,enabled=True):self.text=text;self.visible=visible;self.enabled=enabled;self.clicks=0
 def count(self):return 1
 def is_visible(self):return self.visible
 def is_enabled(self):return self.enabled
 def inner_text(self):return self.text
 def click(self):self.clicks+=1
 def locator(self,selector):assert selector=='#native-error-detail';return self
 def get_by_role(self,role,**kw):assert (role,kw)==('button',{'name':'OK','exact':True});return self
class Page:
 def __init__(self,rows):self.rows=rows
 def locator(self,selector):assert selector=='dialog[role=alertdialog][open]';return self
 def count(self):return len(self.rows)
 def nth(self,i):return self.rows[i]
class KnownNotice(unittest.TestCase):
 def test_only_exact_visible_known_notice_and_public_ok(self):
  unknown=Element('Runtime failure');known=Element(KNIGHT_NOTICE);events=[]
  self.assertTrue(acknowledge(Page([unknown,known]),events.append,'reload'))
  self.assertEqual([unknown.clicks,known.clicks],[0,1]);self.assertEqual([e['completed'] for e in events],[False,True]);self.assertTrue(all(e['stage']=='reload' and e['text']==KNIGHT_NOTICE and e['action']=='public OK' for e in events))
 def test_no_generic_dialog_or_substring_dismissal(self):
  rows=[Element('Error: '+KNIGHT_NOTICE),Element(KNIGHT_NOTICE,visible=False),Element(KNIGHT_NOTICE,enabled=False)];events=[]
  self.assertFalse(acknowledge(Page(rows),events.append,'cleanup'));self.assertEqual(events,[]);self.assertEqual([r.clicks for r in rows],[0,0,0])
if __name__=='__main__':unittest.main()
