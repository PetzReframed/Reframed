import copy,json,struct,unittest
from pathlib import Path
from tests.petz.test_native_back_yard_checkpoint import row,checkpoint
from tests.petz.native_back_yard_checkpoint import decode_alpo_info
from tests.petz import check_browser_native_back_yard_inventory as inventory
ROOT=Path(__file__).resolve().parents[2]
ns=vars(inventory)
def capture(visit, initial=0):
 exp=ns['upgrade_expected'](visit,initial);raw=[row(m[5:-4],'\\Resource\\'+m.replace('/','\\'),100+i) for i,m in enumerate(exp['modules'])]
 document=json.loads(checkpoint(raw));values=json.loads(document['entries'][0][1]);values['values'].append({'name':"HOST BACK YARD'S ONCEONLY",'type':3,'bytes':list(struct.pack('<i',exp['mode']))});document['entries'][0][1]=json.dumps(values);saved=json.dumps(document)
 stock=[dict(r,module=m,registered=True,inArea=True,saveable=True) for r,m in zip(decode_alpo_info(saved,'Back Yard'),exp['modules'])]
 return {'tick':20,'captured':True,'committed':False,'checkpoint':saved,'stock':stock,'holes':[]}
class Upgrade(unittest.TestCase):
 def test_original_upgrade_contract(self):
  self.assertEqual([ns['upgrade_expected'](i)['mode'] for i in range(3)],[0,2,2])
  self.assertEqual([ns['upgrade_expected'](i)['fill'] for i in range(3)],[[[0,0]],[[1,1]],[]])
  for i in range(3):self.assertEqual(len(ns['verify_upgrade_capture'](capture(i),i,20)),1 if i==0 else 2)
 def test_dogz_upgrade_preserves_both_stock_rows_and_adds_no_more(self):
  self.assertEqual([ns['upgrade_expected'](i,1)['mode'] for i in range(3)],[1,2,2])
  self.assertEqual([ns['upgrade_expected'](i,1)['fill'] for i in range(3)],[[[1,0]],[[0,1]],[]])
  for i in range(3):
   c=capture(i,1);self.assertEqual(len(ns['verify_upgrade_capture'](c,i,20,1)),2)
   for mutation in ['duplicate','missing']:
    bad=copy.deepcopy(c)
    if mutation=='duplicate':bad['stock'].append(copy.deepcopy(bad['stock'][0]))
    else:bad['stock'].pop()
    with self.subTest(visit=i,mutation=mutation),self.assertRaises(AssertionError):ns['verify_upgrade_capture'](bad,i,20,1)
  with self.assertRaises(AssertionError):ns['verify_upgrade_capture'](capture(0),0,20,1)
 def test_exact_generation_and_full_rows_reject_bad_evidence(self):
  for bad in ['stale','duplicate','wrongProperty','wrongMarker','wrongStock','missing']:
   c=capture(1)
   if bad=='stale':c['tick']=19
   elif bad=='duplicate':c['stock'].append(copy.deepcopy(c['stock'][0]))
   elif bad=='wrongProperty':c['stock'][0]['properties'][2]+=1
   elif bad=='wrongMarker':
    d=json.loads(c['checkpoint']);v=json.loads(d['entries'][0][1]);v['values'][-1]['bytes']=[0,0,0,0];d['entries'][0][1]=json.dumps(v);c['checkpoint']=json.dumps(d)
   elif bad=='wrongStock':c['stock'][0]['module']='Toyz/Unknown.toy'
   else:c['stock'].pop()
   with self.subTest(bad=bad),self.assertRaises(AssertionError):ns['verify_upgrade_capture'](c,1,20)
 def test_observer_guards_match_current_sources_and_fail_closed(self):
  source=(ROOT/'web/petz/native-host-saved-objects.js').read_text();served=ns['upgrade_sources'](source)
  self.assertEqual(len(served),3);self.assertIn('yardModeRestore',served['native-host-saved-objects.js'])
  with self.assertRaises(AssertionError):ns['upgrade_sources'](source.replace(ns['LOAD_CALL'],'changed();'))
class Provenance(unittest.TestCase):
 def test_unserved_observer_fails_after_travel_and_closes(self):
  import tempfile
  from unittest.mock import Mock,patch
  from tests.petz import check_browser_native_snow_decoration as snow
  page=Mock();calls=[]
  def close(page,poll,record):calls.append('close');record({'state':'closed'})
  with tempfile.TemporaryDirectory() as directory,patch.object(snow,'close_observed',close),patch.dict(ns,{'native':lambda *a: 'Back Yard' if a[1]==ns['AREA'] else {},'validate':lambda *a:None,'application_worker':lambda *a:True}):
   with self.assertRaises(AssertionError):
    ns['run_upgrade'](page,None,None,None,None,'worker',Path(directory),{'loader':0,'app':1,'fill':1})
   result=json.loads((Path(directory)/'evidence.json').read_text())
   self.assertEqual(result['status'],'failed');self.assertEqual(result['servedCounts']['loader'],0);self.assertEqual(calls,['close'])
 def test_changed_imported_observer_template_fails_closed(self):
  from unittest.mock import patch
  from tests.petz import check_browser_native_family_mode_upgrade as family
  source=(ROOT/'web/petz/native-host-saved-objects.js').read_text()
  with patch.object(family,'INIT_TRACE',family.INIT_TRACE.replace(ns['LOAD_CALL'],'changed();')):
   with self.assertRaises(AssertionError):ns['upgrade_sources'](source)
if __name__=='__main__':unittest.main()
