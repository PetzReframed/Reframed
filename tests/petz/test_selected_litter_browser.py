import copy,unittest
from tests.petz.built_pets import names
from tests.petz.check_browser_native_selected_litter import accept_eyes,EXPECTED
class SelectedLitterOracle(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # The parents carry the names of the test cat pair, as the check's built pets do.
        cls.names={'male':names()['maleCat'],'female':names()['femaleCat']}
    def fixture(self,pregnant):
        def pair(values):return {'adult':{'colors':list(values[:2])},'juvenile':{'colors':list(values[2:])}}
        saved={self.names[role]+'.pet':{'appearance':pair(values),'pregnant':False,'offspringCount':0,'unborn':[None]*4} for role,values in EXPECTED.items()}
        if pregnant:saved[self.names['female']+'.pet'].update(pregnant=True,offspringCount=4,unborn=[pair(EXPECTED['male']),pair(EXPECTED['female'])]*2)
        return saved
    def test_exact_parent_and_each_complete_donor_tuple(self):
        male,female=self.names['male']+'.pet',self.names['female']+'.pet'
        accept_eyes(self.fixture(False),self.names);accept_eyes(self.fixture(True),self.names,True)
        for change in ('parent','mixed','missing','count'):
            bad=self.fixture(True)
            if change=='parent':bad[male]['appearance']['adult']['colors'][1]=20
            if change=='mixed':bad[female]['unborn'][0]['juvenile']['colors']=[111,131]
            if change=='missing':bad[female]['unborn'][0]=None
            if change=='count':bad[female]['offspringCount']=3
            with self.assertRaises(AssertionError):accept_eyes(bad,self.names,True)
    def test_no_pregnancy_before_creation(self):
        with self.assertRaises(AssertionError):accept_eyes(self.fixture(True),self.names)
if __name__=='__main__':unittest.main()
