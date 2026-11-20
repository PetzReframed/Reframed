"""The mobile arrow observer preserves the exact production input body."""
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from tests.petz.check_browser_mobile_arrows import ROOT, transformed

class MobileArrowObserverTest(unittest.TestCase):
 def test_exact_source_and_live_read_only_key_snapshot(self):
  source=(ROOT/'web/petz/browser-application-input-platform.js').read_bytes();served=transformed();addition=b'touchArrowSnapshot:()=>[...touchKeys],'
  self.assertEqual(served.count(addition),1)
  self.assertEqual(served.replace(addition,b''),source)
  with tempfile.TemporaryDirectory()as directory:
   module=Path(directory)/'input.mjs';module.write_bytes(served)
   script='''import assert from 'node:assert/strict';
const {createBrowserApplicationInputPlatform}=await import(MODULE);
const document=new EventTarget();document.defaultView=new EventTarget();
const input=createBrowserApplicationInputPlatform({container:{ownerDocument:document,getBoundingClientRect:()=>({left:0,top:0})}});
assert.deepEqual(input.touchArrowSnapshot(),[]);input.setTouchArrow(38,true);
const row=input.touchArrowSnapshot();assert.deepEqual(row,[38]);row.length=0;
assert.deepEqual(input.touchArrowSnapshot(),[38]);
assert.equal(input.hostServices.getAsyncKeyState(38),-32767,'snapshot did not consume native low bit');
input.setTouchArrow(38,false);assert.deepEqual(input.touchArrowSnapshot(),[]);input.dispose();
'''.replace('MODULE',json.dumps(module.as_uri()))
   completed=subprocess.run(['node','--input-type=module','-e',script],capture_output=True,text=True,timeout=30)
   self.assertEqual(completed.returncode,0,completed.stdout+completed.stderr)

if __name__=='__main__':unittest.main()
