import ast,copy,importlib.util,sys,tempfile,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
spec=importlib.util.spec_from_file_location('checker',Path(__file__).with_name('check_report_persistence.py'));c=importlib.util.module_from_spec(spec);spec.loader.exec_module(c)
import os
os.environ.setdefault('PETZ_ENV_FILE', '')  # a developer's private .env never reaches the tests (server/shared/runtime_config.py)
from server.shared.crash_reports import CrashReportConfig,CrashReportStore,ReportRejected
class Checks(unittest.TestCase):
 def config(self):return {'services':{'app':{'environment':dict(c.ENV),'volumes':[{'target':'/data','type':'volume','source':'reports_ci'}]}},'volumes':{'reports_ci':{'name':'petz-ci-12-3_reports_ci'}}}
 def test_refuses_production_or_foreign_mount_before_upload(self):
  c.guard(self.config(),'petz-ci-12-3')
  for project in ['reframed','petz5reframed','petz-ci-12-3/other','']:
   with self.assertRaises(ValueError):c.guard(self.config(),project)
  for change in [lambda x:x['volumes']['reports_ci'].update(name='production'),lambda x:x['services']['app']['volumes'][0].update(type='bind'),lambda x:x['services']['app']['environment'].update(PETZ_CRASH_REPORTS_DIR='/assets')]:
   row=self.config();change(row)
   with self.assertRaises(ValueError):c.guard(row,'petz-ci-12-3')
 def test_direct_app_endpoint_requires_exact_loopback_publication(self):
  config=self.config();config['services']['app']['ports']=[dict(host_ip='127.0.0.1',published='18080',target=8081)]
  parts=c.validate_url('http://127.0.0.1:18080');c.guard_endpoint(config,parts)
  for key,value in [('host_ip','0.0.0.0'),('published','18081'),('target',8080)]:
   bad=copy.deepcopy(config);bad['services']['app']['ports'][0][key]=value
   with self.assertRaises(ValueError):c.guard_endpoint(bad,parts)
  bad=copy.deepcopy(config);bad['services']['gateway']={'ports':bad['services']['app'].pop('ports')}
  with self.assertRaises(ValueError):c.guard_endpoint(bad,parts)
 def test_actual_store_reopen_byte_then_file_quotas(self):
  with tempfile.TemporaryDirectory() as d:
   config=CrashReportConfig(enabled=True,directory=Path(d),max_bytes=8192,max_files=2,max_total_bytes=8192,screenshot_enabled=False,saved_data_enabled=False)
   first=CrashReportStore(config,build_id='ci');first.save(c.payload(6000,'1'))
   before={p.name:p.read_bytes()for p in Path(d).glob('*.log')}
   fresh=CrashReportStore(config,build_id='ci')
   with self.assertRaises(ReportRejected)as e:fresh.save(c.payload(6000,'2'))
   self.assertEqual(e.exception.status,507);self.assertEqual(before,{p.name:p.read_bytes()for p in Path(d).glob('*.log')})
   fresh.save(c.payload(100,'3'))
   with self.assertRaises(ReportRejected)as e:fresh.save(c.payload(100,'4'))
   self.assertEqual(e.exception.status,507);self.assertEqual(len(list(Path(d).glob('*.log'))),2)
 def test_retention_rejects_empty_changed_and_missing_bytes(self):
  c.retained({'x':{'sha256':'a'}},{'x':{'sha256':'a'}})
  for a,b in [({},{}),({'x':1},{}),({'x':1},{'x':2})]:
   with self.assertRaises(AssertionError):c.retained(a,b)
 def test_embedded_linux_probe_is_valid_python(self):
  tree=ast.parse(Path(c.__file__).read_text());values=[n.value.value for n in ast.walk(tree)if isinstance(n,ast.Assign)and any(isinstance(t,ast.Name)and t.id=='inspect_code'for t in n.targets)]
  self.assertEqual(len(values),1);compile(values[0],'<container-probe>','exec')
 def test_actual_http_origin_and_quota_contract(self):
  import threading,json
  from types import SimpleNamespace
  from urllib.request import Request,urlopen
  from urllib.error import HTTPError
  from deploy.server import GameServer,production_handler
  from server.shared.server import handler_for
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);config=CrashReportConfig(enabled=True,directory=root/'reports',max_bytes=8192,max_files=2,max_total_bytes=8192,per_ip=20,per_minute=120,screenshot_enabled=False,saved_data_enabled=False)
   base=handler_for(SimpleNamespace(breeds={},scenes={},resource_root=root),root/'audio',root/'textures',font_packet_path=root/'fonts.json',runtime_config={'hidden':[],'disabled':[]},voice_root=root/'voice',crash_report_config=config)
   server=GameServer(('127.0.0.1',0),production_handler(base));thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();url='http://127.0.0.1:'+str(server.server_port)
   try:
    request=Request(url+'/api/crash-reports',data=json.dumps(c.payload()).encode(),headers={'Content-Type':'application/json'})
    with self.assertRaises(HTTPError)as error:urlopen(request,timeout=5)
    self.assertEqual(error.exception.code,403);error.exception.close()
    c.upload(url,6000,'1',201);c.upload(url,6000,'2',507);c.upload(url,100,'3',201);c.upload(url,100,'4',507)
    self.assertEqual(len(list((root/'reports').glob('*.log'))),2)
   finally:server.shutdown();server.server_close();thread.join(5)
   self.assertFalse(thread.is_alive())
 def test_http_503_for_an_unusable_folder_is_explained_once_in_the_log(self):
  import threading
  from types import SimpleNamespace
  from deploy.server import GameServer,production_handler
  from server.shared.server import handler_for
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);(root/'reports').write_text('taken');config=CrashReportConfig(enabled=True,directory=root/'reports',screenshot_enabled=False,saved_data_enabled=False)
   base=handler_for(SimpleNamespace(breeds={},scenes={},resource_root=root),root/'audio',root/'textures',font_packet_path=root/'fonts.json',runtime_config={'hidden':[],'disabled':[]},voice_root=root/'voice',crash_report_config=config)
   server=GameServer(('127.0.0.1',0),production_handler(base));thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();url='http://127.0.0.1:'+str(server.server_port)
   try:
    with self.assertLogs('petz','WARNING')as logged:answer=c.upload(url,300,'private-marker',503)
    self.assertEqual(answer,{'error':'Crash report storage is unavailable'})
    self.assertEqual(logged.output,[f"WARNING:petz:Crash report not stored in {(root/'reports').resolve()}: not a directory"])
    for private in ['private-marker','127.0.0.1',c.CODE]:self.assertNotIn(private,logged.output[0].replace(str(root.resolve()),''))
   finally:server.shutdown();server.server_close();thread.join(5)
   self.assertFalse(thread.is_alive())
 def test_url_rejects_credentials_and_remote_target(self):
  for url in ['http://user@127.0.0.1:80','http://user:pw@localhost:80','http://example.com','https://localhost']:
   with self.assertRaises(ValueError):c.validate_url(url)
  self.assertEqual(c.validate_url('http://127.0.0.1:18080').port,18080)
if __name__=='__main__':unittest.main()
