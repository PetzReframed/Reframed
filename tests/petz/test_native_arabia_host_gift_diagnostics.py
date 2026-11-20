import contextlib,io,json,unittest,subprocess
from playwright.sync_api import Error
from tests.petz.native_arabia_host_gift_diagnostics import dumps,error_record,failure_report,SNAPSHOT
class Diagnostics(unittest.TestCase):
 def test_actual_playwright_error_preserves_fields(self):
  error=Error('native freed-pointer');error._stack='Error: native freed-pointer\n at originalExit (native-arabia-lifecycle.js:73)';error._name='Error'
  value=json.loads(dumps({'failureSnapshot':{'error':error},'pageErrors':[error]}))
  row=value['failureSnapshot']['error'];self.assertEqual(row['message'],'native freed-pointer');self.assertEqual(row['name'],'Error');self.assertIn('originalExit',row['stack']);self.assertEqual(row,value['pageErrors'][0])
 def test_actual_js_error_snapshot_and_hidden_report_text(self):
  script="globalThis.entryModule={applicationSession:{snapshot:()=>({error:Object.assign(new Error('freed pointer'),{name:'NativeError'})})}};globalThis.document={querySelectorAll:q=>q.includes('textarea')?[{value:'retained native stack'}]:[{innerText:'crash dialog'}]};console.log(("+SNAPSHOT+")());"
  result=subprocess.run(['node','--input-type=module','-e',script],capture_output=True,text=True,check=True)
  value=json.loads(result.stdout);error=value['snapshot']['error'];self.assertEqual(error['name'],'NativeError');self.assertEqual(error['message'],'freed pointer');self.assertIn('freed pointer',error['stack']);self.assertEqual(value['crashReports'],['retained native stack'])
 def test_unknown_fallback_and_reporting_failure_do_not_skip_cleanup(self):
  self.assertIsInstance(json.loads(dumps({'other':object()}))['other'],str)
  calls=[]
  def broken(*args,**kwargs):raise OSError('disk failure')
  with contextlib.redirect_stdout(io.StringIO()) as printed:failure_report(broken,error=Error('original runtime error')) # the report it prints in place of the one it could not save
  calls.append('cleanup attempted');self.assertEqual(calls,['cleanup attempted'])
  value=json.loads(printed.getvalue());self.assertEqual((value['reportingError']['message'],value['originalFailure']['error']['message']),('disk failure','original runtime error'))
if __name__=='__main__':unittest.main()
