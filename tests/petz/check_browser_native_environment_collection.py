"""Main/worker replaced fixed ENV/TOY/CLO buffer collection, with explicit GC (not a timing test).
Run under an external 600-second owned-process-tree watchdog.
The observer records unique old ArrayBuffers via WeakRef and numeric lengths only.
Collection is required before native Close; no source bytes or strong references escape.
"""
import argparse,json,hashlib,threading,time,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start,menu
from tests.petz.check_browser_native_family_mode_upgrade import close_game
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--evidence-prefix',required=True);args=parser.parse_args()
OUT=ROOT/args.evidence_prefix;OUT.mkdir(parents=True,exist_ok=False)
source=(ROOT/'web/petz/native-texture-resources.js').read_text()
anchor=' for(const p of staged)p.row.bytes=p.view;'
assert source.count(anchor)==1
observer=r""" (()=>{
 const seen=new WeakSet(),buffers=[],groups={env:{rows:0},toy:{rows:0},clo:{rows:0}};
 for(const p of staged){const ext=p.module.container.split('.').at(-1).toLowerCase();if(!groups[ext])throw Error('Unexpected sharing extension');groups[ext].rows++;const buffer=p.source.buffer;if(!seen.has(buffer)){seen.add(buffer);buffers.push({ref:new WeakRef(buffer),byteLength:buffer.byteLength,ext});}}
 if(globalThis.__oldEnvironmentBuffers)throw Error('Unexpected repeated ENV sharing observation');
 globalThis.__oldEnvironmentBuffers={rows:staged.length,buffers,groups};
 })();
"""
observed=source.replace(anchor,observer+anchor)
paths=sorted(p for d in ('web','build/resources/petz/native-application') for p in (ROOT/d).rglob('*') if p.is_file())
paths += [ROOT/p for p in ('tests/petz/check_browser_native_options.py','tests/petz/check_browser_native_family_mode_upgrade.py','tests/petz/check_browser_native_goto.py','tests/petz/native_application_context.py','server/shared/server.py')]+[Path(__file__)]
paths += [Path(m.__file__).resolve() for n,m in sys.modules.copy().items() if n.startswith('tests.') and getattr(m,'__file__',None) and Path(m.__file__).resolve().is_relative_to(ROOT/'tests')]
paths=sorted(set(paths))
def hashes():return {str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
proof={'before':hashes(),'servedObserverSha256':hashlib.sha256(observed.encode()).hexdigest(),'explicitGC':True,'pets':[]}
(OUT/'served-observer.js').write_text(observed)
result={'status':'running','rows':[],'scope':'Main/worker empty-roster explicit GC retention; no timing or matched gameplay claim'}
def save():
 (OUT/'result.json').write_text(json.dumps(result,indent=2))
 (OUT/'provenance.json').write_text(json.dumps(proof,indent=2))
save()
base=handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
served=observed.encode()
class Handler(base):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/petz/native-texture-resources.js':
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(served)));self.end_headers();self.wfile.write(served)
  else:super().do_GET()
server=PetzHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  for mode in ('main','worker'):
   assert hashes()==proof['before'],'Source changed'
   row={'runtime':mode};result['rows'].append(row);save()
   browser=p.chromium.launch(channel='msedge',headless=True)
   context=browser.new_context(viewport={'width':1200,'height':900},service_workers='block')
   page=None;closed=False
   try:
    page,errors,poll,tick=start(context,f'http://127.0.0.1:{server.server_port}',mode)
    menu(page,r'^Debug Options');page.get_by_role('button',name='Pause',exact=True).click()
    page.wait_for_function("entryModule.applicationSession.snapshot().application.loop.running===false")
    page.get_by_role('dialog',name='Debug Options',exact=True).get_by_role('button',name='Close window',exact=True).click()
    if mode=='worker':
     cdp=browser.new_browser_cdp_session();messages={};seq=0
     cdp.on('Target.receivedMessageFromTarget',lambda e:messages.__setitem__(json.loads(e['message']).get('id'),json.loads(e['message'])))
     targets=[t for t in cdp.send('Target.getTargets')['targetInfos'] if t['type']=='worker' and 'browser-native-application-worker.js' in t['url']]
     assert len(targets)==1,targets
     row['target']=targets[0];sid=cdp.send('Target.attachToTarget',{'targetId':targets[0]['targetId'],'flatten':False})['sessionId']
     def send(method,params=None):
      global seq
      seq+=1;ident=seq;cdp.send('Target.sendMessageToTarget',{'sessionId':sid,'message':json.dumps({'id':ident,'method':method,'params':params or {}})})
      until=time.monotonic()+60
      while ident not in messages:
       assert time.monotonic()<until,method
       page.wait_for_timeout(25)
      answer=messages.pop(ident);assert 'error' not in answer,answer;return answer['result']
    else:
     cdp=context.new_cdp_session(page)
     send=lambda method,params=None:cdp.send(method,params or {})
    def evaluate(expression):
     r=send('Runtime.evaluate',{'expression':expression,'returnByValue':True});assert 'exceptionDetails' not in r,r;return r['result'].get('value')
    row['before']=send('Runtime.getHeapUsage');row['statusBefore']=page.evaluate('entryModule.applicationSession.snapshot()')
    # Do not dereference before GC: WeakRef deref pins its target for that job.
    send('HeapProfiler.collectGarbage');page.wait_for_timeout(100)
    row['collection']=evaluate("(()=>{const o=globalThis.__oldEnvironmentBuffers;if(!o)return null;const summary=(buffers,rows)=>({resourceRows:rows,buffers:buffers.length,bytes:buffers.reduce((n,b)=>n+b.byteLength,0),remaining:buffers.reduce((n,b)=>n+(b.ref.deref()===undefined?0:1),0)});return{...summary(o.buffers,o.rows),groups:Object.fromEntries(Object.entries(o.groups).map(([ext,g])=>[ext,summary(o.buffers.filter(b=>b.ext===ext),g.rows)]))};})()")
    row['after']=send('Runtime.getHeapUsage');row['statusAfter']=page.evaluate('entryModule.applicationSession.snapshot()')
    row['errors']=list(errors);assert not errors,errors
    if mode=='worker':cdp.send('Target.detachFromTarget',{'sessionId':sid})
    cdp.detach()
    collection=row['collection']
    assert collection and collection['resourceRows']>0 and collection['buffers']>0 and collection['bytes']>0,'No replaced ENV buffers observed'
    # Fixed published-catalog census, independently obtained from manifest resources:
    # 16 ENV modules, 612 original resource allocations, 175045568 backing bytes.
    expected={'env':(612,175045568),'toy':(1976,61029655),'clo':(1628,7343266)}
    for ext,(count,size) in expected.items():
        assert collection['groups'][ext]=={'resourceRows':count,'buffers':count,'bytes':size,'remaining':0},('Incomplete fixed catalog collection',ext,collection)
    assert {k:collection[k] for k in ('resourceRows','buffers','bytes')}=={'resourceRows':4216,'buffers':4216,'bytes':243418489},('Incomplete published coverage',collection)
    assert collection['remaining']==0,('Old ENV buffers remain reachable before Close',collection)
    assert row['statusBefore']['application']['tick']==row['statusAfter']['application']['tick'],'Paused tick moved'
    row['verifiedBeforeClose']=True;save()
    row['closed']=close_game(page,poll);closed=True
    row['status']='accepted';save()
    print(json.dumps({'mode':mode,'collection':row['collection'],'before':row['before'],'after':row['after'],'closed':True}),flush=True)
   except Exception as error:
    row['status']='failed';row['error']=str(error);save()
    if page is not None and not closed:
     try:row['closed']=close_game(page,poll);closed=True
     except Exception as e:row['closeError']=str(e)
    raise
   finally:
    context.close();browser.close();row['disposed']=True;save()
 assert hashes()==proof['before'],'Source changed during regression'
 result['status']='complete'
except Exception as error:
 result['status']='failed';result['error']=str(error);raise
finally:
 server.shutdown();server.server_close();proof['after']=hashes();proof['changed']=[k for k,v in proof['before'].items() if proof['after'].get(k)!=v];save()
