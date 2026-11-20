import copy,unittest
from tests.petz.check_browser_native_selected_litter import accept_eyes,EXPECTED
class SelectedLitterOracle(unittest.TestCase):
    def fixture(self,pregnant):
        def pair(values):return {'adult':{'colors':list(values[:2])},'juvenile':{'colors':list(values[2:])}}
        saved={name+'.pet':{'appearance':pair(values),'pregnant':False,'offspringCount':0,'unborn':[None]*4} for name,values in EXPECTED.items()}
        if pregnant:saved['Jeep.pet'].update(pregnant=True,offspringCount=4,unborn=[pair(EXPECTED['Pouncer']),pair(EXPECTED['Jeep'])]*2)
        return saved
    def test_exact_parent_and_each_complete_donor_tuple(self):
        accept_eyes(self.fixture(False));accept_eyes(self.fixture(True),True)
        for change in ('parent','mixed','missing','count'):
            bad=self.fixture(True)
            if change=='parent':bad['Pouncer.pet']['appearance']['adult']['colors'][1]=20
            if change=='mixed':bad['Jeep.pet']['unborn'][0]['juvenile']['colors']=[111,131]
            if change=='missing':bad['Jeep.pet']['unborn'][0]=None
            if change=='count':bad['Jeep.pet']['offspringCount']=3
            with self.assertRaises(AssertionError):accept_eyes(bad,True)
    def test_no_pregnancy_before_creation(self):
        with self.assertRaises(AssertionError):accept_eyes(self.fixture(True))
if __name__=='__main__':unittest.main()
