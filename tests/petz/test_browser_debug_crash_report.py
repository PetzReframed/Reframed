"""Controlled runtime-fault injection preserves the original unarmed timer body."""
import base64
import re
import subprocess
import unittest
from tests.petz.check_browser_debug_crash_report import ROOT, runtime_fault_source

class RuntimeFaultSource(unittest.TestCase):
 def test_exact_boundary_and_original_bytes(self):
  raw=(ROOT/'web/petz/native-shell-timer.js').read_bytes();served=runtime_fault_source(raw)
  marker=b"\n  if(globalThis.__petzCrashAcceptanceArmed===true){delete globalThis.__petzCrashAcceptanceArmed;throw Error('Controlled native runtime timer failure');}"
  self.assertEqual(served.count(marker),1);self.assertEqual(served.replace(marker,b''),raw)
  for invalid in (b'',raw+raw):
   with self.assertRaises(AssertionError):runtime_fault_source(invalid)

 def test_real_timer_unarmed_once_armed_fault_and_resume(self):
  raw=(ROOT/'web/petz/native-shell-timer.js').read_bytes()
  def url(source):
   text=source.decode('utf8')
   text=re.sub(r"from '([^']+)'",lambda m:"from '"+(ROOT/'web'/m[1]).resolve().as_uri()+"'",text)
   return 'data:text/javascript;base64,'+base64.b64encode(text.encode()).decode()
  script="""import assert from 'node:assert/strict';
const original=await import(ORIGINAL),served=await import(SERVED);
const calls=[],world={getShlGlobals(){calls.push('shell');return{flag29:0};}};
for(const module of[original,served]){calls.length=0;const task=module.createNativeShellTimer(world).dispatchTask({flag11:1});assert.deepEqual(task.next(),{value:undefined,done:true});assert.deepEqual(calls,['shell']);}
calls.length=0;globalThis.__petzCrashAcceptanceArmed=true;
const task=served.createNativeShellTimer(world).dispatchTask({flag11:1});assert.equal(calls.length,0);
assert.throws(()=>task.next(),/Controlled native runtime timer failure/);assert.equal(calls.length,0);assert.equal('__petzCrashAcceptanceArmed' in globalThis,false);
assert.deepEqual(served.createNativeShellTimer(world).dispatchTask({flag11:1}).next(),{value:undefined,done:true});assert.deepEqual(calls,['shell']);
const error=Error('original provider failure');const failed={getShlGlobals(){throw error;}};assert.throws(()=>served.createNativeShellTimer(failed).dispatchTask({flag11:1}).next(),e=>e===error);
"""
  import json
  script=script.replace('ORIGINAL',json.dumps(url(raw))).replace('SERVED',json.dumps(url(runtime_fault_source(raw))))
  result=subprocess.run(['node','--input-type=module','-e',script],cwd=ROOT,capture_output=True,text=True,timeout=20)
  self.assertEqual(result.returncode,0,result.stdout+result.stderr)

if __name__=='__main__':unittest.main()
