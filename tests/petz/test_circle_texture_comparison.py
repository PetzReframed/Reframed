import copy
import subprocess
import unittest
from tests.petz.compare_browser_circle_texture import ROOT, baseline_circle, instrument_fixture, invariant, replace_once, strip_draw_spans, summary, validate_workload
from tests.petz.check_browser_native_goto import IS_CAT


class CircleTextureComparisonTests(unittest.TestCase):
    def test_baseline_changes_only_adapter_construction_and_retains_native_body(self):
        current=(ROOT/'web/petz/native-circle-texture.js').read_text(encoding='utf-8')
        baseline=baseline_circle(current)
        self.assertNotIn('recordAdapters',baseline)
        self.assertEqual(strip_draw_spans(current).split(' function prepare(',1)[1],baseline.split(' function prepare(',1)[1])
        # The baseline uses the current checked body. An old, ignored benchmark
        # snapshot can predate changes shared by both sides of the comparison.
        node=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
        checked=subprocess.run([str(node),'--check','--input-type=module'],input=baseline,text=True,capture_output=True)
        self.assertEqual(checked.returncode,0,checked.stderr)
        with self.assertRaises(ValueError):baseline_circle(baseline)

    def test_instrumented_fixture_parses_and_delegates_native_rng_updates(self):
        source=instrument_fixture((ROOT/'tests/petz/browser-application-startup-fixture.mjs').read_text(encoding='utf-8'))
        self.assertIn('const result={...runtime.snapshot(),comparison,assets:',source)
        self.assertIn('if(trace)result.functionalTrace=functionalTrace;',source)
        self.assertIn('if(closeAfterRun){',source)
        self.assertIn('const closed=runtime.snapshot();result.closed=closed;',source)
        self.assertIn('return result;',source)
        self.assertIn('const value=original.apply(this,args)',source)
        self.assertIn('yield* applicationUpdate.updateNativeApplication402f30Task(owner)',source)
        self.assertIn('if(slot===8&&'+IS_CAT+'(actor)&&',source)  # the built cat, by its name
        self.assertLess(source.index('updateDurationsMilliseconds.push'),source.index('comparison.frames.push'))
        node=ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'
        checked=subprocess.run([str(node),'--check','--input-type=module'],input=source,text=True,capture_output=True)
        self.assertEqual(checked.returncode,0,checked.stderr)

    def test_changed_or_ambiguous_fixture_anchor_fails_before_browser(self):
        for source in ['', 'anchor anchor']:
            with self.assertRaises(ValueError):replace_once(source,'anchor','replacement')

    def test_workload_requires_pet_and_circle_work_after_warmup(self):
        result={'application':{'updates':40,'comparison':{'frames':[{'petUpdates':30,'circleCalls':100}]*40,'petUpdates':30,'circleCalls':100}}}
        with self.assertRaises(AssertionError):validate_workload(result)
        result['application']['comparison']['petUpdates']=50
        with self.assertRaises(AssertionError):validate_workload(result)
        result['application']['comparison']['circleCalls']=101
        validate_workload(result)

    def test_invariants_include_each_frame_rng_and_pixels_exclude_measurement_time(self):
        names=['phase','updates','publications','initialDisplay','finalDisplay','initialTick','finalTick','scriptResets','comparison','stack','display','messages','scenes','actors','mixers']
        first={'application':{name:0 for name in names}}
        first['application'].update(comparison={'frames':[{'rngHash':1,'display':{'hash':2}}]},updateDurationsMilliseconds=list(range(24)),loopElapsedMilliseconds=100)
        second=copy.deepcopy(first);second['application']['loopElapsedMilliseconds']=999
        self.assertEqual(invariant(first),invariant(second))
        second['application']['comparison']['frames'][0]['rngHash']=3
        self.assertNotEqual(invariant(first),invariant(second))
        self.assertEqual(summary(first)['medianMs'],21.5)


if __name__=='__main__':unittest.main()
