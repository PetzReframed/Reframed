"""Selected original-resource Can/Brush ID-collision save/load regression.
Use an external owned-process watchdog; native evaluation has no internal deadline.
"""
import sys,json,threading,hashlib,traceback
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for,PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.native_application_context import native,application_worker
from tests.petz.check_browser_native_snow_decoration import close_observed
import argparse,time,struct
from tests.petz.check_browser_native_goto import AREA,travel
from tests.petz.check_browser_native_castle_paw_basket import saved_rows
from tests.petz.native_checkpoint_options import checkpoint_option
FIELDS=('id','module','selector','properties','rect')
STATE=Path(__file__).with_name('native-host-save-id-collision-reload-state.js').read_text()
def canon(rows):return sorted(rows,key=lambda x:(x['module'],x['selector'],x['id']))
def family(page,poll,tick):
    area=native(page,AREA)
    if area!='Family Room':travel(page,poll,tick,'global66aacc' if area=='Adoption Center' else 'global66ab54',0x3c90 if area=='Adoption Center' else 0x3ca4,'Family Room')
    poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+20)
    assert native(page,AREA)=='Family Room'
def color_matches(raw,color):return raw is not None and len(raw)==4 and raw==struct.pack('<i',color)
def durable(page,poll,tick,out,label):
    deadline=time.monotonic()+30;begin=tick()
    while time.monotonic()<deadline and tick()-begin<240:
        state=native(page,STATE);raw=page.evaluate("localStorage.getItem('petz-native.application.v1:world-checkpoint.v1')")
        if raw:
            okay=True;sidecars={}
            for name,rows in state['hosts'].items():
                if canon(saved_rows(raw,name))!=canon([{k:r[k] for k in FIELDS} for r in rows]):okay=False
            for can in state['cans']:
                for row in [can,*can['children']]:
                    key=f"{row['name']} {row['id'] if row['id']<32768 else row['id']-65536}'s Paint Color"
                    value=checkpoint_option(raw,key);sidecars[key]=list(value) if value is not None else None
                    if not color_matches(value,row['color']):okay=False
            if okay and len(state['cans'])==2 and len(sidecars)==4:
                (out/(label+'-checkpoint.json')).write_text(raw);return {'state':state,'sidecars':sidecars}
        poll('t=>entryModule.applicationSession.snapshot().application.tick>=t',tick()+2)
    raise AssertionError(('durable timeout',state,sidecars))
def restored_graph(before,after):
    assert len(after['cans'])==2 and len(after['registeredPaint'])==4,after
    expected={r['id']:r for r in before['registeredPaint']};actual={r['id']:r for r in after['registeredPaint']}
    assert expected.keys()==actual.keys(),('ID mapping requires diagnosis',expected,actual)
    assert len(actual)==4 and len({r['token'] for r in actual.values()})==4,after
    for id,row in actual.items():
        for key in ['module','selector','name','properties']:assert row[key]==expected[id][key],(key,row,expected[id])
        assert row['color']==3 and row['rect'][0]<row['rect'][2] and row['rect'][1]<row['rect'][3],row
    for can in after['cans']:
        assert can['parent']==can['attachment']==after['areaToken'] and len(can['children'])==1,can
        child=can['children'][0];assert child['parent']==child['attachment']==can['host'],(can,child)
        # Paint FixRects positions the brush at the mouth; parent movement is legitimate.
        mouth=can['mouth'];rect=child['rect'];assert int((rect[0]+rect[2])/2)==int((mouth[0]+mouth[2])/2), (can,child)


def assert_preserved(v):
    expected,actual=v['expected'],v['actual']
    assert v['naturalBrushCount']==1 and len(actual['children'])==1,v
    assert v['originalAfter']==expected,('original pair changed',v)
    assert actual['id']!=expected['id'],('no owner collision reached',v)
    eb,ab=expected['children'][0],actual['children'][0]
    assert ab['id']!=eb['id'],('no child collision reached',v)
    for before,after in [(expected,actual),(eb,ab)]:
        for key in ['selector','module','name','properties']:
            assert before[key]==after[key],(key,before,after)
    assert expected['color']==actual['color']==ab['color']==3 and eb['color']==11,v
    assert expected['properties'][26]==31 and eb['properties'][26]==42,v
    for item,color in [(expected,3),(eb,11)]:
        key=f"{item['name']} {item['id']}'s Paint Color"
        reads=[r for r in v['trace'] if r['key']==key]
        assert len(reads)==1 and reads[0]['status']==0 and reads[0]['bytes']==[color,0,0,0],reads
    assert actual['parent']==actual['attachment']==v['target'],v
    assert ab['parent']==ab['attachment']==actual['host'],v
    assert len({expected['token'],eb['token'],actual['token'],ab['token']})==4,v
    assert v['registered']==[1,1,1,1],v
    for item in [expected,eb,actual,ab]:assert v['allLiveIds'].count(item['id'])==1,(item,v)
    keys=[r['key'] for r in v['trace']]
    required=[f"{expected['name']} {expected['id']}'s Paint Color",f"{eb['name']} {eb['id']}'s Paint Color"]
    required += [f"Host {expected['hostName']}'s {suffix}" for suffix in ['OnceOnly','ListSize','AlpoInfo']]
    assert all(key in keys for key in required),(required,keys)
    forbidden=[f"Host {actual['hostName']}'s {suffix}" for suffix in ['OnceOnly','ListSize','AlpoInfo']]
    forbidden += [f"{r['name']} {r['id']}'s Paint Color" for r in [actual,ab]]
    assert not set(forbidden)&set(keys),(forbidden,keys)

def main():
    a=argparse.ArgumentParser();a.add_argument('--runtime',choices=['main','worker'],required=True);a.add_argument('--evidence-prefix',required=True);a.add_argument('--reload',action='store_true',help='Verify committed current-ID Host rows and colors across public Family Room refresh');args=a.parse_args()
    out=ROOT/args.evidence_prefix;out.mkdir(parents=True,exist_ok=False)
    hashes=lambda:{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for d in ['web','tests','petz','build/resources/petz/native-application'] for p in (ROOT/d).rglob('*') if p.is_file() and '__pycache__' not in str(p)}
    before=hashes();result={'status':'failed','scope':'Selected native saved-ID collision; original resources and actual loader; setup property/option writes are intentional, not public workflow.'}
    server=PetzHTTPServer(('127.0.0.1',0),handler_for(load_project_assets(),runtime_config={'hidden':[],'disabled':[],'skipPregame':True}));threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
     with sync_playwright() as p:
      b=p.chromium.launch(channel='msedge',headless=True);c=b.new_context(viewport={'width':1200,'height':900})
      page,errors,poll,tick=start(c,f'http://127.0.0.1:{server.server_port}',args.runtime)
      result['actualRuntime']='worker' if application_worker(page) else 'main';assert result['actualRuntime']==args.runtime
      try:
       if args.reload:family(page,poll,tick)
       result['selected']=native(page,(Path(__file__).with_name('native-host-save-id-collision-fixture.js')).read_text())
       if args.reload:
        assert_preserved(result['selected'])
        result['beforeReload']=durable(page,poll,tick,out,'before-reload')
        (out/'result.json').write_text(json.dumps(result,indent=2))
        page.reload(wait_until='domcontentloaded');page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        family(page,poll,tick)
        result['afterReload']=native(page,STATE)
        restored_graph(result['beforeReload']['state'],result['afterReload'])
        result['afterReloadCheckpoint']=durable(page,poll,tick,out,'after-reload')
      except Exception as e:result['error']=str(e);result['traceback']=traceback.format_exc()
      finally:
       try:close_observed(page,poll,lambda x:result.update(closed=x))
       except Exception as e:result['closeError']=str(e)
       result['errors']=errors;(out/'result.json').write_text(json.dumps(result,indent=2));c.close();b.close()
    finally:
     server.shutdown();server.server_close();after=hashes();proof={'before':before,'after':after,'changedSource':[k for k in set(before)|set(after) if before.get(k)!=after.get(k)]};(out/'provenance.json').write_text(json.dumps(proof));assert not proof['changedSource']
    assert 'error' not in result,result
    assert 'closeError' not in result,result
    assert not result['errors'],result
    assert_preserved(result['selected'])
    result['status']='passed';(out/'result.json').write_text(json.dumps(result,indent=2))

if __name__=='__main__':main()
