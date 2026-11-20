import unittest
from tests.petz.native_snow_selected_slide_setup import SetupBranch,SetupIncomplete

def snapshot(tick,ready=True,proof=False):
    return {'error':None,'overflow':False,'current':{'tick':tick,'reason':None if ready else 'floor','caseClear':True,'held':False},'events':[{'tick':2,'empty':True,'cursor':True}] if proof else [],'goals':[28] if proof else [],'rows':[{'rect':[0]},{'rect':[1],'goal28':True,'tick':3}] if proof else []}

class ConditionalSetupTests(unittest.TestCase):
    def test_ready_distinct_ticks_without_call(self):
        b=SetupBranch(140)
        self.assertFalse(b.sample(snapshot(140),0))
        self.assertFalse(b.sample(snapshot(140),.01))
        self.assertTrue(b.sample(snapshot(141),.05))
        self.assertFalse(b.call_required);self.assertFalse(b.call_issued)
        with self.assertRaises(AssertionError):b.issue_call()

    def test_ineligible_requires_one_call_and_original_proof(self):
        b=SetupBranch(0);self.assertFalse(b.sample(snapshot(0,False),0));b.issue_call()
        self.assertFalse(b.sample(snapshot(1),.05));self.assertFalse(b.sample(snapshot(2),.1))
        self.assertTrue(b.sample(snapshot(3,proof=True),.15))
        with self.assertRaises(AssertionError):b.issue_call()

    def test_no_call_means_no_called_success(self):
        b=SetupBranch(0);b.sample(snapshot(0,False),0)
        self.assertFalse(b.sample(snapshot(2,proof=True),.1))
        self.assertFalse(b.sample(snapshot(3,proof=True),.15))

    def test_initial_branch_never_changes_and_readiness_resets(self):
        b=SetupBranch(0);b.sample(snapshot(0),0)
        self.assertFalse(b.sample(snapshot(1,False),.05))
        self.assertFalse(b.sample(snapshot(2),.1));self.assertTrue(b.sample(snapshot(3),.15))
        self.assertFalse(b.call_required)

    def test_call_does_not_reset_budget_or_count_precall_sample(self):
        b=SetupBranch(0);b.sample(snapshot(0,False),0);b.sample(snapshot(99),5);b.issue_call()
        self.assertFalse(b.sample(snapshot(99,proof=True),5))
        self.assertFalse(b.sample(snapshot(100,proof=True),5.1))
        with self.assertRaises(SetupIncomplete):b.sample(snapshot(101,proof=True),5.2)

    def test_fault_and_wall_budget_precede_ready_success(self):
        for field in ('error','overflow'):
            b=SetupBranch(0);b.sample(snapshot(0),0);s=snapshot(1);s[field]=True
            with self.assertRaises(AssertionError):b.sample(s,.05)
        b=SetupBranch(0);b.sample(snapshot(0),0)
        with self.assertRaises(SetupIncomplete):b.sample(snapshot(1),15.001)
        with self.assertRaises(AssertionError):b.sample({'error':'native failure'},0)

    def test_case_overlap_and_held_are_ineligible(self):
        for key,value in [('caseClear',False),('held',True)]:
            b=SetupBranch(0);s=snapshot(0);s['current'][key]=value
            self.assertFalse(b.sample(s,0));self.assertTrue(b.call_required)

if __name__=='__main__':unittest.main()
