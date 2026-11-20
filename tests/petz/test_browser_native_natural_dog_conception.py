import sys,unittest
from pathlib import Path
from unittest.mock import Mock,patch
ROOT=Path(__file__).resolve().parents[2];sys.path[:0]=[str(ROOT),str(Path(__file__).parent)]
from tests.petz import native_natural_dog_workflow as w
from tests.petz.check_browser_native_natural_dog_conception import assert_pregnancy

class Core(unittest.TestCase):
 def test_disabled_pair_command_never_dispatches_or_falls_back(self):
  page=Mock();popup=page.locator.return_value;command=popup.locator.return_value;command.count.return_value=1;command.is_enabled.return_value=False
  state={'slots':[3000,None],'pets':[{'id':3000}]}
  with patch.object(w,'native',side_effect=[state,{'x':1,'y':2},state]):
   with self.assertRaises(w.Incomplete):w.admit_pair_member(page,Mock(),lambda:5,3003,Mock())
  command.click.assert_not_called();page.keyboard.press.assert_called_once_with('Escape');page.mouse.up.assert_called_once()
 def test_existing_pair_member_does_not_require_singleton(self):
  state={'slots':[3000,3003],'pets':[{'id':i,'inArea':True,'inactive':0,'state':1}for i in [3000,3003]]};page=Mock()
  with patch.object(w,'native',return_value=state):self.assertIs(w.admit_pair_member(page,Mock(),lambda:5,3003,Mock()),state)
  page.mouse.down.assert_not_called()
 def test_mouse_release_survives_poll_fault(self):
  page=Mock();fault=RuntimeError('poll')
  with patch.object(w,'native',side_effect=[{'slots':[None,None]}, {'x':1,'y':2}]):
   with self.assertRaisesRegex(RuntimeError,'poll'):w.admit_pair_member(page,Mock(side_effect=fault),lambda:5,3000,Mock())
  page.mouse.up.assert_called_once()
 def test_cursor_cadence_and_no_button(self):
  page=Mock();ticks=iter([0,0,0,600,600,1200,1200]);family=iter([{'rows':[]},{'rows':[]},{'rows':[{'name':'Lass','pregnant':True}]}]);record=Mock()
  def state(*a):return {'tick':next(ticks),'pets':[{'id':i,'inArea':True,'inactive':0}for i in [3000,3003]],'transform':{'width':1000,'left':10,'top':20,'sx':.5,'sy':.5}}
  with patch.object(w,'native',side_effect=state),patch.object(w.time,'monotonic',return_value=0):result=w.observe(page,Mock(),lambda:next(family),record)
  self.assertEqual(result['elapsedUpdates'],1200);page.mouse.move.assert_called_once_with(264.0,40.0);page.mouse.down.assert_not_called()
 def test_late_conception_fails_post_query_bound(self):
  page=Mock();ticks=iter([0,12000,12001])
  def state(*a):return {'tick':next(ticks),'pets':[{'id':i,'inArea':True,'inactive':0}for i in [3000,3003]]}
  with patch.object(w,'native',side_effect=state),patch.object(w.time,'monotonic',return_value=0):
   with self.assertRaises(w.Incomplete):w.observe(page,Mock(),lambda:{'rows':[{'name':'Lass','pregnant':True}]},Mock())
 def test_exact_father_identity_required(self):
  rows=[{'name':'Chip','guid':[1],'pregnant':False},{'name':'Lass','guid':[2],'pregnant':True,'offspringCount':1,'offspringLnz':[True,False,False,False],'conceptionTime':10,'pregnancyMother':{'name':'Lass','guid':[2]},'pregnancyFather':{'name':'Chip','guid':[1]}}]
  assert_pregnancy(rows,rows);rows[1]['pregnancyFather']['guid']=[9]
  with self.assertRaises(AssertionError):assert_pregnancy(rows,rows)
if __name__=='__main__':unittest.main()
