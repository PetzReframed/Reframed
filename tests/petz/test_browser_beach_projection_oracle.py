"""Strict restored-Driftwood geometry oracle, independent of browser timing."""
import copy
import json
import subprocess
import unittest
from tests.petz.check_browser_native_beach_selected_delivery import assert_restored_child, INSTALL, observer_source


class BeachProjectionOracleTests(unittest.TestCase):
    def setUp(self):
        self.saved = dict(module='Toyz/Driftwood.toy', id=134, selector=0,
                          properties=list(range(37)), rect=[278,574,370,602])
        self.expected = {**self.saved, 'id': 141}
        self.actual = {**self.expected, 'rect': [278,574,371,606]}
        self.trace = dict(module=self.saved['module'], sourceHost='Wicker Basket 133',
                          savedId=134, actualId=141, before=dict(rect=self.saved['rect']),
                          after=dict(rect=self.actual['rect'], bounds=[-46,-16,47,16]))

    def check(self, actual=None, traces=None):
        assert_restored_child(self.saved,self.expected,actual or self.actual,
                              'Wicker Basket 133',traces if traces is not None else [self.trace])

    def test_fresh_projection_requires_exact_saved_anchor_and_native_bounds(self):
        self.check()
        for key,value in [('rect',[279,574,372,606]),('properties',[0]*37),('id',142)]:
            with self.subTest(field=key), self.assertRaises(AssertionError):
                self.check({**self.actual,key:value})

    def test_rejects_missing_duplicate_wrong_owner_or_wrong_saved_rectangle(self):
        for traces in ([],[self.trace,self.trace],
                       [{**self.trace,'sourceHost':'Beach'}],
                       [{**self.trace,'before':{'rect':[278,574,371,606]}}]):
            with self.subTest(traces=traces), self.assertRaises(AssertionError):
                self.check(traces=traces)
        bad=copy.deepcopy(self.trace);bad['after']['bounds']=[0,0,92,28]
        with self.assertRaises(AssertionError):self.check(traces=[bad])

    def test_other_deliveries_still_require_exact_rectangle(self):
        saved={**self.saved,'module':'Toyz/Red Shell.toy'}
        assert_restored_child(saved,saved,saved,'Wicker Basket 133',[])
        with self.assertRaises(AssertionError):
            assert_restored_child(saved,saved,{**saved,'rect':self.actual['rect']},'Wicker Basket 133',[])


class BeachSelectedDeliveryBoundaryTests(unittest.TestCase):
    def test_opt_in_consumes_original_selection_once_and_changes_only_first_name(self):
        source=observer_source().decode()
        begin=source.index('const originalDeliveryName=washedUp(actor)')
        end=source.index('const toy=loadToy(h,deliveryName);',begin)
        boundary=source[begin:end]
        code="""
const assert=require('node:assert/strict');
const install=INSTALL_VALUE;
const boundary=BOUNDARY_VALUE;
for(const target of [null,'Driftwood']){
 const w={getShlGlobals:()=>({field368:355})},G={};
 install({owners:{world:w,heap:{},manager:{}}},{},G,target);
 let calls=0,draws=0;const observed=[];
 w.observeBeachDelivery=(actor,toy,name)=>observed.push(name);
 const washedUp=()=>{calls++;for(let i=0;i<3;i++)draws++;return 'Red Shell';};
 const evaluate=new Function('world','washedUp','actor','count','px','py',boundary);
 evaluate(w,washedUp,{},2,512,700);
 evaluate(w,washedUp,{},2,512,700);
 assert.equal(calls,2);assert.equal(draws,6);
 assert.deepEqual(observed,target?['Driftwood','Red Shell']:['Red Shell','Red Shell']);
 assert.deepEqual(G.delivery.controlledChoice,target?[{original:'Red Shell',selected:'Driftwood',tick:355}]:[]);
 if(!target)assert.equal(w.selectBeachToy,undefined);
}
""".replace('INSTALL_VALUE',INSTALL).replace('BOUNDARY_VALUE',json.dumps(boundary))
        subprocess.run(['node','-e',code],check=True,capture_output=True,text=True)
