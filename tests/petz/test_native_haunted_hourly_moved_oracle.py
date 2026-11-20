import unittest,copy,struct
from unittest.mock import patch
from tests.petz.native_haunted_hourly_moved_oracle import retained,committed_rows,restored_rows

def sample():
    row=dict(alive=True,sameOwner=True,token=123,module='Toyz/Blue Carpet.toy',held=False,inArea=True,pending=False)
    snap=lambda tick,slot,minute:{'tick':tick,'slotToken':slot,'minute':minute,'gift':copy.deepcopy(row)}
    trace={'rows':[{'complete':True,'before':snap(1,0,0),'after':snap(1,123,0)},{'complete':True,'before':snap(8,123,1),'after':snap(8,0,1)}],'points':[{'tick':8,'minute':1,'point':[350,450],'gift':copy.deepcopy(row)}],'gift':copy.deepcopy(row)}
    return trace,{**row,'held':True},row
class Acceptance(unittest.TestCase):
    def test_exact_retained_episode(self):self.assertEqual(retained(*sample())['point'],[350,450])
    def test_freed_or_reused_owner_rejected(self):
        for key in ['alive','sameOwner']:
            t,p,d=sample();t['rows'][1]['after']['gift'][key]=False
            with self.assertRaises(AssertionError):retained(t,p,d)
    def test_no_public_capture_or_no_semantic_movement_rejected(self):
        t,p,d=sample();p['held']=False
        with self.assertRaises(AssertionError):retained(t,p,d)
        t,p,d=sample();t['points'][0]['point']=[140,550]
        with self.assertRaises(AssertionError):retained(t,p,d)
    def test_unfinished_parent_and_wrong_generation_rejected(self):
        t,p,d=sample();t['rows'][1]['complete']=False
        with self.assertRaises(AssertionError):retained(t,p,d)
        t,p,d=sample();d['token']=124
        with self.assertRaises(AssertionError):retained(t,p,d)
    def test_faults_reject_earlier_success(self):
        for key in ['error','nativeFault','overflow']:
            t,p,d=sample();t[key]=True
            with self.assertRaises(AssertionError):retained(t,p,d)
class Restoration(unittest.TestCase):
    def test_exact_before_init_and_animated_live_rect(self):
        row={'module':'Toyz/Red Round Pillow.toy','id':131,'selector':0,'rect':[494,557,585,613],'properties':list(range(37))}
        trace={'module':row['module'],'saved':131,'assigned':131,'occupied':[],'reserved':[],'minimum':100,'beforeInit':copy.deepcopy(row)}
        live={**row,'rect':[496,555,582,616],'inArea':True,'pending':False}
        state={'restoreTrace':[trace],'toys':[live]}
        restored_rows([row],state)
        for where in ['saved','beforeInit','selector','properties','assigned']:
            saved=copy.deepcopy(row);changed=copy.deepcopy(state)
            if where=='saved':saved['rect'][0]+=1
            elif where=='beforeInit':changed['restoreTrace'][0]['beforeInit']['rect'][0]+=1
            elif where=='assigned':changed['restoreTrace'][0]['assigned']=132
            elif where=='properties':changed['toys'][0]['properties'][0]+=1
            else:changed['toys'][0]['selector']=1
            with self.assertRaises(AssertionError):restored_rows([saved],changed)
        changed=copy.deepcopy(state);changed['toys'].append(copy.deepcopy(live))
        with self.assertRaises(AssertionError):restored_rows([row],changed)
class Checkpoint(unittest.TestCase):
    def test_exact_serialized_gift_and_missing_changed_rows(self):
        row=dict(alive=True,sameOwner=True,inArea=True,held=False,pending=False,module='Toyz/Blue Carpet.toy',id=123,selector=0,rect=[300,400,400,450],properties=list(range(37)))
        blob=bytearray(0x2b4);name=b'\\Resource\\Toyz\\Blue Carpet.toy';blob[:len(name)]=name
        struct.pack_into('<h',blob,0x20c,123);struct.pack_into('<4i',blob,0x210,*row['rect']);struct.pack_into('<37i',blob,0x220,*row['properties'])
        capture={'row':row,'hostName':'Haunted Mansion','stored':'actual-captured-generation'}
        def read(_stored,key):return struct.pack('<i',1) if key.endswith('ListSize') else bytes(blob)
        with patch('tests.petz.native_haunted_hourly_moved_oracle.checkpoint_option',side_effect=read):
            self.assertEqual(committed_rows(capture)[0]['id'],123)
            blob[0x20c]=124
            with self.assertRaises(AssertionError):committed_rows(capture)
            blob[0x20c]=123;blob[0x210]+=1
            with self.assertRaises(AssertionError):committed_rows(capture)
        with patch('tests.petz.native_haunted_hourly_moved_oracle.checkpoint_option',return_value=None):
            with self.assertRaises(AssertionError):committed_rows(capture)

if __name__=='__main__':unittest.main()
