import json, subprocess, unittest
from tests.check_browser_native_obstacle_held_hoop import (
    ROOT, BUDGET, filter_observer, plan_observer, build_run, EXTRA_INSTALL, PLACEMENT,
    within_budget, imported_test_helpers)


class HeldHoopObserver(unittest.TestCase):
    def test_budget_boundary_and_helper_provenance(self):
        self.assertTrue(within_budget(3599,599.999))
        for updates,seconds in [(3600,599),(3601,599),(3599,600),(3599,600.001)]:
            self.assertFalse(within_budget(updates,seconds),(updates,seconds))
        _,generated,_=build_run()
        self.assertLess(generated.index("decision={'updates':"),generated.index("if not within_budget(decision"))
        self.assertLess(generated.index("if not within_budget(decision"),generated.index("if lost:reason="))
        self.assertIn("decision=hoop_proof['decision'];assert within_budget",generated)
        names={p.name for p in imported_test_helpers()}
        self.assertTrue({'check_browser_native_obstacle_course.py','check_browser_native_options.py',
                         'check_browser_native_wild_west_populated.py','native_application_context.py',
                         'native_case_admission_browser.py'}<=names,names)

    def test_guarded_real_source_and_unchanged_workflow(self):
        source=(ROOT/'web/native-goal-hoop-filter.js').read_text(encoding='utf-8')
        observed=filter_observer(source)
        self.assertIn('if(v(first.fieldc,0x18c,2)!==40||!low(v(actor,0x330,first.fieldc))',observed)
        with self.assertRaises(AssertionError):filter_observer(observed)
        run,generated,install=build_run()
        self.assertTrue(callable(run))
        self.assertIn("'hoop':help_hoop",generated)
        self.assertIn("reason='cursor-ownership-lost';break",generated)
        self.assertNotIn('grabs+=',generated)
        self.assertIn('assert won',generated)
        self.assertEqual(BUDGET,{'updates':3600,'wallSeconds':600})
        self.assertIn('const result=yield*previous.apply(this,args);',install)
        plan=(ROOT/'web/native-plan-jump-through-hoop.js').read_text(encoding='utf-8')
        observed_plan=plan_observer(plan)
        call='yield* ownerTask(actor,s.field0,0x6e0,0x20e,0,plan.field14,plan.field24,1);'
        self.assertEqual(observed_plan.count(call),1)
        with self.assertRaises(AssertionError):plan_observer(observed_plan)

    def test_actual_wrapper_preserves_return_throw_and_single_calls(self):
        # Exercise the generated wrapper with a minimal filter body, including
        # receiver identity, one child call, and a thrown object's identity.
        source='''
const world={getShlGlobals:()=>({field368:12})};let childCalls=0,filterCalls=0;
const child=(a,t,s,...args)=>{childCalls++;if(a.error)throw a.error;return args[0];};
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args),unused=0;
 function filter(descriptor,owner,mode, priority){filterCalls++;if(this!==descriptor)throw Error('receiver changed');return v(owner,0x330,priority);}
 function api(){ return{filter}; }
'''
        transformed=filter_observer(source)
        js=transformed+'''
const assert=(await import('node:assert/strict')).default;
const apiValue=api(),descriptor={},owner={execution:{field0:{}}};
globalThis.obstacleHoopTrace={enabled:true,filters:[],filterDropped:0};
assert.equal(apiValue.filter.call(descriptor,descriptor,owner,0,17),17);
assert.equal(filterCalls,1);assert.equal(childCalls,1);
assert.deepEqual(obstacleHoopTrace.filters[0].calls,[{slot:0x330,result:17}]);
const error={nativeCode:9};owner.error=error;
assert.throws(()=>apiValue.filter.call(descriptor,descriptor,owner,0,19),e=>e===error);
assert.equal(filterCalls,2);assert.equal(childCalls,2);
assert.equal(obstacleHoopTrace.filters.length,2);
obstacleHoopTrace.enabled=false;delete owner.error;
assert.equal(apiValue.filter.call(descriptor,descriptor,owner,0,23),23);
assert.equal(obstacleHoopTrace.filters.length,2);
obstacleHoopTrace.enabled=true;
for(let i=0;i<520;i++)apiValue.filter.call(descriptor,descriptor,owner,0,i);
assert.equal(obstacleHoopTrace.filters.length,512);
assert.equal(obstacleHoopTrace.filterDropped,10);
assert.equal(childCalls,523);assert.equal(filterCalls,523);
'''
        node=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
        result=subprocess.run([str(node),'--input-type=module'],input=js,text=True,encoding='utf-8',capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)
        plan=plan_observer((ROOT/'web/native-plan-jump-through-hoop.js').read_text(encoding='utf-8'))
        result=subprocess.run([str(node),'--input-type=module','--check'],input=plan,text=True,encoding='utf-8',capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_plan_observer_preserves_yield_return_and_throw(self):
        source='''
let calls=0;const actor={},s={field0:{}},plan={field14:{},field24:{},field38:8};
const world={getShlGlobals:()=>({field368:12})};let failure;
function* ownerTask(...args){calls++;yield args;if(failure)throw failure;return 19;}
function* execute(){yield* ownerTask(actor,s.field0,0x6e0,0x20e,0,plan.field14,plan.field24,1);return 7;}
'''
        js=plan_observer(source)+'''
const assert=(await import('node:assert/strict')).default;
globalThis.obstacleHoopTrace={enabled:true,actions:[],token:p=>{assert.equal(p,plan.field14);return 99;}};
let task=execute(),step=task.next();assert.equal(step.done,false);
assert.deepEqual(step.value,[actor,s.field0,0x6e0,526,0,plan.field14,plan.field24,1]);
assert.deepEqual(task.next(),{value:7,done:true});assert.equal(calls,1);
assert.deepEqual(obstacleHoopTrace.actions.map(a=>a.stage),['request','returned']);
assert.equal(obstacleHoopTrace.actions[0].target,99);
failure={nativeCode:9};task=execute();task.next();
assert.throws(()=>task.next(),e=>e===failure);assert.equal(calls,2);
assert.deepEqual(obstacleHoopTrace.actions.map(a=>a.stage),['request','returned','request']);
'''
        node=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
        result=subprocess.run([str(node),'--input-type=module'],input=js,text=True,encoding='utf-8',capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_generated_javascript_syntax(self):
        node=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
        observed=filter_observer((ROOT/'web/native-goal-hoop-filter.js').read_text(encoding='utf-8'))
        _,_,install=build_run()
        js=observed+'\n;('+install+');\n;('+PLACEMENT+');'
        result=subprocess.run([str(node),'--input-type=module','--check'],input=js,text=True,encoding='utf-8',capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)


if __name__=='__main__':unittest.main()
