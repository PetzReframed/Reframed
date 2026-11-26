import json, subprocess, tempfile, unittest
from types import SimpleNamespace
from pathlib import Path
from tests.petz.check_browser_native_obstacle_held_hoop import (
    ROOT, BUDGET, filter_observer, plan_observer, build_run, EXTRA_INSTALL, PLACEMENT,
    within_budget, imported_test_helpers, CLIENT_BOUNDS, check_placement_bounds, cleanup_failure, wait_final_outcome, FINAL_BUDGET)


class HeldHoopObserver(unittest.TestCase):
    def test_budget_boundary_and_helper_provenance(self):
        self.assertTrue(within_budget(3599,599.999))
        for updates,seconds in [(3600,599),(3601,599),(3599,600),(3599,600.001)]:
            self.assertFalse(within_budget(updates,seconds),(updates,seconds))
        _,generated,_=build_run()
        self.assertLess(generated.index("decision={'updates':"),generated.index("if not within_budget(decision"))
        # The budget first, then a pass or the game's end, and only then a hoop gone from the hand; the trace is read
        # before the game, so a hoop the pass removed is a pass in the game read.
        self.assertLess(generated.index("r=trace();s=read()"),generated.index("if not within_budget(decision"))
        self.assertLess(generated.index("if not within_budget(decision"),generated.index("if transition(s):reason='game-transition';break"))
        self.assertLess(generated.index("if transition(s):reason='game-transition';break"),generated.index("if lost or not r['hoop'] or not r['hoop']['held']:"))
        self.assertIn("if transition(read()):return False",generated)
        self.assertIn("decision=hoop_proof['decision'];assert within_budget",generated)
        names={p.name for p in imported_test_helpers()}
        self.assertTrue({'check_browser_native_obstacle_course.py','check_browser_native_options.py',
                         'check_browser_native_wild_west_populated.py','native_application_context.py',
                         'native_case_admission_browser.py'}<=names,names)

    def test_guarded_real_source_and_unchanged_workflow(self):
        source=(ROOT/'web/petz/native-goal-hoop-filter.js').read_text(encoding='utf-8')
        observed=filter_observer(source)
        self.assertIn('if(v(first.fieldc,0x18c,2)!==40||!low(v(actor,0x330,first.fieldc))',observed)
        with self.assertRaises(AssertionError):filter_observer(observed)
        run,generated,install=build_run()
        self.assertTrue(callable(run))
        self.assertIn("'hoop':help_hoop",generated)
        self.assertIn("else 'cursor-ownership-lost';break",generated)
        self.assertNotIn('grabs+=',generated)
        self.assertIn('assert won',generated)
        self.assertEqual(BUDGET,{'updates':3600,'wallSeconds':600})
        self.assertIn('const result=yield*previous.apply(this,args);',install)
        plan=(ROOT/'web/petz/native-plan-jump-through-hoop.js').read_text(encoding='utf-8')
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
        plan=plan_observer((ROOT/'web/petz/native-plan-jump-through-hoop.js').read_text(encoding='utf-8'))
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

    def test_public_client_extent_matches_pointer_transform(self):
        # Use the actual public POINT helper against a scaled client. Shell+2ac
        # deliberately remains a rectangle object, reproducing the old failure.
        from tests.petz.check_browser_native_kitchen_interaction import POINT
        js="const assert=(await import('node:assert/strict')).default;\n"+f"const bounds=({CLIENT_BOUNDS}),point=({POINT});"+"""
const client={clientWidth:1024,clientHeight:768,getBoundingClientRect:()=>({left:31,top:47,width:512,height:384})};
const shell={field540:{},field2ac:{left:0,top:0,right:1024,bottom:768}};
const R={owners:{world:{getShlGlobals:()=>shell},windows:{clientElement:h=>{assert.equal(h,shell.field540);return client;}}}};
assert.deepEqual(JSON.parse(JSON.stringify(bounds(R))),[0,0,1024,768]);
assert.deepEqual(point(R,null,null,[1024,768]),{x:543,y:431});
assert.deepEqual(point(R,null,null,[0,0]),{x:31,y:47});
client.clientHeight=0;assert.throws(()=>bounds(R),/Positive game client dimensions/);
"""
        result=subprocess.run(['node','--input-type=module'],input=js,text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)
        placement={'screen':[0,0,1024,768],'x':512,'y':600}
        check_placement_bounds(placement,[0,0,100,80])
        with self.assertRaises(AssertionError):check_placement_bounds({**placement,'y':718},[0,0,100,80])

    def test_setup_failure_releases_both_buttons_then_closes_and_retains_errors(self):
        events=[]
        page=SimpleNamespace(mouse=SimpleNamespace(up=lambda **kw:events.append(kw['button'])),evaluate=lambda _: 'playing')
        error=TypeError('primary setup failure')
        def close(page,poll):events.append('close');raise RuntimeError('cleanup failed')
        with tempfile.TemporaryDirectory() as folder:
            row=cleanup_failure(page,None,Path(folder),error,close)
            self.assertEqual(events,['left','right','close'])
            self.assertEqual(row['primaryError'],'primary setup failure')
            self.assertEqual(row['closeError'],'cleanup failed')
            self.assertEqual(json.loads((Path(folder)/'failure-cleanup.json').read_text()),row)
        _,generated,_=build_run()
        self.assertIn('cleanup_failure(page,poll,args.out,primary)',generated)
        self.assertIn('  raise\n finally:context.close()',generated)

    def test_success_close_uses_strict_owner_checks(self):
        from tests.petz.check_browser_native_family_mode_upgrade import close_game
        run,_,_=build_run()
        close=run.__globals__['close']
        self.assertIs(close,close_game)
        closed={'heap':{'heapAllocations':0},'watchers':{'threads':0},
                'stack':{'frames':0,'bytes':0},'audio':{'interfaces':0,'comInitializations':0},
                'mixers':0,'windows':{'classes':0,'windows':0},
                'graphics':{'ownedBitmaps':0,'ownedBytes':0},
                'messages':{'windows':0,'timers':0,'queued':0,'faulted':False,'scheduled':False},
                'display':{'windows':0,'leases':0},'input':{'disposed':True}}
        clicks=[];state={'phase':'playing','error':None,'application':closed}
        def click(name):clicks.append(name);state['phase']='closed'
        page=SimpleNamespace(locator=lambda selector:SimpleNamespace(click=lambda:clicks.append('File')),
                             get_by_role=lambda *a,**kw:SimpleNamespace(click=lambda:click('Exit')),
                             evaluate=lambda expression:state)
        self.assertIs(close(page,None),closed)
        state['phase']='playing';closed['mixers']=1
        with self.assertRaises(AssertionError):close(page,None)
        self.assertEqual(clicks,['File','Exit','File','Exit'])

    def test_final_pass_waits_through_grins_before_quit_decision(self):
        phases=iter([3,4,4,6]);clock=[0];seen=[]
        def read():
            phase=next(phases);seen.append(phase)
            return {'game':{'passed':4,'state':phase}}
        def pause():clock[0]+=1
        state,proof=wait_final_outcome({'game':{'passed':4,'state':5}},read,lambda:clock[0],lambda:clock[0]/20,pause)
        self.assertEqual(seen,[3,4,4,6])
        self.assertEqual(proof['states'],[5,3,4,6])
        self.assertEqual(proof['reason'],'terminal')
        self.assertFalse(state['game'] is not None and state['game']['state'] not in (6,7))
        for by_time in (False,True):
            clock[0]=0
            def advance():clock[0]+=FINAL_BUDGET['wallSeconds'] if by_time else FINAL_BUDGET['updates']
            state,proof=wait_final_outcome({'game':{'passed':4,'state':5}},lambda:{'game':{'passed':4,'state':4}},lambda:0 if by_time else clock[0],lambda:clock[0] if by_time else 0,advance)
            self.assertEqual(proof['reason'],'budget')
            self.assertTrue(state['game'] is not None and state['game']['state'] not in (6,7),'timeout still allows public quit')
        _,generated,_=build_run()
        self.assertLess(generated.index('wait_final_outcome(s,read'),generated.index('click(centre(QUIT))'))
        self.assertLess(generated.index('wait_final_outcome(s,read'),generated.index('release_before=read()'))
        self.assertLess(generated.index('release_before=read()'),generated.index('click(centre(QUIT))'))
        self.assertIn("if reason!='game-transition':page.mouse.up();ticks(2)",generated)

    def test_generated_javascript_syntax(self):
        node=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
        observed=filter_observer((ROOT/'web/petz/native-goal-hoop-filter.js').read_text(encoding='utf-8'))
        _,_,install=build_run()
        js=observed+'\n;('+install+');\n;('+PLACEMENT+');'
        result=subprocess.run([str(node),'--input-type=module','--check'],input=js,text=True,encoding='utf-8',capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)


if __name__=='__main__':unittest.main()
