"""Runner final status must not retain acceptance after cleanup/pin failures."""
import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from tests.petz.check_browser_native_wild_west_host_gift import cleanup_status,INPUTS
from tests.petz.native_wild_west_host_gift_gameplay import close_context

class FinalStatusTests(unittest.TestCase):
    def test_added_removed_or_changed_pin_fails_passed_status(self):
        for after in [{'a':'2'},{'a':'1','b':'3'},{}]:
            e={'status':'passed'};e.update(cleanup_status({'a':'1'},after,[]))
            self.assertEqual(e['status'],'failed')

    def test_cleanup_failure_downgrades_and_clean_cleanup_preserves_prior_failure(self):
        e={'status':'passed'};e.update(cleanup_status({}, {}, ['close failed']))
        self.assertEqual(e['status'],'failed')
        e={'status':'failed'};e.update(cleanup_status({}, {}, []))
        self.assertEqual(e['status'],'failed')

    def test_context_failure_records_failure_and_preserves_original_exception(self):
        error=RuntimeError('context close');e={'status':'passed'}
        class Context:
            def close(self):raise error
        def save(stage,**values):e.update(stage=stage,**values)
        with self.assertRaises(RuntimeError) as caught:close_context(Context(),save,False)
        self.assertIs(caught.exception,error);self.assertEqual(e['status'],'failed')
        close_context(Context(),save,True) # prior native exception remains primary
        self.assertEqual(e['contextCleanupError'],'context close')

    def test_imported_source_builder_is_archived(self):
        names=[p.name for p in INPUTS]
        self.assertIn('native_arabia_host_gift_source.py',names)
        self.assertEqual(len(names),len(set(names)))

if __name__=='__main__':unittest.main()
