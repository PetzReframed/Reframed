import hashlib,subprocess,unittest
from tests.petz.peer_reinforcement_trace import ROOT,RULES,instrument_module,snapshot_trace_modules

class PeerReinforcementTraceTests(unittest.TestCase):
 def test_exact_snapshot_does_not_write_production_and_all_copies_parse(self):
  before={name:hashlib.sha256((ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_bytes()).hexdigest()for name in RULES['modules']}
  modules,digest=snapshot_trace_modules();self.assertEqual(len(modules),5);self.assertEqual(len(digest),64)
  for name in RULES['modules']:
   source=modules['/'+name].decode('utf-8');self.assertTrue(source.startswith(RULES['prefix']));self.assertEqual(hashlib.sha256((ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_bytes()).hexdigest(),before[name])
   result=subprocess.run([str(ROOT/'.venv/Lib/site-packages/playwright/driver/node.exe'),'--check','--input-type=module'],input=source,text=True,capture_output=True);self.assertEqual(result.returncode,0,result.stderr)
 def test_anchor_drift_ambiguity_and_reinstrumentation_fail_closed(self):
  for name in RULES['modules']:
   source=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf-8');anchor=RULES['modules'][name][0][0]
   for altered in [source.replace(anchor,'',1),source+'\n'+anchor,instrument_module(name,source)]:
    with self.assertRaises(ValueError):instrument_module(name,altered)
 def test_gate_wraps_existing_draw_and_child_result_without_extra_calls(self):
  name='native-pet-goal-notification.js';source=(ROOT/'web'/('shared' if (ROOT/'web'/'shared'/name).is_file() else 'petz')/name).read_text(encoding='utf-8');output=instrument_module(name,source)
  self.assertEqual(output.count("call('nextRandom')"),source.count("call('nextRandom')"));self.assertEqual(output.count('child(actor,actor.execution.field0,0x2b8,95)'),1)
  self.assertIn("__petzTraceResult('notification-rng',actor,randomSample(()=>call('nextRandom')))",output)
  self.assertIn('return value;',RULES['prefix']);self.assertIn('catch{}',RULES['prefix']);self.assertEqual(output.count('world.invokeNativePetGoalNotificationVirtual'),source.count('world.invokeNativePetGoalNotificationVirtual'))

if __name__=='__main__':unittest.main()
